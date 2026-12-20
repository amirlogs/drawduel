import type { ReactNode } from 'react';
import type { UserRole } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
  onUnauthenticated: () => void;
}

export function ProtectedRoute({ children, requiredRole, onUnauthenticated }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center">
          <h1 className="text-xl font-semibold text-white">Authentication Required</h1>
          <p className="mt-2 text-sm text-slate-400">
            Please sign in to access this DrawDuel page.
          </p>
          <button
            type="button"
            onClick={onUnauthenticated}
            className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            Go to Sign In
          </button>
        </div>
      </main>
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="rounded-2xl border border-rose-500/30 bg-slate-900/80 p-8 text-center">
          <h1 className="text-xl font-semibold text-white">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-400">
            This route requires <span className="font-medium text-violet-300">{requiredRole}</span>{' '}
            permissions.
          </p>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
