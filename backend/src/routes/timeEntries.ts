import type { FastifyPluginAsync } from 'fastify';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { currentUser, requireAdmin, requireAuth } from '../lib/auth.js';
import { dbError, httpError } from '../lib/errors.js';
import { idParams, isoDateTime, dayKey, pagination, pageRange } from '../lib/schemas.js';
import { admin, asUser } from '../lib/supabase.js';
import {
  calcEntry,
  correctionTimesError,
  dayRangeCairo,
  isLate,
  shiftMatchWindow,
  todayRangeCairo,
  type BreakLike,
  type BreakRule,
} from '../lib/time.js';

interface TimeEntryRow {
  id: string;
  user_id: string;
  shift_id: string | null;
  clock_in: string;
  clock_out: string | null;
  status: 'pending' | 'approved' | 'corrected';
  corrected_by: string | null;
  correction_note: string | null;
}

interface ShiftRow {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  cancelled: boolean;
}

interface BreakRow extends BreakLike {
  id: string;
  time_entry_id: string;
}

const status = z.enum(['pending', 'approved', 'corrected']);

const listQuery = z.object({
  from: dayKey.optional(),
  to: dayKey.optional(),
  status: status.optional(),
  ...pagination,
});
const adminListQuery = listQuery.extend({ user_id: z.uuid().optional() });

const correctionBody = z
  .object({
    clock_in: isoDateTime.optional(),
    clock_out: isoDateTime.optional(),
    note: z.string().trim().min(3).max(500),
  })
  .refine((b) => b.clock_in !== undefined || b.clock_out !== undefined, {
    message: 'Provide clock_in or clock_out',
  });

/** Adds the calcEntry fields to an entry. */
function enrich<T extends { clock_in: string; clock_out: string | null }>(
  entry: T,
  breaks: BreakLike[],
  rules: BreakRule[],
  weeklyTarget: number,
  now: Date,
) {
  return { ...entry, ...calcEntry(entry, breaks, rules, weeklyTarget, now) };
}

async function loadRules(db: SupabaseClient): Promise<BreakRule[]> {
  const { data, error } = await db.from('break_rules').select('*').order('min_work_minutes');
  if (error) dbError(error);
  return (data ?? []) as BreakRule[];
}

async function loadWeeklyTarget(db: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await db
    .from('profiles')
    .select('weekly_target_hours')
    .eq('id', userId)
    .maybeSingle();
  if (error) dbError(error);
  if (!data) throw httpError(404, 'Profile not found');
  return Number(data.weekly_target_hours);
}

/** The shift clock-in would attach to right now, or null. */
async function findMatchingShift(
  db: SupabaseClient,
  userId: string,
  now: Date,
): Promise<ShiftRow | null> {
  const { latestStart, earliestEnd } = shiftMatchWindow(now);
  const { data, error } = await db
    .from('shifts')
    .select('*, time_entries(id)')
    .eq('user_id', userId)
    .eq('cancelled', false)
    .lte('planned_start', latestStart.toISOString())
    .gte('planned_end', earliestEnd.toISOString())
    .order('planned_start', { ascending: true });
  if (error) dbError(error);
  const rows = (data ?? []) as (ShiftRow & { time_entries: { id: string }[] })[];
  const free = rows.find((s) => s.time_entries.length === 0);
  if (!free) return null;
  const { time_entries: _refs, ...shift } = free;
  return shift;
}

/** PostgREST answers PGRST103 when the requested page is past the last row. */
function isPastLastPage(error: { code?: string } | null) {
  return error?.code === 'PGRST103';
}

