import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { SOCKET_EVENTS, type PlayerSlot, type StoredStroke } from '@drawduel/shared';
import { env } from '../config/env.js';
import { UPLOAD_REFERENCES_DIR } from '../rooms/imageStorage.js';
import { matchManager } from '../rooms/matchManager.js';
import {
  findMatchByCode,
  getDrawingsByMatchId,
  getMatchParticipants,
  upsertAiEvaluation,
} from '../rooms/roomRepository.js';
import { getRoomChannel, getRoomSocketServer } from '../rooms/roomService.js';
import { AppError } from '../utils/errors.js';
import { renderStrokesToPngBuffer } from './strokeRenderer.js';

const AiScoreResponseSchema = z.object({
  similarity: z.coerce.number().min(0).max(100),
  completeness: z.coerce.number().min(0).max(100),
  creativity: z.coerce.number().min(0).max(100),
  overall: z.coerce.number().min(0).max(100).optional(),
  explanation: z.string().trim().min(1).max(400),
});

export interface AiJobState {
  status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'UNAVAILABLE';
  modelName: string;
  error: string | null;
}

const aiJobs = new Map<string, AiJobState>();

function getGeminiApiKeys(): string[] {
  return [env.GEMINI_API_KEY, env.GEMINI_FALLBACK_API_KEY].filter((key): key is string =>
    Boolean(key && key.trim().length > 0),
  );
}

function getActiveModelName(): string {
  return getGeminiApiKeys().length > 0 ? env.GEMINI_MODEL : env.OLLAMA_VISION_MODEL;
}

export function getAiJobState(roomCode: string): AiJobState {
  return (
    aiJobs.get(roomCode.toUpperCase()) ?? {
      status: 'IDLE',
      modelName: getActiveModelName(),
      error: null,
    }
  );
}

async function loadReferenceImageData(
  referenceImageUrl: string | null,
): Promise<{ base64: string; mimeType: string } | null> {
  if (!referenceImageUrl) return null;
  const prefix = '/api/uploads/references/';
  if (!referenceImageUrl.startsWith(prefix)) return null;

  const filename = path.basename(referenceImageUrl.slice(prefix.length));
  const fullPath = path.join(UPLOAD_REFERENCES_DIR, filename);
  try {
    const fileBuf = await fs.readFile(fullPath);
    const ext = path.extname(filename).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { base64: fileBuf.toString('base64'), mimeType };
  } catch {
    return null;
  }
}

