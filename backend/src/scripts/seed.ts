/**
 * Demo data seed. Idempotent: it reuses existing seed users and replaces their shifts,
 * time entries and breaks. Other users (for example test1@example.com) are not touched.
 * Run with: npm run seed
 */
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { admin } from '../lib/supabase.js';
import { TZ } from '../lib/time.js';

/** Demo only, documented in the README. */
const SEED_PASSWORD = 'Passw0rd!123';
const RANDOM_SEED = 20261218;
const BATCH_SIZE = 500;
const ID_CHUNK = 200;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

type Role = 'admin' | 'employee';
type Key = 'admin' | 'mahmoud' | 'ahmed' | 'sara' | 'omar' | 'nour';

interface ShiftTemplate {
  start: { hour: number; minute: number };
  end: { hour: number; minute: number };
  location: string;
}

const OFFICE: ShiftTemplate = {
  start: { hour: 9, minute: 0 },
  end: { hour: 17, minute: 0 },
  location: 'Main Office',
};
const WAREHOUSE: ShiftTemplate = {
  start: { hour: 14, minute: 0 },
  end: { hour: 22, minute: 0 },
  location: 'Warehouse',
};

const USERS: { key: Key; email: string; name: string; role: Role; shift?: ShiftTemplate }[] = [
  { key: 'admin', email: 'admin@timetracker.test', name: 'Admin Demo', role: 'admin' },
  { key: 'mahmoud', email: 'employee@timetracker.test', name: 'Mahmoud Demo', role: 'employee', shift: OFFICE },
  { key: 'ahmed', email: 'ahmed@timetracker.test', name: 'Ahmed Hassan', role: 'employee', shift: OFFICE },
  { key: 'sara', email: 'sara@timetracker.test', name: 'Sara Mostafa', role: 'employee', shift: OFFICE },
  { key: 'omar', email: 'omar@timetracker.test', name: 'Omar Khaled', role: 'employee', shift: WAREHOUSE },
  { key: 'nour', email: 'nour@timetracker.test', name: 'Nour Ibrahim', role: 'employee', shift: OFFICE },
];

interface ShiftSeed {
  id: string;
  key: Key;
  user_id: string;
  dayOffset: number;
  start: number;
  end: number;
  location: string;
}

interface EntrySeed {
  id: string;
  key: Key;
  user_id: string;
  shift: ShiftSeed;
  clockIn: number;
  clockOut: number;
  breakMinutes: number;
  status: 'pending' | 'approved' | 'corrected';
  corrected_by: string | null;
  correction_note: string | null;
}

