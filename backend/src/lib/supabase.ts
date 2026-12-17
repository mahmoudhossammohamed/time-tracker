import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Full access, bypasses RLS. Use only after our own permission checks. */
export const admin = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_SECRET_KEY,
  options,
);

/** A fresh client per auth call, so one user's session never leaks into another request. */
export const anonClient = () =>
  createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, options);

/** Acts as the logged-in user, so RLS applies to every query. */
export const asUser = (token: string) =>
  createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    ...options,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });