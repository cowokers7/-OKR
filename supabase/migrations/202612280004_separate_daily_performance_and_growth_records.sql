alter table public.growth_entries
  add column if not exists good_point text,
  add column if not exists improvement_point text,
  add column if not exists next_action text;

create table if not exists public.daily_performance_reports (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  report_date date not null,
  campaign text,
  location text,
  monthly_actual numeric(12,2),
  monthly_target numeric(12,2),
  weekly_actual numeric(12,2),
  weekly_target numeric(12,2),
  sales integer not null default 0,
  field_hours numeric(6,2),
  development_amount numeric(14,2),
  contacts integer,
  closes integer,
  good_point text,
  improvement_point text,
  next_action text,
  history_uploaded boolean not null default false,
  agreement_uploaded boolean not null default false,
  last_codes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_performance_nonnegative check (
    sales >= 0 and (field_hours is null or field_hours >= 0)
    and (development_amount is null or development_amount >= 0)
    and (contacts is null or contacts >= 0) and (closes is null or closes >= 0)
  )
);

alter table public.daily_performance_reports enable row level security;
grant select, insert, update, delete on public.daily_performance_reports to authenticated;

drop policy if exists daily_performance_select_team on public.daily_performance_reports;
create policy daily_performance_select_team on public.daily_performance_reports
for select to authenticated
using (author_id = (select auth.uid()) or private.can_view_team(team_id));

drop policy if exists daily_performance_insert_own on public.daily_performance_reports;
create policy daily_performance_insert_own on public.daily_performance_reports
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and team_id = (select p.team_id from public.profiles p where p.id = (select auth.uid()))
);

drop policy if exists daily_performance_update_own on public.daily_performance_reports;
create policy daily_performance_update_own on public.daily_performance_reports
for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

drop policy if exists daily_performance_delete_own on public.daily_performance_reports;
create policy daily_performance_delete_own on public.daily_performance_reports
for delete to authenticated
using (author_id = (select auth.uid()));