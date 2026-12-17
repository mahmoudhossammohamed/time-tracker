import type { FastifyPluginAsync } from 'fastify';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { currentUser, requireAdmin } from '../lib/auth.js';
import { csvLine } from '../lib/csv.js';
import { dbError, httpError } from '../lib/errors.js';
import { aggregate, computeRows, type ReportRow } from '../lib/reports.js';
import { dayKey } from '../lib/schemas.js';
import { admin, asUser } from '../lib/supabase.js';
import { dayRangeCairo, localTimeCairo, type BreakLike, type BreakRule } from '../lib/time.js';

const MAX_RANGE_DAYS = 93;
const PAGE_SIZE = 1000;
const EXPORT_URL_SECONDS = 600;
const DAY_MS = 86_400_000;

const reportQuery = z
  .object({
    from: dayKey,
    to: dayKey,
    user_id: z.uuid().optional(),
  })
  .refine((q) => q.to >= q.from, { message: 'to must be on or after from', path: ['to'] })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / DAY_MS + 1 <= MAX_RANGE_DAYS, {
    message: `The range can be at most ${MAX_RANGE_DAYS} days`,
    path: ['to'],
  });
type ReportQuery = z.infer<typeof reportQuery>;

interface EntryWithJoins {
  id: string;
  user_id: string;
  clock_in: string;
  clock_out: string;
  status: string;
  breaks: BreakLike[];
  shift: { planned_start: string } | null;
  profile: { name: string; weekly_target_hours: number } | null;
}

type Row = ReportRow & { status: string };

async function loadRules(db: SupabaseClient): Promise<BreakRule[]> {
  const { data, error } = await db.from('break_rules').select('*').order('min_work_minutes');
  if (error) dbError(error);
  return (data ?? []) as BreakRule[];
}

/** Loads every closed entry in the range, 1000 rows per request. */
async function loadRows(db: SupabaseClient, q: ReportQuery): Promise<Row[]> {
  const { start, end } = dayRangeCairo(q.from, q.to);
  const rows: Row[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = db
      .from('time_entries')
      .select(
        '*, breaks(*), shift:shifts(planned_start), profile:profiles!time_entries_user_id_fkey(name, weekly_target_hours)',
      )
      .not('clock_out', 'is', null)
      .gte('clock_in', start.toISOString())
      .lt('clock_in', end.toISOString());
    if (q.user_id) query = query.eq('user_id', q.user_id);
    const { data, error } = await query
      .order('clock_in', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) dbError(error);
    const page = (data ?? []) as EntryWithJoins[];
    for (const e of page) {
      rows.push({
        user_id: e.user_id,
        name: e.profile?.name ?? '',
        weekly_target_hours: Number(e.profile?.weekly_target_hours ?? 0),
        clock_in: e.clock_in,
        clock_out: e.clock_out,
        shift_planned_start: e.shift?.planned_start ?? null,
        breaks: e.breaks,
        status: e.status,
      });
    }
    if (page.length < PAGE_SIZE) return rows;
  }
}

const CSV_HEADER = [
  'employee',
  'date',
  'clock_in',
  'clock_out',
  'break_minutes',
  'worked_minutes',
  'overtime_minutes',
  'late',
  'status',
];

export const reportRoutes: FastifyPluginAsync = async (app) => {
  app.get('/summary', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const q = reportQuery.parse(req.query);
    const db = asUser(user.token);
    const [rows, rules] = await Promise.all([loadRows(db, q), loadRules(db)]);
    return { from: q.from, to: q.to, ...aggregate(rows, rules, new Date()) };
  });

  app.get('/export', { preHandler: requireAdmin }, async (req) => {
    const user = currentUser(req);
    const q = reportQuery.parse(req.query);
    const db = asUser(user.token);
    const [rows, rules] = await Promise.all([loadRows(db, q), loadRules(db)]);
    const computed = computeRows(rows, rules, new Date());

    const lines = [
      csvLine(CSV_HEADER),
      ...computed.map((r) =>
        csvLine([
          r.name,
          r.day,
          localTimeCairo(new Date(r.clock_in)),
          localTimeCairo(new Date(r.clock_out)),
          r.break_minutes,
          r.worked_minutes,
          r.overtime_minutes,
          r.late ? 'yes' : 'no',
          r.status,
        ]),
      ),
    ];
    const body = Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');

    const filename = `report-${q.from}-${q.to}-${Date.now()}.csv`;
    const path = `${user.id}/${filename}`;
    const bucket = admin.storage.from('exports');
    const { error: uploadError } = await bucket.upload(path, body, {
      contentType: 'text/csv',
      upsert: false,
    });
    if (uploadError) {
      req.log.error({ err: uploadError }, 'export upload failed');
      throw httpError(500, 'Could not save the export');
    }
    const { data: signed, error: signError } = await bucket.createSignedUrl(
      path,
      EXPORT_URL_SECONDS,
    );
    if (signError || !signed) {
      req.log.error({ err: signError }, 'export signing failed');
      throw httpError(500, 'Could not create the download link');
    }

    return {
      url: signed.signedUrl,
      filename,
      expires_in: EXPORT_URL_SECONDS,
      rows: computed.length,
    };
  });
};
