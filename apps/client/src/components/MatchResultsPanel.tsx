import { useCallback, useEffect, useState } from 'react';
import type { MatchResultsSummary, RoomState, VoteType } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { ApiError, roomApi } from '../lib/api';
import { DrawingCanvas } from './DrawingCanvas';

interface MatchResultsPanelProps {
  room: RoomState;
  onBackToLobby: () => void;
}

export function MatchResultsPanel({ room, onBackToLobby }: MatchResultsPanelProps) {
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
  }, [loadResults, room.votingStatus]);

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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#121521] p-5">
        <div>
          <span className="inline-block rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
            Match Completed · Voting {results?.votingStatus ?? room.votingStatus}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-white">{winnerLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isHost && room.votingStatus === 'CLOSED' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleVoting(true)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              Open Voting
            </button>
          )}
          {isHost && room.votingStatus === 'OPEN' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleVoting(false)}
              className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
            >
              Close Voting
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLobby}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Back to Lobby
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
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
                className="rounded-xl border border-slate-800 bg-[#121521] p-5 text-sm text-slate-400"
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
              className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#121521] p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-indigo-400">{slotLabel}</span>
                  <h3 className="text-lg font-semibold text-white">{player.username}</h3>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">Final Score</div>
                  <div className="font-mono text-xl font-bold text-white">{player.score}</div>
                </div>
              </div>

              <div className="aspect-[4/3] overflow-hidden rounded-xl border border-slate-800 bg-white">
                <DrawingCanvas strokes={player.strokes} interactive={false} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <span className="text-emerald-400">▲ {player.upvotes} Upvotes</span>
                  <span className="text-rose-400">▼ {player.downvotes} Downvotes</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => void handleVote(player.userId, 'UPVOTE')}
                    className="rounded-lg border border-emerald-700/60 bg-emerald-950/60 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-40"
                  >
                    ▲ Upvote
                  </button>
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => void handleVote(player.userId, 'DOWNVOTE')}
                    className="rounded-lg border border-rose-700/60 bg-rose-950/60 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/70 disabled:opacity-40"
                  >
                    ▼ Downvote
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Future Phase Placeholder for AI Vision-Model Judging */}
      <div className="rounded-xl border border-dashed border-slate-800 bg-[#121521]/60 p-4 text-xs text-slate-400">
        <span className="font-semibold text-slate-300">AI Judge Panel (Planned): </span>
        {results?.aiJudge.note ??
          'Local AI vision-model judging will be integrated in a future phase.'}
      </div>
    </div>
  );
}
