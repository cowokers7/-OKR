-- ============================================================================
-- Champions OKR · 💎 v68 부속 (2027-01-02 사용자 확정 지시 반영)
--  ① 평생 칭호 baseline 등록 + 소급 pending 보상 회수 (박준서 4건 · 이도건 4건)
--  ② 2027-01 월간 칭호 35종은 2027-01-04(월)부터 집계 (1/1~1/3 보고서 제외 · 2027-02 이후는 1일부터)
--
-- 배경 (사용자 지시)
--  · "평생 칭호라면 보유 상태로 만들어주고 따로 보관함에 넣어서 받게 하지마"
--  · "월간 칭호는 1월 4일부터 데이터 집계해서 적용 시작해"
--
-- 변경 범위 (기존 행 불변 원칙 · 지정한 8행만 정확히 정리)
--  1) baseline_unlocked_titles +8행 (박준서 hours_1000·map_master·three_million_club·million_field /
--                                    이도건 veteran·nomad·million_field·town_explorer) — ON CONFLICT DO NOTHING
--     → 이미 보유한 평생 칭호(baseline)는 claim_title_point·reward_inbox_sync 후보에서 제외된다(기존 규칙 그대로).
--  2) reward_inbox pending 8행(51,500P) 삭제 — 위 8개 event_key · user_id · id 정확히 일치하는 행만. 36 → 28행.
--  3) title_earn_history 의 같은 8건(period_key = 'lifetime') 삭제 — 10 → 2행(관리자 2027-01 월간 2건은 유지).
--  4) private.branch_member_titles:
--       2027-01 이면 v_from = greatest(2027-01-01, 2027-01-04) → 월간 지표·순위(ace·field_king) 모두 1/4부터 집계.
--       평생(l_*) 지표는 기존대로 전체 기간(2026년 포함) 누적.
--  5) private.v52_branch_report_days: 2027-01 은 report_date >= 2027-01-04 만 센다 (순위형 월간 칭호 잠금 기준).
--  6) public.reward_inbox_sync: 2027-01 월간 칭호(period_key '2027-01') 후보는 오늘(KST) < 2027-01-04 이면 적립하지 않는다.
--  · point_ledger(26행) · 관리자 잔액 · 다른 reward_inbox 행은 건드리지 않는다. 멱등(재적용 안전).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) 평생 칭호 8건 baseline 등록 (보유 상태 유지 · 보상함 지급 없음)
-- ---------------------------------------------------------------------------
insert into public.baseline_unlocked_titles (user_id, title_id, scope, captured_at)
values
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'hours_1000', 'lifetime', date '2026-12-31'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'map_master', 'lifetime', date '2026-12-31'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'million_field', 'lifetime', date '2026-12-31'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'three_million_club', 'lifetime', date '2026-12-31'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'million_field', 'lifetime', date '2026-12-31'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'nomad', 'lifetime', date '2026-12-31'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'town_explorer', 'lifetime', date '2026-12-31'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'veteran', 'lifetime', date '2026-12-31')
on conflict (user_id, title_id) do nothing;

-- ---------------------------------------------------------------------------
-- 2) 소급 pending 8행(51,500P · 💎0) 정확히 삭제 — id·user_id·event_key·category·status 모두 일치
-- ---------------------------------------------------------------------------
delete from public.reward_inbox r
 where r.id in (
    '68141a36-bd9d-4980-bcd2-65090a3bab20'::uuid,
    '8ca9e323-119f-4a56-9930-e4e0940e529c'::uuid,
    '860c8ce6-1a39-4014-9508-0fc40684eec7'::uuid,
    '68c76ce9-1785-4542-8fc6-53d82b17af91'::uuid,
    'b3c89867-835e-4f3c-8d94-9c0b8cd8e255'::uuid,
    '7c3da1bc-ee36-46e9-a9d4-c38e9a5d6cdf'::uuid,
    '4d9792be-f3d4-4ef3-a8e4-21f71d09a509'::uuid,
    'ebcad00f-794a-4341-95fb-2764eaf7c11d'::uuid
   )
   and r.category = 'title'
   and r.status = 'pending'
   and r.event_key in (
    'title:life:hours_1000',
    'title:life:map_master',
    'title:life:million_field',
    'title:life:three_million_club',
    'title:life:million_field',
    'title:life:nomad',
    'title:life:town_explorer',
    'title:life:veteran'
   );

