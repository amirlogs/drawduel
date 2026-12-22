import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { GuestPlayInput, PublicUser, RoomState } from '@drawduel/shared';
import { authApi } from '../lib/api';

interface AuthContextValue {
  user: PublicUser | null;
  isLoading: boolean;
  googleLogin: (credential: string) => Promise<PublicUser>;
  guestPlay: (input: GuestPlayInput) => Promise<{ user: PublicUser; room: RoomState | null }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.getMe();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const googleLogin = useCallback(async (credential: string) => {
    const data = await authApi.googleLogin(credential);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const guestPlay = useCallback(async (input: GuestPlayInput) => {
    const data = await authApi.guestPlay(input);
    setUser(data.user);
    return data;
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, googleLogin, guestPlay, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
