-- ============================================================================
-- v57 2027 리텐션 엔진 (멱등 · 개인 데이터 변경 0)
--   1. 시즌 레벨 XP 완화 — 레벨당 175 → 140 XP (20% 완화) · Lv.100 = 13,860 XP
--      · private.branch_season · private.member_max_level_ever · public.reward_inbox_sync
--   2. 주말 스페셜 칭호 2종 — weekend_pioneer(주말의 개척자) · weekend_champion(주말 챔피언)
--      · private.branch_member_titles (서버 검증) · private.branch_title_defs · point_title_rewards
--   3. Lv.100 오버레벨 보너스 상자 — 300 XP마다 1개 · public.overlevel_bonus_claims · public.claim_overlevel_bonus()
--   4. 연속 칭호 배지(×2·×3·×6) 데이터 — public.get_title_extras(p_user_id) (월간 칭호 누적 횟수 · 주말 opt-in 일수)
-- 선행: 202701010008_v53_architecture_and_weekend.sql · 202701010007_v52_rookie_fixes.sql
-- 멱등: 여러 번 실행해도 같은 결과.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1-1. 시즌 레벨 XP 완화(175 → 140 XP/레벨) — 공개 로스터 시즌 레벨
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
  level := least(100, 1 + floor(v_xp / 140.0)::integer);
  xp := v_xp;
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 1-2. 시즌 최고 레벨(영구 소장 기준) XP 완화(175 → 140)
-- ---------------------------------------------------------------------------
create or replace function private.member_max_level_ever(p_uid uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(max(s.lv), 1)
    from (
      select least(100, 1 + floor(round(
               count(distinct r.report_date) * 100
               + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
               + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
             ) / 140.0)::int) as lv
        from public.daily_performance_reports r
       where r.author_id = p_uid and r.report_date >= date '2027-01-01'
       group by extract(year from r.report_date)::int,
                (floor((extract(month from r.report_date)::int - 1) / 3.0)::int + 1)
    ) s;
$$;

-- ---------------------------------------------------------------------------
-- 1-3. reward_inbox_sync — 시즌 레벨·마일스톤 XP 완화(175 → 140)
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
  v_period_key text;
  v_is_repeat boolean := false;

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
            -- v53 #4: 같은 월간 칭호의 반복 달은 재도전 보너스(25% · 최소 250P · 기본값 상한)로 서버 재계산 + 이력 기록
            v_period_key := case when coalesce(v_meta->>'scope', '') = 'lifetime' or v_event ~ '^title:life:' then 'lifetime'
                                 else coalesce(v_tmonth, public.point_kst_month()) end;
            v_is_repeat := (v_period_key <> 'lifetime' and exists (
              select 1 from public.title_earn_history h
               where h.user_id = v_uid and h.title_id = v_tid
                 and h.period_key <> 'lifetime' and h.period_key < v_period_key));
            v_pts := greatest(0, least(1000000, public.point_title_amount_for(v_tid, v_uid, v_period_key)));
            v_meta := v_meta || jsonb_build_object('title_id', v_tid, 'server_points', v_pts,
                                                   'period_key', v_period_key, 'repeat', v_is_repeat);
            insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)
            values (v_uid, v_tid, v_period_key, v_is_repeat, v_pts, now())
            on conflict (user_id, title_id, period_key) do update
              set points_awarded = greatest(public.title_earn_history.points_awarded, excluded.points_awarded),
                  is_repeat = public.title_earn_history.is_repeat or excluded.is_repeat;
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

    -- 시즌 레벨 마일스톤 보상 (다이아 · 프레임)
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
end $$;

-- ---------------------------------------------------------------------------
-- 2-1. branch_member_titles — 주말 스페셜 칭호 2종 서버 검증 추가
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
  w_optin_days integer := 0;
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
  -- v57: 주말 스페셜 칭호 — [오늘 나가요] opt-in 한 주말에 실제 업무일지가 있는 날 수
  select count(*) into w_optin_days
    from public.weekend_mission_optin o
    join public.daily_performance_reports r
      on r.author_id = o.user_id and r.report_date = o.mission_date
   where o.user_id = p_uid;
  if w_optin_days >= 1 then v_res := array_append(v_res, 'weekend_pioneer'); end if;
  if w_optin_days >= 3 then v_res := array_append(v_res, 'weekend_champion'); end if;
  return v_res;
