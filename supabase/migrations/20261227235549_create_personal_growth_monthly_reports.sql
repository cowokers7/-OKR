create table if not exists public.personal_growth_monthly_reports (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  report_month date not null,
  reports jsonb not null default '{}'::jsonb,
  source_signature text not null default '',
  updated_at timestamptz not null default now(),
  constraint personal_growth_monthly_reports_month_start check (extract(day from report_month) = 1),
  constraint personal_growth_monthly_reports_member_month_unique unique (member_id, report_month)
);
alter table public.personal_growth_monthly_reports enable row level security;
grant select, insert, update on public.personal_growth_monthly_reports to authenticated;
drop policy if exists personal_growth_monthly_reports_select on public.personal_growth_monthly_reports;
create policy personal_growth_monthly_reports_select on public.personal_growth_monthly_reports
for select to authenticated
using (member_id = (select auth.uid()) or public.is_admin() or private.can_manage_team(team_id));
drop policy if exists personal_growth_monthly_reports_insert on public.personal_growth_monthly_reports;
create policy personal_growth_monthly_reports_insert on public.personal_growth_monthly_reports
for insert to authenticated
with check (
  (member_id = (select auth.uid()) or public.is_admin() or private.can_manage_team(team_id))
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'approved')
);
drop policy if exists personal_growth_monthly_reports_update on public.personal_growth_monthly_reports;
create policy personal_growth_monthly_reports_update on public.personal_growth_monthly_reports
for update to authenticated
using (member_id = (select auth.uid()) or public.is_admin() or private.can_manage_team(team_id))
with check (member_id = (select auth.uid()) or public.is_admin() or private.can_manage_team(team_id));