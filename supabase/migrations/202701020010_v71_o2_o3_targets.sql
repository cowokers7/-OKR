-- v71 — O2 · O3 공통 KR을 "매일 0% → 100%로 차오르는 누적형"으로 전환
--   O2 ① 탈제로 성공일 누적 (제로율 24% 이하)         : target 152 인·일 (평일 sales>0 인·일 누적)
--   O2 ② 정상 유지 누적 (즉탈·비고율 2.5% 이하)       : target 390 건    (평일 sales 합 누적)
--        ※ daily_performance_reports 에 비고/즉탈 구분 컬럼이 없어 세일즈 건수(sales) 기준으로 집계한다.
--   O2 ③ 건당 평균 19,000원+ 달성일 누적              : target 15 일     (평일 지점 avg >= 19,000원인 날 수 누적)
--   O3 ① 업무일지 등록 200인·일 (100%)                : target 200 인·일 (평일 등록 (작성자,날짜) 누적)
--   O3 ② 평일 출근 완료 200인·일 (100%)               : target 200 인·일 (평일 field_hours>0 근무 기록 누적)
--   · 대상 10명: approved · non-admin · team_id 있음 · 이름 not in ('곽병훈','박동혁')
--   · 기존 O2 개인 KR 7건 · O3 개인 KR 3건 · initiatives 8건 · O1 · 보상/포인트 테이블은 삭제/변경 없음
--   · 멱등: 제목(구/신) + objective 제목 기준 매칭 (UUID 하드코딩 없음)
--   · MAINTENANCE_LOCK_NON_ADMIN 점검 모드 ON 유지 (DB 무관)

-- ---------------------------------------------------------------------------
-- 1) objective 설명 갱신
-- ---------------------------------------------------------------------------
update public.objectives o
   set description = '탈제로 성공일 152인·일(제로율 24%↓) · 정상 유지 390건(비고율 2.5%↓) · 평균 19,000원+ 15일'
 where o.period = '2027-Q1'
   and o.title = '건당 어마운트·퀄리티 끌어올리기';

update public.objectives o
   set description = '업무일지 등록 200인·일(100%) · 평일 출근 완료 200인·일(100%)'
 where o.period = '2027-Q1'
   and o.title = '누락 제로(0) 운영 체계';

-- ---------------------------------------------------------------------------
-- 2) O2 공통 KR 3건 — 누적형 수치로 갱신 (기존 행 그대로, 삭제 없음)
-- ---------------------------------------------------------------------------
update public.key_results k
   set title = '탈제로 성공일 누적 (제로율 24% 이하)',
       target_value = 152,
       current_value = 0,
       unit = '인·일',
       measurement_direction = 'higher',
       baseline_value = null,
       start_date = date '2027-01-01',
       end_date = date '2027-03-31'
  from public.objectives o
 where o.id = k.objective_id
   and o.period = '2027-Q1'
   and o.title = '건당 어마운트·퀄리티 끌어올리기'
   and coalesce(k.is_shared, false) = true
   and k.title in ('지점 평균 제로율 24.4% → 15% 이하', '탈제로 성공일 누적 (제로율 24% 이하)');

update public.key_results k
   set title = '정상 유지 누적 (즉탈·비고율 2.5% 이하)',
       target_value = 390,
       current_value = 0,
       unit = '건',
       measurement_direction = 'higher',
       baseline_value = null,
       start_date = date '2027-01-01',
       end_date = date '2027-03-31'
  from public.objectives o
 where o.id = k.objective_id
   and o.period = '2027-Q1'
   and o.title = '건당 어마운트·퀄리티 끌어올리기'
   and coalesce(k.is_shared, false) = true
   and k.title in ('즉탈·비고율 2.8% → 1% 미만', '정상 유지 누적 (즉탈·비고율 2.5% 이하)');

update public.key_results k
   set title = '건당 평균 19,000원+ 달성일 누적',
       target_value = 15,
       current_value = 0,
       unit = '일',
       measurement_direction = 'higher',
       baseline_value = null,
       start_date = date '2027-01-01',
       end_date = date '2027-03-31'
  from public.objectives o
 where o.id = k.objective_id
   and o.period = '2027-Q1'
   and o.title = '건당 어마운트·퀄리티 끌어올리기'
   and coalesce(k.is_shared, false) = true
   and k.title in ('건당 평균 개발액 18,500원 → 22,000원', '건당 평균 19,000원+ 달성일 누적');

