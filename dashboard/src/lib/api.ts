import { authStore } from './session';
import type { RefreshResponse } from './types';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly error: string;

  constructor(status: number, error: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Send the Bearer token and refresh it on 401. Defaults to true. */
  auth?: boolean;
  signal?: AbortSignal;
}

interface ErrorBody {
  statusCode?: number;
  error?: string;
  message?: string;
}

const networkError = () =>
  new ApiError(0, 'Network Error', 'Cannot reach the server. Check your connection and try again.');

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function send(path: string, options: RequestOptions, token: string | null) {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: string | undefined;
  // The API answers 415 to a POST or PATCH without a JSON body.
  if (method === 'POST' || method === 'PATCH' || options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body ?? {});
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    return await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw networkError();
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  let data: ErrorBody | null;
  try {
    data = (await res.json()) as ErrorBody;
  } catch {
    data = null;
  }
  return new ApiError(
    data?.statusCode ?? res.status,
    data?.error ?? (res.statusText || 'Error'),
    data?.message ?? `Request failed with status ${res.status}`,
  );
}

type RefreshResult = 'ok' | 'rejected' | 'network';
let refreshing: Promise<RefreshResult> | null = null;

/** Refreshes the session once, sharing the request between concurrent callers. */
function refreshSession(): Promise<RefreshResult> {
  refreshing ??= (async (): Promise<RefreshResult> => {
    const refreshToken = authStore.get()?.session.refreshToken;
    if (!refreshToken) return 'rejected';
    try {
      const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken } }, null);
      if (!res.ok) return 'rejected';
      const data = (await res.json()) as RefreshResponse;
      authStore.updateSession(data.session);
      return 'ok';
    } catch {
      return 'network';
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth ?? true;
  const token = useAuth ? (authStore.get()?.session.accessToken ?? null) : null;
  let res = await send(path, options, token);

  if (res.status === 401 && useAuth && token) {
    const latest = authStore.get()?.session.accessToken;
    // Another request may already have refreshed the token.
    if (latest && latest !== token) {
      res = await send(path, options, latest);
    } else {
      const result = await refreshSession();
      if (result === 'network') throw networkError();
      const fresh = authStore.get()?.session.accessToken;
      if (result === 'rejected' || !fresh) {
        const error = await toApiError(res);
        authStore.clear();
        throw error;
      }
      res = await send(path, options, fresh);
    }
    if (res.status === 401) {
      const error = await toApiError(res);
      authStore.clear();
      throw error;
    }
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
