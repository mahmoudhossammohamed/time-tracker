import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';
import { authStore } from '../lib/session';
import type { LoginResponse, User } from '../lib/types';
import { ADMIN_ONLY_MESSAGE, AuthContext, type AuthContextValue } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const stored = useSyncExternalStore(authStore.subscribe, authStore.get);
  // A stored session is checked against /auth/me before the app renders.
  const [restoring, setRestoring] = useState(() => authStore.get() !== null);

  useEffect(() => {
    if (!authStore.get()) return;
    let active = true;
    api<User>('/auth/me')
      .then((user) => {
        if (user.role === 'admin') authStore.updateUser(user);
        else authStore.clear();
      })
      .catch(() => {
        // A rejected session is already cleared by the API client; keep it on other errors.
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!stored) queryClient.clear();
  }, [stored, queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    if (data.user.role !== 'admin') {
      throw new ApiError(403, 'Forbidden', ADMIN_ONLY_MESSAGE);
    }
    authStore.set({ session: data.session, user: data.user });
  }, []);

  const logout = useCallback(() => authStore.clear(), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: stored?.user ?? null,
      status: restoring ? 'loading' : stored ? 'authenticated' : 'unauthenticated',
      login,
      logout,
    }),
    [stored, restoring, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