-- ---------------------------------------------------------------------------
-- 3) O3 공통 KR 2건 — 누적형 수치로 갱신 (기존 행 그대로, 삭제 없음)
-- ---------------------------------------------------------------------------
update public.key_results k
   set title = '업무일지 등록 200인·일 (100%)',
       target_value = 200,
       current_value = 0,
       unit = '인·일',
       measurement_direction = 'higher',
       baseline_value = null,
       start_date = date '2027-01-01',
       end_date = date '2027-03-31'
  from public.objectives o
 where o.id = k.objective_id
   and o.period = '2027-Q1'
   and o.title = '누락 제로(0) 운영 체계'
   and coalesce(k.is_shared, false) = true
   and k.title in ('업무일지 등록률 100%', '업무일지 등록 200인·일 (100%)');

update public.key_results k
   set title = '평일 출근 완료 200인·일 (100%)',
       target_value = 200,
       current_value = 0,
       unit = '인·일',
       measurement_direction = 'higher',
       baseline_value = null,
       start_date = date '2027-01-01',
       end_date = date '2027-03-31'
  from public.objectives o
 where o.id = k.objective_id
   and o.period = '2027-Q1'
   and o.title = '누락 제로(0) 운영 체계'
   and coalesce(k.is_shared, false) = true
   and k.title in ('출퇴근·일지 당일 작성률 100%', '평일 출근 완료 200인·일 (100%)');

-- ---------------------------------------------------------------------------
-- 4) private.kr_auto_detect — v71 누적형 지표 5종 추가 (기존 패턴은 그대로 유지)
-- ---------------------------------------------------------------------------
create or replace function private.kr_auto_detect(p_title text, p_unit text, p_is_shared boolean, p_owner uuid)
returns text
language plpgsql
immutable
set search_path to 'public'
as $function$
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
    -- v71 누적형 O2·O3 공통 KR (월초 0% → 매일 차오르는 단조 증가)
    if t ~ '탈제로\s*성공일' then return 'branch_zero_clear_days'; end if;
    if t ~ '정상\s*유지\s*누적' then return 'branch_normal_sales'; end if;
    if t ~ '건당\s*평균.*달성일|달성일\s*누적' then return 'branch_avg_target_days'; end if;
    if t ~ '업무일지\s*등록\s*(누적|[0-9]+\s*인)' then return 'report_registration_person_days'; end if;
    if t ~ '평일\s*출근\s*(완료|누적)' then return 'weekday_attendance_person_days'; end if;
    -- 기존 지표 (레거시 제목 호환)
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
end $function$;

