import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomState } from '@drawduel/shared';
import { MatchResultsPanel } from '../components/MatchResultsPanel';
import { AuthProvider } from '../context/AuthContext';

const mockRoom: RoomState = {
  id: 'room-1',
  roomCode: 'DD8492',
  hostId: 'host-1',
  hostUsername: 'host_user',
  hostConnected: true,
  status: 'COMPLETED',
  votingStatus: 'OPEN',
  referenceImage: null,
  duration: 60,
  remainingSeconds: 0,
  startedAt: null,
  endedAt: null,
  playerA: {
    userId: 'pa-1',
    username: 'Alice',
    playerSlot: 'PLAYER_A',
    connected: true,
    joinedAt: new Date().toISOString(),
  },
  playerB: {
    userId: 'pb-1',
    username: 'Bob',
    playerSlot: 'PLAYER_B',
    connected: true,
    joinedAt: new Date().toISOString(),
  },
};

describe('MatchResultsPanel AI Judge presentation', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders AI evaluation scores, metrics, and commentary cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: {
                user: {
                  id: 'host-1',
                  username: 'host_user',
                  email: 'host@example.com',
                  role: 'PLAYER',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              },
            }),
          };
        }
        if (url.endsWith('/api/rooms/DD8492/results')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: {
                results: {
                  roomCode: 'DD8492',
                  status: 'COMPLETED',
                  votingStatus: 'OPEN',
                  winnerSlot: 'PLAYER_A',
                  playerA: {
                    userId: 'pa-1',
                    username: 'Alice',
                    playerSlot: 'PLAYER_A',
                    upvotes: 2,
                    downvotes: 0,
                    score: 2,
                    strokes: [],
                  },
                  playerB: {
                    userId: 'pb-1',
                    username: 'Bob',
                    playerSlot: 'PLAYER_B',
                    upvotes: 1,
                    downvotes: 0,
                    score: 1,
                    strokes: [],
                  },
                  aiJudge: {
                    status: 'COMPLETED',
                    modelName: 'gemini-2.5-flash',
                    error: null,
                    playerA: {
                      playerSlot: 'PLAYER_A',
                      similarityScore: 42,
                      completenessScore: 35,
                      creativityScore: 55,
                      overallScore: 40,
                      explanation: 'Bold effort, though the cat looks slightly like a potato.',
                      modelName: 'gemini-2.5-flash',
                      evaluatedAt: new Date().toISOString(),
                    },
                    playerB: {
                      playerSlot: 'PLAYER_B',
                      similarityScore: 25,
                      completenessScore: 20,
                      creativityScore: 45,
                      overallScore: 30,
                      explanation: 'Abstract masterpiece! The reference is weeping softly.',
                      modelName: 'gemini-2.5-flash',
                      evaluatedAt: new Date().toISOString(),
                    },
                  },
                },
              },
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }),
    );

    render(
      <AuthProvider>
        <MatchResultsPanel room={mockRoom} onBackToLobby={vi.fn()} />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Independent AI Evaluation')).toBeInTheDocument();
    });

    expect(screen.getByText('40 / 100')).toBeInTheDocument();
    expect(screen.getByText('30 / 100')).toBeInTheDocument();
    expect(
      screen.getByText('Bold effort, though the cat looks slightly like a potato.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Abstract masterpiece! The reference is weeping softly.'),
    ).toBeInTheDocument();
  });
});
