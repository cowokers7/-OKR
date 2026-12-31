-- ============================================================================
-- 202612310001_branch_public_profiles_and_feed.sql
-- 타인 프로필·소식 공개 RPC (SECURITY DEFINER) — 기존 RLS 는 절대 완화하지 않는다.
--   · daily_performance_reports SELECT RLS(본인/팀 공개 범위/관리자) 그대로 유지
--   · profiles SELECT RLS 그대로 유지
--   · 승인 팀원(is_approved()) 누구나 호출 가능한 게임 요소 전용 함수만 추가:
--       public.get_branch_public_roster()  → 승인 팀원 프로필(OVR·6스탯·칭호·시즌 레벨/XP·캐릭터)
--       public.get_branch_public_feed(p_limit) → 공개 소식(하루 3건 대박·칭호 해금·월간 목표 돌파)
--   · 절대 반환 금지: development_amount·monthly/weekly target/actual·sales/contacts/closes 원시 수치·
--     good_point/improvement_point/일지 원문·last_codes·point_balance·orders·배송지·연락처
--   · 소식 문구에는 금액(만원)·원시 건수를 넣지 않는다.
-- 멱등: create or replace. 여러 번 실행해도 안전.
-- ============================================================================

-- 1) 문자열 해시(FNV-1a 32bit, JS hashString 과 동일) — 캐릭터 기본 배정 순서용
create or replace function private.branch_hash32(p_text text)
returns bigint
language plpgsql
immutable
set search_path = public
as $$
declare
  h bigint := 2166136261;
  ch text;
begin
  for ch in select regexp_split_to_table(coalesce(p_text, ''), '') loop
    h := h # ascii(ch)::bigint;
    h := (h * 16777619) % 4294967296;
  end loop;
  return h;
end $$;

-- 2) 일별 집계(서버 내부 전용 · 집계값은 절대 응답으로 내보내지 않는다)
create or replace function private.branch_day_rows(p_uid uuid, p_from date default null, p_to date default null)
returns table (report_date date, sales integer, contacts integer, closes integer, hours numeric, dev numeric, outlier boolean, locations text[])
language sql
stable
security definer
set search_path = public
as $$
  select r.report_date,
         coalesce(sum(r.sales), 0)::integer as sales,
         coalesce(sum(r.contacts), 0)::integer as contacts,
         coalesce(sum(r.closes), 0)::integer as closes,
         coalesce(sum(r.field_hours), 0)::numeric as hours,
         coalesce(sum(case when r.development_amount is not null and r.development_amount < 100 then r.development_amount else 0 end), 0)::numeric as dev,
         coalesce(bool_or(r.development_amount is not null and r.development_amount >= 100), false) as outlier,
         array_remove(coalesce(array_agg(distinct nullif(case
           when btrim(regexp_replace(btrim(coalesce(r.location, '')), '^[A-Z]_', '')) = '-' then ''
           else btrim(regexp_replace(btrim(coalesce(r.location, '')), '^[A-Z]_', '')) end, '')), array[]::text[]), null) as locations
  from public.daily_performance_reports r
  where r.author_id = p_uid
    and (p_from is null or r.report_date >= p_from)
    and (p_to is null or r.report_date <= p_to)
  group by r.report_date
  order by r.report_date;
$$;