end $$;

-- ---------------------------------------------------------------------------
-- 2-2. branch_title_defs — 주말 스페셜 칭호 2종 카탈로그 추가 (74 · 75)
-- ---------------------------------------------------------------------------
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
  ('month_contact_500', 73, '오백 목소리', 'RARE', 'monthly'),
  ('weekend_pioneer', 74, '주말의 개척자', 'NORMAL', 'lifetime'),
  ('weekend_champion', 75, '주말 챔피언', 'RARE', 'lifetime')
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

-- 2-3. point_title_rewards — 주말 스페셜 칭호 2종 등록 (인플레 방지 소액 배점)
-- ---------------------------------------------------------------------------
insert into public.point_title_rewards (title_id, name, scope, rarity, reward_points) values
  ('weekend_pioneer', '주말의 개척자', 'lifetime', 'NORMAL', 1500),
  ('weekend_champion', '주말 챔피언', 'lifetime', 'RARE', 4000)
on conflict (title_id) do update
  set name = excluded.name, scope = excluded.scope, rarity = excluded.rarity, reward_points = excluded.reward_points;

-- ---------------------------------------------------------------------------
-- 3. Lv.100 오버레벨 보너스 상자 (300 XP마다 1개 · 서버 검증 RPC)
-- ---------------------------------------------------------------------------
create table if not exists public.overlevel_bonus_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  season_key text not null,
  box_index integer not null check (box_index >= 1),
  points integer not null default 0,
  diamonds integer not null default 0,
  reward_event_key text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, season_key, box_index)
);
alter table public.overlevel_bonus_claims enable row level security;
revoke all on public.overlevel_bonus_claims from anon, authenticated;
grant select on public.overlevel_bonus_claims to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'overlevel_bonus_claims' and policyname = 'overlevel_bonus_claims_read') then
    create policy overlevel_bonus_claims_read on public.overlevel_bonus_claims
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

create or replace function public.claim_overlevel_bonus()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_year int;
  v_q int;
  v_season_key text;
  v_season_label text;
  v_start date;
  v_end date;
  v_xp numeric;
  v_over numeric;
  v_avail int;
  v_claimed int;
  v_idx int;
  v_pts int := 150;
  v_dia int := 3;
  v_key text;
  v_next_in int;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 보너스 상자를 열 수 있습니다.';
  end if;
  if v_today < date '2027-01-01' then
    raise exception '보너스 상자는 2027-01-01부터 열 수 있어요.' using errcode = 'PT400';
  end if;
  v_year := extract(year from v_today)::int;
  v_q := (floor((extract(month from v_today)::int - 1) / 3.0)::int + 1);
  v_season_key := v_year::text || '-Q' || v_q::text;
  v_season_label := v_year::text || ' Q' || v_q::text;
  v_start := make_date(v_year, (v_q - 1) * 3 + 1, 1);
  v_end := (v_start + interval '3 months' - interval '1 day')::date;
  select coalesce(round(
           count(distinct r.report_date) * 100
           + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
           + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
         ), 0)
    into v_xp
    from public.daily_performance_reports r
   where r.author_id = v_uid and r.report_date between v_start and v_end;
  v_over := greatest(0, v_xp - (99 * 140));
  v_avail := floor(v_over / 300)::int;
  if v_avail <= 0 then
    raise exception 'Lv.100을 달성하면 300 XP마다 보너스 상자가 열려요.' using errcode = 'PT400';
  end if;
  select count(*) into v_claimed
    from public.overlevel_bonus_claims c
   where c.user_id = v_uid and c.season_key = v_season_key;
  if v_claimed >= v_avail then
    v_next_in := 300 - (v_over % 300)::int;
    raise exception '지금 열 수 있는 보너스 상자를 모두 열었어요. 다음 상자까지 % XP 남았어요.', v_next_in using errcode = 'PT400';
  end if;
  v_idx := v_claimed + 1;
  v_key := 'overlevel:' || v_season_key || ':' || v_idx::text;
  insert into public.overlevel_bonus_claims (user_id, season_key, box_index, points, diamonds, reward_event_key)
  values (v_uid, v_season_key, v_idx, v_pts, v_dia, v_key)
  on conflict (user_id, season_key, box_index) do nothing;
  if not found then
    raise exception '이미 연 보너스 상자예요.' using errcode = 'PT409';
  end if;
  insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
  values (v_uid, 'levelup', 'bundle', v_key,
          'Lv.100 초과 보너스 상자 #' || v_idx::text,
          v_season_label || ' 시즌 Lv.100 초과 XP 보너스 상자',
          'gift', v_pts, v_dia,
          jsonb_build_object('season', v_season_key, 'box_index', v_idx, 'source', 'overlevel', 'box_xp', 300))
  on conflict (user_id, event_key) do nothing;
  return jsonb_build_object('ok', true, 'season_key', v_season_key, 'box_index', v_idx,
                            'boxes_available', v_avail, 'boxes_claimed', v_idx,
                            'points', v_pts, 'diamonds', v_dia, 'event_key', v_key,
                            'next_box_in_xp', 300 - (v_over % 300)::int);
