import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';
import { config } from '../config.js';
import { currentUser, requireAuth } from '../lib/auth.js';
import { dbError, httpError } from '../lib/errors.js';
import { detectImageType, IMAGE_EXTENSIONS } from '../lib/images.js';
import { admin, anonClient, asUser } from '../lib/supabase.js';

const email = z.string().trim().toLowerCase().email();
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long');

const registerBody = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password,
});
const loginBody = z.object({ email, password: z.string().min(1) });
const forgotBody = z.object({ email });
const refreshBody = z.object({ refreshToken: z.string().min(1) });

const PROFILE_COLUMNS = 'id, name, role, weekly_target_hours, avatar_path';
const AVATAR_BUCKET = 'avatars';
const AVATAR_URL_SECONDS = 3600;
const ALLOWED_IMAGE_TYPES: readonly string[] = Object.keys(IMAGE_EXTENSIONS);

/** Signed avatar URL, or null when there is no avatar or it cannot be signed. */
async function avatarUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await admin.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, AVATAR_URL_SECONDS);
  return error || !data ? null : data.signedUrl;
}

/** Reads the profile as the user, so row level security applies. */
async function loadProfile(token: string, userId: string, email?: string) {
  const { data, error } = await asUser(token)
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .single();
  if (error || !data) throw httpError(404, 'Profile not found');
  return { ...data, email, avatar_url: await avatarUrl(data.avatar_path) };
}

/** Reads the single 'file' field, mapping multipart errors to our messages. */
async function readUpload(req: FastifyRequest): Promise<{ mimetype: string; buffer: Buffer }> {
  try {
    const file = await req.file();
    if (!file || file.fieldname !== 'file') throw httpError(400, 'No file uploaded');
    return { mimetype: file.mimetype, buffer: await file.toBuffer() };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'FST_REQ_FILE_TOO_LARGE') throw httpError(413, 'File too large');
    if (code === 'FST_INVALID_MULTIPART_CONTENT_TYPE') throw httpError(400, 'No file uploaded');
    throw err;
  }
}

const toSession = (s: Session) => ({
  accessToken: s.access_token,
  refreshToken: s.refresh_token,
  expiresAt: s.expires_at ?? null,
});

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/register', async (req, reply) => {
    const { name, email, password } = registerBody.parse(req.body);
    const { data, error } = await anonClient().auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) {
      if (error.code === 'user_already_exists') {
        throw httpError(409, 'An account with this email already exists');
      }
      throw httpError(400, error.message);
    }
    if (!data.user) throw httpError(500, 'Registration failed');
    if (!data.session) {
      return reply
        .status(201)
        .send({ user: { id: data.user.id, email, name }, session: null });
    }
    const user = await loadProfile(data.session.access_token, data.user.id, email);
    return reply.status(201).send({ user, session: toSession(data.session) });
  });

  app.post('/login', async (req) => {
    const { email, password } = loginBody.parse(req.body);
    const { data, error } = await anonClient().auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.session) {
      throw httpError(401, 'Invalid email or password');
    }
    const user = await loadProfile(
      data.session.access_token,
      data.user.id,
      data.user.email,
    );
    return { user, session: toSession(data.session) };
  });

  app.post('/refresh', async (req) => {
    const { refreshToken } = refreshBody.parse(req.body);
    const { data, error } = await anonClient().auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error || !data.session) {
      throw httpError(401, 'Session expired, please log in again');
    }
    return { session: toSession(data.session) };
  });

  app.post('/forgot-password', async (req) => {
    const { email } = forgotBody.parse(req.body);
    const { error } = await anonClient().auth.resetPasswordForEmail(email, {
      redirectTo: config.PASSWORD_RESET_URL,
    });
    if (error?.code === 'over_email_send_rate_limit') {
      throw httpError(429, 'Too many requests, try again later');
    }
    if (error) req.log.warn({ code: error.code }, 'password reset email failed');
    // Same answer whether or not the account exists, so emails cannot be guessed.
    return {
      message: 'If an account exists for this email, a reset link has been sent.',
    };
  });

  app.get('/me', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    return loadProfile(user.token, user.id, user.email);
  });

  app.post('/me/avatar', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const { mimetype, buffer } = await readUpload(req);
    if (!ALLOWED_IMAGE_TYPES.includes(mimetype)) {
      throw httpError(400, 'Only JPEG, PNG or WEBP images are allowed');
    }
    const realType = detectImageType(buffer);
    if (!realType || realType !== mimetype) {
      throw httpError(400, 'File content does not match its type');
    }

    const { data: current, error: loadError } = await asUser(user.token)
      .from('profiles')
      .select('avatar_path')
      .eq('id', user.id)
      .maybeSingle();
    if (loadError) dbError(loadError);
    if (!current) throw httpError(404, 'Profile not found');

    const path = `${user.id}/avatar-${Date.now()}.${IMAGE_EXTENSIONS[realType]}`;
    const bucket = admin.storage.from(AVATAR_BUCKET);
    const { error: uploadError } = await bucket.upload(path, buffer, {
      contentType: realType,
      upsert: false,
    });
    if (uploadError) {
      req.log.error({ err: uploadError }, 'avatar upload failed');
      throw httpError(500, 'Could not save the avatar');
    }

    const { data: profile, error: updateError } = await admin
      .from('profiles')
      .update({ avatar_path: path })
      .eq('id', user.id)
      .select(PROFILE_COLUMNS)
      .single();
    if (updateError || !profile) {
      await bucket.remove([path]);
      if (updateError) dbError(updateError);
      throw httpError(404, 'Profile not found');
    }

    if (current.avatar_path && current.avatar_path !== path) {
      await bucket.remove([current.avatar_path]).catch(() => undefined);
    }

    return { ...profile, email: user.email, avatar_url: await avatarUrl(path) };
  });
};