-- 3) 칭호 카탈로그(73종 · titles.ts defs 와 같은 순서)
create or replace function private.branch_title_defs()
returns table (title_id text, ord integer, name text, rarity text, scope text)
language sql
immutable
set search_path = public
as $$
  select * from (values
  ('ace', 1, '이달의 에이스', 'LEGEND', 'monthly'),
  ('amount_sniper', 2, '어마운트 저격수', 'LEGEND', 'monthly'),
  ('clean_finisher', 3, '클린 피니셔', 'RARE', 'monthly'),
  ('closing_master', 4, '클로징 장인', 'NORMAL', 'monthly'),
  ('openrun_killer', 5, '오픈런 킬러', 'NORMAL', 'monthly'),
  ('rocket_start', 6, '로켓 스타트', 'NORMAL', 'monthly'),
  ('rising_curve', 7, '상승 커브', 'EPIC', 'monthly'),
  ('field_king', 8, '필드의 왕', 'NORMAL', 'monthly'),
  ('bulldozer', 9, '불도저', 'NORMAL', 'monthly'),
  ('zero_breaker', 10, '제로 브레이커', 'NORMAL', 'monthly'),
  ('perfect_attendance', 11, '개근상', 'RARE', 'monthly'),
  ('iron_streak', 12, '무적의 허리', 'NORMAL', 'monthly'),
  ('weekend_warrior', 13, '주말 전사', 'RARE', 'monthly'),
  ('club_100h', 14, '백시간 클럽', 'NORMAL', 'monthly'),
  ('no_zero_week', 15, '노제로 위크', 'NORMAL', 'monthly'),
  ('sniper', 16, '스나이퍼', 'NORMAL', 'monthly'),
  ('machine_gun', 17, '기관총 토크', 'LEGEND', 'monthly'),
  ('thousand_contacts', 18, '천인참', 'LEGEND', 'monthly'),
  ('sharpshooter', 19, '백발백중', 'NORMAL', 'monthly'),
  ('time_wizard', 20, '시간의 마법사', 'EPIC', 'monthly'),
  ('one_shot', 21, '원샷원킬', 'RARE', 'monthly'),
  ('hat_trick', 22, '해트트릭', 'NORMAL', 'monthly'),
  ('focus_king', 23, '포커스 킹', 'RARE', 'monthly'),
  ('monthly_finisher', 24, '월간 완주자', 'EPIC', 'monthly'),
  ('overachiever', 25, '초과 달성자', 'LEGEND', 'monthly'),
  ('first_step', 26, '첫 발걸음', 'NORMAL', 'lifetime'),
  ('veteran', 27, '베테랑 캠페이너', 'NORMAL', 'lifetime'),
  ('hundred_battles', 28, '백전노장', 'NORMAL', 'lifetime'),
  ('contact_collector', 29, '컨택 수집가', 'NORMAL', 'lifetime'),
  ('contact_monster', 30, '컨택 괴물', 'RARE', 'lifetime'),
  ('half_century', 31, '하프 센추리', 'NORMAL', 'lifetime'),
  ('centurion', 32, '센추리온', 'NORMAL', 'lifetime'),
  ('nomad', 33, '전국 유랑단', 'NORMAL', 'lifetime'),
  ('local_boss', 34, '터줏대감', 'RARE', 'lifetime'),
  ('phoenix', 35, '불사조', 'EPIC', 'lifetime'),
  ('rookie_grad', 36, '루키 졸업', 'NORMAL', 'lifetime'),
  ('half_hundred_days', 37, '반백의 필드', 'NORMAL', 'lifetime'),
  ('hours_300', 38, '300시간 전설', 'NORMAL', 'lifetime'),
  ('hours_1000', 39, '1000시간 마스터', 'RARE', 'lifetime'),
  ('talk_rookie', 40, '수다쟁이 입문', 'NORMAL', 'lifetime'),
  ('contact_10k', 41, '만인의 친구', 'LEGEND', 'lifetime'),
  ('closing_lover', 42, '클로징 러버', 'NORMAL', 'lifetime'),
  ('handshake_god', 43, '악수의 신', 'NORMAL', 'lifetime'),
  ('first_harvest', 44, '첫 수확', 'NORMAL', 'lifetime'),
  ('legend_200', 45, '레전드 200', 'NORMAL', 'lifetime'),
  ('sales_300', 46, '스파르타', 'RARE', 'lifetime'),
  ('sales_400', 47, '도장깨기 장인', 'RARE', 'lifetime'),
  ('sales_500', 48, '하프 밀레니엄', 'RARE', 'lifetime'),
  ('sales_600', 49, '고지 정복자', 'EPIC', 'lifetime'),
  ('sales_700', 50, '잭팟 메이커', 'EPIC', 'lifetime'),
  ('sales_800', 51, '필드의 제왕', 'LEGEND', 'lifetime'),
  ('sales_900', 52, '아홉수 파괴자', 'LEGEND', 'lifetime'),
  ('sales_1000', 53, '밀레니엄 킹', 'LEGEND', 'lifetime'),
  ('million_field', 54, '백만장자 필드', 'NORMAL', 'lifetime'),
  ('three_million_club', 55, '삼백클럽', 'NORMAL', 'lifetime'),
  ('town_explorer', 56, '동네 탐색꾼', 'NORMAL', 'lifetime'),
  ('map_master', 57, '대동여지도', 'NORMAL', 'lifetime'),
  ('alley_captain', 58, '골목 대장', 'EPIC', 'lifetime'),
  ('weekend_artisan', 59, '주말 누적 장인', 'NORMAL', 'lifetime'),
  ('four_seasons', 60, '사계절 러너', 'NORMAL', 'lifetime'),
  ('half_year_runner', 61, '반년 개근러', 'NORMAL', 'lifetime'),
  ('multikill_artisan', 62, '멀티킬 장인', 'NORMAL', 'lifetime'),
  ('iron_stamina', 63, '무쇠 체력', 'NORMAL', 'lifetime'),
  ('month_sales_10', 64, '열 걸음 달성', 'NORMAL', 'monthly'),
  ('month_sales_20', 65, '스무고개 돌파', 'NORMAL', 'monthly'),
  ('month_sales_30', 66, '서른 컷 명장', 'RARE', 'monthly'),
  ('month_dev_30', 67, '삼십만 슛', 'NORMAL', 'monthly'),
  ('month_dev_60', 68, '육십만 캐논', 'RARE', 'monthly'),
  ('month_dev_100', 69, '월간 백만 클럽', 'EPIC', 'monthly'),
  ('month_hours_50', 70, '하프 마라톤', 'NORMAL', 'monthly'),
  ('month_hours_150', 71, '철인 150', 'LEGEND', 'monthly'),
  ('month_regions_5', 72, '다섯 동네 섭렵', 'NORMAL', 'monthly'),
  ('month_contact_500', 73, '오백 목소리', 'RARE', 'monthly')
) as t(title_id, ord, name, rarity, scope);
$$;

