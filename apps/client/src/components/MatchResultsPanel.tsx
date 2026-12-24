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

function ScoreBar({ label, value, barColor }: { label: string; value: number; barColor: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
        <span className="font-mono font-bold text-slate-900 dark:text-white">{clamped} / 100</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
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

  const aiStatus = results?.aiJudge.status ?? 'IDLE';

  return (
    <div className="space-y-6">
      {/* Winner & Voting Header */}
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
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100"
          >
            Back to Lobby
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Human Voting Player Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {[results?.playerA, results?.playerB].map((player, index) => {
          const slotLabel = index === 0 ? 'PLAYER A' : 'PLAYER B';
          if (!player) {
            return (
              <div
                key={slotLabel}
                className="rounded-2xl border-2 border-slate-900 bg-white p-5 text-sm text-slate-500 dark:border-slate-700 dark:bg-[#1E1D24] dark:text-slate-400"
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
              className="flex flex-col gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
                    {slotLabel}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {player.username}
                  </h3>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Human Score</div>
                  <div className="font-mono text-xl font-bold text-slate-900 dark:text-white">
                    {player.score}
                  </div>
                </div>
              </div>

              <div className="aspect-[4/3] overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
                <DrawingCanvas strokes={player.strokes} interactive={false} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="text-emerald-700 dark:text-lime-400">
                    ▲ {player.upvotes} Upvotes
                  </span>
                  <span className="text-rose-700 dark:text-rose-400">
                    ▼ {player.downvotes} Downvotes
                  </span>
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

      {/* Polished AI Vision Judge Section (Advisory, Strictly Separate from Human Votes) */}
      <section className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-[4px_4px_0px_#111827] dark:border-slate-700 dark:bg-[#1E1D24] dark:shadow-[4px_4px_0px_#000000]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-slate-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200">
                AI Vision Judge · {results?.aiJudge.modelName ?? 'Local Vision'}
              </span>
              {aiStatus === 'COMPLETED' && (
                <span className="inline-flex items-center rounded-full border border-lime-500/60 bg-lime-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-900">
                  ✓ Evaluated
                </span>
              )}
              {aiStatus === 'RUNNING' && (
                <span className="inline-flex items-center rounded-full border border-violet-400 bg-violet-100 px-2.5 py-0.5 text-[11px] font-semibold text-violet-900">
                  Evaluating drawings...
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Independent AI Evaluation
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Advisory 0–100 scores comparing each drawing to the reference. Human votes remain the
              official match result.
            </p>
          </div>

          {isHost && (
            <button
              type="button"
              disabled={busy || aiStatus === 'RUNNING'}
              onClick={() => void handleRunAiJudge()}
              className="shrink-0 rounded-xl border-2 border-slate-900 bg-violet-200 px-4 py-2.5 text-xs font-bold text-slate-900 shadow-[2px_2px_0px_#111827] transition hover:bg-violet-100 disabled:opacity-50"
            >
              {aiStatus === 'RUNNING' ? 'Evaluating...' : 'Run AI Judge'}
            </button>
          )}
        </div>

        {aiStatus === 'UNAVAILABLE' && results?.aiJudge.error && (
          <div className="mt-5 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            {results.aiJudge.error}
          </div>
        )}

        {(results?.aiJudge.playerA || results?.aiJudge.playerB) && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {[
              {
                label: 'PLAYER A',
                badgeClass: 'bg-violet-100 text-violet-900 border-violet-300',
                barClass: 'bg-violet-600',
                name: results.playerA?.username,
                ai: results.aiJudge.playerA,
              },
              {
                label: 'PLAYER B',
                badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
                barClass: 'bg-[#FF6B4A]',
                name: results.playerB?.username,
                ai: results.aiJudge.playerB,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 dark:border-slate-700 dark:bg-[#26242E]"
              >
                {/* Card Header + Prominent Overall Score */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${item.badgeClass}`}
                    >
                      {item.label}
                    </span>
                    <h4 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                      {item.name ?? 'Competitor'}
                    </h4>
                  </div>

                  <div className="rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2 text-right shadow-[2px_2px_0px_#111827] dark:border-slate-600 dark:bg-[#141318]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Overall
                    </div>
                    <div className="font-mono text-xl font-extrabold text-slate-900 dark:text-white">
                      {item.ai ? `${item.ai.overallScore} / 100` : '—'}
                    </div>
                  </div>
                </div>

                {item.ai ? (
                  <>
                    {/* Overall Progress */}
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full ${item.barClass}`}
                        style={{ width: `${Math.min(100, Math.max(0, item.ai.overallScore))}%` }}
                      />
                    </div>

                    {/* 3 Breakdown Metrics */}
                    <div className="space-y-3 pt-1">
                      <ScoreBar
                        label="Similarity"
                        value={item.ai.similarityScore}
                        barColor="bg-violet-600"
                      />
                      <ScoreBar
                        label="Completeness"
                        value={item.ai.completenessScore}
                        barColor="bg-lime-500"
                      />
                      <ScoreBar
                        label="Creativity"
                        value={item.ai.creativityScore}
                        barColor="bg-amber-400"
                      />
                    </div>

                    {/* Separated AI Feedback Box */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-[#1E1D24]">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        AI Judge Commentary
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {item.ai.explanation}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Not evaluated yet.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
