-- ============================================================================
-- Champions OKR · 🛠️ v47 — 100선 P0 핵심 5건 하드닝 + 튜토리얼 순차 단계 해금
-- 2027-01-01 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전)
--
-- 구성
--   #43  daily_performance_reports (author_id, report_date) UNIQUE 인덱스
--        · 먼저 중복 행 수를 확인해 0건일 때만 안전 생성 (중복이 있으면 삭제하지 않고 건너뜀)
--   #02  public.tutorial_mission_progress 직접 INSERT 차단 — RPC(complete_tutorial_mission) 전용
--   #11  private.compute_daily_missions 기준선 = 실제 기록 행 중 '최신 14근무일(14행)' 평균
--        · development_amount >= 100 이상치 행 제외
--        · 기존 캘린더 p_date-14~p_date-1 창(일지 있는 날만 평균) → 최신 14행 평균으로 교정
--        · UI·reason 문구도 "최근 N근무일 기준"으로 정직하게 표기
--   #12  2027-01-01 ~ 2027-01-03 휴일 0건 일지(세일즈 0 & 컨택 0)는 기준선·직전 근무일 판정에서 제외
--   #66  public.evaluate_daily_missions(p_date) — point_kst_today() 와 다른 날짜는 지급 차단(PT400)
--        · public.get_my_daily_missions(p_date)도 오늘이 아니면 미리보기(지급 0)만 반환
--        · 단순 조회/미리보기는 preview_daily_missions 유지
--   +    private.v46_daily_board window.days = 최신 14근무일(14행) 수로 동일 계산
--   +    튜토리얼 순차 단계 해금(Step 1 → … → 8): complete_tutorial_mission 이
--        아직 완료되지 않은 '다음 단계' 외의 호출을 차단(PT400). 이미 완료된 단계 재호출은 기존처럼 멱등.
--        기존 8개 tut_* 키 · 보상 800P · 70다이아 · event_key 100% 호환.
--
-- 선행: 202701010005_v46_tutorial_and_dynamic_daily_missions.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- #43. daily_performance_reports (author_id, report_date) 중복 방지
--      중복 0건일 때만 UNIQUE 인덱스 생성 · 1건이라도 있으면 임의 삭제 없이 건너뜀
-- ---------------------------------------------------------------------------
do $$
declare
  v_dups integer := 0;
begin
  select count(*) into v_dups
    from (
      select author_id, report_date
        from public.daily_performance_reports
       group by author_id, report_date
      having count(*) > 1
    ) d;
  if v_dups = 0 then
    execute 'create unique index if not exists daily_performance_reports_author_date_uq on public.daily_performance_reports (author_id, report_date)';
    raise notice 'v47: daily_performance_reports (author_id, report_date) UNIQUE 인덱스 보장';
  else
    raise notice 'v47: daily_performance_reports 중복 %건 발견 — UNIQUE 인덱스 생략(임의 삭제 안 함, 수동 확인 필요)', v_dups;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- #02. tutorial_mission_progress 직접 INSERT 차단 — complete_tutorial_mission RPC 전용
--      (SECURITY DEFINER 함수 소유자 postgres 는 영향 없음 · 본인 SELECT만 유지)
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate on public.tutorial_mission_progress from anon, authenticated;
drop policy if exists tutorial_progress_insert on public.tutorial_mission_progress;
grant select on public.tutorial_mission_progress to authenticated;

-- ---------------------------------------------------------------------------
-- #11 · #12. private.compute_daily_missions — 최신 14근무일(14행) 평균 기준선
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
    v_target := least(7.5, greatest(0.2, round(v_avg_h * 1.05, 1), round(v_avg_h + 0.2, 1)));
    mission_key := v_key_prefix || '2';
    title := '필드 시간 +5%';
    metric := 'field_hours';
    target_value := v_target;
    baseline_value := round(v_avg_h, 2);
    reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
              || trim(to_char(v_target, 'FM999990.0')) || 'h (+5% · 상한 7.5h)';
    meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 7.5,
                               'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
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
-- #11/#12 보강. private.v46_daily_board — window.days(최근 N근무일)도 기준선과 동일하게
--   최신 14근무일(14행) 수로 계산 (1/1~1/3 휴일 0건 일지 제외 · 이상치 제외)
-- ---------------------------------------------------------------------------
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
    'ok', true, 'active', true, 'preview', not p_grant,
    'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
    'name', v_name, 'new_hire', v_newhire,
    'window', jsonb_build_object('from', to_char(v_win_from, 'YYYY-MM-DD'), 'to', to_char(v_win_to, 'YYYY-MM-DD'), 'days', v_win_days),
    'granted', v_granted, 'all_clear_done', (v_done_before >= 3),
    'assignments', v_items);
