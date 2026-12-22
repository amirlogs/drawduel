import type { ReactNode } from 'react';
import type { UserRole } from '@drawduel/shared';
import { useAuth } from '../context/AuthContext';
import { FloatingDoodles } from './DoodleArt';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
  onUnauthenticated: () => void;
}

export function ProtectedRoute({ children, requiredRole, onUnauthenticated }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm font-medium text-slate-600 dark:bg-[#141318] dark:text-slate-300">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-6 py-12 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
        <FloatingDoodles />
        <main className="relative z-10 w-full max-w-md rounded-3xl border-2 border-slate-900 bg-white p-8 text-center shadow-[6px_6px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Authentication Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Please sign in with Google to access DrawDuel.
          </p>
          <button
            type="button"
            onClick={onUnauthenticated}
            className="mt-6 w-full rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2.5 text-sm font-bold text-slate-950 shadow-[3px_3px_0px_#111827] transition hover:bg-[#f65a38]"
          >
            Go to Sign In
          </button>
        </main>
      </div>
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-6 py-12 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
        <FloatingDoodles />
        <main className="relative z-10 w-full max-w-md rounded-3xl border-2 border-rose-600 bg-white p-8 text-center shadow-[6px_6px_0px_#111827] dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            This route requires{' '}
            <span className="font-semibold text-violet-700 dark:text-violet-300">
              {requiredRole}
            </span>{' '}
            permissions.
          </p>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