export const timeEntryRoutes: FastifyPluginAsync = async (app) => {
  app.get('/current', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const db = asUser(user.token);
    const now = new Date();
    const today = todayRangeCairo(now);

    const [entryRes, rules, weeklyTarget, todayRes] = await Promise.all([
      db
        .from('time_entries')
        .select('*, breaks(*), shift:shifts(*)')
        .eq('user_id', user.id)
        .is('clock_out', null)
        .maybeSingle(),
      loadRules(db),
      loadWeeklyTarget(db, user.id),
      db
        .from('shifts')
        .select('*')
        .eq('user_id', user.id)
        .eq('cancelled', false)
        .gte('planned_start', today.start.toISOString())
        .lt('planned_start', today.end.toISOString())
        .order('planned_start', { ascending: true }),
    ]);
    if (entryRes.error) dbError(entryRes.error);
    if (todayRes.error) dbError(todayRes.error);

    const open = entryRes.data as
      | (TimeEntryRow & { breaks: BreakRow[]; shift: ShiftRow | null })
      | null;
    const entry = open ? enrich(open, open.breaks, rules, weeklyTarget, now) : null;
    const shift = open?.shift ?? (await findMatchingShift(db, user.id, now));

    return {
      server_time: now.toISOString(),
      entry,
      shift,
      today_shifts: todayRes.data ?? [],
      break_rules: rules,
    };
  });

  app.post('/clock-in', { preHandler: requireAuth }, async (req, reply) => {
    const user = currentUser(req);
    const db = asUser(user.token);
    const now = new Date();

    const { data: open, error: openError } = await db
      .from('time_entries')
      .select('id')
      .eq('user_id', user.id)
      .is('clock_out', null)
      .maybeSingle();
    if (openError) dbError(openError);
    if (open) throw httpError(409, 'You are already clocked in');

    const shift = await findMatchingShift(db, user.id, now);

    const { data, error } = await admin
      .from('time_entries')
      .insert({ user_id: user.id, shift_id: shift?.id ?? null })
      .select()
      .single();
    if (error) dbError(error);
    const entry = data as TimeEntryRow;

    return reply.status(201).send({
      ...entry,
      shift,
      is_late: shift ? isLate(entry.clock_in, shift.planned_start) : null,
    });
  });

  app.post('/clock-out', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const db = asUser(user.token);
    const now = new Date();
    const nowIso = now.toISOString();

    const { data: openData, error: openError } = await db
      .from('time_entries')
      .select('*, breaks(*)')
      .eq('user_id', user.id)
      .is('clock_out', null)
      .maybeSingle();
    if (openError) dbError(openError);
    if (!openData) throw httpError(409, 'You are not clocked in');
    const open = openData as TimeEntryRow & { breaks: BreakRow[] };

    const running = open.breaks.find((b) => b.end_at === null);
    if (running) {
      const { error } = await admin
        .from('breaks')
        .update({ end_at: nowIso })
        .eq('id', running.id)
        .is('end_at', null);
      if (error) dbError(error);
    }

    const { data, error } = await admin
      .from('time_entries')
      .update({ clock_out: nowIso })
      .eq('id', open.id)
      .is('clock_out', null)
      .select()
      .maybeSingle();
    if (error) dbError(error);
    if (!data) throw httpError(409, 'You are not clocked in');
    const entry = data as TimeEntryRow;

    const breaks = open.breaks.map((b) => (b.end_at === null ? { ...b, end_at: nowIso } : b));
    const [rules, weeklyTarget] = await Promise.all([
      loadRules(db),
      loadWeeklyTarget(db, user.id),
    ]);
    const summary = calcEntry(entry, breaks, rules, weeklyTarget, now);

    return {
      ...entry,
      summary,
      break_warning:
        summary.break_shortfall_minutes > 0 ? 'Required break not fully taken' : null,
    };
  });

  app.post('/:id/breaks', { preHandler: requireAuth }, async (req, reply) => {
    const user = currentUser(req);
    const { id } = idParams.parse(req.params);

    const { data: entry, error: entryError } = await asUser(user.token)
      .from('time_entries')
      .select('id, clock_out')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (entryError) dbError(entryError);
    if (!entry) throw httpError(404, 'Time entry not found');
    if (entry.clock_out !== null) throw httpError(409, 'Clock in first');

    const { data, error } = await admin
      .from('breaks')
      .insert({ time_entry_id: id, start_at: new Date().toISOString() })
      .select()
      .single();
    if (error) dbError(error);
    return reply.status(201).send(data);
  });

  app.get('/my', { preHandler: requireAuth }, async (req) => {
    const user = currentUser(req);
    const q = listQuery.parse(req.query);
    const db = asUser(user.token);
    const now = new Date();
    const range = dayRangeCairo(q.from, q.to);

    let query = db
      .from('time_entries')
      .select('*, breaks(*), shift:shifts(*)', { count: 'exact' })
      .eq('user_id', user.id);
    if (range.start) query = query.gte('clock_in', range.start.toISOString());
    if (range.end) query = query.lt('clock_in', range.end.toISOString());
    if (q.status) query = query.eq('status', q.status);

    const [res, rules, weeklyTarget] = await Promise.all([
      query.order('clock_in', { ascending: false }).range(...pageRange(q.page, q.page_size)),
      loadRules(db),
      loadWeeklyTarget(db, user.id),
    ]);
    if (res.error && !isPastLastPage(res.error)) dbError(res.error);

    const rows = (res.error ? [] : (res.data ?? [])) as (TimeEntryRow & {
      breaks: BreakRow[];
      shift: ShiftRow | null;
    })[];
    return {
      items: rows.map((e) => ({
        ...enrich(e, e.breaks, rules, weeklyTarget, now),
        is_late: e.shift ? isLate(e.clock_in, e.shift.planned_start) : null,
      })),
      page: q.page,
      page_size: q.page_size,
      total: res.count ?? 0,
    };
  });

  app.get('/', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const q = adminListQuery.parse(req.query);
    const db = asUser(user.token);
    const now = new Date();
    const range = dayRangeCairo(q.from, q.to);

    let query = db
      .from('time_entries')
      .select(
        '*, breaks(*), profile:profiles!time_entries_user_id_fkey(name, weekly_target_hours)',
        { count: 'exact' },
      );
    if (q.user_id) query = query.eq('user_id', q.user_id);
    if (range.start) query = query.gte('clock_in', range.start.toISOString());
    if (range.end) query = query.lt('clock_in', range.end.toISOString());
    if (q.status) query = query.eq('status', q.status);

    const [res, rules] = await Promise.all([
      query.order('clock_in', { ascending: false }).range(...pageRange(q.page, q.page_size)),
      loadRules(db),
    ]);
    if (res.error && !isPastLastPage(res.error)) dbError(res.error);

    const rows = (res.error ? [] : (res.data ?? [])) as (TimeEntryRow & {
      breaks: BreakRow[];
      profile: { name: string; weekly_target_hours: number } | null;
    })[];
    return {
      items: rows.map((e) =>
        enrich(e, e.breaks, rules, Number(e.profile?.weekly_target_hours ?? 0), now),
      ),
      page: q.page,
      page_size: q.page_size,
      total: res.count ?? 0,
    };
  });

  app.patch('/:id', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const { id } = idParams.parse(req.params);
    const body = correctionBody.parse(req.body);
    const db = asUser(user.token);
    const now = new Date();

    const { data: existing, error: loadError } = await db
      .from('time_entries')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (loadError) dbError(loadError);
    if (!existing) throw httpError(404, 'Time entry not found');
    const entry = existing as TimeEntryRow;

    const clockIn = new Date(body.clock_in ?? entry.clock_in);
    const clockOutRaw = body.clock_out ?? entry.clock_out;
    const clockOut = clockOutRaw ? new Date(clockOutRaw) : null;
    const timesError = correctionTimesError(clockIn, clockOut, now);
    if (timesError) throw httpError(400, timesError);

    const end = clockOut ?? now;
    const { data: overlapping, error: overlapError } = await db
      .from('time_entries')
      .select('id')
      .eq('user_id', entry.user_id)
      .neq('id', id)
      .lt('clock_in', end.toISOString())
      .or(`clock_out.is.null,clock_out.gt.${clockIn.toISOString()}`)
      .limit(1);
    if (overlapError) dbError(overlapError);
    if (overlapping && overlapping.length > 0) {
      throw httpError(409, 'This overlaps another time entry of the same user');
    }

    const { data, error } = await admin
      .from('time_entries')
      .update({
        clock_in: clockIn.toISOString(),
        clock_out: clockOut ? clockOut.toISOString() : null,
        status: 'corrected',
        corrected_by: user.id,
        correction_note: body.note,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) dbError(error);
    return data;
  });

  app.patch('/:id/approve', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const { id } = idParams.parse(req.params);

    const { data: existing, error: loadError } = await asUser(user.token)
      .from('time_entries')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (loadError) dbError(loadError);
    if (!existing) throw httpError(404, 'Time entry not found');
    const entry = existing as TimeEntryRow;

    if (entry.clock_out === null) throw httpError(409, 'Entry is still open');
    if (entry.status === 'approved') return entry;
    if (entry.status === 'corrected') {
      throw httpError(409, 'Corrected entries are already reviewed');
    }

    const { data, error } = await admin
      .from('time_entries')
      .update({ status: 'approved' })
      .eq('id', id)
      .select()
      .single();
    if (error) dbError(error);
    return data;
  });
};
