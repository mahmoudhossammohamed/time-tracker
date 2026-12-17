import type { FastifyRequest } from 'fastify';
import { admin } from './supabase.js';
import { httpError } from './errors.js';

export type Role = 'employee' | 'admin';

export interface AuthUser {
  id: string;
  email: string | undefined;
  role: Role;
  token: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

/** Reads the role claim from a token that Supabase has already verified. */
function readRole(token: string): Role {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    );
    return payload.user_role === 'admin' ? 'admin' : 'employee';
  } catch {
    return 'employee';
  }
}

export async function requireAuth(req: FastifyRequest) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) throw httpError(401, 'Please log in');

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    throw httpError(401, 'Session expired, please log in again');
  }
  req.user = {
    id: data.user.id,
    email: data.user.email,
    role: readRole(token),
    token,
  };
}

export async function requireAdmin(req: FastifyRequest) {
  await requireAuth(req);
  if (req.user?.role !== 'admin') throw httpError(403, 'Admins only');
}

export function currentUser(req: FastifyRequest): AuthUser {
  if (!req.user) throw httpError(401, 'Please log in');
  return req.user;
}