-- 4) 월간 목표 자동 산출(monthly.ts calculateMonthlyTarget 과 동일 규칙)
create or replace function private.branch_monthly_target(p_uid uuid, p_month text)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_months text[];
  v_first text;
  v_y integer; v_m integer; v_idx integer; v_total integer;
  i integer; v_pm text; v_t integer;
  rc integer[] := array[]::integer[]; wd integer[] := array[]::integer[]; dv numeric[] := array[]::numeric[];
  v_pool integer := 0; v_sum numeric := 0; v_avg numeric; v_prev numeric; v_found boolean := false;
begin
  if p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$' then return null; end if;
  select array_agg(distinct to_char(report_date, 'YYYY-MM') order by to_char(report_date, 'YYYY-MM')) into v_months from public.daily_performance_reports where author_id = p_uid;
  if v_months is null then return null; end if;
  v_first := v_months[1];
  v_y := split_part(p_month, '-', 1)::integer; v_m := split_part(p_month, '-', 2)::integer;
  v_idx := (v_y * 12 + v_m) - (split_part(v_first, '-', 1)::integer * 12 + split_part(v_first, '-', 2)::integer) + 1;
  if v_idx < 1 then return null; end if;
  if v_idx <= 3 then return (array[20, 30, 40])[v_idx]::numeric; end if;
  v_total := v_y * 12 + v_m;
  for i in 1..6 loop
    v_t := v_total - i;
    v_pm := lpad(floor((v_t - 1) / 12.0)::integer::text, 4, '0') || '-' || lpad((v_t - floor((v_t - 1) / 12.0)::integer * 12)::text, 2, '0');
    select count(*), count(distinct report_date),
           coalesce(sum(case when development_amount is not null and development_amount < 100 then development_amount else 0 end), 0)
      into v_t, v_pool, v_sum
      from public.daily_performance_reports
      where author_id = p_uid and to_char(report_date, 'YYYY-MM') = v_pm;
    rc := array_append(rc, v_t); wd := array_append(wd, v_pool); dv := array_append(dv, v_sum);
  end loop;
  v_pool := 0; v_sum := 0;
  for i in 1..6 loop
    if wd[i] >= 10 then v_pool := v_pool + 1; v_sum := v_sum + dv[i]; end if;
  end loop;
  if v_pool = 0 then
    for i in 1..6 loop
      if rc[i] > 0 then v_pool := v_pool + 1; v_sum := v_sum + dv[i]; end if;
    end loop;
  end if;
  v_avg := case when v_pool > 0 then v_sum / v_pool else 0 end;
  v_prev := null;
  if rc[1] > 0 and dv[1] > 0 then
    v_prev := dv[1];
  else
    for i in 2..6 loop
      if rc[i] > 0 and dv[i] > 0 then v_prev := dv[i]; v_found := true; exit; end if;
    end loop;
    if not v_found then
      if rc[1] > 0 then v_prev := dv[1]; else v_prev := 0; end if;
    end if;
  end if;
  if v_avg >= 60 then
    return greatest(10, round(v_avg / 5) * 5);
  end if;
  return greatest(10, round((v_prev + 10) / 10) * 10);
