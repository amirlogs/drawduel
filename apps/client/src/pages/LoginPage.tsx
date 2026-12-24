import { useCallback, useState } from 'react';
import { FloatingDoodles } from '../components/DoodleArt';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface LoginPageProps {
  onSuccess: () => void;
  onBackHome?: () => void;
}

export function LoginPage({ onSuccess, onBackHome }: LoginPageProps) {
  const { googleLogin } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCredential = useCallback(
    async (credential: string) => {
      setError(null);
      setSubmitting(true);
      try {
        await googleLogin(credential);
        onSuccess();
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Unable to reach server. Please try again.');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [googleLogin, onSuccess],
  );

  const handleGoogleError = useCallback((message: string) => {
    setError(message);
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900 dark:bg-[#141318] dark:text-slate-100">
      <FloatingDoodles />

      <div className="fixed right-4 top-4 z-20">
        <ThemeToggleButton />
      </div>

      <main className="relative z-10 w-full max-w-md rounded-3xl border-2 border-slate-900 bg-white p-8 shadow-[6px_6px_0px_#111827] dark:border-slate-600 dark:bg-[#1E1D24] dark:shadow-[6px_6px_0px_#000000]">
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white p-1 shadow-[3px_3px_0px_#8b5cf6] dark:border-slate-600">
              <img src="/logo.png" alt="QelemPlay logo" className="h-full w-full object-contain" />
            </div>
            <span className="rounded-full border border-slate-900 bg-amber-300 px-3 py-0.5 text-xs font-bold text-slate-900">
              QelemPlay
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to QelemPlay
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Sign in with Google to create and host doodle competitions.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 dark:border-slate-700 dark:bg-[#26242E]">
          {submitting ? (
            <div className="py-3 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">
              Verifying Google account &amp; starting session...
            </div>
          ) : (
            <GoogleSignInButton
              disabled={submitting}
              onCredential={handleCredential}
              onError={handleGoogleError}
            />
          )}
        </div>

        {onBackHome && (
          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={onBackHome}
              className="font-semibold text-violet-700 hover:underline dark:text-violet-300"
            >
              ← Back to Home
            </button>
          </p>
        )}
      </main>
    </div>
  );
}
