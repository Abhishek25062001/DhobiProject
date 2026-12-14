import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, ApiError, setUnauthorizedHandler } from '@/lib/api';
import { clearSession, getToken, readSavedUser, saveSession, saveUser } from '@/lib/session';
import type { User } from '@/lib/types';

type Registration = { name: string; email: string; phone: string; password: string };
type AuthState = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  register: (details: Registration) => Promise<void>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [user, setUser] = useState<User | null>(null);

  const signOut = useCallback(async () => {
    await clearSession();
    setUser(null);
    setStatus('signedOut');
    queryClient.removeQueries({ queryKey: ['my-orders'] });
    queryClient.removeQueries({ queryKey: ['order'] });
    queryClient.removeQueries({ queryKey: ['notifications'] });
    queryClient.removeQueries({ queryKey: ['profile'] });
    queryClient.removeQueries({ queryKey: ['rider-tasks'] });
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut());
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const refreshUser = useCallback(async () => {
    const fresh = (await api<{ user: User }>('/auth/me')).user;
    setUser(fresh);
    setStatus('signedIn');
    await saveUser(fresh);
  }, []);

  // Restore the saved session, then confirm it with the API. Offline starts keep the saved user.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      const saved = await readSavedUser<User>();
      if (saved && !cancelled) {
        setUser(saved);
        setStatus('signedIn');
      }
      try {
        await refreshUser();
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) return; // handled by signOut above
        if (!saved) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const startSession = useCallback(async (result: { token: string; user: User }) => {
    // Customers and riders each get their own side of the app. Admin work stays on the website.
    if (result.user.role === 'admin') throw new Error('Admins sign in on the IndoDhobi website.');
    await saveSession(result.token, result.user);
    setUser(result.user);
    setStatus('signedIn');
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string) =>
      startSession(await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } })),
    [startSession],
  );

  const register = useCallback(
    async (details: Registration) =>
      startSession(await api<{ token: string; user: User }>('/auth/register', { method: 'POST', body: details })),
    [startSession],
  );

  const value = useMemo(
    () => ({ status, user, signInWithPassword, register, refreshUser, signOut }),
    [status, user, signInWithPassword, register, refreshUser, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