end $$;

-- 5) 기간 집계(내부 전용)
create or replace function private.branch_card_agg(p_uid uuid, p_from date, p_to date)
returns table (contacts integer, closes integer, sales integer, hours numeric, dev numeric, dev_sales integer, days integer, positive integer)
language sql
stable
security definer
set search_path = public
as $$
  with d as (select * from private.branch_day_rows(p_uid, p_from, p_to))
  select coalesce(sum(d.contacts), 0)::integer,
         coalesce(sum(d.closes), 0)::integer,
         coalesce(sum(d.sales), 0)::integer,
         coalesce(sum(d.hours), 0)::numeric,
         coalesce(sum(case when not d.outlier then d.dev else 0 end), 0)::numeric,
         coalesce(sum(case when not d.outlier then d.sales else 0 end), 0)::integer,
         count(*)::integer,
         (count(*) filter (where d.sales > 0))::integer
  from d;
$$;

-- 6) 스탯 점수(40~99)
create or replace function private.branch_score(p_value numeric, p_max numeric)
returns integer
language sql
immutable
as $$
  select greatest(40, least(99, round(40 + greatest(0, coalesce(p_value, 0)) / p_max * 59)))::integer;
$$;

-- 7) 6대 스탯 + OVR (main.jsx computePlayerOvr / avatars.ts topStatByMember 와 동일 산식)
create or replace function private.branch_stats6(p_uid uuid, p_from date, p_to date, p_lifetime boolean default false)
returns table (ovr integer, stats integer[])
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a record;
  v1 integer; v2 integer; v3 integer; v4 integer; v5 integer; v6 integer;
  v_sum integer; v_n integer;
begin
  select * into a from private.branch_card_agg(p_uid, p_from, p_to);
  v1 := case when a.hours > 0 and (not p_lifetime or a.contacts > 0) then private.branch_score(a.contacts::numeric / a.hours, 8) else null end;
  v2 := case when a.contacts > 0 then private.branch_score(a.closes::numeric / a.contacts, 0.5) else null end;
  v3 := case when a.dev_sales > 0 then private.branch_score(a.dev / a.dev_sales, 2.5) else null end;
  v4 := case when a.days > 0 then least(99, round(40 + least(80, a.hours)::numeric / 80.0 * 35 + least(20, a.days)::numeric / 20.0 * 24))::integer else null end;
  v5 := case when a.days > 0 then private.branch_score(a.positive::numeric / a.days, 1) else null end;
  v6 := case when a.hours > 0 and (not p_lifetime or a.dev > 0) then private.branch_score(a.dev / a.hours, 10) else null end;
  stats := array[v1, v2, v3, v4, v5, v6];
  v_sum := coalesce(v1, 0) + coalesce(v2, 0) + coalesce(v3, 0) + coalesce(v4, 0) + coalesce(v5, 0) + coalesce(v6, 0);
  v_n := (case when v1 is not null then 1 else 0 end) + (case when v2 is not null then 1 else 0 end) + (case when v3 is not null then 1 else 0 end)
       + (case when v4 is not null then 1 else 0 end) + (case when v5 is not null then 1 else 0 end) + (case when v6 is not null then 1 else 0 end);
  ovr := case when v_n > 0 then round(v_sum::numeric / v_n)::integer else null end;
  return next;
