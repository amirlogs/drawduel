import { useState, type FormEvent } from 'react';
import { RegisterSchema } from '@drawduel/shared';
import { DoodleMascot, FloatingDoodles } from '../components/DoodleArt';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface RegisterPageProps {
  onNavigateLogin: () => void;
  onSuccess: () => void;
}

export function RegisterPage({ onNavigateLogin, onSuccess }: RegisterPageProps) {
  const { register } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = RegisterSchema.safeParse({
      username,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setError(firstIssue?.message ?? 'Invalid registration input');
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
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
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 text-slate-900">
      <FloatingDoodles />

      <main className="relative z-10 w-full max-w-md rounded-3xl border-2 border-slate-900 bg-white p-8 shadow-[6px_6px_0px_#111827]">
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-white shadow-[2px_2px_0px_#8b5cf6]">
              <DoodleMascot className="h-7 w-7" />
            </div>
            <span className="rounded-full border border-slate-900 bg-violet-200 px-3 py-0.5 text-xs font-bold text-slate-900">
              DrawDuel
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Create account</h1>
          <p className="mt-1 text-sm text-slate-600">Register as a DrawDuel competitor.</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-username" className="block text-sm font-semibold text-slate-800">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              placeholder="sketch_master"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-800">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              placeholder="player@drawduel.local"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-semibold text-slate-800">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              placeholder="At least 8 characters"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-sm font-semibold text-slate-800">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              placeholder="Repeat password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl border-2 border-slate-900 bg-[#FF6B4A] px-4 py-2.5 text-sm font-bold text-slate-950 shadow-[3px_3px_0px_#111827] transition hover:bg-[#f65a38] disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onNavigateLogin}
            className="font-semibold text-violet-700 hover:underline"
          >
            Sign in
          </button>
        </p>
      </main>
    </div>
  );
}
