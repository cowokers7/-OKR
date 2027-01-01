-- ============================================================================
-- v41 (2027-01-01) — 오픈 전 P0 보안(#01·#02) + 자동 KR 서버 집계(#24) + 개발액 이상치 단일화(#16·#26)
--
--  #01 claim_title_point 달성 검증 부재 차단
--      · 일반 팀원: DB 데이터로 서버가 계산한 해금 칭호(private.branch_member_titles)에 없으면 PT403 거부
--      · 관리자(is_admin)는 기존처럼 허용
--      · 보상함(claim_reward_inbox) 은 내부에서 같은 함수를 다시 검증하므로 그대로 동작
--  #02 claim_kr_point 클라이언트 p_current 신뢰 차단
--      · p_current 인자(호환성 유지)는 값 자체를 무시
--      · 자동 KR 은 서버 계산(private.kr_auto_eval), 수동 KR 은 DB key_results.current_value 만으로 판정
--  #24 지점 공통 자동 KR — 월별 지점 집계 1행 요약 RPC (get_branch_auto_kr_summary)
--      · 원문·개인 수치 비노출 · 승인 팀원 누구나 · 지점 전체 합계/건수만 반환
--  #16·#26 개발액 >= 100 이상치 단일화
--      · reward_inbox_sync 시즌 XP · private.branch_season 모두 0 < development_amount < 100 만 합산
--
-- 멱등: create or replace / revoke·grant 반복 안전. 개인 데이터 변경 없음.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1) 자동 KR 지표 판별 · 서버 계산 (src/lib/krAuto.ts detectAutoMetric/computeAutoKr 와 동일 규칙)
--    내부 전용(private) · SECURITY DEFINER 로 RLS 밖의 지점 전체 데이터를 집계하되 원문은 반환하지 않는다.
-- ---------------------------------------------------------------------------
create or replace function private.kr_auto_detect(p_title text, p_unit text, p_is_shared boolean, p_owner uuid)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  raw text := coalesce(p_title, '');
  t text := replace(coalesce(p_title, ''), ',', '');
  unit text := btrim(coalesce(p_unit, ''));
  is_branch boolean;
  has_avg boolean;
  qualitative boolean;
  has_sales boolean;
begin
  is_branch := (p_is_shared is true) or (raw ~ '^(공통|팀 공통|지점 공통)');
  if is_branch then
    if t ~ '월\s*누적\s*(원금\s*)?개발|원금\s*개발' then return 'branch_monthly_dev'; end if;
    if t ~ '제로율' then return 'branch_zero_rate'; end if;
    if t ~ '건당\s*평균' then return 'branch_avg_dev_won'; end if;
    if t ~ '업무일지\s*등록률' then return 'report_registration'; end if;
    return null;
  end if;
  if p_owner is null then return null; end if;
  has_avg := t ~ '건당\s*(평균|[0-9.]+\s*원|어마운트)';
  qualitative := t ~ '비고|즉탈|오류방|약정|스크립트|반론|온보딩|B2B|임팩트\s*타임|셋업|출퇴근|일지\s*당일';
  if qualitative and not has_avg then return null; end if;
  if t ~ '근무일당|일\s*당\s*개발' then return 'sales_per_day'; end if;
  if t ~ '시간당\s*컨택' then return 'contacts_per_hour'; end if;
  if t ~ '클로즈율' then return 'close_rate'; end if;
  if t ~ '출근일' then return 'work_days'; end if;
  if t ~ '근무시간|현장\s*시간|필드\s*시간' then return 'field_hours'; end if;
  has_sales := (t ~ '월\s*[0-9.]+\s*건') or (t ~ '[0-9.]+\s*건\s*(돌파|이상|유지|달성)');
  if has_sales and (unit = '건' or not has_avg) then return 'sales_sum'; end if;
  if has_avg then return 'avg_dev_won'; end if;
  if unit = '건' then return 'sales_sum'; end if;
  if unit = '만원' or t ~ '만\s*원|개발액' then return 'dev_sum'; end if;
  if unit = '원' then return 'avg_dev_won'; end if;
  return null;
