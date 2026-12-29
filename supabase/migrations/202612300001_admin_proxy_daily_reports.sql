-- 관리자 대리 등록/수정: 관리자(public.is_admin())는 모든 팀원의 업무일지
-- (public.daily_performance_reports)를 조회·등록·수정·삭제할 수 있습니다.
-- 기존 본인 권한(author_id = auth.uid())은 그대로 유지됩니다.
-- 여러 번 실행해도 안전합니다(idempotent).

alter table public.daily_performance_reports enable row level security;
grant select, insert, update, delete on public.daily_performance_reports to authenticated;

-- 조회: 본인 / 팀 공개 범위(private.can_view_team) / 관리자 전체
drop policy if exists daily_performance_select_team on public.daily_performance_reports;
create policy daily_performance_select_team on public.daily_performance_reports
for select to authenticated
using (
  author_id = (select auth.uid())
  or private.can_view_team(team_id)
  or public.is_admin()
);

-- 등록: 본인(기존 그대로) 또는 관리자가 승인된 팀원 명의로 대리 등록
drop policy if exists daily_performance_insert_own on public.daily_performance_reports;
create policy daily_performance_insert_own on public.daily_performance_reports
for insert to authenticated
with check (
  (
    author_id = (select auth.uid())
    and team_id = (select p.team_id from public.profiles p where p.id = (select auth.uid()))
  )
  or (
    public.is_admin()
    and exists (
      select 1 from public.profiles p
      where p.id = author_id
        and p.status = 'approved'
    )
  )
);

-- 수정: 본인 또는 관리자
drop policy if exists daily_performance_update_own on public.daily_performance_reports;
create policy daily_performance_update_own on public.daily_performance_reports
for update to authenticated
using (
  author_id = (select auth.uid())
  or public.is_admin()
)
with check (
  author_id = (select auth.uid())
  or public.is_admin()
);

-- 삭제: 본인 또는 관리자
drop policy if exists daily_performance_delete_own on public.daily_performance_reports;
create policy daily_performance_delete_own on public.daily_performance_reports
for delete to authenticated
using (
  author_id = (select auth.uid())
  or public.is_admin()
);