-- ---------------------------------------------------------------------------
-- 5) private.kr_auto_eval — v71 누적형 5종은 해당 월 평일·오늘까지 누적 집계
--    (기존 월중 비율형·개인 KR 계산은 그대로 유지)
-- ---------------------------------------------------------------------------
create or replace function private.kr_auto_eval(p_kr_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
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
v_pstart date; v_pend date; v_mstart date; v_mend date;
v_pd_clear integer := 0; v_pd_report integer := 0; v_pd_attend integer := 0;
v_norm_sales numeric := 0; v_avg_days integer := 0;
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
-- v53 B4: end_date 가 지난 뒤에도 월을 끝 달에 가두지 않는다 — 시작 전이면 시작 월, 그 외에는 항상 현재 KST 월
  v_month := case when v_tm < v_sm then v_sm else v_tm end;
v_unit := btrim(coalesce(k.unit, ''));
v_is_branch := v_metric in ('branch_monthly_dev', 'branch_zero_rate', 'branch_avg_dev_won', 'report_registration');

select count(*) into v_month_reports
from public.daily_performance_reports r
where to_char(r.report_date, 'YYYY-MM') = v_month;

-- v71: O2·O3 누적형(0% → 100%) — 해당 월 평일, 오늘까지 누적 · 대상 10명
--   branch_zero_clear_days          = 평일 sales>0 (작성자,날짜) 인·일 누적 (탈제로 성공일)
--   branch_normal_sales             = 평일 sales 합 누적 (비고/즉탈 컬럼 없음 → 정상 세일즈 건수 기준)
--   branch_avg_target_days          = 평일 지점 건당 평균 >= 19,000원 인 날짜 수 누적
--   report_registration_person_days = 평일 업무일지 등록 (작성자,날짜) 인·일 누적
--   weekday_attendance_person_days  = 평일 field_hours>0 근무 기록 (작성자,날짜) 인·일 누적
if v_metric in ('branch_zero_clear_days','branch_normal_sales','branch_avg_target_days','report_registration_person_days','weekday_attendance_person_days') then
  v_mstart := (v_month || '-01')::date;
  v_mend := (v_mstart + interval '1 month - 1 day')::date;
  v_pstart := greatest(v_mstart, coalesce(v_start, v_mstart));
  v_pend := least(v_today, coalesce(v_end, v_mend), v_mend);

  select count(*) into v_eligible
  from public.profiles p
  where p.status = 'approved'
    and p.system_role is distinct from 'admin'
    and p.team_id is not null
    and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');

  if v_today < v_pstart or v_pend < v_pstart then
    v_weekdays := 0;
  else
    select count(*) into v_weekdays
    from generate_series(v_pstart, v_pend, interval '1 day') g(d)
    where extract(isodow from g.d) between 1 and 5;
  end if;

  if v_weekdays > 0 and v_eligible > 0 then
    select count(distinct (r.author_id, r.report_date)) filter (where coalesce(r.sales, 0) > 0),
           coalesce(sum(coalesce(r.sales, 0)), 0),
           count(distinct (r.author_id, r.report_date)),
           count(distinct (r.author_id, r.report_date)) filter (where coalesce(r.field_hours, 0) > 0)
      into v_pd_clear, v_norm_sales, v_pd_report, v_pd_attend
      from public.daily_performance_reports r
      join public.profiles p on p.id = r.author_id
     where r.report_date between v_pstart and v_pend
       and extract(isodow from r.report_date) between 1 and 5
       and p.status = 'approved'
       and p.system_role is distinct from 'admin'
       and p.team_id is not null
       and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁');

    select count(*) into v_avg_days
      from (
        select r.report_date
          from public.daily_performance_reports r
          join public.profiles p on p.id = r.author_id
         where r.report_date between v_pstart and v_pend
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

  v_pending := (v_weekdays = 0 or v_eligible = 0);
  if v_metric = 'branch_zero_clear_days' then v_value := v_pd_clear;
  elsif v_metric = 'branch_normal_sales' then v_value := v_norm_sales;
  elsif v_metric = 'branch_avg_target_days' then v_value := v_avg_days;
  elsif v_metric = 'report_registration_person_days' then v_value := v_pd_report;
  else v_value := v_pd_attend;
  end if;
  if v_pending then v_value := 0; end if;
  return jsonb_build_object('metric', v_metric, 'value', v_value, 'pending', v_pending, 'month', v_month);
end if;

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
end $function$;

-- ---------------------------------------------------------------------------
-- 6) private.branch_auto_kr_summary — days[] 에 일별 누적 재료 추가
--    (기존 d·n 유지 + sales_sum·dev_sum·zero_clear·worked)
-- ---------------------------------------------------------------------------
create or replace function private.branch_auto_kr_summary(p_from date default date '2027-01-01', p_to date default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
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

  select coalesce(jsonb_agg(jsonb_build_object(
           'd', d.report_date::text, 'n', d.n,
           'sales_sum', d.sales_sum, 'dev_sum', d.dev_sum,
           'zero_clear', d.zero_clear, 'worked', d.worked) order by d.report_date), '[]'::jsonb)
    into v_days
    from (
      select r.report_date,
             count(distinct r.author_id)::integer as n,
             coalesce(sum(coalesce(r.sales, 0)), 0)::numeric as sales_sum,
             round(coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0), 2) as dev_sum,
             (count(distinct r.author_id) filter (where coalesce(r.sales, 0) > 0))::integer as zero_clear,
             (count(distinct r.author_id) filter (where coalesce(r.field_hours, 0) > 0))::integer as worked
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
end $function$;
