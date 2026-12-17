import type { FastifyPluginAsync } from 'fastify';
import { currentUser, requireAuth } from '../lib/auth.js';
import { dbError, httpError } from '../lib/errors.js';
import { idParams } from '../lib/schemas.js';
import { admin } from '../lib/supabase.js';

export const breakRoutes: FastifyPluginAsync = async (app) => {
  app.patch('/:id/end', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const { id } = idParams.parse(req.params);

    const { data: existing, error: loadError } = await admin
      .from('breaks')
      .select('*, entry:time_entries!inner(user_id)')
      .eq('id', id)
      .maybeSingle();
    if (loadError) dbError(loadError);
    const found = existing as { end_at: string | null; entry: { user_id: string } } | null;
    if (!found || found.entry.user_id !== user.id) throw httpError(404, 'Break not found');
    if (found.end_at !== null) throw httpError(409, 'Break already ended');

    const { data, error } = await admin
      .from('breaks')
      .update({ end_at: new Date().toISOString() })
      .eq('id', id)
      .is('end_at', null)
      .select()
      .maybeSingle();
    if (error) dbError(error);
    if (!data) throw httpError(409, 'Break already ended');
    return data;
  });
};
