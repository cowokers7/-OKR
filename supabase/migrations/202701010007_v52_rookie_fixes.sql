-- ============================================================================
-- Champions OKR · 🛡️ v52 — 오픈 전 치명 3건 + 핵심 UX 5건 통합 패치 (DB)
-- 2027-01-01 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전 · 개인 데이터 변경 없음)
--
-- 구성
--   #1  순위형 월간 칭호(ace · field_king) 월초 오지급 차단 — JS(titles.ts) · SQL 규칙 완전 일치
--       · private.v52_branch_report_days(p_month)      : 그 달 지점(승인 팀원) 보고일 수
--       · private.v52_rank_title_locked(title, month)   : 마감 전 달 + 지점 보고일 < 10 → 잠금
--       · private.branch_member_titles                  : 잠긴 달에는 ace · field_king 미해금
--       · public.claim_title_point                      : 잠긴 순위형 월간 칭호 청구 차단(PT400)
--       · public.reward_inbox_sync                      : 잠긴 순위형 칭호 후보 적립 차단 +
--                                                         칭호 포인트는 서버 단가로 재계산(클라이언트 points 불신)
--   #5  주말(토·일 KST) 일간 미션 휴일 처리
--       · private.v46_daily_board  : 토·일이면 assignments [] · granted 0 · rest_day true 반환
--       · private.ensure_daily_missions : 토·일 스냅샷 0
--       · get_my_daily_missions · evaluate_daily_missions · preview_daily_missions 는 위 함수를 그대로 탄다
--   #6  '필드 시간 +5%' 목표 계단 폭주 방지
--       · private.compute_daily_missions : 평균 ≥ 4.0h → '필드 시간 유지' (평균 0.5h 단위 내림, 최소 4.0h)
--                                          평균 < 4.0h → '필드 시간 +5%' (상한 4.0h)
--
-- 선행: 202612310002_reward_inbox.sql, 202701010001_v41_security_auto_kr.sql,
--       202701010005_v46_tutorial_and_dynamic_daily_missions.sql, 202701010006_v47_p0_hardening.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- #1-1. 그 달 지점 보고일 수 (승인 팀원 · distinct report_date)
-- ---------------------------------------------------------------------------
create or replace function private.v52_branch_report_days(p_month text)
returns integer
language sql stable security definer set search_path = public as $$
  select case
    when coalesce(p_month, '') !~ '^[0-9]{4}-[0-9]{2}$' then 0
    else (
      select count(distinct r.report_date)::integer
        from public.daily_performance_reports r
        join public.profiles p on p.id = r.author_id
       where p.status = 'approved'
         and to_char(r.report_date, 'YYYY-MM') = p_month
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- #1-2. 순위형 월간 칭호 잠금 여부 — 마감된 달(지난달 이전)은 false, 그 외 그 달 보고일 < 10 이면 true
-- ---------------------------------------------------------------------------
create or replace function private.v52_rank_title_locked(p_title_id text, p_month text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v_month text := coalesce(nullif(btrim(coalesce(p_month, '')), ''), public.point_kst_month());
  v_cur text := public.point_kst_month();
begin
  if p_title_id is null or p_title_id not in ('ace', 'field_king') then
    return false;
  end if;
  if v_month < v_cur then
    return false;  -- 지난 달은 순위가 확정됐으므로 허용
  end if;
  return private.v52_branch_report_days(v_month) < 10;
end $$;

revoke all on function private.v52_branch_report_days(text) from public, anon, authenticated;
revoke all on function private.v52_rank_title_locked(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- #1-3. private.branch_member_titles — 잠긴 달에는 ace · field_king 을 해금 목록에서 제외
-- ---------------------------------------------------------------------------
create or replace function private.branch_member_titles(p_uid uuid, p_month text default null)
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_month text := p_month;
  v_from date; v_to date; v_last date;
  m_days integer := 0; m_sales integer := 0; m_contacts integer := 0; m_closes integer := 0; m_hours numeric := 0; m_dev numeric := 0;
  m_valid_sales integer := 0; m_valid_dev numeric := 0; m_max_day_sales integer := 0; m_max_day_contacts integer := 0;
  m_max_streak integer := 0; m_weekend integer := 0; m_nozero_max integer := 0; m_max_day_rate numeric := 0; m_max_cph numeric := 0;
  m_one_shot_dev numeric := 0; m_zero_break boolean := false; m_curve_gain numeric := 0; m_curve_rate_gain numeric := 0;
  m_rate numeric := 0; m_month_loc integer := 0; m_contact_rate numeric := 0;
  v_target numeric; v_actual_prev numeric; v_ratio_full numeric := 0; v_ratio_prev numeric := 0; v_avg_won numeric := 0;
  v_openrun boolean := false; v_clean boolean := false; v_clean_pct numeric := 0;
  v_ace boolean := false; v_field_king boolean := false; v_before integer := 0; v_field_rank integer := 0;
  l_days integer := 0; l_sales integer := 0; l_contacts integer := 0; l_closes integer := 0; l_hours numeric := 0; l_dev numeric := 0;
  l_weekend integer := 0; l_months integer := 0; l_multikill integer := 0; l_longdays integer := 0;
  l_loc_count integer := 0; l_max_loc_days integer := 0; v_best_delta numeric := 0;
  v_last2_count integer := 0; v_sales_last numeric := 0; v_sales_prev numeric := 0;
  v_res text[] := array[]::text[];
begin
  if v_month is null or v_month !~ '^[0-9]{4}-[0-9]{2}$' then
    select to_char(max(report_date), 'YYYY-MM') into v_month from public.daily_performance_reports where author_id = p_uid;
  end if;
  if v_month is null then v_month := to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM'); end if;
  v_from := (v_month || '-01')::date;
  v_to := (v_from + interval '1 month - 1 day')::date;

  select count(*), coalesce(sum(sales), 0), coalesce(sum(contacts), 0), coalesce(sum(closes), 0), coalesce(sum(hours), 0), coalesce(sum(dev), 0),
         coalesce(sum(case when not outlier then sales else 0 end), 0), coalesce(sum(case when not outlier then dev else 0 end), 0),
         coalesce(max(sales), 0), coalesce(max(contacts), 0)
    into m_days, m_sales, m_contacts, m_closes, m_hours, m_dev, m_valid_sales, m_valid_dev, m_max_day_sales, m_max_day_contacts
    from private.branch_day_rows(p_uid, v_from, v_to);
  select max(report_date) into v_last from private.branch_day_rows(p_uid, v_from, v_to);

  with d as (
    select report_date, (report_date - (row_number() over (order by report_date))::integer) as grp
    from private.branch_day_rows(p_uid, v_from, v_to)
  )
  select coalesce(max(c), 0) into m_max_streak from (select grp, count(*) c from d group by grp) x;

  with d as (
    select report_date, sales, (row_number() over (order by report_date))::integer as rn
    from private.branch_day_rows(p_uid, v_from, v_to)
  ), z as (
    select rn - (row_number() over (partition by (sales >= 1) order by report_date))::integer as grp, sales
    from d
  )
  select coalesce(max(c), 0) into m_nozero_max from (select grp, count(*) c from z where sales >= 1 group by grp) y;

  select coalesce(count(*) filter (where extract(dow from report_date) in (0, 6)), 0) into m_weekend
    from private.branch_day_rows(p_uid, v_from, v_to);

  select coalesce(max(case when contacts >= 20 and contacts > 0 then closes::numeric / contacts else 0 end), 0)
    into m_max_day_rate from private.branch_day_rows(p_uid, v_from, v_to);
  select coalesce(max(case when hours >= 6 and hours > 0 then contacts / hours else 0 end), 0)
    into m_max_cph from private.branch_day_rows(p_uid, v_from, v_to);
  select coalesce(max(case when sales = 1 and not outlier then dev else 0 end), 0)
    into m_one_shot_dev from private.branch_day_rows(p_uid, v_from, v_to);
  select coalesce(count(distinct loc), 0) into m_month_loc
    from (select unnest(locations) loc from private.branch_day_rows(p_uid, v_from, v_to)) u;
  select exists(
    select 1 from (
      select report_date, sales,
             min(case when sales = 0 then report_date end) over (order by report_date rows between unbounded preceding and current row) as z
      from private.branch_day_rows(p_uid, v_from, v_to)
    ) t where t.sales >= 1 and t.z is not null and t.z < t.report_date
  ) into m_zero_break;

  select count(*), coalesce(max(case when rn = 1 then sales end), 0), coalesce(max(case when rn = 2 then sales end), 0)
    into v_last2_count, v_sales_last, v_sales_prev
    from (select sales, row_number() over (order by report_date desc) rn from private.branch_day_rows(p_uid, v_from, v_to)) t
    where rn <= 2;
  if v_last2_count >= 2 and v_sales_prev > 0 then
    m_curve_gain := (v_sales_last - v_sales_prev) / v_sales_prev * 100;
  end if;

  v_target := private.branch_monthly_target(p_uid, v_month);
  if v_target is not null and v_target > 0 and m_days > 0 then
    v_ratio_full := round(m_dev, 2) / v_target;
  end if;
  m_rate := v_ratio_full;
  if v_last2_count >= 2 and v_target is not null and v_target > 0 then
    select coalesce(sum(case when not outlier then dev else 0 end), 0) into v_actual_prev
      from private.branch_day_rows(p_uid, v_from, v_last - 1);
    v_ratio_prev := round(v_actual_prev, 2) / v_target;
    m_curve_rate_gain := (v_ratio_full - v_ratio_prev) * 100;
  end if;

  if m_valid_sales > 0 then v_avg_won := m_valid_dev * 10000 / m_valid_sales; end if;
  if m_contacts > 0 then m_contact_rate := m_closes::numeric / m_contacts; end if;

  select exists(
    select 1 from (
      select case when k.target_value is null or k.target_value <= 0 then 0
        when k.measurement_direction = 'lower' then greatest(0, least(100,
          (coalesce(k.baseline_value, 0) - coalesce(private.kr_effective_current(k.id), 0)) / coalesce(nullif(coalesce(k.baseline_value, 0) - k.target_value, 0), 1) * 100))
        else greatest(0, least(100, coalesce(private.kr_effective_current(k.id), 0) / k.target_value * 100)) end as pct
      from public.key_results k where k.owner_id = p_uid
    ) t where t.pct >= 80
  ) into v_openrun;

  -- v41: 비고·즉탈 KR 이 여러 개면 서버 계산 달성률 최댓값으로 판정 (클라이언트 find 와 동치 · 자동 KR 은 서버 계산값)
  select coalesce(max(pct), 0) into v_clean_pct from (
    select case when k.target_value is null or k.target_value <= 0 then 0
      when k.measurement_direction = 'lower' then greatest(0, least(100,
        (coalesce(k.baseline_value, 0) - coalesce(private.kr_effective_current(k.id), 0)) / coalesce(nullif(coalesce(k.baseline_value, 0) - k.target_value, 0), 1) * 100))
      else greatest(0, least(100, coalesce(private.kr_effective_current(k.id), 0) / k.target_value * 100)) end as pct
    from public.key_results k
    where k.owner_id = p_uid and k.title ~* '(비고|즉탈)'
  ) t;
  v_clean := v_clean_pct >= 100;

  with board as (
    select r.author_id as uid,
           coalesce(sum(r.sales), 0)::integer as sales,
           coalesce(sum(case when r.development_amount is not null and r.development_amount < 100 then r.development_amount else 0 end), 0) as dev,
           coalesce(sum(r.field_hours), 0) as hours,
           count(distinct r.report_date)::integer as rd
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    where to_char(r.report_date, 'YYYY-MM') = v_month
    group by r.author_id
  ), act as (select * from board where rd > 0),
  me as (
    select coalesce((select sales from act where uid = p_uid), 0) as sales,
           coalesce((select dev from act where uid = p_uid), 0) as dev,
           coalesce((select hours from act where uid = p_uid), 0) as hours
  )
  select
    (select count(*) from act a, me where (a.sales > me.sales) or (a.sales = me.sales and a.dev > me.dev)
       or (a.sales = me.sales and a.dev = me.dev and a.hours > me.hours)
       or (a.sales = me.sales and a.dev = me.dev and a.hours = me.hours and a.uid::text < p_uid::text))::integer,
    (select count(*) from act a, me where a.hours > me.hours)::integer
  into v_before, v_field_rank;
  v_ace := (m_days > 0 and m_sales > 0 and v_before = 0);
  -- v41: 그 달 보고가 0건이면 필드 순위 칭호를 주지 않는다 (2027-01-01 처럼 아직 보고가 없는 달 전원 해금 방지)
  v_field_king := (m_contacts >= 300 or (m_days > 0 and (v_field_rank + 1) <= 2));
  -- v52: 순위형 월간 칭호(ace · field_king)는 그 달이 마감되기 전이고 지점 보고일이 10일 미만이면
  --      순위가 확정되지 않았으므로 해금하지 않는다 (클라이언트 titles.ts 규칙과 동일).
  if private.v52_rank_title_locked('ace', v_month) then v_ace := false; end if;
  if private.v52_rank_title_locked('field_king', v_month) then v_field_king := false; end if;

  select count(*), coalesce(sum(sales), 0), coalesce(sum(contacts), 0), coalesce(sum(closes), 0), coalesce(sum(hours), 0), coalesce(sum(dev), 0),
         coalesce(count(*) filter (where extract(dow from report_date) in (0, 6)), 0),
         coalesce(count(distinct to_char(report_date, 'YYYY-MM')), 0),
         coalesce(count(*) filter (where sales >= 3), 0),
         coalesce(count(*) filter (where hours >= 8), 0)
    into l_days, l_sales, l_contacts, l_closes, l_hours, l_dev, l_weekend, l_months, l_multikill, l_longdays
    from private.branch_day_rows(p_uid, null, null);
  select coalesce(count(*), 0), coalesce(max(c), 0) into l_loc_count, l_max_loc_days
    from (select loc, count(*) c from (select unnest(locations) loc from private.branch_day_rows(p_uid, null, null)) u group by loc) g;

  with m as (
    select to_char(report_date, 'YYYY-MM') ym, count(*) d, bool_or(outlier) outl
    from private.branch_day_rows(p_uid, null, null) group by 1
  )
  select coalesce(max(delta), 0) into v_best_delta from (
    select (private.branch_ovr5(p_uid, (b.ym || '-01')::date, ((b.ym || '-01')::date + interval '1 month - 1 day')::date)
          - private.branch_ovr5(p_uid, (a.ym || '-01')::date, ((a.ym || '-01')::date + interval '1 month - 1 day')::date)) as delta
    from m a
    join m b on to_char(((b.ym || '-01')::date - interval '1 month'), 'YYYY-MM') = a.ym
    where a.d >= 3 and b.d >= 3 and not coalesce(a.outl, false) and not coalesce(b.outl, false)
      and private.branch_ovr5(p_uid, (a.ym || '-01')::date, ((a.ym || '-01')::date + interval '1 month - 1 day')::date) is not null
      and private.branch_ovr5(p_uid, (b.ym || '-01')::date, ((b.ym || '-01')::date + interval '1 month - 1 day')::date) is not null
  ) z;

  -- 월간 칭호
  if v_ace then v_res := array_append(v_res, 'ace'); end if;
  if m_valid_sales > 0 and v_avg_won >= 25000 then v_res := array_append(v_res, 'amount_sniper'); end if;
  if v_clean then v_res := array_append(v_res, 'clean_finisher'); end if;
  if m_contacts >= 30 and m_contact_rate >= 0.35 then v_res := array_append(v_res, 'closing_master'); end if;
  if v_openrun then v_res := array_append(v_res, 'openrun_killer'); end if;
  if m_days > 0 and m_sales >= 1 then v_res := array_append(v_res, 'rocket_start'); end if;
  if m_curve_gain >= 10 or m_curve_rate_gain >= 10 then v_res := array_append(v_res, 'rising_curve'); end if;
  if v_field_king then v_res := array_append(v_res, 'field_king'); end if;
  if m_max_day_sales >= 4 then v_res := array_append(v_res, 'bulldozer'); end if;
  if m_zero_break then v_res := array_append(v_res, 'zero_breaker'); end if;
  if m_days >= 20 then v_res := array_append(v_res, 'perfect_attendance'); end if;
  if m_max_streak >= 5 then v_res := array_append(v_res, 'iron_streak'); end if;
  if m_weekend >= 1 then v_res := array_append(v_res, 'weekend_warrior'); end if;
  if m_hours >= 100 then v_res := array_append(v_res, 'club_100h'); end if;
  if m_nozero_max >= 5 then v_res := array_append(v_res, 'no_zero_week'); end if;
  if m_max_day_rate >= 0.5 then v_res := array_append(v_res, 'sniper'); end if;
  if m_max_day_contacts >= 80 then v_res := array_append(v_res, 'machine_gun'); end if;
  if m_contacts >= 1000 then v_res := array_append(v_res, 'thousand_contacts'); end if;
  if m_days >= 5 and m_contacts > 0 and m_contact_rate >= 0.35 then v_res := array_append(v_res, 'sharpshooter'); end if;
  if m_max_cph >= 7 then v_res := array_append(v_res, 'time_wizard'); end if;
  if m_one_shot_dev >= 3 then v_res := array_append(v_res, 'one_shot'); end if;
  if m_max_day_sales >= 3 then v_res := array_append(v_res, 'hat_trick'); end if;
  if m_max_day_sales >= 5 then v_res := array_append(v_res, 'focus_king'); end if;
  if m_rate >= 1 then v_res := array_append(v_res, 'monthly_finisher'); end if;
  if m_rate >= 1.2 then v_res := array_append(v_res, 'overachiever'); end if;
  if m_sales >= 10 then v_res := array_append(v_res, 'month_sales_10'); end if;
  if m_sales >= 20 then v_res := array_append(v_res, 'month_sales_20'); end if;
  if m_sales >= 30 then v_res := array_append(v_res, 'month_sales_30'); end if;
  if m_dev >= 30 then v_res := array_append(v_res, 'month_dev_30'); end if;
  if m_dev >= 60 then v_res := array_append(v_res, 'month_dev_60'); end if;
  if m_dev >= 100 then v_res := array_append(v_res, 'month_dev_100'); end if;
  if m_hours >= 50 then v_res := array_append(v_res, 'month_hours_50'); end if;
  if m_hours >= 150 then v_res := array_append(v_res, 'month_hours_150'); end if;
  if m_month_loc >= 5 then v_res := array_append(v_res, 'month_regions_5'); end if;
  if m_contacts >= 500 then v_res := array_append(v_res, 'month_contact_500'); end if;
  -- 평생 칭호
  if l_days >= 1 then v_res := array_append(v_res, 'first_step'); end if;
  if l_days >= 30 then v_res := array_append(v_res, 'veteran'); end if;
  if l_days >= 100 then v_res := array_append(v_res, 'hundred_battles'); end if;
  if l_contacts >= 1000 then v_res := array_append(v_res, 'contact_collector'); end if;
  if l_contacts >= 5000 then v_res := array_append(v_res, 'contact_monster'); end if;
  if l_sales >= 50 then v_res := array_append(v_res, 'half_century'); end if;
  if l_sales >= 100 then v_res := array_append(v_res, 'centurion'); end if;
  if l_loc_count >= 10 then v_res := array_append(v_res, 'nomad'); end if;
  if l_max_loc_days >= 15 then v_res := array_append(v_res, 'local_boss'); end if;
  if v_best_delta >= 10 then v_res := array_append(v_res, 'phoenix'); end if;
  if l_days >= 10 then v_res := array_append(v_res, 'rookie_grad'); end if;
  if l_days >= 50 then v_res := array_append(v_res, 'half_hundred_days'); end if;
  if l_hours >= 300 then v_res := array_append(v_res, 'hours_300'); end if;
  if l_hours >= 1000 then v_res := array_append(v_res, 'hours_1000'); end if;
  if l_contacts >= 500 then v_res := array_append(v_res, 'talk_rookie'); end if;
  if l_contacts >= 10000 then v_res := array_append(v_res, 'contact_10k'); end if;
  if l_closes >= 100 then v_res := array_append(v_res, 'closing_lover'); end if;
  if l_closes >= 500 then v_res := array_append(v_res, 'handshake_god'); end if;
  if l_sales >= 10 then v_res := array_append(v_res, 'first_harvest'); end if;
  if l_sales >= 200 then v_res := array_append(v_res, 'legend_200'); end if;
  if l_sales >= 300 then v_res := array_append(v_res, 'sales_300'); end if;
  if l_sales >= 400 then v_res := array_append(v_res, 'sales_400'); end if;
  if l_sales >= 500 then v_res := array_append(v_res, 'sales_500'); end if;
  if l_sales >= 600 then v_res := array_append(v_res, 'sales_600'); end if;
  if l_sales >= 700 then v_res := array_append(v_res, 'sales_700'); end if;
  if l_sales >= 800 then v_res := array_append(v_res, 'sales_800'); end if;
  if l_sales >= 900 then v_res := array_append(v_res, 'sales_900'); end if;
  if l_sales >= 1000 then v_res := array_append(v_res, 'sales_1000'); end if;
  if l_dev >= 100 then v_res := array_append(v_res, 'million_field'); end if;
  if l_dev >= 300 then v_res := array_append(v_res, 'three_million_club'); end if;
  if l_loc_count >= 5 then v_res := array_append(v_res, 'town_explorer'); end if;
  if l_loc_count >= 20 then v_res := array_append(v_res, 'map_master'); end if;
  if l_max_loc_days >= 30 then v_res := array_append(v_res, 'alley_captain'); end if;
  if l_weekend >= 10 then v_res := array_append(v_res, 'weekend_artisan'); end if;
  if l_months >= 4 then v_res := array_append(v_res, 'four_seasons'); end if;
  if l_months >= 6 then v_res := array_append(v_res, 'half_year_runner'); end if;
  if l_multikill >= 5 then v_res := array_append(v_res, 'multikill_artisan'); end if;
  if l_longdays >= 10 then v_res := array_append(v_res, 'iron_stamina'); end if;
  return v_res;
end $$;

-- ---------------------------------------------------------------------------
-- #1-4. public.claim_title_point — 순위형 월간 칭호 집계 중 청구 차단(PT400)
-- ---------------------------------------------------------------------------
create or replace function public.claim_title_point(p_title_id text, p_month text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_title public.point_title_rewards;
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
  v_month text;
  v_verify_month text;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  select * into v_title from public.point_title_rewards where title_id = p_title_id;
  if not found then
    raise exception '등록되지 않은 칭호입니다.';
  end if;

  if v_title.scope = 'monthly' then
    v_month := coalesce(nullif(btrim(coalesce(p_month, '')), ''), public.point_kst_month());
    if v_month !~ '^[0-9]{4}-[0-9]{2}$' then
      raise exception '월 형식이 올바르지 않습니다.';
    end if;
    if v_month < '2027-01' then
      raise exception '월간 칭호 포인트는 2027-01부터 적립됩니다.';
    end if;
    if v_month > public.point_kst_month() then
      raise exception '아직 지나지 않은 달의 칭호입니다.';
    end if;
    -- v52: 순위형 월간 칭호(ace · field_king)는 월 마감 전 · 지점 보고일 10일 미만이면 청구 금지
    if private.v52_rank_title_locked(p_title_id, v_month) then
      raise exception '순위형 월간 칭호는 아직 집계 중이에요. 지점 보고일이 10일 이상 쌓이면 받을 수 있어요.' using errcode = 'PT400';
    end if;
    v_key := 'title:' || v_month || ':' || p_title_id;
  else
    if exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = p_title_id) then
      raise exception '2026-12-31 시점 이미 보유한 평생 칭호는 포인트 대상이 아닙니다.';
    end if;
    v_month := null;
    v_key := 'title:life:' || p_title_id;
  end if;

  -- [v41 P0 #01] 달성 검증: 서버가 DB 데이터로 실제 해금 여부를 계산한다 (일반 팀원은 관리자 우회 불가)
  if not public.is_admin() then
    v_verify_month := case when v_title.scope = 'monthly' then v_month else public.point_kst_month() end;
    if not (p_title_id = any(coalesce(private.branch_member_titles(v_uid, v_verify_month), array[]::text[]))) then
      raise exception '아직 달성하지 않은 칭호입니다: %', v_title.name using errcode = 'PT403';
    end if;
  end if;

  v_delta := public.point_title_amount(v_title.title_id);
  if v_delta <= 0 then
    raise exception '이 칭호는 지급 포인트가 0P로 설정되어 있습니다.';
  end if;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'title', v_key,
          '칭호 해금 · ' || v_title.name || case when v_title.scope = 'monthly' then ' (' || v_month || ')' else ' (평생)' end,
          jsonb_build_object('title_id', p_title_id, 'scope', v_title.scope, 'rarity', v_title.rarity, 'month', v_month), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'title', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $$;

-- ---------------------------------------------------------------------------
-- #1-5. public.reward_inbox_sync — 순위형 칭호 적립 차단 + 칭호 포인트 서버 재계산
-- ---------------------------------------------------------------------------
create or replace function public.reward_inbox_sync(p_items jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_rows int := 0;
  v_reconciled int := 0;
  v_item jsonb;
  v_cat text;
  v_event text;
  v_pts integer;
  v_dia integer;
  v_title text;
  v_desc text;
  v_icon text;
  v_item_id text;
  v_item_name text;
  v_meta jsonb;
  v_idx int := 0;
  v_tid text;
  v_tmonth text;

  v_today date;
  v_season_year int;
  v_season_q int;
  v_season_key text;
  v_season_label text;
  v_season_start date;
  v_season_end date;
  v_cur_xp numeric;
  v_cur_lv int;
  v_max_lv int;
  v_ms record;
  v_av record;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 보상함을 사용할 수 있습니다.';
  end if;

  -- 2-1) 다른 경로(point_ledger)로 이미 지급된 이벤트 → 대기 행을 수령 완료로 정리 (중복 지급 방지)
  update public.reward_inbox r
     set status = 'claimed',
         claimed_at = coalesce(r.claimed_at, now()),
         meta = coalesce(r.meta, '{}'::jsonb) || jsonb_build_object('reconciled_from_ledger', true)
   where r.user_id = v_uid
     and r.status = 'pending'
     and exists (select 1 from public.point_ledger l where l.user_id = v_uid and l.event_key = r.event_key);
  get diagnostics v_reconciled = row_count;

  -- 2-2) 클라이언트가 계산한 칭호·KR·실행 과제 후보 적립 (최대 60건)
  if p_items is not null and jsonb_typeof(p_items) = 'array' then
    for v_item in
      select t.it from jsonb_array_elements(p_items) with ordinality as t(it, ord)
      order by ord
      limit 60
    loop
      begin
        v_cat := coalesce(v_item->>'category', '');
        if v_cat not in ('title', 'kr') then continue; end if;
        v_event := left(btrim(coalesce(v_item->>'event_key', '')), 140);
        if v_event = '' then continue; end if;
        if v_cat = 'title' and v_event !~ '^title:' then continue; end if;
        if v_cat = 'kr' and v_event !~ '^(kr|task):' then continue; end if;

        -- 이미 원장에 지급 완료된 이벤트는 적립하지 않는다
        if exists (select 1 from public.point_ledger l where l.user_id = v_uid and l.event_key = v_event) then
          continue;
        end if;

        v_pts := greatest(0, least(1000000, coalesce(nullif(v_item->>'points', '')::int, 0)));
        v_title := left(coalesce(nullif(btrim(v_item->>'title', ''), ''), '보상'), 120);
        v_desc := left(coalesce(v_item->>'description', ''), 240);
        v_icon := left(coalesce(nullif(v_item->>'icon', ''), '🎁'), 8);
        v_meta := case when jsonb_typeof(v_item->'meta') = 'object' then v_item->'meta' else '{}'::jsonb end;

        -- v52: 칭호 후보는 서버가 다시 검증한다.
        --   · 순위형 월간 칭호(ace · field_king)는 집계 중(월 마감 전 · 지점 보고일 10일 미만)이면 적립하지 않는다
        --   · 포인트 금액은 클라이언트 값을 믿지 않고 서버 단가(point_title_amount)로 덮어쓴다
        if v_cat = 'title' then
          v_tid := btrim(coalesce(v_meta->>'title_id', ''));
          if v_tid = '' and v_event ~ '^title:life:' then
            v_tid := substring(v_event from '^title:life:(.+)$');
          elsif v_tid = '' and v_event ~ '^title:[0-9]{4}-[0-9]{2}:' then
            v_tid := substring(v_event from '^title:[0-9]{4}-[0-9]{2}:(.+)$');
          end if;
          v_tmonth := null;
          if v_event ~ '^title:[0-9]{4}-[0-9]{2}:' then
            v_tmonth := substring(v_event from '^title:([0-9]{4}-[0-9]{2}):');
          elsif nullif(btrim(coalesce(v_meta->>'month', '')), '') is not null then
            v_tmonth := btrim(v_meta->>'month');
          end if;
          if v_tid in ('ace', 'field_king')
             and private.v52_rank_title_locked(v_tid, coalesce(v_tmonth, public.point_kst_month())) then
            continue;
          end if;
          if exists (select 1 from public.point_title_rewards t where t.title_id = v_tid) then
            v_pts := greatest(0, least(1000000, public.point_title_amount(v_tid)));
            v_meta := v_meta || jsonb_build_object('title_id', v_tid, 'server_points', v_pts);
          end if;
        end if;

        insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
        values (v_uid, v_cat, 'points', v_event, v_title, v_desc, v_icon, v_pts, 0, v_meta)
        on conflict (user_id, event_key) do nothing;
        if found then v_rows := v_rows + 1; end if;
      exception when others then
        -- 잘못된 후보 1건이 전체 적립을 막지 않도록 건너뛴다
        v_idx := v_idx + 1;
      end;
    end loop;
  end if;

  -- 2-3) 시즌 레벨업 보상 — 2027-01-01(KST) 이후 시즌부터 서버가 직접 계산
  v_today := public.point_kst_today();
  if v_today >= date '2027-01-01' then
    v_season_year := extract(year from v_today)::int;
    v_season_q := floor((extract(month from v_today)::int - 1) / 3.0)::int + 1;
    v_season_key := v_season_year::text || '-Q' || v_season_q::text;
    v_season_label := v_season_year::text || ' Q' || v_season_q::text;
    v_season_start := make_date(v_season_year, (v_season_q - 1) * 3 + 1, 1);
    v_season_end := (v_season_start + interval '3 months' - interval '1 day')::date;

    -- 현재 시즌 XP: 출근(일지 1일당) +100 · 세일즈 1건당 +30 · 개발액 1만원당 +10
    select coalesce(round(
             count(distinct r.report_date) * 100
             + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
             + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
           ), 0)
      into v_cur_xp
      from public.daily_performance_reports r
     where r.author_id = v_uid
       and r.report_date between v_season_start and v_season_end;
    v_cur_lv := least(100, 1 + floor(v_cur_xp / 175.0)::int);

    -- 2027-01-01 이후 분기별 최고 레벨(영구 소장 캐릭터 해금 기준)
    select coalesce(max(s.lv), 1)
      into v_max_lv
      from (
        select least(100, 1 + floor(round(
                 count(distinct r.report_date) * 100
                 + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
                 + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
               ) / 175.0)::int) as lv
          from public.daily_performance_reports r
         where r.author_id = v_uid
           and r.report_date >= date '2027-01-01'
         group by extract(year from r.report_date)::int,
                  (floor((extract(month from r.report_date)::int - 1) / 3.0)::int + 1)
      ) s;

    -- 시즌 레벨 마일스톤 보상 (다이아 · 프레임)
    for v_ms in
      select * from (values
        (10,  100, null::text,       null::text),
        (20,  100, null::text,       null::text),
        (30,  100, null::text,       null::text),
        (40,  100, null::text,       null::text),
        (45,  100, null::text,       null::text),
        (50,  100, 'frame_neon',     '네온 시안 프레임'),
        (60,  100, null::text,       null::text),
        (70,  100, null::text,       null::text),
        (75,  100, null::text,       null::text),
        (80,  100, null::text,       null::text),
        (88,  100, null::text,       null::text),
        (90,  100, null::text,       null::text),
        (100, 500, 'frame_gold',     '챔피언 골드 프레임')
      ) as t(level, diamonds, item_id, item_name)
      where t.level <= v_cur_lv
    loop
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, diamonds, item_id, item_name, meta)
      values (
        v_uid, 'levelup',
        case when v_ms.item_id is not null then 'bundle' else 'diamonds' end,
        'seasonlv:' || v_season_key || ':' || v_ms.level::text,
        'Lv.' || v_ms.level::text || ' 달성 보상',
        v_season_label || ' 시즌 Lv.' || v_ms.level::text || ' 달성'
          || case when v_ms.item_id is not null then ' · ' || v_ms.item_name || ' 해금' else '' end,
        '⚡',
        v_ms.diamonds, v_ms.item_id, v_ms.item_name,
        jsonb_build_object('season', v_season_key, 'level', v_ms.level)
      )
      on conflict (user_id, event_key) do nothing;
      if found then v_rows := v_rows + 1; end if;
    end loop;

    -- 캐릭터 해금 알림 (2027-01-01 이후 최고 레벨 기준 · 평생 1회)
    for v_av in
      select * from (values
        ('fox',     '여우',   10),
        ('wolf',    '늑대',   20),
        ('bear',    '곰',     30),
        ('cheetah', '치타',   45),
        ('owl',     '부엉이', 60),
        ('eagle',   '독수리', 75),
        ('tiger',   '호랑이', 88),
        ('lion',    '사자',  100)
      ) as t(id, name, lv)
      where t.lv <= v_max_lv
    loop
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, item_id, item_name, meta)
      values (
        v_uid, 'levelup', 'unlock',
        'unlock:' || v_av.id,
        '🔓 ' || v_av.name || ' 캐릭터 해금!',
        'Lv.' || v_av.lv::text || ' 달성 · 영구 소장',
        '🔓',
        v_av.id, v_av.name,
        jsonb_build_object('avatar_id', v_av.id, 'unlock_level', v_av.lv)
      )
      on conflict (user_id, event_key) do nothing;
      if found then v_rows := v_rows + 1; end if;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'inserted', v_rows, 'reconciled', v_reconciled);
