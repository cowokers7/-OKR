-- ============================================================================
-- 202701010003_v42_branch_okr_visibility.sql
-- [v42 #03(보이스 목표)] 챔피언 지점 전체 OKR 은 전 팀원이 함께 본다.
--   · 문제: objectives_read 가 private.can_view_team(team_id) 만 허용해
--           레거시(이도건)는 상위(위고·챔피언) 목표만 보고, 자매팀 '보이스'(전석재) 목표·KR·실행과제는 보이지 않았다.
--   · 해결: 같은 '지점'(팀 트리의 루트가 같은 팀) 소속 승인 팀원에게
--           objectives / key_results / initiatives 의 SELECT 만 추가 허용하는 permissive 정책을 더한다.
--   · 쓰기/수정/삭제 정책과 함수(can_manage_objective · can_manage_team · can_view_objective)는 절대 바꾸지 않는다.
--   · daily_performance_reports · profiles · point_* · reward_inbox 등 다른 테이블 RLS 는 전혀 건드리지 않는다.
--   · 새 정책은 SELECT 전용이며, 기존 SELECT 정책(본인/팀/관리자)은 그대로 유지된다(permissive OR 결합).
-- 멱등: create or replace + drop policy if exists / create policy.
-- ============================================================================

-- 1) 팀 트리의 루트(지점) 팀 id
create or replace function private.branch_root_team_id(p_team uuid)
returns uuid
language sql
stable
security definer
set search_path = public, private
as $$
  with recursive chain(id, parent_team_id) as (
    select t.id, t.parent_team_id from public.teams t where t.id = p_team
    union all
    select p.id, p.parent_team_id from public.teams p join chain c on c.parent_team_id = p.id
  )
  select id from chain where parent_team_id is null limit 1;
$$;

-- 2) 같은 지점 소속 팀인지 (승인 팀원만 · 관리자는 항상 허용)
create or replace function private.same_branch_team(target_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, private
as $$
  select public.is_approved()
    and target_team_id is not null
    and (
      public.is_admin()
      or (
        private.branch_root_team_id(target_team_id) is not null
        and private.branch_root_team_id(target_team_id)
            = private.branch_root_team_id(private.current_user_team_id())
      )
    );
$$;

-- 3) 같은 지점 목표인지 (SELECT 정책 전용 · SECURITY DEFINER 로 RLS 재귀 없음)
create or replace function public.can_view_branch_objective(target_objective_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, private
as $$
  select public.is_approved()
    and exists (
      select 1 from public.objectives o
      where o.id = target_objective_id
        and private.same_branch_team(o.team_id)
    );
$$;

-- 4) SELECT 전용 추가 정책 (기존 정책 유지 · OR 결합)
drop policy if exists objectives_read_branch on public.objectives;
create policy objectives_read_branch on public.objectives
  for select to authenticated
  using (private.same_branch_team(team_id));

drop policy if exists kr_read_branch on public.key_results;
create policy kr_read_branch on public.key_results
  for select to authenticated
  using (public.can_view_branch_objective(objective_id));

drop policy if exists initiatives_read_branch on public.initiatives;
create policy initiatives_read_branch on public.initiatives
  for select to authenticated
  using (exists (
    select 1 from public.key_results k
    where k.id = initiatives.key_result_id
      and public.can_view_branch_objective(k.objective_id)
  ));

-- 5) 권한: 승인 사용자(authenticated)만 실행. 내부 헬퍼는 직접 호출 금지.
revoke all on function private.branch_root_team_id(uuid) from public, anon, authenticated;
revoke all on function private.same_branch_team(uuid) from public, anon, authenticated;
grant execute on function private.same_branch_team(uuid) to authenticated;
revoke all on function public.can_view_branch_objective(uuid) from public, anon;
grant execute on function public.can_view_branch_objective(uuid) to authenticated;
