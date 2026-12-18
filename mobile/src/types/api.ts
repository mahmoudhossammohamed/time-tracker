export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Unix time in seconds. */
  expiresAt: number | null;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  role?: string;
  weekly_target_hours?: number;
  avatar_path?: string | null;
  avatar_url?: string | null;
}

export interface AuthResponse {
  user: User;
  session: Session | null;
}

export interface RefreshResponse {
  session: Session;
}

export interface MessageResponse {
  message: string;
}

export type EntryStatus = 'pending' | 'approved' | 'corrected';

export interface Shift {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  cancelled: boolean;
}

export interface Break {
  id: string;
  time_entry_id: string;
  start_at: string;
  end_at: string | null;
}

export interface BreakRule {
  id?: string;
  min_work_minutes: number;
  required_break_minutes: number;
}

export interface TimeEntry {
  id: string;
  user_id: string;
  shift_id: string | null;
  clock_in: string;
  clock_out: string | null;
  status: EntryStatus;
  corrected_by: string | null;
  correction_note: string | null;
}

export interface EntryCalc {
  span_minutes: number;
  break_minutes: number;
  worked_minutes: number;
  required_break_minutes: number;
  break_shortfall_minutes: number;
  overtime_minutes: number;
}

export type OpenEntry = TimeEntry &
  EntryCalc & {
    breaks: Break[];
    shift: Shift | null;
  };

export interface CurrentResponse {
  server_time: string;
  entry: OpenEntry | null;
  shift: Shift | null;
  today_shifts: Shift[];
  break_rules: BreakRule[];
}

export type ClockInResponse = TimeEntry & {
  shift: Shift | null;
  is_late: boolean | null;
};

export type ClockOutResponse = TimeEntry & {
  summary: EntryCalc;
  break_warning: string | null;
};

/** One row of GET /time-entries/my. */
export type HistoryEntry = TimeEntry &
  EntryCalc & {
    breaks: Break[];
    shift: Shift | null;
    is_late: boolean | null;
  };

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}
