-- ============================================================================
-- Champions OKR · 💎 v67 — 일간 미션 포인트 절반 → 다이아 전환 (DB)
-- 2027-01-02 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전 · 기존 보상 행 불변)
--
-- 목적
--   1일 최대 550P(v46) → 포인트 50% 축소 + 축소분을 다이아로 전환.
--   · 전환 비율: 축소 포인트 10P ≈ 1.1💎 (10P ≈ 1~1.5💎 범위)
--   · 깔끔한 정수 배점: 50P/75P/100P + 다이아 5/10/15
--
-- ┌ 평일(월~금) 일간 미션 ────────────────────────────────────────────────────┐
-- │ 슬롯 │ 미션                          │ Before      │ After              │
-- │  1   │ 오늘 업무일지 등록            │ 100P        │ +50P · 💎5         │
-- │  2   │ 필드 시간 / 컨택 +5%          │ 150P        │ +75P · 💎10        │
-- │  3   │ 개발액 +5% / 탈제로 / 신입 1건+│ 200P        │ +100P · 💎10       │
-- │  4   │ 일간 미션 올클리어 보너스      │ 100P · 💎5  │ +50P · 💎10        │
-- │ 합계 │                               │ 550P · 💎5  │ 275P · 💎35 (P 50%)│
-- └──────────────────────────────────────────────────────────────────────────┘
-- ┌ 주말 [오늘 나가요] 자율 보너스(v53) ─────────────────────────────────────┐
-- │ 슬롯 │ 미션              │ Before      │ After            │
-- │  1   │ 주말 출석          │ 150P        │ +75P · 💎10      │
-- │  2   │ 오늘 1건+ 달성     │ 300P        │ +150P · 💎15     │
-- │  4   │ 주말 올클리어 보너스│ 0P · 💎10   │ 0P · 💎10 (유지) │
-- │ 합계 │                    │ 450P · 💎10 │ 225P · 💎35      │
-- └──────────────────────────────────────────────────────────────────────────┘
--
--   · reward_inbox / point_ledger / daily_mission_assignments 의 기존 행은 일절 수정·삭제하지 않는다.
--   · v46_daily_board · ensure_daily_missions · claim_reward_inbox 는 reward_points/diamonds 를
--     그대로 읽어 쓰므로 변경 없이 호환된다 (points>0 이고 diamonds>0 → reward_type 'bundle').
--   · point_settings.daily_report_points 100 → 50 (레거시 claim_daily_point · 안내 문구 일치).
--     이미 적립된 point_ledger 행의 delta 는 그대로 유지된다.
--
-- 선행: 202701010005_v46_tutorial_and_dynamic_daily_missions.sql,
--       202701010007_v52_rookie_fixes.sql,
--       202701010008_v53_architecture_and_weekend.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) 레거시 일지 등록 기본 포인트 100 → 50 (한 번만 반영 · 멱등)
-- ---------------------------------------------------------------------------
update public.point_settings
   set daily_report_points = 50
 where id = 1
   and daily_report_points = 100;

-- ---------------------------------------------------------------------------
-- 2) private.compute_daily_missions — v53 본문 유지 + 보상 배점만 v67 로 교체
--    (대상·판정 로직·기준선·신입 가드·주말 분기 100% 동일)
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
  -- v53 #6: 주말 [오늘 나가요] 보너스 3종 (v46_daily_board · ensure_daily_missions 가 opt_in 확인 후 발급)
  -- v67: 출석 150P → 75P·💎10 / 1건+ 300P → 150P·💎15 / 올클리어 💎10 유지
  if extract(dow from p_date) in (0, 6) then
    slot := 1;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':1';
    title := '주말 출석';
    metric := 'report_exists';
    target_value := 1;
    reward_points := 75;
    reward_diamonds := 10;
    baseline_value := null;
    reason := '주말에 일지를 1건 등록하면 자동 달성 (+75P · 다이아 10)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'check');
    return next;
    slot := 2;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':2';
    title := '오늘 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    reward_points := 150;
    reward_diamonds := 15;
    baseline_value := null;
    reason := '주말에 세일즈 1건 이상 기록하면 자동 달성 (+150P · 다이아 15)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'target');
    return next;
    slot := 4;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':4';
    title := '주말 올클리어 보너스';
    metric := 'all_clear';
    target_value := 2;
    reward_points := 0;
    reward_diamonds := 10;
    baseline_value := null;
    reason := '주말 보너스 미션 2개를 모두 달성하면 자동 적립 (+10 다이아)';
    meta := jsonb_build_object('role', 'weekend_bonus', 'source', 'weekend_mission', 'icon', 'sparkle');
    return next;
    return;
  end if;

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

  -- 슬롯 1 (고정 · 습관) — 오늘 업무일지 등록 +50P · 💎5
  slot := 1;
  mission_key := v_key_prefix || '1';
  title := '오늘 업무일지 등록';
  metric := 'report_exists';
  target_value := 1;
  reward_points := 50;
  reward_diamonds := 5;
  baseline_value := null;
  reason := '업무일지 1건을 등록하면 자동 달성';
  meta := jsonb_build_object('role', 'habit', 'icon', 'check', 'window_days', v_rows, 'window_mode', 'last14_workdays');
  return next;

  -- 슬롯 2 (결손 · 기본기) — 필드 시간(<6.0h) 또는 컨택 +5% (+75P · 💎10)
  slot := 2;
  reward_points := 75;
  reward_diamonds := 10;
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

  -- 슬롯 3 (성장 · 효율) — 신입은 금액 미션 절대 금지 (+100P · 💎10)
  slot := 3;
  reward_points := 100;
  reward_diamonds := 10;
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

  -- 슬롯 4 (올클리어 보너스) — 슬롯 1·2·3 모두 달성 시 자동 적립 (+50P · 💎10)
  slot := 4;
  mission_key := v_key_prefix || '4';
  title := '일간 미션 올클리어 보너스';
  metric := 'all_clear';
  target_value := 3;
  reward_points := 50;
  reward_diamonds := 10;
  baseline_value := null;
  reason := '오늘 미션 3종을 모두 달성하면 자동 적립';
  meta := jsonb_build_object('role', 'bonus', 'icon', 'sparkle');
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 3) 실행 권한 (기존과 동일 · authenticated 만 · private 은 외부 노출 차단)
-- ---------------------------------------------------------------------------
revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;

-- 끝. 적용 후 확인:
--   private.compute_daily_missions(uid, '2027-01-04') → 50/75/100/50 + 💎5/10/10/10
--   private.compute_daily_missions(uid, '2027-01-09') → 주말 75/150/0 + 💎10/15/10
--   public.point_settings.daily_report_points = 50
--   reward_inbox / point_ledger / daily_mission_assignments 기존 행 불변
-- ============================================================================