end $$;

-- ---------------------------------------------------------------------------
-- 4. 연속 칭호 배지 · 주말 칭호 진행도 조회 — 내 정보 또는 승인 팀원 1명
--    earn_counts: 월간 칭호 누적 획득 횟수(월 단위 이력) · weekend_optin_days: 주말 [오늘 나가요] 출근 일수
-- ---------------------------------------------------------------------------
create or replace function public.get_title_extras(p_user_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := coalesce(p_user_id, auth.uid());
  v_counts jsonb := '{}'::jsonb;
  v_months jsonb := '{}'::jsonb;
  v_days int := 0;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 칭호 정보를 볼 수 있습니다.';
  end if;
  if v_target is null then
    return jsonb_build_object('ok', false, 'earn_counts', '{}'::jsonb, 'weekend_optin_days', 0);
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_target and p.status = 'approved') then
    raise exception '승인된 팀원의 정보만 볼 수 있습니다.' using errcode = 'PT403';
  end if;
  select coalesce(jsonb_object_agg(t.title_id, t.n), '{}'::jsonb) into v_counts
    from (
      select h.title_id, count(*)::int as n
        from public.title_earn_history h
       where h.user_id = v_target and h.period_key <> 'lifetime'
       group by h.title_id
    ) t;
  select coalesce(jsonb_object_agg(t.title_id, t.ms), '{}'::jsonb) into v_months
    from (
      select h.title_id, jsonb_agg(h.period_key order by h.period_key) as ms
        from public.title_earn_history h
       where h.user_id = v_target and h.period_key <> 'lifetime'
       group by h.title_id
    ) t;
  select count(*)::int into v_days
    from public.weekend_mission_optin o
    join public.daily_performance_reports r
      on r.author_id = o.user_id and r.report_date = o.mission_date
   where o.user_id = v_target;
  return jsonb_build_object('ok', true, 'user_id', v_target, 'earn_counts', v_counts, 'earn_months', v_months, 'weekend_optin_days', v_days);
end $$;


-- ---------------------------------------------------------------------------
-- 6. 로비 프레임 삭제 (박동혁님 지시 2027-01-01) — 프레임 신규 판매·장착 중지
--    · cosmetic_items.active 컬럼 추가 후 slot='frame' 비활성화 (기존 행 삭제 0 · user_cosmetic_store 무변경)
--    · 기존 장착 기록은 그대로 보존되고 클라이언트가 안전하게 무시한다
--    · buy_cosmetic_item · equip_cosmetic_item 은 비활성 아이템을 PT400 으로 거부
-- ---------------------------------------------------------------------------
alter table public.cosmetic_items add column if not exists active boolean not null default true;
update public.cosmetic_items set active = false where slot = 'frame';