end $$;

-- ---------------------------------------------------------------------------
-- #5. 주말(토·일 KST) 일간 미션 휴식 처리
-- ---------------------------------------------------------------------------
create or replace function private.ensure_daily_missions(p_user_id uuid, p_date date)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_n integer := 0;
begin
  if p_user_id is null or p_date is null or p_date < date '2027-01-04' then
    return 0;
  end if;
  -- v52: 토·일(KST)은 일간 미션 스냅샷을 만들지 않는다.
  if extract(dow from p_date) in (0, 6) then
    return 0;
  end if;
  insert into public.daily_mission_assignments as a
    (user_id, mission_date, slot, mission_key, title, metric, target_value, reward_points, reward_diamonds, baseline_value, reason, meta)
  select p_user_id, p_date, c.slot, c.mission_key, c.title, c.metric, c.target_value, c.reward_points, c.reward_diamonds, c.baseline_value, c.reason, c.meta
    from private.compute_daily_missions(p_user_id, p_date) c
  on conflict (user_id, mission_date, slot) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function private.v46_daily_board(p_uid uuid, p_date date, p_grant boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.point_kst_today();
  v_rec record;
  v_reports integer := 0;
  v_hours numeric := 0;
  v_contacts numeric := 0;
  v_sales numeric := 0;
  v_dev numeric := 0;
  v_done_before integer := 0;
  v_progress numeric := 0;
  v_achieved boolean := false;
  v_pct integer := 0;
  v_granted integer := 0;
  v_inbox text;
  v_items jsonb := '[]'::jsonb;
  v_name text := '';
  v_newhire boolean := false;
  v_win_from date := p_date - 14;
  v_win_to date := p_date - 1;
  v_win_days integer := 0;
begin
  if p_uid is null or p_date is null or p_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant,
      'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;

  -- v52: 토·일(KST)은 일간 미션을 발급하지 않고 휴식 플래그만 돌려준다 (적립 0 · 스냅샷 0)
  if extract(dow from p_date) in (0, 6) then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant, 'rest_day', true,
      'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;

  if p_grant then
    perform private.ensure_daily_missions(p_uid, p_date);
  end if;

  select coalesce(p.full_name, '') into v_name from public.profiles p where p.id = p_uid;
  v_newhire := private.v46_is_new_hire(p_uid, p_date);

  select count(*), coalesce(sum(r.field_hours), 0), coalesce(sum(r.contacts), 0), coalesce(sum(r.sales), 0),
         coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_reports, v_hours, v_contacts, v_sales, v_dev
    from public.daily_performance_reports r
   where r.author_id = p_uid and r.report_date = p_date;

  -- #11/#12 (v47): 기준선과 같은 '최신 14근무일(14행)' 수 — 1/1~1/3 휴일 0건 일지 제외
  select count(*) into v_win_days
    from (
      select r.report_date
        from public.daily_performance_reports r
       where r.author_id = p_uid
         and r.report_date < p_date
         and coalesce(r.development_amount, 0) < 100
         and not (
           r.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(r.sales, 0) = 0
           and coalesce(r.contacts, 0) = 0
         )
       order by r.report_date desc
       limit 14
    ) w;

  for v_rec in select * from private.v46_daily_rows(p_uid, p_date, p_grant) t loop
    if v_rec.slot = 4 then
      v_progress := v_done_before;
      v_achieved := (v_done_before >= 3);
    else
      v_progress := case v_rec.metric
        when 'report_exists' then v_reports
        when 'field_hours' then v_hours
        when 'contacts' then v_contacts
        when 'sales' then v_sales
        when 'development_amount' then v_dev
        else 0 end;
      v_achieved := (v_progress >= v_rec.target_value);
      if v_achieved then v_done_before := v_done_before + 1; end if;
    end if;

    v_pct := case when v_rec.target_value > 0
                  then least(100, greatest(0, round(v_progress / v_rec.target_value * 100)::int))
                  else (case when v_achieved then 100 else 0 end) end;

    -- 자동 적립 (중복 지급 0 · 슬롯 1 은 기존 claim_daily_point 와 이중 지급 차단)
    if p_grant and v_achieved then
      if v_rec.slot = 1 and exists (
        select 1 from public.point_ledger l
         where l.user_id = p_uid and l.event_key = 'daily:' || to_char(p_date, 'YYYY-MM-DD')
      ) then
        null;
      else
        insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
        values (p_uid, 'special',
          case when v_rec.reward_points > 0 and v_rec.reward_diamonds > 0 then 'bundle'
               when v_rec.reward_diamonds > 0 then 'diamonds' else 'points' end,
          left(v_rec.mission_key, 140),
          left('일간 미션 · ' || v_rec.title, 120),
          left(v_rec.reason, 240),
          coalesce(nullif(v_rec.meta->>'icon', ''), 'sparkle'),
          v_rec.reward_points, v_rec.reward_diamonds,
          jsonb_build_object('source', 'daily_mission', 'mission_date', to_char(p_date, 'YYYY-MM-DD'),
                             'slot', v_rec.slot, 'metric', v_rec.metric, 'target', v_rec.target_value,
                             'baseline', v_rec.baseline_value))
        on conflict (user_id, event_key) do nothing;
        if found then v_granted := v_granted + 1; end if;
      end if;
    end if;

    v_inbox := null;
    select rb.status into v_inbox
      from public.reward_inbox rb
     where rb.user_id = p_uid and rb.event_key = v_rec.mission_key
     limit 1;
    if not found then v_inbox := null; end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'slot', v_rec.slot,
      'mission_key', v_rec.mission_key,
      'title', v_rec.title,
      'metric', v_rec.metric,
      'target_value', v_rec.target_value,
      'baseline_value', v_rec.baseline_value,
      'reward_points', v_rec.reward_points,
      'reward_diamonds', v_rec.reward_diamonds,
      'reason', v_rec.reason,
      'meta', v_rec.meta,
      'progress_value', v_progress,
      'achieved', v_achieved,
      'pct', v_pct,
      'event_key', v_rec.mission_key,
      'inbox_status', v_inbox));
  end loop;

  return jsonb_build_object(
    'ok', true, 'active', true, 'preview', not p_grant, 'rest_day', false,
    'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
    'name', v_name, 'new_hire', v_newhire,
    'window', jsonb_build_object('from', to_char(v_win_from, 'YYYY-MM-DD'), 'to', to_char(v_win_to, 'YYYY-MM-DD'), 'days', v_win_days),
    'granted', v_granted, 'all_clear_done', (v_done_before >= 3),
    'assignments', v_items);
