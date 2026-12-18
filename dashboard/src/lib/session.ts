import type { AuthSession, User } from './types';

export interface StoredAuth {
  session: AuthSession;
  user: User;
}

const STORAGE_KEY = 'tt-admin-auth';

function isStoredAuth(value: unknown): value is StoredAuth {
  if (typeof value !== 'object' || value === null) return false;
  const { session, user } = value as Partial<StoredAuth>;
  return (
    typeof session?.accessToken === 'string' &&
    typeof session.refreshToken === 'string' &&
    typeof user?.id === 'string' &&
    user.role === 'admin'
  );
}

function read(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isStoredAuth(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function write(value: StoredAuth | null) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode, quota); the in-memory copy still works.
  }
}

let current: StoredAuth | null = read();
const listeners = new Set<() => void>();

function set(next: StoredAuth | null) {
  current = next;
  write(next);
  listeners.forEach((listener) => listener());
}

/** Small external store shared by the API client and the AuthProvider. */
export const authStore = {
  get: (): StoredAuth | null => current,
  set,
  clear: () => set(null),
  updateSession(session: AuthSession) {
    if (current) set({ ...current, session });
  },
  updateUser(user: User) {
    if (current) set({ ...current, user });
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
