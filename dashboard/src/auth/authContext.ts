import { createContext } from 'react';
import type { User } from '../lib/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const ADMIN_ONLY_MESSAGE = 'This dashboard is for administrators only';
