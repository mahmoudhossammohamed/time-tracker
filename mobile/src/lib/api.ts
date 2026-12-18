import { Platform } from 'react-native';
import type { RefreshResponse, Session } from '@/types/api';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly error?: string;

  constructor(statusCode: number, message: string, error?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

const GENERIC_ERROR = 'Something went wrong. Please try again.';
const SERVER_ERROR = 'The server had a problem. Please try again in a moment.';

/**
 * A message that is safe to show to the user. Server errors (5xx) and unexpected runtime
 * errors (TypeError and similar) are replaced by a generic text.
 */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.statusCode >= 500) return SERVER_ERROR;
    return e.message || GENERIC_ERROR;
  }
  if (e instanceof Error && e.name === 'Error' && e.message) return e.message;
  return GENERIC_ERROR;
}

/** Hooks the AuthProvider registers so this module can read and update the session. */
interface AuthHandlers {
  getSession: () => Session | null;
  onSessionRefreshed: (session: Session) => void | Promise<void>;
  onSessionExpired: () => void;
}

let handlers: AuthHandlers | null = null;

export function setAuthHandlers(next: AuthHandlers | null) {
  handlers = next;
}

const EXPIRY_MARGIN_MS = 30_000;
const NETWORK_ERROR = 'Could not reach the server. Check your connection and try again.';

type BodyFactory = () => Promise<{ body?: BodyInit; contentType?: string }>;

interface RequestOptions {
  /** Defaults to true. Set to false for login, register and similar public routes. */
  auth?: boolean;
}

async function send(
  method: HttpMethod,
  path: string,
  makeBody: BodyFactory,
  token: string | null,
): Promise<Response> {
  const { body, contentType } = await makeBody();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (contentType) headers['Content-Type'] = contentType;
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(`${API_URL}${path}`, { method, headers, body });
  } catch {
    throw new ApiError(0, NETWORK_ERROR, 'Network Error');
  }
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = undefined;
    }
  }
  if (!res.ok) {
    const err = (data ?? {}) as { statusCode?: number; error?: string; message?: string };
    throw new ApiError(
      err.statusCode ?? res.status,
      err.message || res.statusText || `Request failed (${res.status})`,
      err.error,
    );
  }
  return data as T;
}

let refreshing: Promise<boolean> | null = null;

/**
 * Exchanges the stored refresh token for a new session. Shared between concurrent callers.
 * Resolves false and signals logout when the server rejects the refresh token.
 * Network failures are rethrown so an offline phone does not log the user out.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const current = handlers?.getSession();
    if (!current?.refreshToken) {
      handlers?.onSessionExpired();
      return false;
    }
    try {
      const res = await send(
        'POST',
        '/auth/refresh',
        jsonBody({ refreshToken: current.refreshToken }),
        null,
      );
      const { session } = await parse<RefreshResponse>(res);
      await handlers?.onSessionRefreshed(session);
      return true;
    } catch (e) {
      if (isApiError(e) && e.statusCode >= 400 && e.statusCode < 500) {
        handlers?.onSessionExpired();
        return false;
      }
      throw e;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function isExpired(session: Session | null | undefined): boolean {
  if (!session?.expiresAt) return false;
  return Date.now() >= session.expiresAt * 1000 - EXPIRY_MARGIN_MS;
}

async function request<T>(
  method: HttpMethod,
  path: string,
  makeBody: BodyFactory,
  { auth = true }: RequestOptions = {},
): Promise<T> {
  if (!auth) return parse<T>(await send(method, path, makeBody, null));

  if (isExpired(handlers?.getSession()) && !(await refreshSession())) {
    throw new ApiError(401, 'Session expired, please log in again', 'Unauthorized');
  }

  let res = await send(method, path, makeBody, handlers?.getSession()?.accessToken ?? null);
  if (res.status === 401) {
    if (!(await refreshSession())) {
      throw new ApiError(401, 'Session expired, please log in again', 'Unauthorized');
    }
    res = await send(method, path, makeBody, handlers?.getSession()?.accessToken ?? null);
  }
  return parse<T>(res);
}

function jsonBody(body: unknown): BodyFactory {
  return async () => ({
    body: JSON.stringify(body ?? {}),
    contentType: 'application/json',
  });
}

const noBody: BodyFactory = async () => ({});

/**
 * JSON request. POST and PATCH always send Content-Type: application/json and a JSON body
 * ({} when none is given), because the server answers 415 otherwise.
 */
export function api<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  const needsBody = method === 'POST' || method === 'PATCH' || body !== undefined;
  return request<T>(method, path, needsBody ? jsonBody(body) : noBody, options);
}

export interface UploadFile {
  uri: string;
  name: string;
  /** MIME type, for example image/jpeg. */
  type: string;
}

/** multipart/form-data upload with a single file field (the avatar endpoint expects 'file'). */
export function apiUpload<T>(
  path: string,
  file: UploadFile,
  field = 'file',
  method: HttpMethod = 'POST',
): Promise<T> {
  return request<T>(method, path, async () => {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const blob = await (await fetch(file.uri)).blob();
      form.append(field, blob, file.name);
    } else {
      // React Native's FormData accepts a { uri, name, type } descriptor for files.
      form.append(field, file as unknown as Blob);
    }
    // No Content-Type: fetch adds it with the multipart boundary.
    return { body: form };
  });
}
