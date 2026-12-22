import { useCallback, useEffect, useState } from 'react';
import type { MatchResultsSummary, RoomState, VoteType } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { ApiError, roomApi } from '../lib/api';
import { DrawingCanvas } from './DrawingCanvas';
import { DoodleTrophy } from './DoodleArt';

interface MatchResultsPanelProps {
  room: RoomState;
  aiRevision?: number;
  onBackToLobby: () => void;
}

export function MatchResultsPanel({ room, aiRevision = 0, onBackToLobby }: MatchResultsPanelProps) {
  const { user } = useAuth();
  const [results, setResults] = useState<MatchResultsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadResults = useCallback(async () => {
    try {
      const data = await roomApi.getResults(room.roomCode);
      setResults(data.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load match results');
    }
  }, [room.roomCode]);

  useEffect(() => {
    void loadResults();
  }, [loadResults, room.votingStatus, aiRevision]);

  async function handleRunAiJudge() {
    setError(null);
    setBusy(true);
    try {
      await roomApi.triggerAiJudge(room.roomCode);
      await loadResults();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to trigger AI Judge');
    } finally {
      setBusy(false);
    }
  }

  async function handleVote(votedForId: string, voteType: VoteType) {
    setError(null);
    setBusy(true);
    try {
      const data = await roomApi.castVote(room.roomCode, { votedForId, voteType });
      setResults(data.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit vote');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVoting(open: boolean) {
    setError(null);
    setBusy(true);
    try {
      if (open) {
        await roomApi.openVoting(room.roomCode);
      } else {
        await roomApi.closeVoting(room.roomCode);
      }
      await loadResults();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update voting state');
    } finally {
      setBusy(false);
    }
  }

  const isHost = user?.id === room.hostId;
  const votingOpen = (results?.votingStatus ?? room.votingStatus) === 'OPEN';

  const winnerLabel =
    results?.winnerSlot === 'TIE'
      ? "It's a Tie!"
      : results?.winnerSlot === 'PLAYER_A'
        ? `Winner: ${results.playerA?.username ?? 'Player A'} (PLAYER A)`
        : results?.winnerSlot === 'PLAYER_B'
          ? `Winner: ${results.playerB?.username ?? 'Player B'} (PLAYER B)`
          : 'Awaiting Votes';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
        <div className="flex items-center gap-4">
          <DoodleTrophy className="h-12 w-12 shrink-0" />
          <div>
            <span className="inline-block rounded-full border border-slate-900 bg-violet-100 px-3 py-0.5 text-xs font-bold text-violet-900">
              Match Completed · Voting {results?.votingStatus ?? room.votingStatus}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {winnerLabel}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isHost && room.votingStatus === 'CLOSED' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleVoting(true)}
              className="rounded-xl border-2 border-slate-900 bg-lime-300 px-4 py-2 text-xs font-bold text-slate-900 shadow-[2px_2px_0px_#111827] hover:bg-lime-200 disabled:opacity-50"
            >
              Open Voting
            </button>
          )}
          {isHost && room.votingStatus === 'OPEN' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleVoting(false)}
              className="rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2 text-xs font-bold text-slate-950 shadow-[2px_2px_0px_#111827] hover:bg-[#f65a38] disabled:opacity-50"
            >
              Close Voting
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLobby}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Back to Lobby
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {[results?.playerA, results?.playerB].map((player, index) => {
          const slotLabel = index === 0 ? 'PLAYER A' : 'PLAYER B';
          if (!player) {
            return (
              <div
                key={slotLabel}
                className="rounded-2xl border-2 border-slate-900 bg-white p-5 text-sm text-slate-500"
              >
                {slotLabel} did not participate.
              </div>
            );
          }

          const isSelf = user?.id === player.userId;
          const canVote = votingOpen && !isSelf && !busy;

          return (
            <div
              key={player.userId}
              className="flex flex-col gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-violet-700">{slotLabel}</span>
                  <h3 className="text-lg font-bold text-slate-900">{player.username}</h3>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Final Score</div>
                  <div className="font-mono text-xl font-bold text-slate-900">{player.score}</div>
                </div>
              </div>

              <div className="aspect-[4/3] overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
                <DrawingCanvas strokes={player.strokes} interactive={false} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                  <span className="text-emerald-700">▲ {player.upvotes} Upvotes</span>
                  <span className="text-rose-700">▼ {player.downvotes} Downvotes</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => void handleVote(player.userId, 'UPVOTE')}
                    className="rounded-xl border-2 border-slate-900 bg-lime-300 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-lime-200 disabled:opacity-40"
                  >
                    ▲ Upvote
                  </button>
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => void handleVote(player.userId, 'DOWNVOTE')}
                    className="rounded-xl border-2 border-slate-900 bg-rose-200 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-rose-100 disabled:opacity-40"
                  >
                    ▼ Downvote
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Vision Judge Section (Strictly Separate from Human Votes) */}
      <div className="rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-slate-900 bg-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
              AI Vision Judge · {results?.aiJudge.modelName ?? 'Local Ollama'}
            </span>
            <h3 className="mt-2 text-lg font-bold text-slate-900">
              Independent AI Evaluation (0–100)
            </h3>
            <p className="text-xs text-slate-600">
              AI scores are advisory only and do not overwrite human voting results.
            </p>
          </div>

          {isHost && (
            <button
              type="button"
              disabled={busy || results?.aiJudge.status === 'RUNNING'}
              onClick={() => void handleRunAiJudge()}
              className="rounded-xl border-2 border-slate-900 bg-violet-200 px-4 py-2 text-xs font-bold text-slate-900 shadow-[2px_2px_0px_#111827] hover:bg-violet-100 disabled:opacity-50"
            >
              {results?.aiJudge.status === 'RUNNING' ? 'Evaluating...' : 'Run AI Judge'}
            </button>
          )}
        </div>

        {results?.aiJudge.status === 'UNAVAILABLE' && results.aiJudge.error && (
          <div className="mt-4 rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            {results.aiJudge.error}
          </div>
        )}

        {(results?.aiJudge.playerA || results?.aiJudge.playerB) && (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {[
              { label: 'PLAYER A', name: results.playerA?.username, ai: results.aiJudge.playerA },
              { label: 'PLAYER B', name: results.playerB?.username, ai: results.aiJudge.playerB },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 bg-[#FAF7F2] p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-violet-700">
                    {item.label} {item.name ? `· ${item.name}` : ''}
                  </span>
                  <span className="font-mono text-base font-bold text-slate-900">
                    {item.ai ? `${item.ai.overallScore}/100` : '—'}
                  </span>
                </div>
                {item.ai ? (
                  <>
                    <div className="mt-2 grid grid-cols-3 gap-2 font-medium text-slate-700">
                      <div>Similarity: {item.ai.similarityScore}</div>
                      <div>Completeness: {item.ai.completenessScore}</div>
                      <div>Creativity: {item.ai.creativityScore}</div>
                    </div>
                    <p className="mt-2 text-slate-600">{item.ai.explanation}</p>
                  </>
                ) : (
                  <p className="mt-2 text-slate-500">Not evaluated.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