end $$;

-- 8) 5스탯 OVR(titles.ts ovrFor — '불사조' 월간 OVR 상승폭 판정용, 내부 전용)
create or replace function private.branch_ovr5(p_uid uuid, p_from date, p_to date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a record;
  v1 integer; v2 integer; v3 integer; v4 integer; v5 integer;
  v_sum integer; v_n integer;
begin
  select * into a from private.branch_card_agg(p_uid, p_from, p_to);
  v1 := case when a.hours > 0 then private.branch_score(a.contacts::numeric / a.hours, 8) else null end;
  v2 := case when a.contacts > 0 then private.branch_score(a.closes::numeric / a.contacts, 0.5) else null end;
  v3 := case when a.sales > 0 then private.branch_score(a.dev / a.sales, 2.5) else null end;
  v4 := case when a.days > 0 then least(99, round(40 + least(80, a.hours)::numeric / 80.0 * 35 + least(20, a.days)::numeric / 20.0 * 24))::integer else null end;
  v5 := case when a.days > 0 then private.branch_score(a.positive::numeric / a.days, 1) else null end;
  v_sum := coalesce(v1, 0) + coalesce(v2, 0) + coalesce(v3, 0) + coalesce(v4, 0) + coalesce(v5, 0);
  v_n := (case when v1 is not null then 1 else 0 end) + (case when v2 is not null then 1 else 0 end) + (case when v3 is not null then 1 else 0 end)
       + (case when v4 is not null then 1 else 0 end) + (case when v5 is not null then 1 else 0 end);
  if v_n = 0 then return null; end if;
  return round(v_sum::numeric / v_n)::integer;
end $$;

-- 9) 시즌 레벨·XP(season.ts computeMemberSeasonStats 와 동일 규칙 · KST 분기)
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
         coalesce(sum(case when development_amount > 0 then development_amount else 0 end), 0)
    into v_days, v_sales, v_dev
    from public.daily_performance_reports
    where author_id = p_uid and to_char(report_date, 'YYYY-MM') = any(v_months);
  v_xp := v_days * 100 + round(v_sales * 30)::integer + round(v_dev * 10)::integer;
  level := least(100, 1 + floor(v_xp / 175.0)::integer);
  xp := v_xp;
  return next;
end $$;