-- ---------------------------------------------------------------------------
-- 3) 같은 8건의 title_earn_history (period_key = 'lifetime') 삭제
-- ---------------------------------------------------------------------------
delete from public.title_earn_history h
 using (values
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'hours_1000'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'map_master'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'million_field'),
    ('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'three_million_club'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'million_field'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'nomad'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'town_explorer'),
    ('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'veteran')
 ) as d(user_id, title_id)
 where h.user_id = d.user_id
   and h.title_id = d.title_id
   and h.period_key = 'lifetime';

-- ---------------------------------------------------------------------------
-- 4) private.branch_member_titles — 2027-01 월간 칭호 집계 시작일 2027-01-04
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.branch_member_titles(p_uid uuid, p_month text DEFAULT NULL::text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  w_optin_days integer := 0;
begin
  if v_month is null or v_month !~ '^[0-9]{4}-[0-9]{2}$' then
    select to_char(max(report_date), 'YYYY-MM') into v_month from public.daily_performance_reports where author_id = p_uid;
  end if;
  if v_month is null then v_month := to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM'); end if;
  v_from := (v_month || '-01')::date;
  v_to := (v_from + interval '1 month - 1 day')::date;
  -- v68: 2027-01 월간 칭호는 1/4(월)부터 집계 — 1/1~1/3 보고서는 2027-01 월간 칭호 판정에서 제외한다.
  --      2027-02 이후 달은 기존대로 1일부터 집계한다.
  if v_month = '2027-01' then
    v_from := greatest(v_from, date '2027-01-04');
  end if;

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
      and (v_month <> '2027-01' or r.report_date >= date '2027-01-04')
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
  -- v57: 주말 스페셜 칭호 — [오늘 나가요] opt-in 한 주말에 실제 업무일지가 있는 날 수
  select count(*) into w_optin_days
    from public.weekend_mission_optin o
    join public.daily_performance_reports r
      on r.author_id = o.user_id and r.report_date = o.mission_date
   where o.user_id = p_uid;
  if w_optin_days >= 1 then v_res := array_append(v_res, 'weekend_pioneer'); end if;
  if w_optin_days >= 3 then v_res := array_append(v_res, 'weekend_champion'); end if;
  return v_res;
end $function$;

-- ---------------------------------------------------------------------------
-- 5) private.v52_branch_report_days — 2027-01 은 1/4부터 센다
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
         -- v68: 2027-01 은 1/4부터 집계 (1/1~1/3 제외 · 2027-02 이후는 1일부터)
         and (p_month <> '2027-01' or r.report_date >= date '2027-01-04')
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- 6) public.reward_inbox_sync — 2027-01 월간 칭호는 2027-01-04 이전 자동 적립 금지
-- ---------------------------------------------------------------------------
create or replace function public.reward_inbox_sync(p_items jsonb DEFAULT '[]'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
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
  v_period_key text;
  v_is_repeat boolean := false;
  v_kr_diamonds constant integer := 150;   -- v68: KR 100% 완료 💎150 (1,500P 의 50% 전환)
  v_task_diamonds constant integer := 25;  -- v68: 실행 과제 완료 💎25 (250P 의 50% 전환)
  v_type text;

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
        v_dia := 0;
        v_title := left(coalesce(nullif(btrim(v_item->>'title', ''), ''), '보상'), 120);
        v_desc := left(coalesce(v_item->>'description', ''), 240);
        v_icon := left(coalesce(nullif(v_item->>'icon', ''), '🎁'), 8);
        v_meta := case when jsonb_typeof(v_item->'meta') = 'object' then v_item->'meta' else '{}'::jsonb end;

        -- v52/v68: 칭호 후보는 서버가 다시 검증·계산한다.
        --   · 순위형 월간 칭호(ace · field_king)는 집계 중(월 마감 전 · 지점 보고일 10일 미만)이면 적립하지 않는다
        --   · 포인트 = point_title_amount_for(v68 절반 배점 · 반복 25% 최소 125P)
        --   · 다이아 = point_title_diamonds_for(v68 전환 다이아 · 반복 25% 최소 5💎)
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
            -- v53 #4: 같은 월간 칭호의 반복 달은 재도전 보너스(25% · 최소 125P · 기본값 상한)로 서버 재계산 + 이력 기록
            v_period_key := case when coalesce(v_meta->>'scope', '') = 'lifetime' or v_event ~ '^title:life:' then 'lifetime'
                                 else coalesce(v_tmonth, public.point_kst_month()) end;
            -- v68: 2027-01 월간 칭호는 1/4(월)부터 집계 — 2027-01-04 이전에는 2027-01 월간 칭호를 자동 적립하지 않는다
            --      (1/1~1/3 보고서는 2027-01 월간 칭호 판정에서 제외 · 2027-02 이후 달은 기존대로)
            if v_period_key = '2027-01' and public.point_kst_today() < date '2027-01-04' then
              continue;
            end if;
            -- v68: 2026-12-31 기준 이미 보유한 평생 칭호(baseline)는 보상함에 넣지 않는다 (보유 상태 유지 · 수령 없음)
            if v_period_key = 'lifetime'
               and exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = v_tid) then
              continue;
            end if;
            v_is_repeat := (v_period_key <> 'lifetime' and exists (
              select 1 from public.title_earn_history h
               where h.user_id = v_uid and h.title_id = v_tid
                 and h.period_key <> 'lifetime' and h.period_key < v_period_key));
            v_pts := greatest(0, least(1000000, public.point_title_amount_for(v_tid, v_uid, v_period_key)));
            v_dia := greatest(0, least(1000000, public.point_title_diamonds_for(v_tid, v_uid, v_period_key)));
            v_meta := v_meta || jsonb_build_object('title_id', v_tid, 'server_points', v_pts, 'server_diamonds', v_dia,
                                                   'period_key', v_period_key, 'repeat', v_is_repeat);
            insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)
            values (v_uid, v_tid, v_period_key, v_is_repeat, v_pts, now())
            on conflict (user_id, title_id, period_key) do update
              set points_awarded = greatest(public.title_earn_history.points_awarded, excluded.points_awarded),
                  is_repeat = public.title_earn_history.is_repeat or excluded.is_repeat;
          end if;
        elsif v_cat = 'kr' then
          -- v68: KR · 실행 과제도 서버 단가로 덮어쓴다 (v68: KR 1,500P·💎150 / 과제 250P·💎25)
          if v_event ~ '^task:' then
            v_pts := null;
            select coalesce(i.reward_points, (select s.initiative_points from public.point_settings s where s.id = 1), 250)
              into v_pts
              from public.initiatives i
             where i.id::text = coalesce(nullif(v_meta->>'initiative_id', ''), substring(v_event from '^task:(.+)$'))
               and i.assigned_to = v_uid;
            if v_pts is null then
              v_pts := coalesce((select s.initiative_points from public.point_settings s where s.id = 1), 250);
            end if;
            v_dia := v_task_diamonds;
            v_meta := v_meta || jsonb_build_object('source', 'task', 'server_points', v_pts, 'server_diamonds', v_dia);
          else
            v_pts := null;
            select coalesce(k.reward_points, (select s.kr_points from public.point_settings s where s.id = 1), 1500)
              into v_pts
              from public.key_results k
             where k.id::text = coalesce(nullif(v_meta->>'kr_id', ''), substring(v_event from '^kr:[^:]+:(.+)$'))
               and k.owner_id = v_uid;
            if v_pts is null then
              v_pts := coalesce((select s.kr_points from public.point_settings s where s.id = 1), 1500);
            end if;
            v_dia := v_kr_diamonds;
            v_meta := v_meta || jsonb_build_object('source', 'kr', 'server_points', v_pts, 'server_diamonds', v_dia);
          end if;
        end if;

        v_pts := greatest(0, least(1000000, coalesce(v_pts, 0)));
        v_dia := greatest(0, least(1000000, coalesce(v_dia, 0)));
        v_type := case when v_pts > 0 and v_dia > 0 then 'bundle'
                       when v_dia > 0 then 'diamonds' else 'points' end;

        insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
        values (v_uid, v_cat, v_type, v_event, v_title, v_desc, v_icon, v_pts, v_dia, v_meta)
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
    v_cur_lv := least(100, 1 + floor(v_cur_xp / 140.0)::int);

    -- 2027-01-01 이후 분기별 최고 레벨(영구 소장 캐릭터 해금 기준)
    select coalesce(max(s.lv), 1)
      into v_max_lv
      from (
        select least(100, 1 + floor(round(
                 count(distinct r.report_date) * 100
                 + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
                 + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
               ) / 140.0)::int) as lv
          from public.daily_performance_reports r
         where r.author_id = v_uid
           and r.report_date >= date '2027-01-01'
         group by extract(year from r.report_date)::int,
                  (floor((extract(month from r.report_date)::int - 1) / 3.0)::int + 1)
      ) s;

    -- 시즌 레벨 마일스톤 보상 (다이아)
    for v_ms in
      select * from (values
        (10,  100, null::text,       null::text),
        (20,  100, null::text,       null::text),
        (30,  100, null::text,       null::text),
        (40,  100, null::text,       null::text),
        (45,  100, null::text,       null::text),
        (50,  100, null::text,       null::text), -- v57: 프레임 삭제로 아이템 보상 제거
        (60,  100, null::text,       null::text),
        (70,  100, null::text,       null::text),
        (75,  100, null::text,       null::text),
        (80,  100, null::text,       null::text),
        (88,  100, null::text,       null::text),
        (90,  100, null::text,       null::text),
        (100, 500, null::text,       null::text)  -- v57: 프레임 삭제로 아이템 보상 제거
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
end $function$;

revoke all on function private.branch_member_titles(uuid, text) from public, anon, authenticated;
revoke all on function private.v52_branch_report_days(text) from public, anon, authenticated;

-- 끝. 적용 후 확인:
--   baseline_unlocked_titles 238 → 246행 (박준서 26→30 · 이도건 11→15)
--   reward_inbox 36 → 28행 (pending 8 → 0 · claimed 28 그대로) · title_earn_history 10 → 2행
--   point_ledger 26행 · 관리자 잔액 100,009,200P 불변
--   private.branch_member_titles(uid,'2027-01') → 1/1~1/3 보고서 제외, 1/4부터 집계
--   reward_inbox_sync(monthly 2027-01 후보) → 2027-01-04 이전 inserted 0
-- ============================================================================
