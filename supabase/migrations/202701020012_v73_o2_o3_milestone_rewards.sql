-- ============================================================================
-- v73 (2027-01-02) — O2·O3 마일스톤 보상 (O1 월간 50·75·100% 동일 배점) + 보상함 자동 지급 + DB 멱등 가드
--
-- 확정 스펙 (박동혁님 지시: "O1과 마찬가지로 마일스톤마다 포인트가 걸려야지" → "O1이랑 똑같이 적용해")
--  1) O2 마일스톤 — '1월 19,000원+ 달성일' (지점 공통 3단계 · v71/v72 branch_avg_target_days)
--       5일  +315P · 💎15
--       10일 +440P · 💎20
--       15일 +625P · 💎45      (풀클리어 1,380P · 💎80 = v69 O1 월간 50·75·100% 와 완전 동일)
--  2) O3 마일스톤 — '1월 업무일지 등록' (지점 공통 3단계 · v71/v72 report_registration_person_days)
--       100회 +315P · 💎15
--       150회 +440P · 💎20
--       200회 +625P · 💎45     (풀클리어 1,380P · 💎80 = v69 O1 월간 50·75·100% 와 완전 동일)
--
-- 지급 원칙
--  · 지점 공통 마일스톤 달성 시 승인된 일반 팀원 전원(대상 10명:
--      status='approved' · system_role≠admin · team_id 있음 · 이름 not in ('곽병훈','박동혁'))
--    의 보상함(reward_inbox, category 'special' · reward_type 'bundle')에 자동 적립한다.
--  · 서버 SECURITY DEFINER 판정 — 클라이언트가 숫자를 보내지 않고 서버가 실 DB
--    daily_performance_reports 합계(v71/v72 private.kr_auto_eval 과 100% 동일 로직)로 직접 판정한다.
--  · 2027-01-01 이전 과거 소급 지급 절대 금지:
--      - p_date < 2027-01-01 → reason 'before_start' (지급 0)
--      - p_date <> 오늘(KST) → reason 'date_mismatch' (지급 0)
--      - 집계 하한 greatest(월 시작, 2027-01-01) · 이번 달(v_ym) 구간만
--  · 중복 지급 완벽 차단 — reward_inbox UNIQUE(user_id, event_key) + ON CONFLICT DO NOTHING
--      O2  milestone:o2:{YYYY-MM}:{5|10|15}
--      O3  milestone:o3:{YYYY-MM}:{100|150|200}
--    (기존 주간 milestone:week:* · 월간 milestone:month:* 네임스페이스와 완전히 분리)
--  · 기존 O1 주간·월간 마일스톤(evaluate_goal_milestones 내부), v69 배점,
--    v70 현장 용어, v72 '회' 단위, 불변 테이블은 변경하지 않는다.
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
  -- v73: 지점 공통 O2·O3 마일스톤
  v_mstart date;
  v_mend date;
  v_month_num text;
  v_eligible int := 0;
  v_mid uuid;
  v_rcpt int;
  v_o2_target numeric;
  v_o2_start date;
  v_o2_end date;
  v_o2_pstart date;
  v_o2_pend date;
  v_o2_days int := 0;
  v_o2_pct int := 0;
  v_o3_target numeric;
  v_o3_start date;
  v_o3_end date;
  v_o3_pstart date;
  v_o3_pend date;
  v_o3_report int := 0;
  v_o3_pct int := 0;
  v_thr_int int;
  v_otiers jsonb := '[]'::jsonb;
  v_rtiers jsonb := '[]'::jsonb;
  v_weekly jsonb;
  v_monthly jsonb;
  v_o2b jsonb;
  v_o3b jsonb;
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

  -- 3) 날짜 가드에 막힌 경우(소급·날짜 불일치): 아무것도 적립하지 않고 빈 보드만 돌려준다
  if v_reason in ('before_start', 'date_mismatch') then
    return jsonb_build_object(
      'ok', true, 'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'reason', v_reason, 'granted', 0, 'new_rewards', '[]'::jsonb,
      'weekly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb),
      'monthly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb),
      'o2', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb),
      'o3', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb)
    );
  end if;

  v_month_first := date_trunc('month', v_date)::date;
  v_ym := to_char(v_date, 'YYYY-MM');
  v_mstart := v_month_first;
  v_mend := (v_mstart + interval '1 month - 1 day')::date;
  v_month_num := extract(month from v_date)::int::text || '월';

  -- 4) 본인 O1 주간·월간 마일스톤 (v_target 이 있을 때만 — 기존 v69 로직 그대로)
  if v_reason is null then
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

    -- 5) 주간 단계 — 25/50/75/100% (v69: +65P·💎5 · +125P·💎5 · +190P·💎10 · +375P·💎25 · 풀 755P·💎45)
    for v_t in
      select * from (values (25, 65, 5), (50, 125, 5), (75, 190, 10), (100, 375, 25)) as t(tier, pts, dia)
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

    -- 6) 월간 단계 — 25/50/75/100/120% (v69: +190P·💎10 · +315P·💎15 · +440P·💎20 · +625P·💎45 · +500P·💎50 · 풀 2,070P·💎140)
    for v_t in
      select * from (values (25, 190, 10), (50, 315, 15), (75, 440, 20), (100, 625, 45), (120, 500, 50)) as t(tier, pts, dia)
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

    v_weekly := jsonb_build_object(
      'enabled', true,
      'week_start', to_char(v_week_start, 'YYYY-MM-DD'),
      'week_end', to_char(v_week_end, 'YYYY-MM-DD'),
      'from', to_char(v_week_from, 'YYYY-MM-DD'),
      'period_key', to_char(v_week_start, 'YYYY-MM-DD'),
      'target', v_week_target,
      'actual', round(v_week_actual, 2),
      'pct', v_week_pct,
      'tiers', v_wtiers
    );
    v_monthly := jsonb_build_object(
      'enabled', true,
      'ym', v_ym,
      'period_key', v_ym,
      'target', v_target,
      'actual', round(v_month_actual, 2),
      'pct', v_month_pct,
      'tiers', v_mtiers
    );
  else
    -- 본인 O1 개인 월 목표가 없는 계정(관리자 등): 주간·월간은 비활성 (기존과 동일)
    v_weekly := jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb);
    v_monthly := jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb);
  end if;

  -- ==========================================================================
  -- 7) v73: 지점 공통 O2·O3 마일스톤 (서버 실 DB 판정 · 대상 10명 보상함 자동 적립)
  --    · O2 = 해당 월 평일 '건당 평균 19,000원+ 달성일' 누적 (branch_avg_target_days)
  --           5일 +315P·💎15 / 10일 +440P·💎20 / 15일 +625P·💎45   (풀 1,380P·💎80)
  --    · O3 = 해당 월 평일 '업무일지 등록' (작성자,날짜) 누적 (report_registration_person_days)
  --           100회 +315P·💎15 / 150회 +440P·💎20 / 200회 +625P·💎45   (풀 1,380P·💎80)
  --    · v71/v72 private.kr_auto_eval 과 동일 필터·기간·산식 (대상 10명 · 평일 · 오늘까지)
  -- ==========================================================================
  select count(*) into v_eligible
    from public.profiles p
   where p.status = 'approved'
     and p.system_role is distinct from 'admin'
     and p.team_id is not null
     and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');

  -- O2 공통 KR 목표 (없으면 비활성)
  select k.target_value, coalesce(k.start_date, o.start_date), coalesce(k.end_date, o.end_date)
    into v_o2_target, v_o2_start, v_o2_end
    from public.key_results k
    join public.objectives o on o.id = k.objective_id
   where o.period = v_quarter
     and o.objective_status is distinct from 'completed'
     and coalesce(k.is_shared, false) = true
     and private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'branch_avg_target_days'
   order by k.created_at asc
   limit 1;

  -- O3 공통 KR 목표 (없으면 비활성)
  select k.target_value, coalesce(k.start_date, o.start_date), coalesce(k.end_date, o.end_date)
    into v_o3_target, v_o3_start, v_o3_end
    from public.key_results k
    join public.objectives o on o.id = k.objective_id
   where o.period = v_quarter
     and o.objective_status is distinct from 'completed'
     and coalesce(k.is_shared, false) = true
     and private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'report_registration_person_days'
   order by k.created_at asc
   limit 1;

  -- ---- O2: 19,000원+ 달성일 누적 ----
  if v_o2_target is not null and v_o2_target > 0 then
    v_o2_pstart := greatest(v_mstart, coalesce(v_o2_start, v_mstart), date '2027-01-01');
    v_o2_pend := least(v_date, coalesce(v_o2_end, v_mend), v_mend);
    if v_eligible > 0 and v_date >= v_o2_pstart and v_o2_pend >= v_o2_pstart then
      select count(*) into v_o2_days
        from (
          select r.report_date
            from public.daily_performance_reports r
            join public.profiles p on p.id = r.author_id
           where r.report_date between v_o2_pstart and v_o2_pend
             and extract(isodow from r.report_date) between 1 and 5
             and p.status = 'approved'
             and p.system_role is distinct from 'admin'
             and p.team_id is not null
             and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')
           group by r.report_date
          having coalesce(sum(coalesce(r.sales, 0)), 0) > 0
             and coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10000
                 / sum(coalesce(r.sales, 0)) >= 19000
        ) a;
    end if;
    v_o2_pct := round(v_o2_days / v_o2_target * 100)::int;

    for v_t in
      select * from (values (1, 315, 15), (2, 440, 20), (3, 625, 45)) as t(pos, pts, dia)
    loop
      v_thr_int := floor(v_o2_target * v_t.pos / 3.0 + 0.5)::int;
      v_reached := (v_o2_days >= v_thr_int);
      v_ek := 'milestone:o2:' || v_ym || ':' || v_thr_int::text;
      v_pts := v_t.pts;
      v_dia := v_t.dia;
      v_title := 'O2 19,000원+ 달성일 ' || v_thr_int::text || '일 보상';
      v_desc := v_month_num || ' 건당 평균 19,000원+ 달성일 ' || v_thr_int::text || '일 달성 · +' || v_pts::text || 'P · 다이아 +' || v_dia::text;
      v_icon := 'target';
      v_type := 'bundle';

      if v_reached then
        v_rcpt := 0;
        for v_mid in
          select p.id from public.profiles p
           where p.status = 'approved'
             and p.system_role is distinct from 'admin'
             and p.team_id is not null
             and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')
           order by p.full_name
        loop
          insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
          values (
            v_mid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
            jsonb_build_object('source', 'goal_milestone', 'scope', 'o2', 'period_key', v_ym,
                               'tier', v_thr_int, 'target', v_o2_target, 'threshold', v_thr_int,
                               'actual', v_o2_days, 'pct', v_o2_pct)
          )
          on conflict (user_id, event_key) do nothing;
          if found then
            v_granted := v_granted + 1;
            v_rcpt := v_rcpt + 1;
          end if;
        end loop;
        if v_rcpt > 0 then
          v_new := v_new || jsonb_build_array(jsonb_build_object(
            'event_key', v_ek, 'scope', 'o2', 'tier', v_thr_int, 'title', v_title,
            'points', v_pts, 'diamonds', v_dia, 'recipients', v_rcpt));
        end if;
      end if;

      v_status := null;
      select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
      v_otiers := v_otiers || jsonb_build_array(jsonb_build_object(
        'tier', v_thr_int, 'points', v_pts, 'diamonds', v_dia,
        'threshold', v_thr_int,
        'reached', v_reached,
        'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' when v_reached then 'reached' else 'locked' end,
        'event_key', v_ek));
    end loop;

    v_o2b := jsonb_build_object(
      'enabled', true, 'period_key', v_ym, 'ym', v_ym,
      'target', v_o2_target, 'actual', v_o2_days, 'pct', v_o2_pct, 'tiers', v_otiers
    );
  else
    v_o2b := jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb);
  end if;

  -- ---- O3: 업무일지 등록 (작성자,날짜) 누적 ----
  if v_o3_target is not null and v_o3_target > 0 then
    v_o3_pstart := greatest(v_mstart, coalesce(v_o3_start, v_mstart), date '2027-01-01');
    v_o3_pend := least(v_date, coalesce(v_o3_end, v_mend), v_mend);
    if v_eligible > 0 and v_date >= v_o3_pstart and v_o3_pend >= v_o3_pstart then
      select count(distinct (r.author_id, r.report_date)) into v_o3_report
        from public.daily_performance_reports r
        join public.profiles p on p.id = r.author_id
       where r.report_date between v_o3_pstart and v_o3_pend
         and extract(isodow from r.report_date) between 1 and 5
         and p.status = 'approved'
         and p.system_role is distinct from 'admin'
         and p.team_id is not null
         and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');
    end if;
    v_o3_pct := round(v_o3_report / v_o3_target * 100)::int;

    for v_t in
      select * from (values (1, 315, 15), (2, 440, 20), (3, 625, 45)) as t(pos, pts, dia)
    loop
      -- UI 이정표(o3Milestone)와 동일: 목표의 1/2 · 3/4 · 목표 → 100 / 150 / 200회
      v_thr_int := case v_t.pos when 1 then floor(v_o3_target / 2.0 + 0.5)::int
                                when 2 then floor(v_o3_target * 3 / 4.0 + 0.5)::int
                                else v_o3_target::int end;
      v_reached := (v_o3_report >= v_thr_int);
      v_ek := 'milestone:o3:' || v_ym || ':' || v_thr_int::text;
      v_pts := v_t.pts;
      v_dia := v_t.dia;
      v_title := 'O3 업무일지 등록 ' || v_thr_int::text || '회 보상';
      v_desc := v_month_num || ' 업무일지 등록 ' || v_thr_int::text || '회 달성 · +' || v_pts::text || 'P · 다이아 +' || v_dia::text;
      v_icon := 'trophy';
      v_type := 'bundle';

      if v_reached then
        v_rcpt := 0;
        for v_mid in
          select p.id from public.profiles p
           where p.status = 'approved'
             and p.system_role is distinct from 'admin'
             and p.team_id is not null
             and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')
           order by p.full_name
        loop
          insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
          values (
            v_mid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
            jsonb_build_object('source', 'goal_milestone', 'scope', 'o3', 'period_key', v_ym,
                               'tier', v_thr_int, 'target', v_o3_target, 'threshold', v_thr_int,
                               'actual', v_o3_report, 'pct', v_o3_pct)
          )
          on conflict (user_id, event_key) do nothing;
          if found then
            v_granted := v_granted + 1;
            v_rcpt := v_rcpt + 1;
          end if;
        end loop;
        if v_rcpt > 0 then
          v_new := v_new || jsonb_build_array(jsonb_build_object(
            'event_key', v_ek, 'scope', 'o3', 'tier', v_thr_int, 'title', v_title,
            'points', v_pts, 'diamonds', v_dia, 'recipients', v_rcpt));
        end if;
      end if;

      v_status := null;
      select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
      v_rtiers := v_rtiers || jsonb_build_array(jsonb_build_object(
        'tier', v_thr_int, 'points', v_pts, 'diamonds', v_dia,
        'threshold', v_thr_int,
        'reached', v_reached,
        'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' when v_reached then 'reached' else 'locked' end,
        'event_key', v_ek));
    end loop;

    v_o3b := jsonb_build_object(
      'enabled', true, 'period_key', v_ym, 'ym', v_ym,
      'target', v_o3_target, 'actual', v_o3_report, 'pct', v_o3_pct, 'tiers', v_rtiers
    );
  else
    v_o3b := jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'ok', true,
    'date', to_char(v_date, 'YYYY-MM-DD'),
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'reason', v_reason,
    'granted', v_granted,
    'new_rewards', v_new,
    'weekly', v_weekly,
    'monthly', v_monthly,
    'o2', v_o2b,
    'o3', v_o3b
  );
end $$;

-- 실행 권한: authenticated 만 (anon 차단)
revoke all on function public.evaluate_goal_milestones(date) from public, anon;
grant execute on function public.evaluate_goal_milestones(date) to authenticated;
grant execute on function public.evaluate_goal_milestones(date) to service_role;

-- 끝. 적용 후 확인:
--   evaluate_goal_milestones() → 주간/월간(O1 개인) 기존 v69 배점 그대로 +
--     o2: 5일 +315P·💎15 / 10일 +440P·💎20 / 15일 +625P·💎45 (milestone:o2:YYYY-MM:{5,10,15})
--     o3: 100회 +315P·💎15 / 150회 +440P·💎20 / 200회 +625P·💎45 (milestone:o3:YYYY-MM:{100,150,200})
--   지급 대상: 승인 일반 팀원 10명 · 2027-01-01 이전 소급 0 · 재호출 중복 0
--   불변: reward_inbox 28 · point_ledger 26 · daily_performance_reports 2,897 · shop_orders 0
-- ============================================================================
