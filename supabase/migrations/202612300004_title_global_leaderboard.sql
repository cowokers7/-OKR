-- ============================================================================
-- 전체 인원 통합 월간 순위(칭호 계산용) — get_title_monthly_leaderboard
-- 배경: daily_performance_reports SELECT 정책이 팀 공개 범위(private.can_view_team)라
--       팀원 화면에서는 자기 팀 업무일지만 조회돼, '이달의 에이스'(월 실적 1위)와
--       '필드의 왕'(필드시간 상위 2위) 같은 순위 기반 칭호가 팀별 1위로 잘못 계산됐다.
-- 해결: 일별 업무일지 원문은 노출하지 않고, 승인 회원 전체의 월별 합계
--       (세일즈 건수·개발액·필드시간·보고일수)만 돌려주는 SECURITY DEFINER 함수를 둔다.
--       앱(titles.ts)은 이 합계로 전체 10명 통합 순위를 계산한다.
-- 선행: 202612300002_points_and_shop.sql (is_approved 함수) 적용 완료
-- 멱등: create or replace. 개인 데이터 없음.
-- ============================================================================

create or replace function public.get_title_monthly_leaderboard()
returns table (
  user_id uuid,
  ym text,
  sales bigint,
  development_amount numeric,
  field_hours numeric,
  report_days integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  return query
  select r.author_id as user_id,
         to_char(r.report_date, 'YYYY-MM')::text as ym,
         coalesce(sum(r.sales), 0)::bigint as sales,
         coalesce(sum(case when r.development_amount is not null and r.development_amount < 100 then r.development_amount else 0 end), 0)::numeric as development_amount,
         coalesce(sum(r.field_hours), 0)::numeric as field_hours,
         count(distinct r.report_date)::integer as report_days
  from public.daily_performance_reports r
  join public.profiles p on p.id = r.author_id and p.status = 'approved'
  group by r.author_id, to_char(r.report_date, 'YYYY-MM');
end $$;

revoke all on function public.get_title_monthly_leaderboard() from public, anon;
grant execute on function public.get_title_monthly_leaderboard() to authenticated;