end $$;

create or replace function private.kr_auto_eval(p_kr_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  k public.key_results;
  o public.objectives;
  v_metric text;
  v_today date := public.point_kst_today();
  v_tm text := to_char(v_today, 'YYYY-MM');
  v_start date; v_end date; v_sm text; v_em text; v_month text;
  v_unit text;
  v_is_branch boolean := false;
  v_month_reports integer := 0;
  v_rows integer := 0; v_sales numeric := 0; v_dev numeric := 0; v_dev2 numeric := 0; v_hours numeric := 0;
  v_contacts numeric := 0; v_closes numeric := 0; v_days integer := 0; v_zeros integer := 0;
  v_value numeric := 0; v_pending boolean := false; v_in_won boolean := false;
  v_eligible integer := 0; v_weekdays integer := 0; v_registered integer := 0;
  v_pstart date; v_pend date;
begin
  select * into k from public.key_results where id = p_kr_id;
  if not found then return jsonb_build_object('metric', null); end if;
  select * into o from public.objectives where id = k.objective_id;
  v_metric := private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id);
  if v_metric is null then return jsonb_build_object('metric', null); end if;

  v_start := coalesce(k.start_date, o.start_date);
  v_end := coalesce(k.end_date, o.end_date);
  v_sm := coalesce(to_char(v_start, 'YYYY-MM'), v_tm);
  v_em := coalesce(to_char(v_end, 'YYYY-MM'), v_sm);
  v_month := case when v_tm < v_sm then v_sm when v_tm > v_em then v_em else v_tm end;
  v_unit := btrim(coalesce(k.unit, ''));
  v_is_branch := v_metric in ('branch_monthly_dev', 'branch_zero_rate', 'branch_avg_dev_won', 'report_registration');

  select count(*) into v_month_reports
    from public.daily_performance_reports r
   where to_char(r.report_date, 'YYYY-MM') = v_month;

  if v_metric = 'report_registration' then
    select count(*) into v_eligible
      from public.profiles p
     where p.status = 'approved'
       and p.system_role is distinct from 'admin'
       and p.team_id is not null
       and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');
    v_pstart := coalesce(v_start, (v_month || '-01')::date);
    v_pend := case when v_end is not null and v_end < v_today then v_end else v_today end;
    if v_today < v_pstart then
      v_weekdays := 0;
    else
      select count(*) into v_weekdays
        from generate_series(v_pstart, v_pend, interval '1 day') g(d)
       where extract(isodow from g.d) between 1 and 5;
    end if;
    select count(distinct (r.author_id, r.report_date)) into v_registered
      from public.daily_performance_reports r
      join public.profiles p on p.id = r.author_id
     where r.report_date between v_pstart and v_pend
       and extract(isodow from r.report_date) between 1 and 5
       and p.status = 'approved'
       and p.system_role is distinct from 'admin'
       and p.team_id is not null
       and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');
    v_pending := (v_weekdays = 0 or v_eligible = 0);
    v_value := case when v_weekdays * v_eligible > 0 then round(v_registered::numeric / (v_weekdays * v_eligible) * 100, 1) else 0 end;
  else
    select count(*),
           coalesce(sum(coalesce(r.sales, 0)), 0),
           coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0),
           coalesce(sum(coalesce(r.field_hours, 0)), 0),
           coalesce(sum(coalesce(r.contacts, 0)), 0),
           coalesce(sum(coalesce(r.closes, 0)), 0),
           count(distinct r.report_date),
           count(*) filter (where coalesce(r.sales, 0) = 0)
      into v_rows, v_sales, v_dev, v_hours, v_contacts, v_closes, v_days, v_zeros
      from public.daily_performance_reports r
     where to_char(r.report_date, 'YYYY-MM') = v_month
       and (v_is_branch or r.author_id = k.owner_id);
    v_dev2 := round(v_dev, 2);
    if v_metric = 'branch_monthly_dev' then
      v_in_won := (position('만원' in v_unit) = 0) and (position('원' in v_unit) > 0);
      v_pending := (v_month_reports = 0);
      v_value := case when v_in_won then round(v_dev2 * 10000) else v_dev2 end;
    elsif v_metric = 'branch_zero_rate' then
      v_pending := (v_month_reports = 0);
      v_value := case when v_month_reports > 0 then round(v_zeros::numeric / v_month_reports * 100, 1) else 0 end;
    elsif v_metric = 'branch_avg_dev_won' then
      v_pending := (v_month_reports = 0);
      v_value := case when v_sales > 0 then round(v_dev * 10000 / v_sales) else 0 end;
    elsif v_metric = 'sales_sum' then
      v_pending := (v_month_reports = 0);
      v_value := v_sales;
    elsif v_metric = 'work_days' then
      v_pending := (v_month_reports = 0);
      v_value := v_days;
    elsif v_metric = 'field_hours' then
      v_pending := (v_month_reports = 0);
      v_value := round(v_hours, 1);
    elsif v_metric = 'close_rate' then
      v_pending := (v_month_reports = 0);
      v_value := case when v_contacts > 0 then round(v_closes / v_contacts * 100, 1) else 0 end;
    elsif v_metric = 'contacts_per_hour' then
      v_pending := (v_month_reports = 0);
      v_value := case when v_hours > 0 then round(v_contacts / v_hours, 1) else 0 end;
    elsif v_metric = 'sales_per_day' then
      v_pending := (v_month_reports = 0);
      v_value := case when v_days > 0 then round(v_sales / v_days, 2) else 0 end;
    elsif v_metric = 'dev_sum' then
      v_in_won := (position('만원' in v_unit) = 0) and (position('원' in v_unit) > 0);
      v_pending := (v_month_reports = 0);
      v_value := case when v_in_won then round(v_dev2 * 10000) else v_dev2 end;
    else -- avg_dev_won
      v_pending := (v_month_reports = 0);
      v_value := case when v_sales > 0 then round(v_dev * 10000 / v_sales) else 0 end;
    end if;
  end if;

  if v_pending then v_value := 0; end if;
  return jsonb_build_object('metric', v_metric, 'value', v_value, 'pending', v_pending, 'month', v_month);