async function callGeminiModel(
  apiKey: string,
  modelName: string,
  prompt: string,
  reference: { base64: string; mimeType: string },
  drawingBase64: string,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(env.AI_JUDGE_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: reference.mimeType, data: reference.base64 } },
            { inline_data: { mime_type: 'image/png', data: drawingBase64 } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini API (${modelName}) HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const body = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return body.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function evaluateWithGemini(
  prompt: string,
  reference: { base64: string; mimeType: string },
  drawingBase64: string,
): Promise<string> {
  const apiKeys = getGeminiApiKeys();
  const modelCandidates = Array.from(
    new Set([env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-2.5-flash']),
  );

  let lastError: Error | null = null;
  for (const apiKey of apiKeys) {
    for (const modelName of modelCandidates) {
      try {
        return await callGeminiModel(apiKey, modelName, prompt, reference, drawingBase64);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        console.warn(`[AI Judge] Attempt failed (${modelName}):`, lastError.message);
        // Only try alternate models on this key if the model was not found (404); otherwise fail over to fallback key
        if (!lastError.message.includes('HTTP 404')) {
          break;
        }
      }
    }
  }

  throw lastError ?? new Error('No Gemini API key configured');
}

async function evaluateWithOllama(
  prompt: string,
  referenceBase64: string,
  drawingBase64: string,
): Promise<string> {
  const response = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(env.AI_JUDGE_TIMEOUT_MS),
    body: JSON.stringify({
      model: env.OLLAMA_VISION_MODEL,
      stream: false,
      format: 'json',
      messages: [
        {
          role: 'user',
          content: prompt,
          images: [referenceBase64, drawingBase64],
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama returned HTTP ${response.status}`);
  }

  const body = (await response.json()) as {
    message?: { content?: string };
    response?: string;
  };
  return body.message?.content ?? body.response ?? '';
}

async function evaluateSingleDrawing(
  reference: { base64: string; mimeType: string },
  drawingBase64: string,
): Promise<{
  similarityScore: number;
  completenessScore: number;
  creativityScore: number;
  overallScore: number;
  explanation: string;
}> {
  const prompt = [
    'You are a witty, playful art competition judge who gives honest scores with a lighthearted mini-roast.',
    'Image 1 is the reference image. Image 2 is an anonymous competitor drawing.',
    'Evaluate Image 2 against Image 1 on a 0-100 integer scale for:',
    '1. similarity (how closely it resembles the reference)',
    '2. completeness (how much of the reference is reproduced)',
    '3. creativity (expressiveness and interpretation)',
    'For explanation, write 1-2 short, funny, playful sentences gently teasing any chaotic proportions or missing details while keeping it friendly.',
    'Respond ONLY with a JSON object containing keys: similarity, completeness, creativity, overall, explanation.',
  ].join(' ');

  const rawText =
    getGeminiApiKeys().length > 0
      ? await evaluateWithGemini(prompt, reference, drawingBase64)
      : await evaluateWithOllama(prompt, reference.base64, drawingBase64);

  const jsonMatch = /\{[\s\S]*\}/.exec(rawText);
  if (!jsonMatch) {
    throw new Error('AI model did not return valid JSON');
  }

  const parsed = AiScoreResponseSchema.parse(JSON.parse(jsonMatch[0]));
  const similarityScore = Math.round(parsed.similarity);
  const completenessScore = Math.round(parsed.completeness);
  const creativityScore = Math.round(parsed.creativity);
  const overallScore =
    parsed.overall !== undefined
      ? Math.round(parsed.overall)
      : Math.round((similarityScore + completenessScore + creativityScore) / 3);

  return {
    similarityScore,
    completenessScore,
    creativityScore,
    overallScore,
    explanation: parsed.explanation,
  };
}

function emitAiStatus(roomCode: string, status: AiJobState['status']): void {
  const io = getRoomSocketServer();
  io?.to(getRoomChannel(roomCode)).emit(SOCKET_EVENTS.AI_UPDATED, {
    roomCode: roomCode.toUpperCase(),
    status,
  });
}

export async function triggerAiEvaluation(roomCode: string, hostId: string): Promise<AiJobState> {
  const found = await findMatchByCode(roomCode);
  if (!found) {
    throw new AppError(404, 'ROOM_NOT_FOUND', `Room ${roomCode.toUpperCase()} not found`);
  }
  if (found.match.hostId !== hostId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the room host can trigger AI evaluation');
  }
  if (found.match.status !== 'COMPLETED') {
    throw new AppError(409, 'MATCH_NOT_COMPLETED', 'AI evaluation requires a completed match');
  }

  const key = found.match.roomCode;
  const current = aiJobs.get(key);
  if (current?.status === 'RUNNING') {
    return current;
  }

  const modelName = getActiveModelName();
  const runningState: AiJobState = {
    status: 'RUNNING',
    modelName,
    error: null,
  };
  aiJobs.set(key, runningState);
  emitAiStatus(key, 'RUNNING');

  // Run asynchronously so the HTTP request does not block the main application
  void (async () => {
    try {
      const refData = await loadReferenceImageData(found.match.referenceImage);
      if (!refData) {
        throw new Error('Reference image file is unavailable for AI evaluation');
      }

      const [participants, savedDrawings] = await Promise.all([
        getMatchParticipants(found.match.id),
        getDrawingsByMatchId(found.match.id),
      ]);
      const runtimeStrokes = matchManager.getAllStrokes(key);

      const evaluateParticipant = async (slot: PlayerSlot) => {
        const participant = participants.find((p) => p.playerSlot === slot);
        if (!participant) return;

        const saved = savedDrawings.find((d) => d.userId === participant.userId)?.strokes;
        const strokes: StoredStroke[] =
          saved && saved.length > 0
            ? saved
            : slot === 'PLAYER_A'
              ? runtimeStrokes.playerAStrokes
              : runtimeStrokes.playerBStrokes;

        const drawingPng = renderStrokesToPngBuffer(strokes);
        const scores = await evaluateSingleDrawing(refData, drawingPng.toString('base64'));

        await upsertAiEvaluation({
          matchId: found.match.id,
          userId: participant.userId,
          playerSlot: slot,
          ...scores,
          modelName,
        });
      };

      // Evaluate Player A and Player B independently without exposing identities
      await evaluateParticipant('PLAYER_A');
      await evaluateParticipant('PLAYER_B');

      aiJobs.set(key, {
        status: 'COMPLETED',
        modelName,
        error: null,
      });
      emitAiStatus(key, 'COMPLETED');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI service unavailable';
      console.warn(`[AI Judge] Evaluation failed for ${key}: ${message}`);
      aiJobs.set(key, {
        status: 'UNAVAILABLE',
        modelName,
        error: `AI Judge unavailable (${message}).`,
      });
      emitAiStatus(key, 'UNAVAILABLE');
    }
  })();

  return runningState;
}