-- 10) 평생 최고 스탯 이름(topStatByMember — 캐릭터 기본 배정용)
create or replace function private.branch_top_stat(p_uid uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s integer[];
  v_names text[] := array['돌파력', '마무리', '화력', '지구력', '안정감', '효율성'];
  v_name text := null; v_best integer := -1;
  i integer;
begin
  select stats into s from private.branch_stats6(p_uid, null, null, true);
  if s is null then return null; end if;
  for i in 1..6 loop
    if s[i] is not null and (v_name is null or s[i] > v_best) then v_best := s[i]; v_name := v_names[i]; end if;
  end loop;
  return v_name;
end $$;

-- 11) 칭호 해금 id 목록(titles.ts calculateFieldTitles 와 동일 규칙 · 해당 월 기준)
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
          (coalesce(k.baseline_value, 0) - coalesce(k.current_value, 0)) / coalesce(nullif(coalesce(k.baseline_value, 0) - k.target_value, 0), 1) * 100))
        else greatest(0, least(100, coalesce(k.current_value, 0) / k.target_value * 100)) end as pct
      from public.key_results k where k.owner_id = p_uid
    ) t where t.pct >= 80
  ) into v_openrun;

  select coalesce(max(pct), 0) into v_clean_pct from (
    select case when k.target_value is null or k.target_value <= 0 then 0
      when k.measurement_direction = 'lower' then greatest(0, least(100,
        (coalesce(k.baseline_value, 0) - coalesce(k.current_value, 0)) / coalesce(nullif(coalesce(k.baseline_value, 0) - k.target_value, 0), 1) * 100))
      else greatest(0, least(100, coalesce(k.current_value, 0) / k.target_value * 100)) end as pct
    from public.key_results k
    where k.owner_id = p_uid and k.title ~* '(비고|즉탈)'
    order by k.created_at, k.id limit 1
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
  v_field_king := (m_contacts >= 300 or (v_field_rank + 1) <= 2);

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

-- 12) 캐릭터 잠금 해금 레벨(avatars.ts 와 동일)
create or replace function private.branch_avatar_unlock(p_avatar text)
returns integer
language sql
immutable
as $$
  select case coalesce(p_avatar, '') when 'fox' then 10 when 'lion' then 100 when 'eagle' then 75 when 'wolf' then 20
    when 'bear' then 30 when 'owl' then 60 when 'tiger' then 88 when 'panda' then 1 when 'cheetah' then 45 when 'shiba' then 1 else 10 end;
$$;