/** Small seeded PRNG, so every run produces the same data for the same day. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(RANDOM_SEED);
const randInt = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));

const iso = (ms: number) => new Date(ms).toISOString();

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function fail(step: string, error: { message?: string } | null): never {
  throw new Error(`${step} failed: ${error?.message ?? 'unknown error'}`);
}

async function existingUsersByEmail(): Promise<Map<string, string>> {
  const byEmail = new Map<string, string>();
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) fail('Listing users', error);
    for (const u of data.users) if (u.email) byEmail.set(u.email.toLowerCase(), u.id);
    if (data.users.length < perPage) return byEmail;
  }
}

async function ensureUsers(): Promise<Record<Key, string>> {
  const existing = await existingUsersByEmail();
  const ids = {} as Record<Key, string>;
  for (const u of USERS) {
    let id = existing.get(u.email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email: u.email,
        password: SEED_PASSWORD,
        email_confirm: true,
        user_metadata: { name: u.name },
      });
      if (error || !data.user) fail(`Creating ${u.email}`, error);
      id = data.user.id;
    }
    const { data: profile, error } = await admin
      .from('profiles')
      .update({ name: u.name, role: u.role })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) fail(`Updating profile of ${u.email}`, error);
    if (!profile) throw new Error(`Profile of ${u.email} not found`);
    ids[u.key] = id;
  }
  return ids;
}

async function deleteSeedData(userIds: string[]) {
  const entryIds: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin
      .from('time_entries')
      .select('id')
      .in('user_id', userIds)
      .order('id')
      .range(offset, offset + 999);
    if (error) fail('Loading old entries', error);
    const page = (data ?? []) as { id: string }[];
    entryIds.push(...page.map((r) => r.id));
    if (page.length < 1000) break;
  }
  for (const chunk of chunks(entryIds, ID_CHUNK)) {
    const { error } = await admin.from('breaks').delete().in('time_entry_id', chunk);
    if (error) fail('Deleting old breaks', error);
  }
  const entries = await admin.from('time_entries').delete().in('user_id', userIds);
  if (entries.error) fail('Deleting old entries', entries.error);
  const shifts = await admin.from('shifts').delete().in('user_id', userIds);
  if (shifts.error) fail('Deleting old shifts', shifts.error);
}

async function insertAll(table: string, rows: Record<string, unknown>[]) {
  for (const batch of chunks(rows, BATCH_SIZE)) {
    const { error } = await admin.from(table).insert(batch);
    if (error) fail(`Inserting into ${table}`, error);
  }
}

function buildShifts(ids: Record<Key, string>, today: DateTime): ShiftSeed[] {
  const shifts: ShiftSeed[] = [];
  for (const u of USERS) {
    if (!u.shift) continue;
    for (let dayOffset = -14; dayOffset <= 7; dayOffset++) {
      const day = today.plus({ days: dayOffset });
      // Skip Friday and Saturday, except today so the apps always have a plan to show.
      if (dayOffset !== 0 && (day.weekday === 5 || day.weekday === 6)) continue;
      shifts.push({
        id: randomUUID(),
        key: u.key,
        user_id: ids[u.key],
        dayOffset,
        start: day.set(u.shift.start).toMillis(),
        end: day.set(u.shift.end).toMillis(),
        location: u.shift.location,
      });
    }
  }
  return shifts;
}

function buildEntries(shifts: ShiftSeed[], adminId: string, now: number): EntrySeed[] {
  const sarasOpenStart = now - 2 * 60 * MINUTE_MS;
  const entries: EntrySeed[] = [];
  for (const shift of shifts) {
    if (shift.start >= now) continue;
    // Draw first so the random stream does not depend on which shifts are skipped.
    const inOffset = randInt(-3, 3);
    const outOffset = randInt(-5, 10);
    const breakMinutes = randInt(30, 45);
    if (shift.key === 'mahmoud' && shift.dayOffset === 0) continue; // today's plan stays open
    const clockOut = shift.end + outOffset * MINUTE_MS;
    // Only finished shifts get an entry; Sara's must end before her open entry starts.
    if (clockOut > (shift.key === 'sara' ? sarasOpenStart : now)) continue;
    entries.push({
      id: randomUUID(),
      key: shift.key,
      user_id: shift.user_id,
      shift,
      clockIn: shift.start + inOffset * MINUTE_MS,
      clockOut,
      breakMinutes,
      status: 'pending',
      corrected_by: null,
      correction_note: null,
    });
  }

  // Forced cases use entries from at least two days ago, so late clock-outs stay in the past.
  const forced = new Set<EntrySeed>();
  const pick = (key: Key, index: number): EntrySeed => {
    const eligible = entries.filter((e) => e.key === key && e.shift.dayOffset <= -2);
    const entry = eligible[index];
    if (!entry) throw new Error(`Not enough past entries for ${key}`);
    forced.add(entry);
    return entry;
  };
  for (const key of ['mahmoud', 'ahmed', 'sara', 'omar'] as const) {
    const e = pick(key, 1);
    e.clockIn = e.shift.start + randInt(15, 40) * MINUTE_MS;
  }
  for (const key of ['ahmed', 'sara', 'omar', 'nour'] as const) {
    const e = pick(key, 3);
    e.clockOut = e.shift.end + randInt(90, 150) * MINUTE_MS;
  }
  for (const key of ['mahmoud', 'nour'] as const) {
    pick(key, 5).breakMinutes = 0;
  }
  const corrected = pick('ahmed', 6);
  corrected.clockOut = corrected.shift.end;
  corrected.status = 'corrected';
  corrected.corrected_by = adminId;
  corrected.correction_note = 'Forgot to clock out, corrected from timesheet';

  // One more late arrival and one more overtime day in the current Cairo week (Monday to today),
  // so the weekly figures are never empty. Early in the week, with fewer than two past working
  // days with entries, they go into the last 7 days (today and the 6 days before) instead.
  const weekStartOffset = 1 - DateTime.fromMillis(now, { zone: TZ }).weekday;
  const pastWeekDays = new Set(
    entries
      .filter((e) => e.shift.dayOffset >= weekStartOffset && e.shift.dayOffset < 0)
      .map((e) => e.shift.dayOffset),
  );
  const windowStart = pastWeekDays.size >= 2 ? weekStartOffset : -6;
  const recent = entries.filter(
    (e) => !forced.has(e) && e.shift.dayOffset >= windowStart && e.shift.dayOffset <= 0,
  );
  const recentLate = recent[0];
  if (!recentLate) throw new Error('No recent entry for a late arrival');
  recentLate.clockIn = recentLate.shift.start + randInt(15, 40) * MINUTE_MS;
  const extraMinutes = randInt(90, 150);
  const recentOvertime = recent.find(
    (e) =>
      e !== recentLate &&
      e.shift.end + extraMinutes * MINUTE_MS <= (e.key === 'sara' ? sarasOpenStart : now),
  );
  if (!recentOvertime) throw new Error('No recent entry for an overtime day');
  recentOvertime.clockOut = recentOvertime.shift.end + extraMinutes * MINUTE_MS;

  for (const e of entries) {
    if (e.status !== 'corrected') {
      e.status = e.clockIn < now - 7 * DAY_MS ? 'approved' : 'pending';
    }
  }
  return entries;
}

async function main() {
  const ids = await ensureUsers();
  await deleteSeedData(Object.values(ids));

  const nowCairo = DateTime.now().setZone(TZ);
  const now = nowCairo.toMillis();
  const shifts = buildShifts(ids, nowCairo.startOf('day'));
  const entries = buildEntries(shifts, ids.admin, now);

  const breaks = entries
    .filter((e) => e.breakMinutes > 0)
    .map((e) => {
      const middle = Math.round((e.clockIn + e.clockOut) / 2 / MINUTE_MS) * MINUTE_MS;
      const start = middle - Math.floor(e.breakMinutes / 2) * MINUTE_MS;
      return {
        id: randomUUID(),
        time_entry_id: e.id,
        start_at: iso(start),
        end_at: iso(start + e.breakMinutes * MINUTE_MS),
      };
    });

  const entryRows: Record<string, unknown>[] = entries.map((e) => ({
    id: e.id,
    user_id: e.user_id,
    shift_id: e.shift.id,
    clock_in: iso(e.clockIn),
    clock_out: iso(e.clockOut),
    status: e.status,
    corrected_by: e.corrected_by,
    correction_note: e.correction_note,
  }));
  entryRows.push({
    id: randomUUID(),
    user_id: ids.sara,
    shift_id: null,
    clock_in: iso(now - 2 * 60 * MINUTE_MS),
    clock_out: null,
    status: 'pending',
    corrected_by: null,
    correction_note: null,
  });

  await insertAll(
    'shifts',
    shifts.map((s) => ({
      id: s.id,
      user_id: s.user_id,
      planned_start: iso(s.start),
      planned_end: iso(s.end),
      location: s.location,
      cancelled: false,
    })),
  );
  await insertAll('time_entries', entryRows);
  await insertAll('breaks', breaks);

  console.log('Seed complete');
  console.log(`  users:   ${USERS.length} (1 admin, ${USERS.length - 1} employees)`);
  console.log(`  shifts:  ${shifts.length}`);
  console.log(`  entries: ${entryRows.length} (1 open)`);
  console.log(`  breaks:  ${breaks.length}`);
  console.log('  admin login:    admin@timetracker.test');
  console.log('  employee login: employee@timetracker.test');
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : 'Seed failed');
  process.exitCode = 1;
});
