import type { FastifyPluginAsync } from 'fastify';
import { currentUser, requireAdmin } from '../lib/auth.js';
import { dbError } from '../lib/errors.js';
import { asUser } from '../lib/supabase.js';

export const employeeRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const { data, error } = await asUser(user.token)
      .from('profiles')
      .select('id, name, role, weekly_target_hours')
      .order('name', { ascending: true });
    if (error) dbError(error);
    return data ?? [];
  });
};
