export type Role = 'admin' | 'employee';
export type EntryStatus = 'pending' | 'approved' | 'corrected';

/** The auth session is the only camelCase shape the API returns. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  weekly_target_hours: number;
  avatar_path: string | null;
  avatar_url: string | null;
  email?: string;
}

export interface LoginResponse {
  user: User;
  session: AuthSession;
}

export interface RefreshResponse {
  session: AuthSession;
}

export interface Break {
  id: string;
  time_entry_id: string;
  start_at: string;
  end_at: string | null;
}

export interface TimeEntryRow {
  id: string;
  user_id: string;
  shift_id: string | null;
  clock_in: string;
  clock_out: string | null;
  status: EntryStatus;
  corrected_by: string | null;
  correction_note: string | null;
}

/** An entry from the admin list, with the computed fields. */
export interface TimeEntry extends TimeEntryRow {
  breaks: Break[];
  profile: { name: string; weekly_target_hours: number } | null;
  span_minutes: number;
  break_minutes: number;
  worked_minutes: number;
  required_break_minutes: number;
  break_shortfall_minutes: number;
  overtime_minutes: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface Employee {
  id: string;
  name: string;
  role: Role;
  weekly_target_hours: number;
}

export interface Shift {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  cancelled: boolean;
  profile: { name: string } | null;
}

export type ShiftRow = Omit<Shift, 'profile'>;

export interface CreateShiftBody {
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
}

export interface UpdateShiftBody {
  planned_start?: string;
  planned_end?: string;
  location?: string;
  cancelled?: boolean;
}

export interface ReportExport {
  url: string;
  filename: string;
  expires_in: number;
  rows: number;
}

export interface ReportTotals {
  entries_count: number;
  worked_minutes: number;
  break_minutes: number;
  overtime_minutes: number;
  late_count: number;
  missed_break_count: number;
}

export interface EmployeeSummary extends ReportTotals {
  user_id: string;
  name: string;
}

export interface ReportSummary {
  from: string;
  to: string;
  totals: ReportTotals;
  per_employee: EmployeeSummary[];
}

export interface CorrectionBody {
  clock_in: string;
  clock_out?: string;
  note: string;
}