create or replace function public.buy_cosmetic_item(p_item_id text, p_earned_hint integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item public.cosmetic_items;
  v_row public.user_cosmetic_store;
  v_owned text[];
  v_eq jsonb := '{}'::jsonb;
  v_sk jsonb := '{}'::jsonb;
  v_claimed text[];
  v_spent integer := 0;
  v_earned integer;
  v_balance integer;
  v_is_admin boolean := false;
  v_max_lv integer := 1;
  v_new_eq jsonb;
  v_new_sk jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 꾸미기를 구매할 수 있습니다.';
  end if;
  select * into v_item from public.cosmetic_items where id = p_item_id;
  if not found then
    raise exception '알 수 없는 꾸미기 아이템입니다.' using errcode = 'PT404';
  end if;
  if coalesce(v_item.active, true) = false then
    raise exception '지금은 판매하지 않는 아이템이에요.' using errcode = 'PT400';
  end if;
  if v_item.price <= 0 then
    raise exception '기본 아이템은 무료로 장착할 수 있어요.' using errcode = 'PT400';
  end if;
  select * into v_row from public.user_cosmetic_store where user_id = v_uid for update;
  v_owned := coalesce(v_row.owned, array[]::text[]);
  v_eq := coalesce(v_row.equipped, '{}'::jsonb);
  v_sk := coalesce(v_row.equipped_skins, '{}'::jsonb);
  v_claimed := private.cosmetic_claimed_items(v_uid);
  if p_item_id = any(v_owned) or p_item_id = any(v_claimed) then
    raise exception '이미 보유한 아이템이에요.' using errcode = 'PT409';
  end if;
  v_is_admin := public.is_admin();
  if not v_is_admin and v_item.slot = 'skin' and v_item.unlock_level > 1 then
    v_max_lv := private.member_max_level_ever(v_uid);
    if v_item.unlock_level > v_max_lv then
      raise exception 'Lv.%에서 여는 스킨이에요.', v_item.unlock_level using errcode = 'PT403';
    end if;
  end if;
  v_earned := private.diamond_earned_total(v_uid);
  if v_is_admin and p_earned_hint is not null then
    v_earned := greatest(v_earned, least(coalesce(p_earned_hint, 0), 1000000000));
  end if;
  select coalesce(sum(ci.price), 0) into v_spent
    from (select distinct x from unnest(v_owned) x where x <> all(v_claimed)) o
    join public.cosmetic_items ci on ci.id = o.x;
  v_balance := greatest(0, v_earned - v_spent);
  if v_item.price > v_balance then
    raise exception '다이아가 부족해요. 보유 %다이아 · 필요 %다이아', v_balance, v_item.price using errcode = 'PT402';
  end if;
  v_owned := array_append(v_owned, p_item_id);
  v_new_eq := v_eq;
  v_new_sk := v_sk;
  if v_item.slot = 'skin' and coalesce(v_item.species, '') <> '' then
    v_new_sk := jsonb_set(v_sk, array[v_item.species], to_jsonb(p_item_id), true);
    v_new_eq := v_eq || jsonb_build_object('skin', p_item_id);
  else
    v_new_eq := v_eq || jsonb_build_object(v_item.slot, p_item_id);
  end if;
  insert into public.user_cosmetic_store (user_id, owned, equipped, equipped_skins, migrated_from_local, updated_at)
  values (v_uid, v_owned, v_new_eq, v_new_sk, false, now())
  on conflict (user_id) do update
    set owned = excluded.owned, equipped = excluded.equipped, equipped_skins = excluded.equipped_skins, updated_at = now();
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'item_id', p_item_id,
    'balance', v_balance - v_item.price, 'spent', v_spent + v_item.price, 'earned', v_earned);
end $$;
revoke all on function public.buy_cosmetic_item(text, integer) from public, anon;
grant execute on function public.buy_cosmetic_item(text, integer) to authenticated;

