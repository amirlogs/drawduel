import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) {
    return null;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <span className="inline-block rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Phase 1 — Authenticated Session
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
              Welcome, {user.username}
            </h1>
            <p className="mt-1 text-sm text-slate-400">{user.email}</p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Account Role
            </h2>
            <p className="mt-2 text-lg font-semibold text-violet-300">{user.role}</p>
            <p className="mt-1 text-sm text-slate-400">
              {user.role === 'HOST'
                ? 'Authorized for host match control endpoints.'
                : 'Authorized for player competition endpoints.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Next Phase
            </h2>
            <p className="mt-2 text-lg font-semibold text-white">Awaiting Phase 2</p>
            <p className="mt-1 text-sm text-slate-400">
              Match rooms and real-time drawing interfaces will be added in Phase 2.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
