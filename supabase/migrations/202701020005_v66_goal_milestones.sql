-- ============================================================================
-- v66 (2027-01-02) — 주간·월간 목표 마일스톤 보상 (보상함 자동 적립 · DB 멱등 가드)
--
-- 확정 스펙
--  1) 주간 마일스톤 (weekly_pace · 기준 = 본인 월 목표 ÷ 4 · 월~일 KST · 이번 달 구간만)
--       25% +50P · 50% +100P · 75% +150P · 100% +300P · 💎10   (주당 풀클리어 600P · 💎10)
--  2) 월간 마일스톤 (monthly_kr · 기준 = 본인 O1 개인 월 목표 KR · 1일~말일 KST)
--       25% +150P · 50% +250P · 75% +350P · 100% +500P · 💎20 · 120% +400P · 💎30
--       (월간 풀클리어 1,650P · 💎50)
--
-- 설계 원칙
--  · 서버 SECURITY DEFINER RPC 가 daily_performance_reports 합계로 직접 판정한다
--    (클라이언트 금액 입력을 받는 파라미터 자체가 없다 · p_date 는 오늘(KST)만 허용).
--  · 지급 단위는 기존 보상함(reward_inbox) — category 'special' 재사용:
--    기존 claim_reward_inbox() 의 special 경로(point_ledger kind 'manual',
--    event_key 'reward:<reward_inbox.id>') · RewardRevealModal · 보상함 배지가 100% 그대로 동작한다.
--  · 멱등 키: reward_inbox UNIQUE(user_id, event_key) + ON CONFLICT DO NOTHING
--      주간  milestone:week:{week_start(월요일 YYYY-MM-DD)}:{uid}:{tier}
--      월간  milestone:month:{ym YYYY-MM}:{uid}:{tier}
--    재호출·동시 호출·앱 재실행에도 단계별 1회만 적립된다.
--  · 소급/조작 차단
--      - p_date 가 오늘(KST)과 다르면 지급하지 않는다 (과거 주차·과거 월 소급 0).
--      - 2027-01-01 이전 날짜는 'before_start' 로 차단.
--      - 집계 하한은 greatest(주 시작/월 시작, 2027-01-01) — 2026년 실적은 어느 마일스톤에도
--        넣지 않는다 (v52 getWeeklyPace 의 '이번 달 구간만' 규칙과 동일).
--      - development_amount 이상치 규칙(0 < x < 100)은 v45.ts normalizeDev · v41 kr_auto ·
--        get_branch_o1_progress_pct 와 100% 동일. 단위는 만원.
--      - 본인 O1 개인 월 목표(target_value)가 없거나 <= 0 이면 지급 0 (reason 'no_target').
--  · 기존 monthly_kr 완료 보상과의 관계 (중복 과지급 없음)
--      - 기존: reward_inbox_sync 가 보상함에 category 'kr' 후보를 적립하고, 수령 시
--        claim_kr_point(kr_id, period) 가 point_ledger(kind 'kr', event_key 'kr:{kr_id}:{period}')
--        으로 1회 지급(기본 3,000P)한다. 이 경로는 v66 에서 손대지 않는다.
--      - 신규: 월간 마일스톤은 'milestone:month:...' 라는 전혀 다른 event_key 네임스페이스로
--        reward_inbox 에 category 'special' 행을 적립한다. 수령 시 claim_reward_inbox special 경로가
--        point_ledger(kind 'manual', event_key 'reward:{reward_inbox.id}') 로 1회만 기록한다.
--      - 따라서 두 보상은 '서로 다른 보상의 합산'이며 같은 보상의 이중 지급이 아니다.
--        reward_inbox_sync 의 원장 대조(event_key = r.event_key)도 milestone 키와 만나지 않으므로
--        마일스톤 대기 행을 임의로 claimed 처리하지 않는다.
--      - 마이그레이션은 어떤 기존 행도 수정·삭제하지 않는다(point_ledger · reward_inbox · 잔액 불변).
--  · 멱등 DDL: create or replace function / revoke+grant 만 수행. 반복 실행 안전.
-- ============================================================================