create or replace function public.equip_cosmetic_item(p_item_id text, p_toggle boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item public.cosmetic_items;
  v_row public.user_cosmetic_store;
  v_owned text[];
  v_eq jsonb := '{}'::jsonb;
  v_sk jsonb := '{}'::jsonb;
  v_claimed text[];
  v_equipped boolean := false;
  v_new_eq jsonb;
  v_new_sk jsonb;
  v_skin_id text;
  v_reverted boolean := false;
  v_defaults jsonb := jsonb_build_object('bg', 'bg_navy', 'aura', 'aura_default', 'frame', 'frame_default', 'particle', 'particle_none');
  v_max_lv integer := 1;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 꾸미기를 장착할 수 있습니다.';
  end if;
  select * into v_item from public.cosmetic_items where id = p_item_id;
  if not found then
    raise exception '알 수 없는 꾸미기 아이템입니다.' using errcode = 'PT404';
  end if;
  if coalesce(v_item.active, true) = false then
    raise exception '지금은 사용할 수 없는 아이템이에요.' using errcode = 'PT400';
  end if;
  select * into v_row from public.user_cosmetic_store where user_id = v_uid for update;
  v_owned := coalesce(v_row.owned, array[]::text[]);
  v_eq := coalesce(v_row.equipped, '{}'::jsonb);
  v_sk := coalesce(v_row.equipped_skins, '{}'::jsonb);
  v_claimed := private.cosmetic_claimed_items(v_uid);
  if v_item.price > 0 and not (p_item_id = any(v_owned) or p_item_id = any(v_claimed)) then
    raise exception '먼저 구매해 주세요.' using errcode = 'PT403';
  end if;
  if not public.is_admin() and v_item.slot = 'skin' and v_item.unlock_level > 1 then
    v_max_lv := private.member_max_level_ever(v_uid);
    if v_item.unlock_level > v_max_lv then
      raise exception 'Lv.%에서 여는 스킨이에요.', v_item.unlock_level using errcode = 'PT403';
    end if;
  end if;
  v_new_eq := v_eq;
  v_new_sk := v_sk;
  if v_item.slot = 'skin' and coalesce(v_item.species, '') <> '' then
    v_equipped := coalesce(v_sk ->> v_item.species, '') = p_item_id;
    if v_equipped and p_toggle and v_item.price > 0 then
      v_new_sk := v_sk - v_item.species;
      if v_eq ->> 'skin' = p_item_id then
        select value into v_skin_id from jsonb_each_text(v_new_sk) limit 1;
        if v_skin_id is null then v_new_eq := v_eq - 'skin';
        else v_new_eq := v_eq || jsonb_build_object('skin', v_skin_id); end if;
      end if;
      v_equipped := false;
      v_reverted := true;
    else
      v_new_sk := v_sk || jsonb_build_object(v_item.species, p_item_id);
      v_new_eq := v_eq || jsonb_build_object('skin', p_item_id);
      v_equipped := true;
    end if;
  else
    v_equipped := coalesce(v_eq ->> v_item.slot, v_defaults ->> v_item.slot) = p_item_id;
    if v_equipped and p_toggle and v_item.price > 0 then
      v_new_eq := v_eq || jsonb_build_object(v_item.slot, v_defaults ->> v_item.slot);
      v_equipped := false;
      v_reverted := true;
    else
      v_new_eq := v_eq || jsonb_build_object(v_item.slot, p_item_id);
      v_equipped := true;
    end if;
  end if;
  insert into public.user_cosmetic_store (user_id, owned, equipped, equipped_skins, migrated_from_local, updated_at)
  values (v_uid, v_owned, v_new_eq, v_new_sk, false, now())
  on conflict (user_id) do update
    set owned = excluded.owned, equipped = excluded.equipped, equipped_skins = excluded.equipped_skins, updated_at = now();
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'item_id', p_item_id,
    'is_equipped', v_equipped, 'reverted', v_reverted, 'changed', true);
end $$;
revoke all on function public.equip_cosmetic_item(text, boolean) from public, anon;
grant execute on function public.equip_cosmetic_item(text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. 실행 권한
-- ---------------------------------------------------------------------------
revoke all on function public.claim_overlevel_bonus() from public, anon;
grant execute on function public.claim_overlevel_bonus() to authenticated;
revoke all on function public.get_title_extras(uuid) from public, anon;
grant execute on function public.get_title_extras(uuid) to authenticated;
revoke all on function private.branch_season(uuid) from public, anon, authenticated;
revoke all on function private.member_max_level_ever(uuid) from public, anon, authenticated;
revoke all on function private.branch_member_titles(uuid, text) from public, anon, authenticated;
revoke all on function private.branch_title_defs() from public, anon, authenticated;
revoke all on function public.reward_inbox_sync(jsonb) from public, anon;
grant execute on function public.reward_inbox_sync(jsonb) to authenticated;

-- 끝.
