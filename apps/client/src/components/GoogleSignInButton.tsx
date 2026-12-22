import { useEffect, useRef, useState } from 'react';
import { clientEnv } from '../config/env';

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      width?: number;
    },
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  disabled?: boolean;
  onCredential: (credential: string) => Promise<void> | void;
  onError: (message: string) => void;
}

export function GoogleSignInButton({ disabled, onCredential, onError }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scriptState, setScriptState] = useState<'loading' | 'ready' | 'error'>(() =>
    window.google?.accounts?.id ? 'ready' : 'loading',
  );

  useEffect(() => {
    if (!clientEnv.googleClientId) {
      setScriptState('error');
      onError('Google Client ID is not configured (VITE_GOOGLE_CLIENT_ID).');
      return;
    }

    if (window.google?.accounts?.id) {
      setScriptState('ready');
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );

    const handleLoad = () => {
      if (window.google?.accounts?.id) {
        setScriptState('ready');
      } else {
        setScriptState('error');
        onError('Google Sign-In failed to initialize.');
      }
    };

    const handleErr = () => {
      setScriptState('error');
      onError('Unable to load Google Sign-In script. Check network access.');
    };

    if (existing) {
      existing.addEventListener('load', handleLoad);
      existing.addEventListener('error', handleErr);
      return () => {
        existing.removeEventListener('load', handleLoad);
        existing.removeEventListener('error', handleErr);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleErr);
    document.head.appendChild(script);

    return () => {
      script.removeEventListener('load', handleLoad);
      script.removeEventListener('error', handleErr);
    };
  }, [onError]);

  useEffect(() => {
    if (scriptState !== 'ready' || !containerRef.current || !window.google?.accounts?.id) {
      return;
    }

    containerRef.current.innerHTML = '';
    window.google.accounts.id.initialize({
      client_id: clientEnv.googleClientId,
      callback: (response) => {
        if (!response.credential) {
          onError('Google did not return an ID token.');
          return;
        }
        void onCredential(response.credential);
      },
    });

    window.google.accounts.id.renderButton(containerRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      width: 320,
    });
  }, [scriptState, onCredential, onError]);

  return (
    <div className="flex flex-col items-center gap-3">
      {scriptState === 'loading' && (
        <div className="w-full rounded-xl border-2 border-slate-900 bg-[#FAF7F2] px-4 py-3 text-center text-sm font-medium text-slate-600 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-300">
          Loading Google Sign-In...
        </div>
      )}
      <div
        ref={containerRef}
        className={`flex min-h-[44px] w-full justify-center ${
          disabled ? 'pointer-events-none opacity-50' : ''
        }`}
      />
    </div>
  );
}
