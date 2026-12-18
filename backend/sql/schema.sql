-- Time Tracker database schema. Run once in the Supabase SQL Editor on a new project.
create type user_role as enum ('employee','admin');
create type entry_status as enum ('pending','approved','corrected');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role user_role not null default 'employee',
  weekly_target_hours int not null default 40,
  avatar_path text
);
create table shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  planned_start timestamptz not null,
  planned_end timestamptz not null check (planned_end > planned_start),
  location text not null,
  cancelled boolean not null default false
);
create table time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  shift_id uuid references shifts(id),
  clock_in timestamptz not null default now(),
  clock_out timestamptz check (clock_out > clock_in),
  status entry_status not null default 'pending',
  corrected_by uuid references profiles(id),
  correction_note text,
  constraint corrected_needs_note check (
    status <> 'corrected'
    or (corrected_by is not null and length(trim(coalesce(correction_note, ''))) > 0)
  )
);
create table breaks (
  id uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references time_entries(id) on delete cascade,
  start_at timestamptz not null default now(),
  end_at timestamptz check (end_at > start_at)
);
create table break_rules (
  id serial primary key,
  min_work_minutes int not null,
  required_break_minutes int not null
);
insert into break_rules (min_work_minutes, required_break_minutes) values (360, 30);

-- one open entry per employee, one running break per entry
create unique index one_open_entry on time_entries(user_id) where clock_out is null;
create unique index one_open_break on breaks(time_entry_id) where end_at is null;

-- every new account becomes an employee
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'New user'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- put the role inside the login token (claim name: user_role)
create function custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable as $$
declare r text;
begin
  select role::text into r from public.profiles where id = (event->>'user_id')::uuid;
  return jsonb_set(event, '{claims,user_role}', to_jsonb(coalesce(r, 'employee')));
end $$;
grant usage on schema public to supabase_auth_admin;
grant execute on function custom_access_token_hook to supabase_auth_admin;
revoke execute on function custom_access_token_hook from authenticated, anon, public;
grant select on profiles to supabase_auth_admin;

-- row level security: users may READ, nobody writes directly
alter table profiles enable row level security;
alter table shifts enable row level security;
alter table time_entries enable row level security;
alter table breaks enable row level security;
alter table break_rules enable row level security;

create policy auth_hook_read on profiles for select to supabase_auth_admin using (true);
create policy read_profiles on profiles for select to authenticated
  using (id = auth.uid() or auth.jwt()->>'user_role' = 'admin');
create policy read_shifts on shifts for select to authenticated
  using (user_id = auth.uid() or auth.jwt()->>'user_role' = 'admin');
create policy read_entries on time_entries for select to authenticated
  using (user_id = auth.uid() or auth.jwt()->>'user_role' = 'admin');
create policy read_breaks on breaks for select to authenticated
  using (exists (select 1 from time_entries t where t.id = time_entry_id));
create policy read_rules on break_rules for select to authenticated using (true);

-- defence in depth: the public clients can never write, only the backend (secret key) can
revoke insert, update, delete, truncate on profiles, shifts, time_entries, breaks, break_rules from anon, authenticated;
revoke all on profiles, shifts, time_entries, breaks, break_rules from anon;

-- Manual steps after running this file (see the root README):
-- 1. Authentication > Hooks > Custom Access Token: pick custom_access_token_hook
-- 2. Storage: create two PRIVATE buckets named avatars and exports
-- 3. Authentication: turn off email confirmation for easier testing
-- 4. To make an admin: set profiles.role to 'admin' by hand in the Table Editor, then log in again