end $$;

-- ---------------------------------------------------------------------------
-- #66. evaluate_daily_missions(p_date) — 오늘(point_kst_today) 날짜만 지급
--      다른 날짜(과거 포함)는 지급 차단(PT400) · 미리보기는 preview_daily_missions
-- ---------------------------------------------------------------------------
create or replace function public.evaluate_daily_missions(p_date date default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_date date := coalesce(p_date, v_today);
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 일간 미션을 판정받을 수 있습니다.';
  end if;
  if v_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', false,
      'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;
  if v_date <> v_today then
    raise exception '일간 미션 지급은 오늘 날짜만 가능합니다. 다른 날짜는 미리보기로만 확인할 수 있습니다.' using errcode = 'PT400';
  end if;
  return private.v46_daily_board(v_uid, v_date, true);
end $$;

-- ---------------------------------------------------------------------------
-- #66 보강. get_my_daily_missions(p_date) — 오늘이 아니면 조회·미리보기만(지급 0)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_daily_missions(p_date date default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_date date := coalesce(p_date, v_today);
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 일간 미션을 볼 수 있습니다.';
  end if;
  if v_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', false,
      'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;
  if v_date <> v_today then
    -- 오늘이 아닌 날짜(미래·과거)는 절대 배정·지급하지 않고 미리보기만 돌려준다.
    return private.v46_daily_board(v_uid, v_date, false);
  end if;
  return private.v46_daily_board(v_uid, v_date, true);
end $$;

-- ---------------------------------------------------------------------------
-- 튜토리얼 순차 단계 해금 — Step 1 → 2 → … → 8 → 올클리어
--   · 아직 하지 않은 '다음 단계'(미완료 키 중 순서상 첫 키)만 완료 허용
--   · 이미 완료한 키 재호출은 기존처럼 멱등(추가 지급 0)
--   · 순서를 건너뛴 호출은 차단(PT400)
-- ---------------------------------------------------------------------------
create or replace function public.complete_tutorial_mission(p_mission_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_key text := btrim(coalesce(p_mission_key, ''));
  v_order text[] := array[
    'tut_character','tut_goal','tut_reward_box','tut_stats',
    'tut_store','tut_titles','tut_quotes','tut_upload'
  ];
  v_done boolean := false;
  v_next text := null;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 튜토리얼 미션에 참여할 수 있습니다.';
  end if;
  if v_key <> all(v_order) then
    raise exception '알 수 없는 튜토리얼 미션입니다.';
  end if;

  select exists(
    select 1 from public.tutorial_mission_progress t
     where t.user_id = v_uid and t.mission_key = v_key
  ) into v_done;

  if not v_done then
    select u.k into v_next
      from unnest(v_order) with ordinality as u(k, ord)
     where not exists (
       select 1 from public.tutorial_mission_progress t
        where t.user_id = v_uid and t.mission_key = u.k
     )
     order by u.ord
     limit 1;
    if v_next is not null and v_key <> v_next then
      raise exception '튜토리얼은 순서대로 진행해 주세요. 이전 단계를 먼저 완료해 주세요.' using errcode = 'PT400';
    end if;
  end if;

  return private.v46_complete_tutorial(v_uid, v_key);
end $$;

-- ---------------------------------------------------------------------------
-- 실행 권한 재확인 (create or replace 는 기존 권한을 유지하지만 멱등하게 명시)
-- ---------------------------------------------------------------------------
revoke all on function public.evaluate_daily_missions(date) from public, anon;
revoke all on function public.get_my_daily_missions(date) from public, anon;
revoke all on function public.complete_tutorial_mission(text) from public, anon;
grant execute on function public.evaluate_daily_missions(date) to authenticated;
grant execute on function public.get_my_daily_missions(date) to authenticated;
grant execute on function public.complete_tutorial_mission(text) to authenticated;

-- 끝. 적용 후 확인:
--   index: daily_performance_reports_author_date_uq (중복 0건일 때만)
--   tutorial_mission_progress: authenticated SELECT 전용 (INSERT 정책 제거)
--   compute_daily_missions: 최신 14근무일(14행) 평균 · 1/1~1/3 0건 일지 제외
--   evaluate_daily_missions: 오늘 외 날짜 PT400 · get_my_daily_missions: 오늘 외 미리보기(지급 0)
--   complete_tutorial_mission: 순차 단계 해금(PT400)
