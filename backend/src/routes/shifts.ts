import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser, requireAdmin, requireAuth } from '../lib/auth.js';
import { dbError, httpError } from '../lib/errors.js';
import { dayKey, idParams, isoDateTime } from '../lib/schemas.js';
import { admin, asUser } from '../lib/supabase.js';
import {
  addDaysToKey,
  dayKeyCairo,
  dayRangeCairo,
  dayStartCairo,
  endOfWeekCairo,
  shiftTimesError,
  startOfWeekCairo,
} from '../lib/time.js';

interface ShiftRow {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  cancelled: boolean;
}

const MY_SHIFTS_DEFAULT_DAYS = 14;

const myQuery = z.object({ from: dayKey.optional(), to: dayKey.optional() });
const weekQuery = z.object({
  week_start: dayKey.optional(),
  user_id: z.uuid().optional(),
});

const location = z.string().trim().min(1).max(120);

const createBody = z.object({
  user_id: z.uuid(),
  planned_start: isoDateTime,
  planned_end: isoDateTime,
  location,
});

const updateBody = z
  .object({
    planned_start: isoDateTime.optional(),
    planned_end: isoDateTime.optional(),
    location: location.optional(),
    cancelled: z.boolean().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: 'Provide at least one field',
  });

/** Throws 400 for invalid times and 409 when the shift overlaps another active shift. */
async function checkShift(
  token: string,
  userId: string,
  start: Date,
  end: Date,
  checkOverlap: boolean,
  excludeId?: string,
) {
  const timesError = shiftTimesError(start, end);
  if (timesError) throw httpError(400, timesError);
  if (!checkOverlap) return;

  let query = asUser(token)
    .from('shifts')
    .select('id')
    .eq('user_id', userId)
    .eq('cancelled', false)
    .lt('planned_start', end.toISOString())
    .gt('planned_end', start.toISOString());
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query.limit(1);
  if (error) dbError(error);
  if (data && data.length > 0) {
    throw httpError(409, 'This overlaps another shift of the same user');
  }
}

export const shiftRoutes: FastifyPluginAsync = async (app) => {
  app.get('/my', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const q = myQuery.parse(req.query);
    const today = dayKeyCairo(new Date());
    const from = q.from ?? today;
    const to = q.to ?? addDaysToKey(today, MY_SHIFTS_DEFAULT_DAYS);
    const { start, end } = dayRangeCairo(from, to);

    const { data, error } = await asUser(user.token)
      .from('shifts')
      .select('*')
      .eq('user_id', user.id)
      .eq('cancelled', false)
      .gte('planned_start', start.toISOString())
      .lt('planned_start', end.toISOString())
      .order('planned_start', { ascending: true });
    if (error) dbError(error);
    return data ?? [];
  });

  app.get('/', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const q = weekQuery.parse(req.query);
    const anchor = q.week_start ? dayStartCairo(q.week_start) : new Date();
    const start = startOfWeekCairo(anchor);
    const end = endOfWeekCairo(anchor);

    let query = asUser(user.token)
      .from('shifts')
      .select('*, profile:profiles(name)')
      .gte('planned_start', start.toISOString())
      .lt('planned_start', end.toISOString());
    if (q.user_id) query = query.eq('user_id', q.user_id);
    const { data, error } = await query.order('planned_start', { ascending: true });
    if (error) dbError(error);
    return data ?? [];
  });

  app.post('/', { preHandler: requireAdmin }, async (req, reply) => {
    const user = currentUser(req);
    const body = createBody.parse(req.body);
    const start = new Date(body.planned_start);
    const end = new Date(body.planned_end);
    await checkShift(user.token, body.user_id, start, end, true);

    const { data, error } = await admin
      .from('shifts')
      .insert({
        user_id: body.user_id,
        planned_start: start.toISOString(),
        planned_end: end.toISOString(),
        location: body.location,
      })
      .select()
      .single();
    if (error) dbError(error);
    return reply.status(201).send(data);
  });

  app.patch('/:id', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const { id } = idParams.parse(req.params);
    const body = updateBody.parse(req.body);

    const { data: existing, error: loadError } = await asUser(user.token)
      .from('shifts')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (loadError) dbError(loadError);
    if (!existing) throw httpError(404, 'Shift not found');
    const shift = existing as ShiftRow;

    const start = new Date(body.planned_start ?? shift.planned_start);
    const end = new Date(body.planned_end ?? shift.planned_end);
    const cancelled = body.cancelled ?? shift.cancelled;
    await checkShift(user.token, shift.user_id, start, end, !cancelled, id);

    const { data, error } = await admin
      .from('shifts')
      .update({
        planned_start: start.toISOString(),
        planned_end: end.toISOString(),
        location: body.location ?? shift.location,
        cancelled,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) dbError(error);
    return data;
  });
};