end $$;

-- 자동 KR 이면 서버 계산값, 수동 KR 이면 DB 저장 current_value (클라이언트 값 절대 사용 안 함)
create or replace function private.kr_effective_current(p_kr_id uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  e jsonb;
  k public.key_results;
begin
  select * into k from public.key_results where id = p_kr_id;
  if not found then return null; end if;
  e := private.kr_auto_eval(p_kr_id);
  if (e ->> 'metric') is not null then
    if coalesce((e ->> 'pending')::boolean, false) then return 0; end if;
    return (e ->> 'value')::numeric;
  end if;
  return k.current_value;
end $$;

-- ---------------------------------------------------------------------------
-- 2) #24 지점 공통 자동 KR 월별 집계 요약 (내부 계산 + 공개 RPC)
-- ---------------------------------------------------------------------------
create or replace function private.branch_auto_kr_summary(p_from date default date '2027-01-01', p_to date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from date := coalesce(p_from, date '2027-01-01');
  v_to date := coalesce(p_to, (now() at time zone 'Asia/Seoul')::date);
  v_eligible integer := 0;
  v_months jsonb := '[]'::jsonb;
  v_days jsonb := '[]'::jsonb;
begin
  select count(*) into v_eligible
    from public.profiles p
   where p.status = 'approved'
     and p.system_role is distinct from 'admin'
     and p.team_id is not null
     and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');

  select coalesce(jsonb_agg(jsonb_build_object(
           'ym', m.ym, 'report_count', m.report_count, 'dev_sum', m.dev_sum,
           'sales_sum', m.sales_sum, 'zero_count', m.zero_count) order by m.ym), '[]'::jsonb)
    into v_months
    from (
      select to_char(r.report_date, 'YYYY-MM') as ym,
             count(*)::integer as report_count,
             coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) as dev_sum,
             coalesce(sum(coalesce(r.sales, 0)), 0)::integer as sales_sum,
             (count(*) filter (where coalesce(r.sales, 0) = 0))::integer as zero_count
        from public.daily_performance_reports r
       where r.report_date between v_from and v_to
       group by 1
    ) m;

  select coalesce(jsonb_agg(jsonb_build_object('d', d.report_date::text, 'n', d.n) order by d.report_date), '[]'::jsonb)
    into v_days
    from (
      select r.report_date, count(distinct r.author_id)::integer as n
        from public.daily_performance_reports r
        join public.profiles p on p.id = r.author_id
       where r.report_date between v_from and v_to
         and extract(isodow from r.report_date) between 1 and 5
         and p.status = 'approved'
         and p.system_role is distinct from 'admin'
         and p.team_id is not null
         and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')
       group by r.report_date
    ) d;

  return jsonb_build_object('eligible_count', v_eligible, 'months', v_months, 'days', v_days);