-- 13) 멤버별 공개 캐릭터 id(assignAvatars + resolveEquippedAvatarId 와 동일 규칙 · 기본 배정 → 잠금 시 무료 캐릭터)
create or replace function private.branch_avatar_map()
returns table (uid uuid, avatar_id text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uids uuid[]; v_names text[]; v_roles text[]; v_top text[]; v_assign text[]; v_used text[]; v_order integer[];
  v_av_order text[] := array['fox', 'lion', 'eagle', 'wolf', 'bear', 'owl', 'tiger', 'panda', 'cheetah', 'shiba'];
  v_sl text[] := array['shiba', 'panda'];
  i integer; j integer; v_pref text; v_start integer; v_lv integer; v_av text; v_cand text; v_n integer;
begin
  select array_agg(p.id order by p.created_at, p.id), array_agg(coalesce(p.full_name, '') order by p.created_at, p.id), array_agg(p.system_role order by p.created_at, p.id)
    into v_uids, v_names, v_roles from public.profiles p where p.status = 'approved';
  v_n := coalesce(array_length(v_uids, 1), 0);
  if v_n = 0 then return; end if;
  v_top := array[]::text[];
  for i in 1..v_n loop
    v_top := array_append(v_top, private.branch_top_stat(v_uids[i]));
  end loop;
  select array_agg(t.ord order by t.h, t.idt) into v_order from (
    select g.ord, private.branch_hash32(v_uids[g.ord]::text || '|' || v_names[g.ord]) as h, v_uids[g.ord]::text as idt
    from generate_subscripts(v_uids, 1) as g(ord)
  ) t;
  v_assign := array_fill(null::text, array[v_n]);
  v_used := array[]::text[];
  foreach i in array v_order loop
    v_pref := case v_top[i] when '돌파력' then 'fox' when '마무리' then 'eagle' when '화력' then 'lion' when '지구력' then 'wolf' when '안정감' then 'bear' when '효율성' then 'owl' else null end;
    if v_pref is not null and not (v_pref = any(v_used)) then v_assign[i] := v_pref; v_used := array_append(v_used, v_pref); end if;
  end loop;
  foreach i in array v_order loop
    if v_assign[i] is null then
      v_start := (private.branch_hash32(v_uids[i]::text) % 10)::integer;
      for j in 0..9 loop
        v_cand := v_av_order[((v_start + j) % 10) + 1];
        if not (v_cand = any(v_used)) then v_assign[i] := v_cand; v_used := array_append(v_used, v_cand); exit; end if;
      end loop;
      if v_assign[i] is null then v_assign[i] := v_av_order[v_start + 1]; end if;
    end if;
  end loop;
  for i in 1..v_n loop
    select level into v_lv from private.branch_season(v_uids[i]);
    if v_roles[i] = 'admin' then v_av := v_assign[i];
    elseif private.branch_avatar_unlock(v_assign[i]) <= coalesce(v_lv, 1) then v_av := v_assign[i];
    else v_av := v_sl[(private.branch_hash32(v_uids[i]::text) % 2)::integer + 1]; end if;
    uid := v_uids[i]; avatar_id := v_av; return next;
  end loop;
end $$;

-- 14) 공개 프로필 로스터 RPC — 승인 팀원 누구나 호출 가능(게임 요소만 반환)
create or replace function public.get_branch_public_roster()
returns table (
  user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb,
  ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[],
  season_level integer, season_xp integer, top_stat text, report_month text
)
language plpgsql
stable
security definer
set search_path = public, private
as $$
declare
  rec record;
  v_month text; v_from date; v_to date;
  v_ovr integer; v_stats integer[];
  v_unlocked text[]; v_rep text;
  v_lv integer; v_xp integer;
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  for rec in
    select p.id, coalesce(p.full_name, '팀원') as fname, p.team_id, t.name as tname, am.avatar_id as av
    from public.profiles p
    left join public.teams t on t.id = p.team_id
    left join private.branch_avatar_map() am on am.uid = p.id
    where p.status = 'approved'
    order by t.name nulls last, p.full_name nulls last, p.id
  loop
    select to_char(max(report_date), 'YYYY-MM') into v_month from public.daily_performance_reports where author_id = rec.id;
    if v_month is null then v_month := to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM'); end if;
    v_from := (v_month || '-01')::date;
    v_to := (v_from + interval '1 month - 1 day')::date;
    select s.ovr, s.stats into v_ovr, v_stats from private.branch_stats6(rec.id, v_from, v_to, false) s;
    v_unlocked := coalesce(private.branch_member_titles(rec.id, v_month), array[]::text[]);
    select d.title_id into v_rep from private.branch_title_defs() d
      where d.title_id = any(v_unlocked)
      order by case d.rarity when 'LEGEND' then 4 when 'EPIC' then 3 when 'RARE' then 2 else 1 end desc, d.ord asc
      limit 1;
    select s.level, s.xp into v_lv, v_xp from private.branch_season(rec.id) s;
    user_id := rec.id;
    full_name := rec.fname;
    team_id := rec.team_id;
    team_name := rec.tname;
    avatar_id := rec.av;
    equipped_items := '{}'::jsonb;
    ovr := v_ovr;
    stats_6 := to_jsonb(v_stats);
    representative_title_id := v_rep;
    unlocked_title_ids := v_unlocked;
    season_level := coalesce(v_lv, 1);
    season_xp := coalesce(v_xp, 0);
    top_stat := private.branch_top_stat(rec.id);
    report_month := v_month;
    return next;
  end loop;
end $$;