create or replace function public.evaluate_goal_milestones(p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_date date;
  v_reason text := null;
  v_quarter text;
  v_week_start date;
  v_week_end date;
  v_week_from date;
  v_month_first date;
  v_ym text;
  v_target numeric;
  v_kr_id uuid;
  v_week_target numeric;
  v_week_actual numeric := 0;
  v_month_actual numeric := 0;
  v_week_pct int := 0;
  v_month_pct int := 0;
  v_ek text;
  v_thr numeric;
  v_reached boolean;
  v_status text;
  v_granted int := 0;
  v_new jsonb := '[]'::jsonb;
  v_wtiers jsonb := '[]'::jsonb;
  v_mtiers jsonb := '[]'::jsonb;
  v_t record;
  v_pts int;
  v_dia int;
  v_title text;
  v_desc text;
  v_icon text;
  v_type text;
  v_scope text;
  v_period_key text;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if not public.is_approved() then
    raise exception '승인된 팀원만 마일스톤 보상을 받을 수 있습니다.';
  end if;

  v_date := coalesce(p_date, v_today);

  -- 1) 날짜 가드 — 오늘(KST) · 2027-01-01 이후만 평가/지급
  if v_date < date '2027-01-01' then
    v_reason := 'before_start';
  elsif v_date <> v_today then
    v_reason := 'date_mismatch';
  end if;

  -- 2) 본인 O1 개인 월 목표 KR (SECURITY DEFINER 내부 — 본인 것만 조회)
  v_quarter := to_char(v_date, 'YYYY') || '-Q' || (floor((extract(month from v_date)::int - 1) / 3.0)::int + 1)::text;
  if v_reason is null then
    select k.id, k.target_value
      into v_kr_id, v_target
      from public.key_results k
      join public.objectives o on o.id = k.objective_id
     where k.owner_id = v_uid
       and coalesce(k.is_shared, false) = false
       and k.unit = '만원'
       and k.target_value is not null
       and k.target_value > 0
       and private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'dev_sum'
       and o.objective_status is distinct from 'completed'
       and (
         o.period = v_quarter
         or (o.start_date is not null and o.end_date is not null and v_date between o.start_date and o.end_date)
       )
     order by (o.period = v_quarter) desc, k.created_at asc
     limit 1;

    if v_target is null or v_target <= 0 then
      v_reason := 'no_target';
    end if;
  end if;

  -- 3) 막힌 경우: 아무것도 적립하지 않고 현재 상태(빈 단계)만 돌려준다
  if v_reason is not null then
    return jsonb_build_object(
      'ok', true, 'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'reason', v_reason, 'granted', 0, 'new_rewards', '[]'::jsonb,
      'weekly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb),
      'monthly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb)
    );
  end if;

  -- 4) 기간 경계 (KST date 기준 · v52 getWeeklyPace 와 동일 규칙)
  --    · 주: 월요일 ~ 일요일, 이번 달에 속한 구간만 · 집계 상한은 오늘
  --    · 월: 1일 ~ 오늘 · 2027-01-01 이전은 절대 넣지 않는다
  v_month_first := date_trunc('month', v_date)::date;
  v_ym := to_char(v_date, 'YYYY-MM');
  v_week_start := v_date - (extract(isodow from v_date)::int - 1);
  v_week_end := v_week_start + 6;
  v_week_from := greatest(v_week_start, v_month_first, date '2027-01-01');

  select coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_week_actual
    from public.daily_performance_reports r
   where r.author_id = v_uid
     and r.report_date >= v_week_from
     and r.report_date <= least(v_date, v_week_end);

  select coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_month_actual
    from public.daily_performance_reports r
   where r.author_id = v_uid
     and r.report_date >= greatest(v_month_first, date '2027-01-01')
     and r.report_date <= v_date;

  -- 주간 목표 = 월 목표 ÷ 4 (최소 1만 · v45 getWeeklyPace 와 동일: Math.max(1, Math.round(target/4)))
  v_week_target := greatest(1, floor(v_target / 4.0 + 0.5));
  v_week_pct := round(v_week_actual / v_week_target * 100)::int;
  v_month_pct := round(v_month_actual / v_target * 100)::int;

  -- 5) 주간 단계 — 25/50/75/100% (+50P · +100P · +150P · +300P · 💎10)
  for v_t in
    select * from (values (25, 50, 0), (50, 100, 0), (75, 150, 0), (100, 300, 10)) as t(tier, pts, dia)
  loop
    v_thr := v_week_target * v_t.tier / 100.0;
    v_reached := (v_week_actual::numeric + 1e-9 >= v_thr);
    v_ek := 'milestone:week:' || to_char(v_week_start, 'YYYY-MM-DD') || ':' || v_uid::text || ':' || v_t.tier::text;
    v_pts := v_t.pts;
    v_dia := v_t.dia;
    v_title := '주간 ' || v_t.tier::text || '% 달성 보상';
    v_desc := '이번 주 페이스 ' || v_t.tier::text || '% 달성 · +' || v_pts::text || 'P'
              || case when v_dia > 0 then ' · 다이아 +' || v_dia::text else '' end;
    v_icon := 'target';
    v_type := case when v_dia > 0 then 'bundle' else 'points' end;

    if v_reached then
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
      values (
        v_uid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
        jsonb_build_object('source', 'goal_milestone', 'scope', 'week', 'period_key', to_char(v_week_start, 'YYYY-MM-DD'),
                           'tier', v_t.tier, 'target', v_week_target, 'threshold', round(v_thr, 4),
                           'actual', round(v_week_actual, 2), 'pct', v_week_pct)
      )
      on conflict (user_id, event_key) do nothing;
      if found then
        v_granted := v_granted + 1;
        v_new := v_new || jsonb_build_array(jsonb_build_object(
          'event_key', v_ek, 'scope', 'week', 'tier', v_t.tier, 'title', v_title,
          'points', v_pts, 'diamonds', v_dia));
      end if;
    end if;

    v_status := null;
    select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
    v_wtiers := v_wtiers || jsonb_build_array(jsonb_build_object(
      'tier', v_t.tier, 'points', v_pts, 'diamonds', v_dia,
      'threshold', round(v_thr, 2),
      'reached', v_reached,
      'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' else 'locked' end,
      'event_key', v_ek));
  end loop;

  -- 6) 월간 단계 — 25/50/75/100/120% (+150P · +250P · +350P · +500P·💎20 · +400P·💎30)
  for v_t in
    select * from (values (25, 150, 0), (50, 250, 0), (75, 350, 0), (100, 500, 20), (120, 400, 30)) as t(tier, pts, dia)
  loop
    v_thr := v_target * v_t.tier / 100.0;
    v_reached := (v_month_actual::numeric + 1e-9 >= v_thr);
    v_ek := 'milestone:month:' || v_ym || ':' || v_uid::text || ':' || v_t.tier::text;
    v_pts := v_t.pts;
    v_dia := v_t.dia;
    v_title := case when v_t.tier = 120 then '월간 120% 초과달성 보상' else '월간 ' || v_t.tier::text || '% 달성 보상' end;
    v_desc := '이번 달 목표 ' || v_t.tier::text || '% 달성 · +' || v_pts::text || 'P'
              || case when v_dia > 0 then ' · 다이아 +' || v_dia::text else '' end;
    v_icon := 'trophy';
    v_type := case when v_dia > 0 then 'bundle' else 'points' end;

    if v_reached then
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
      values (
        v_uid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
        jsonb_build_object('source', 'goal_milestone', 'scope', 'month', 'period_key', v_ym,
                           'tier', v_t.tier, 'target', v_target, 'threshold', round(v_thr, 4),
                           'actual', round(v_month_actual, 2), 'pct', v_month_pct)
      )
      on conflict (user_id, event_key) do nothing;
      if found then
        v_granted := v_granted + 1;
        v_new := v_new || jsonb_build_array(jsonb_build_object(
          'event_key', v_ek, 'scope', 'month', 'tier', v_t.tier, 'title', v_title,
          'points', v_pts, 'diamonds', v_dia));
      end if;
    end if;

    v_status := null;
    select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
    v_mtiers := v_mtiers || jsonb_build_array(jsonb_build_object(
      'tier', v_t.tier, 'points', v_pts, 'diamonds', v_dia,
      'threshold', round(v_thr, 2),
      'reached', v_reached,
      'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' else 'locked' end,
      'event_key', v_ek));
  end loop;

  return jsonb_build_object(
    'ok', true,
    'date', to_char(v_date, 'YYYY-MM-DD'),
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'reason', null,
    'granted', v_granted,
    'new_rewards', v_new,
    'weekly', jsonb_build_object(
      'enabled', true,
      'week_start', to_char(v_week_start, 'YYYY-MM-DD'),
      'week_end', to_char(v_week_end, 'YYYY-MM-DD'),
      'from', to_char(v_week_from, 'YYYY-MM-DD'),
      'period_key', to_char(v_week_start, 'YYYY-MM-DD'),
      'target', v_week_target,
      'actual', round(v_week_actual, 2),
      'pct', v_week_pct,
      'tiers', v_wtiers
    ),
    'monthly', jsonb_build_object(
      'enabled', true,
      'ym', v_ym,
      'period_key', v_ym,
      'target', v_target,
      'actual', round(v_month_actual, 2),
      'pct', v_month_pct,
      'tiers', v_mtiers
    )
  );
end $$;

-- 실행 권한: authenticated 만 (anon 차단)
revoke all on function public.evaluate_goal_milestones(date) from public, anon;
grant execute on function public.evaluate_goal_milestones(date) to authenticated;
grant execute on function public.evaluate_goal_milestones(date) to service_role;

-- 끝. 적용 후 확인:
--   rpc: evaluate_goal_milestones(date) → 주간/월간 마일스톤 자동 적립(멱등) · 단계별 상태 반환