end $$;

create or replace function public.get_branch_auto_kr_summary(p_from date default date '2027-01-01', p_to date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  return private.branch_auto_kr_summary(
    greatest(coalesce(p_from, date '2027-01-01'), date '2027-01-01'),
    coalesce(p_to, (now() at time zone 'Asia/Seoul')::date)
  );
end $$;


-- ---------------------------------------------------------------------------
-- 3) #02 claim_kr_point — p_current 인자는 호환성만 유지하고 값은 무시한다.
-- ---------------------------------------------------------------------------
create or replace function public.claim_kr_point(p_kr_id uuid, p_period text default null, p_current numeric default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_kr public.key_results;
  v_obj public.objectives;
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
  v_period text;
  v_current numeric;
  v_target numeric;
  v_lower boolean;
  v_achieved boolean := false;
  v_auto jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  select * into v_kr from public.key_results where id = p_kr_id;
  if not found then
    raise exception '핵심 결과를 찾을 수 없습니다.';
  end if;
  select * into v_obj from public.objectives where id = v_kr.objective_id;
  if v_kr.owner_id is distinct from v_uid then
    raise exception '이 핵심 결과의 담당자만 받을 수 있습니다.';
  end if;

  v_period := coalesce(nullif(btrim(coalesce(p_period, '')), ''), nullif(v_obj.period, ''), '2027-Q1');
  if v_period !~ '^[0-9]{4}-(Q[1-4]|[0-9]{2})$' then
    raise exception 'KR 기간 형식이 올바르지 않습니다.';
  end if;
  if v_period < '2027' then
    raise exception '2027년 이전 기간의 KR은 포인트 대상이 아닙니다.';
  end if;

  -- [v41 P0 #02] 클라이언트 p_current 는 절대 신뢰하지 않는다.
  --   자동 KR → 서버가 DB 업무일지로 계산한 값, 수동 KR → DB key_results.current_value
  v_auto := private.kr_auto_eval(p_kr_id);
  if (v_auto ->> 'metric') is not null then
    if coalesce((v_auto ->> 'pending')::boolean, false) then
      raise exception '아직 KR 집계 대기 중입니다. (% 업무일지가 쌓이면 자동 계산됩니다.)', coalesce(v_auto ->> 'month', '');
    end if;
    v_current := (v_auto ->> 'value')::numeric;
  else
    v_current := v_kr.current_value;
  end if;
  v_target := v_kr.target_value;
  if v_current is null or v_target is null then
    raise exception 'KR의 현재값과 목표값이 있어야 달성 여부를 확인할 수 있습니다.';
  end if;
  v_lower := (v_kr.measurement_direction = 'lower')
    or (v_kr.baseline_value is not null and v_target < v_kr.baseline_value);
  if v_lower then
    v_achieved := v_current <= v_target;
  else
    v_achieved := v_current >= v_target;
  end if;
  if not v_achieved then
    raise exception '아직 KR 100%%를 달성하지 않았습니다. (현재 % / 목표 %)', round(v_current, 2), v_target;
  end if;

  select * into v_settings from public.point_settings where id = 1;
  v_delta := coalesce(v_kr.reward_points, v_settings.kr_points, 3000);
  if v_delta <= 0 then
    raise exception '이 핵심 결과는 지급 포인트가 0P로 설정되어 있습니다.';
  end if;
  v_key := 'kr:' || v_period || ':' || p_kr_id::text;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'kr', v_key, 'KR 100% 달성 · ' || left(v_kr.title, 80),
          jsonb_build_object('key_result_id', p_kr_id, 'objective_id', v_kr.objective_id, 'period', v_period, 'current', v_current, 'target', v_target), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'kr', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $$;


-- ---------------------------------------------------------------------------
-- 4) #01 claim_title_point — 달성 검증 추가 (보상함 claim_reward_inbox 내부 호출도 같은 검증을 탄다)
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
-- 4-1) private.branch_member_titles 갱신 (자동 KR 서버값 · 빈 달 필드 순위 방지)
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
-- 4-2) reward_inbox_sync 갱신 — 시즌 레벨 XP 개발액 이상치(>=100) 제외 (#16·#26)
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
-- 4-3) private.branch_season 갱신 — 공개 로스터 시즌 레벨 개발액 이상치(>=100) 제외 (#16·#26)
-- ---------------------------------------------------------------------------
create or replace function private.branch_season(p_uid uuid)
returns table (level integer, xp integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_year integer; v_q integer; v_months text[];
  v_days integer; v_sales numeric; v_dev numeric; v_xp integer;
begin
  v_year := extract(year from v_today)::integer;
  if v_year < 2027 then v_year := 2027; v_q := 1; else v_q := (extract(month from v_today)::integer - 1) / 3 + 1; end if;
  v_months := array[
    format('%s-%s', v_year, lpad(((v_q - 1) * 3 + 1)::text, 2, '0')),
    format('%s-%s', v_year, lpad(((v_q - 1) * 3 + 2)::text, 2, '0')),
    format('%s-%s', v_year, lpad(((v_q - 1) * 3 + 3)::text, 2, '0'))];
  select count(distinct report_date),
         coalesce(sum(case when sales > 0 then sales else 0 end), 0),
         coalesce(sum(case when development_amount > 0 and development_amount < 100 then development_amount else 0 end), 0)
    into v_days, v_sales, v_dev
    from public.daily_performance_reports
    where author_id = p_uid and to_char(report_date, 'YYYY-MM') = any(v_months);
  v_xp := v_days * 100 + round(v_sales * 30)::integer + round(v_dev * 10)::integer;
  level := least(100, 1 + floor(v_xp / 175.0)::integer);
  xp := v_xp;
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 5) 실행 권한
-- ---------------------------------------------------------------------------
revoke all on function public.get_branch_auto_kr_summary(date, date) from public, anon;
grant execute on function public.get_branch_auto_kr_summary(date, date) to authenticated;
revoke all on function public.claim_title_point(text, text) from public, anon;
grant execute on function public.claim_title_point(text, text) to authenticated;
revoke all on function public.claim_kr_point(uuid, text, numeric) from public, anon;
grant execute on function public.claim_kr_point(uuid, text, numeric) to authenticated;

revoke all on function private.kr_auto_detect(text, text, boolean, uuid) from public, anon, authenticated;
revoke all on function private.kr_auto_eval(uuid) from public, anon, authenticated;
revoke all on function private.kr_effective_current(uuid) from public, anon, authenticated;
revoke all on function private.branch_auto_kr_summary(date, date) from public, anon, authenticated;
revoke all on function private.branch_member_titles(uuid, text) from public, anon, authenticated;
revoke all on function private.branch_season(uuid) from public, anon, authenticated;
revoke all on function public.reward_inbox_sync(jsonb) from public, anon;
grant execute on function public.reward_inbox_sync(jsonb) to authenticated;

