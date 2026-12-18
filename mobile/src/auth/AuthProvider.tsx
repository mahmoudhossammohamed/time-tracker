import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, refreshSession, setAuthHandlers } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { deleteItem, getItem, setItem } from '@/lib/storage';
import type { AuthResponse, MessageResponse, Session, User } from '@/types/api';

// Tokens and user are stored under separate keys to stay below SecureStore's per-value size limit.
const SESSION_KEY = 'tt.session';
const USER_KEY = 'tt.user';

/** Refresh the access token this long before it expires. */
const REFRESH_LEAD_MS = 60_000;

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

export interface RegisterResult {
  /** True when the account was created but the email must be confirmed before logging in. */
  needsConfirmation: boolean;
}

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<RegisterResult>;
  forgotPassword: (email: string) => Promise<string>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function persist(user: User, session: Session) {
  await Promise.all([
    setItem(SESSION_KEY, JSON.stringify(session)),
    setItem(USER_KEY, JSON.stringify(user)),
  ]);
}

async function clearStored() {
  await Promise.all([deleteItem(SESSION_KEY), deleteItem(USER_KEY)]);
}

async function loadStored(): Promise<{ user: User; session: Session } | null> {
  try {
    const [rawSession, rawUser] = await Promise.all([getItem(SESSION_KEY), getItem(USER_KEY)]);
    if (!rawSession || !rawUser) return null;
    const session = JSON.parse(rawSession) as Session;
    const user = JSON.parse(rawUser) as User;
    if (!session.accessToken || !session.refreshToken || !user.id) return null;
    return { user, session };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  // The api module reads the session synchronously, so keep a ref in step with state.
  const sessionRef = useRef<Session | null>(null);
  const userRef = useRef<User | null>(null);

  const signIn = useCallback(async (nextUser: User, nextSession: Session) => {
    await persist(nextUser, nextSession);
    sessionRef.current = nextSession;
    userRef.current = nextUser;
    setUser(nextUser);
    setSession(nextSession);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    sessionRef.current = null;
    userRef.current = null;
    setUser(null);
    setSession(null);
    setStatus('signedOut');
    queryClient.clear();
    await clearStored();
  }, []);

  useEffect(() => {
    setAuthHandlers({
      getSession: () => sessionRef.current,
      onSessionRefreshed: async (next) => {
        sessionRef.current = next;
        setSession(next);
        if (userRef.current) await persist(userRef.current, next);
      },
      onSessionExpired: () => {
        void signOut();
      },
    });
    return () => setAuthHandlers(null);
  }, [signOut]);

  // Restore the stored session on start. An expired one is refreshed before the app opens.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadStored();
      if (cancelled) return;
      if (!stored) {
        setStatus('signedOut');
        return;
      }
      sessionRef.current = stored.session;
      userRef.current = stored.user;
      const expired =
        stored.session.expiresAt !== null && Date.now() >= stored.session.expiresAt * 1000;
      if (expired) {
        try {
          if (!(await refreshSession())) return; // onSessionExpired already signed out
        } catch {
          // Offline: keep the stored session; requests retry the refresh later.
        }
      }
      if (cancelled) return;
      setUser(stored.user);
      setSession(sessionRef.current);
      setStatus('signedIn');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh shortly before expiry; refreshSession signs out if the server rejects it.
  const expiresAt = session?.expiresAt ?? null;
  useEffect(() => {
    if (status !== 'signedIn' || expiresAt === null) return;
    const delay = Math.max(0, expiresAt * 1000 - Date.now() - REFRESH_LEAD_MS);
    const timer = setTimeout(() => {
      refreshSession().catch(() => undefined);
    }, delay);
    return () => clearTimeout(timer);
  }, [status, expiresAt]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<AuthResponse>(
        'POST',
        '/auth/login',
        { email: email.trim(), password },
        { auth: false },
      );
      if (!res.session) throw new Error('Login failed, please try again');
      await signIn(res.user, res.session);
    },
    [signIn],
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<RegisterResult> => {
      const res = await api<AuthResponse>(
        'POST',
        '/auth/register',
        { name: name.trim(), email: email.trim(), password },
        { auth: false },
      );
      if (!res.session) return { needsConfirmation: true };
      await signIn(res.user, res.session);
      return { needsConfirmation: false };
    },
    [signIn],
  );

  const forgotPassword = useCallback(async (email: string) => {
    const res = await api<MessageResponse>(
      'POST',
      '/auth/forgot-password',
      { email: email.trim() },
      { auth: false },
    );
    return res.message;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, session, login, register, forgotPassword, logout: signOut }),
    [status, user, session, login, register, forgotPassword, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