-- 15) 공개 소식 RPC — 하루 3건+ 대박 / 칭호 해금 / 월간 목표 돌파 (금액·원시 건수 없음)
create or replace function public.get_branch_public_feed(p_limit integer default 20)
returns table (kind text, user_id uuid, full_name text, avatar_id text, event_date date, title_name text, message text)
language plpgsql
stable
security definer
set search_path = public, private
as $$
declare
  rec record;
  v_latest date; v_month text; v_unlocked text[]; v_rep_id text; v_rep_name text;
  v_t_uids uuid[] := array[]::uuid[]; v_t_dates date[] := array[]::date[]; v_t_names text[] := array[]::text[];
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  for rec in select p.id from public.profiles p where p.status = 'approved' loop
    select max(r.report_date) into v_latest from public.daily_performance_reports r where r.author_id = rec.id;
    if v_latest is not null then
      v_month := to_char(v_latest, 'YYYY-MM');
      v_unlocked := coalesce(private.branch_member_titles(rec.id, v_month), array[]::text[]);
      select d.title_id, d.name into v_rep_id, v_rep_name from private.branch_title_defs() d
        where d.title_id = any(v_unlocked)
        order by case d.rarity when 'LEGEND' then 4 when 'EPIC' then 3 when 'RARE' then 2 else 1 end desc, d.ord asc
        limit 1;
      if v_rep_id is not null then
        v_t_uids := array_append(v_t_uids, rec.id);
        v_t_dates := array_append(v_t_dates, v_latest);
        v_t_names := array_append(v_t_names, v_rep_name);
      end if;
    end if;
  end loop;

  return query
  with day as (
    select r.author_id as uid, r.report_date as d, sum(coalesce(r.sales, 0))::integer as sales
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    group by r.author_id, r.report_date
  ),
  bigday as (
    select 'sales_3plus'::text as kind, d.uid, d.d as event_date, null::text as title_name, '하루 3건 이상 대박!'::text as message
    from day d where d.sales >= 3
  ),
  mon as (
    select distinct on (r.author_id, to_char(r.report_date, 'YYYY-MM'))
      r.author_id as uid, r.report_date as d, r.monthly_actual as ma, r.monthly_target as mt
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    where r.monthly_target is not null and r.monthly_target > 0 and r.monthly_actual is not null and r.monthly_actual >= r.monthly_target
    order by r.author_id, to_char(r.report_date, 'YYYY-MM'), r.report_date desc
  ),
  monthly as (
    select 'monthly_goal_hit'::text as kind, m.uid, m.d as event_date, null::text as title_name,
      ('월간 목표 ' || least(999, round(m.ma / m.mt * 100))::integer || '% 돌파!')::text as message
    from mon m
  ),
  titles as (
    select 'title_unlocked'::text as kind, u.uid, u.d as event_date, u.nm as title_name,
      ('''' || u.nm || ''' 칭호 해금!')::text as message
    from unnest(v_t_uids, v_t_dates, v_t_names) as u(uid, d, nm)
  ),
  ev as (
    select * from bigday union all select * from monthly union all select * from titles
  )
  select ev.kind, ev.uid, coalesce(p.full_name, '팀원')::text, am.avatar_id, ev.event_date::date, ev.title_name, ev.message
  from ev
  join public.profiles p on p.id = ev.uid and p.status = 'approved'
  left join private.branch_avatar_map() am on am.uid = ev.uid
  order by ev.event_date desc, case ev.kind when 'sales_3plus' then 0 when 'monthly_goal_hit' then 1 else 2 end, ev.uid
  limit greatest(1, least(100, coalesce(p_limit, 20)));
end $$;

-- 16) 권한: 승인 사용자(authenticated)만 실행, 내부 헬퍼는 직접 호출 금지
revoke all on function public.get_branch_public_roster() from public, anon;
grant execute on function public.get_branch_public_roster() to authenticated;
revoke all on function public.get_branch_public_feed(integer) from public, anon;
grant execute on function public.get_branch_public_feed(integer) to authenticated;
revoke all on function private.branch_hash32(text) from public, anon, authenticated;
revoke all on function private.branch_day_rows(uuid, date, date) from public, anon, authenticated;
revoke all on function private.branch_title_defs() from public, anon, authenticated;
revoke all on function private.branch_monthly_target(uuid, text) from public, anon, authenticated;
revoke all on function private.branch_card_agg(uuid, date, date) from public, anon, authenticated;
revoke all on function private.branch_score(numeric, numeric) from public, anon, authenticated;
revoke all on function private.branch_stats6(uuid, date, date, boolean) from public, anon, authenticated;
revoke all on function private.branch_ovr5(uuid, date, date) from public, anon, authenticated;
revoke all on function private.branch_season(uuid) from public, anon, authenticated;
revoke all on function private.branch_top_stat(uuid) from public, anon, authenticated;
revoke all on function private.branch_member_titles(uuid, text) from public, anon, authenticated;
revoke all on function private.branch_avatar_unlock(text) from public, anon, authenticated;
revoke all on function private.branch_avatar_map() from public, anon, authenticated;