end $$;

-- ---------------------------------------------------------------------------
-- #6. '필드 시간 +5%' 목표 계단 폭주 방지 (평균 4.0h 이상은 페이스 유지 · +5% 상한 4.0h)
-- ---------------------------------------------------------------------------
create or replace function private.compute_daily_missions(p_user_id uuid, p_date date)
returns table (
  slot integer,
  mission_key text,
  title text,
  metric text,
  target_value numeric,
  reward_points integer,
  reward_diamonds integer,
  baseline_value numeric,
  reason text,
  meta jsonb
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_rows integer := 0;
  v_avg_h numeric := 0;
  v_avg_c numeric := 0;
  v_avg_s numeric := 0;
  v_avg_dev numeric := 0;
  v_last_date date;
  v_last_sales numeric := 0;
  v_new boolean := false;
  v_target numeric := 0;
  v_win_label text := '첫 기록 기준 ';
  v_key_prefix text := 'daily_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':';
begin
  -- #11: 캘린더 창이 아니라 실제 기록 행 중 최신 14행(최대 14근무일)의 평균.
  --      · development_amount >= 100 이상치 행 제외
  -- #12: 2027-01-01~01-03 휴일의 0건 일지(세일즈 0 & 컨택 0)는 근무일 기록이 아니므로 제외.
  select count(*),
         coalesce(avg(r.field_hours), 0),
         coalesce(avg(r.contacts), 0),
         coalesce(avg(r.sales), 0),
         coalesce(avg(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_rows, v_avg_h, v_avg_c, v_avg_s, v_avg_dev
    from (
      select x.field_hours, x.contacts, x.sales, x.development_amount
        from public.daily_performance_reports x
       where x.author_id = p_user_id
         and x.report_date < p_date
         and coalesce(x.development_amount, 0) < 100
         and not (
           x.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(x.sales, 0) = 0
           and coalesce(x.contacts, 0) = 0
         )
       order by x.report_date desc
       limit 14
    ) r;

  if v_rows > 0 then
    v_win_label := '최근 ' || v_rows || '근무일 평균 ';
  end if;

  -- 직전 근무일(마지막 기록일) — #12 휴일 0건 일지는 건너뛴다.
  select max(r.report_date) into v_last_date
    from public.daily_performance_reports r
   where r.author_id = p_user_id
     and r.report_date < p_date
     and coalesce(r.development_amount, 0) < 100
     and not (
       r.report_date between date '2027-01-01' and date '2027-01-03'
       and coalesce(r.sales, 0) = 0
       and coalesce(r.contacts, 0) = 0
     );

  if v_last_date is not null then
    select coalesce(sum(r.sales), 0) into v_last_sales
      from public.daily_performance_reports r
     where r.author_id = p_user_id and r.report_date = v_last_date;
  end if;

  v_new := private.v46_is_new_hire(p_user_id, p_date);

  -- 슬롯 1 (고정 · 습관) — 오늘 업무일지 등록 +100P
  slot := 1;
  mission_key := v_key_prefix || '1';
  title := '오늘 업무일지 등록';
  metric := 'report_exists';
  target_value := 1;
  reward_points := 100;
  reward_diamonds := 0;
  baseline_value := null;
  reason := '업무일지 1건을 등록하면 자동 달성';
  meta := jsonb_build_object('role', 'habit', 'icon', 'check', 'window_days', v_rows, 'window_mode', 'last14_workdays');
  return next;

  -- 슬롯 2 (결손 · 기본기) — 필드 시간(<6.0h) 또는 컨택 +5% (+150P)
  slot := 2;
  reward_points := 150;
  reward_diamonds := 0;
  if v_avg_h < 6.0 then
    -- v52: '필드 시간 +5%' 목표 계단 폭주 방지
    --   · 최근 평균이 이미 4.0h 이상이면 지금 페이스 유지(평균을 0.5h 단위 내림, 최소 4.0h)
    --   · 4.0h 미만이면 +5% 성장 목표에 상한 4.0h → 매일 4.0h를 내면 4.0h에서 안정적으로 달성
    if v_avg_h >= 4.0 then
      v_target := least(7.5, greatest(4.0, floor(v_avg_h * 2) / 2));
      mission_key := v_key_prefix || '2';
      title := '필드 시간 유지';
      metric := 'field_hours';
      target_value := v_target;
      baseline_value := round(v_avg_h, 2);
      reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                || trim(to_char(v_target, 'FM999990.0')) || 'h (지금 페이스 유지 · 최대 7.5h)';
      meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 7.5,
                                 'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                 'mode', 'hold', 'ceiling', 4.0);
    else
      v_target := least(4.0, greatest(0.2, round(v_avg_h * 1.05, 1), round(v_avg_h + 0.2, 1)));
      mission_key := v_key_prefix || '2';
      title := '필드 시간 +5%';
      metric := 'field_hours';
      target_value := v_target;
      baseline_value := round(v_avg_h, 2);
      reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                || trim(to_char(v_target, 'FM999990.0')) || 'h (+5% · 최대 4.0h)';
      meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 4.0,
                                 'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                 'mode', 'grow', 'ceiling', 4.0);
    end if;
  else
    v_target := least(50, greatest(1, ceil(v_avg_c * 1.05)));
    mission_key := v_key_prefix || '2';
    title := '컨택 +5%';
    metric := 'contacts';
    target_value := v_target;
    baseline_value := round(v_avg_c, 2);
    reason := v_win_label || trim(to_char(round(v_avg_c, 1), 'FM999990.0')) || '명 → 오늘 '
              || trim(to_char(v_target, 'FM9999990')) || '명 (+5% · 상한 50명)';
    meta := jsonb_build_object('role', 'foundation', 'branch', 'contacts', 'icon', 'bolt', 'cap', 50,
                               'avg', round(v_avg_c, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
  end if;
  return next;

  -- 슬롯 3 (성장 · 효율) — 신입은 금액 미션 절대 금지 (+200P)
  slot := 3;
  reward_points := 200;
  reward_diamonds := 0;
  if v_new then
    metric := 'sales';
    target_value := 1;
    baseline_value := round(v_avg_s, 2);
    if v_last_date is not null and v_last_sales = 0 then
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 기록 (탈제로)';
      reason := '신입 · 직전 일지 0건 → 오늘 1건 이상 기록';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    elsif v_last_date is null or v_avg_s < 1 then
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 기록 (탈제로)';
      reason := '신입 · 오늘 1건 이상 기록하면 자동 달성';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    else
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 유지';
      reason := '신입 · 평균 ' || trim(to_char(round(v_avg_s, 1), 'FM999990.0')) || '건 페이스 → 오늘 1건+ 유지';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', false,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    end if;
  elsif v_last_date is not null and v_last_sales = 0 then
    mission_key := v_key_prefix || '3';
    title := '탈제로 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    baseline_value := round(v_avg_s, 2);
    reason := '직전 근무일 0건 → 오늘 1건 이상 (탈제로)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'zero_rebound', 'icon', 'target',
                               'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
  else
    v_target := greatest(0.5, round(v_avg_dev * 1.05, 1));
    mission_key := v_key_prefix || '3';
    title := '개발액 +5%';
    metric := 'development_amount';
    target_value := v_target;
    baseline_value := round(v_avg_dev, 2);
    reason := v_win_label || (case when v_avg_dev < 1 then trim(to_char(round(v_avg_dev, 2), 'FM999990.00'))
                                    else trim(to_char(round(v_avg_dev, 1), 'FM999990.0')) end) || '만 → 오늘 '
              || trim(to_char(v_target, 'FM999990.0')) || '만 (+5%)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'dev_plus5', 'icon', 'target',
                               'avg', round(v_avg_dev, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
  end if;
  return next;

  -- 슬롯 4 (올클리어 보너스) — 슬롯 1·2·3 모두 달성 시 자동 적립 (+100P · 💎5)
  slot := 4;
  mission_key := v_key_prefix || '4';
  title := '일간 미션 올클리어 보너스';
  metric := 'all_clear';
  target_value := 3;
  reward_points := 100;
  reward_diamonds := 5;
  baseline_value := null;
  reason := '오늘 미션 3종을 모두 달성하면 자동 적립';
  meta := jsonb_build_object('role', 'bonus', 'icon', 'sparkle');
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 실행 권한 재확인 (authenticated 만 · private 은 외부 노출 차단)
-- ---------------------------------------------------------------------------
revoke all on function public.claim_title_point(text, text) from public, anon;
grant execute on function public.claim_title_point(text, text) to authenticated;
revoke all on function public.reward_inbox_sync(jsonb) from public, anon;
grant execute on function public.reward_inbox_sync(jsonb) to authenticated;
revoke all on function private.branch_member_titles(uuid, text) from public, anon, authenticated;
revoke all on function private.v46_daily_board(uuid, date, boolean) from public, anon, authenticated;
revoke all on function private.ensure_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;

-- 끝. 적용 후 확인:
--   private.v52_branch_report_days(text) · private.v52_rank_title_locked(text, text)
--   public.claim_title_point: 순위형 월간 칭호 집계 중 PT400
--   public.reward_inbox_sync: ace · field_king 미적립 · title points = point_title_amount
--   public.get_my_daily_missions('2027-01-09') → rest_day true · assignments [] · granted 0
--   private.compute_daily_missions: 평균 4.0h 이상 '필드 시간 유지'(0.5h 단위 내림) · 미만 '필드 시간 +5%'(상한 4.0h)
-- ============================================================================
