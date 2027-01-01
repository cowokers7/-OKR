-- ============================================================================
-- Champions OKR · 🚀 v46 — 1/1~1/3 앱 튜토리얼 미션 + 1/4~ 개인 맞춤 +5% 자동 일간 미션
-- 2027-01-01 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전)
--
-- 구성
--   A. 튜토리얼 미션 (1인 평생 1회)
--      1) public.tutorial_mission_progress  — 완료 기록 (본인 SELECT/INSERT만, 삭제 금지)
--      2) public.complete_tutorial_mission(p_mission_key) — 완료 기록 + 보상함 적립
--      3) public.claim_tutorial_mission(p_mission_key)    — 기록된 완료만으로 보상함 적립(재호출 멱등)
--      · 8종 각 +100P (보상함 열기 = +100P · 다이아 20) + 올클리어 +50 다이아 = 800P · 70다이아
--      · idempotency_key = 'tutorial:' || uid || ':' || key  (reward_inbox UNIQUE(user_id,event_key) + 원장 확인)
--
--   B. 개인 맞춤 +5% 동적 일간 미션 (2027-01-04 KST ~ · 100% daily_performance_reports 자동 판정)
--      1) public.daily_mission_assignments — 날짜별 3종 + 올클리어 스냅샷 (본인 SELECT만, 쓰기는 RPC 전용)
--      2) private.compute_daily_missions(uid, date) — 결정적 계산 (AI 0원)
--      3) private.ensure_daily_missions(uid, date)  — 스냅샷 적재 (2027-01-04 이전 가드 · 멱등)
--      4) private.v46_daily_board(uid, date, grant) — 서버 판정 + 보상함 자동 적립
--      5) public.get_my_daily_missions(p_date)      — 오늘(또는 지정일) 내 미션 보드 + 자동 판정
--      6) public.evaluate_daily_missions(p_date)    — 판정/청구 (중복 지급 0)
--      7) public.preview_daily_missions(p_date, p_user_id) — 미리보기(실지급 0 · 관리자만 타인 조회)
--      · 슬롯 1 고정 오늘 업무일지 등록 +100P (기존 claim_daily_point 와 이중 지급 차단!)
--      · 슬롯 2 결손 기본기 +150P — 최근 14일 평균 field_hours < 6.0h → 필드 시간 +5%(상한 7.5h)
--                                  그 외 → 컨택 +5%(상한 50명)
--      · 슬롯 3 성장 효율 +200P — 신입(활동 <=3개월) 금액 미션 금지 → 1건+ 기록/유지
--                                4개월+ 직전 근무일 0건 → 탈제로 1건+ / 그 외 → 개발액 +5%
--      · 슬롯 4 올클리어 보너스 +100P · 다이아 5 (슬롯 1·2·3 모두 달성 시 자동 적립)
--      · idempotency_key = 'daily_m:' || uid || ':' || p_date || ':' || slot
--
--   C. public.claim_daily_point(p_date) 갱신 — 슬롯 1 보상함 적립분과의 이중 지급 차단
--
-- 선행: 202612300002_points_and_shop.sql, 202612310002_reward_inbox.sql, 202701010001_v41_security_auto_kr.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- A-1. 튜토리얼 완료 기록 테이블
-- ---------------------------------------------------------------------------
create table if not exists public.tutorial_mission_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_key text not null check (mission_key in (
    'tut_character','tut_goal','tut_reward_box','tut_stats','tut_store','tut_titles','tut_quotes','tut_upload','tut_all_clear'
  )),
  completed_at timestamptz not null default now(),
  primary key (user_id, mission_key)
);

alter table public.tutorial_mission_progress enable row level security;
revoke all on public.tutorial_mission_progress from anon, authenticated;
revoke update, delete on public.tutorial_mission_progress from anon, authenticated;
grant select, insert on public.tutorial_mission_progress to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tutorial_mission_progress' and policyname = 'tutorial_progress_read') then
    create policy tutorial_progress_read on public.tutorial_mission_progress
      for select to authenticated using (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tutorial_mission_progress' and policyname = 'tutorial_progress_insert') then
    create policy tutorial_progress_insert on public.tutorial_mission_progress
      for insert to authenticated with check (
        user_id = (select auth.uid())
        and mission_key in ('tut_character','tut_goal','tut_reward_box','tut_stats','tut_store','tut_titles','tut_quotes','tut_upload')
      );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- B-1. 개인 맞춤 일간 미션 스냅샷 테이블
-- ---------------------------------------------------------------------------
create table if not exists public.daily_mission_assignments (
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_date date not null,
  slot integer not null check (slot between 1 and 4),
  mission_key text not null,
  title text not null,
  metric text not null check (metric in ('report_exists','field_hours','contacts','sales','development_amount','all_clear')),
  target_value numeric not null default 0,
  reward_points integer not null default 0 check (reward_points >= 0),
  reward_diamonds integer not null default 0 check (reward_diamonds >= 0),
  baseline_value numeric,
  reason text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, mission_date, slot)
);

create index if not exists daily_mission_assignments_date_idx on public.daily_mission_assignments (mission_date);

alter table public.daily_mission_assignments enable row level security;
revoke all on public.daily_mission_assignments from anon, authenticated;
grant select on public.daily_mission_assignments to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_mission_assignments' and policyname = 'daily_mission_assignments_read') then
    create policy daily_mission_assignments_read on public.daily_mission_assignments
      for select to authenticated using (user_id = (select auth.uid()));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- A-2. 튜토리얼 보상 명세 (서버 상수 — 클라이언트 값을 신뢰하지 않는다)
-- ---------------------------------------------------------------------------
create or replace function private.v46_tutorial_spec(p_key text)
returns table (mission_key text, points integer, diamonds integer, title text, description text, icon text)
language sql immutable as $$
  select * from (values
    ('tut_character',  100,  0, '캐릭터 360° 돌려보기',            '캐릭터 화면에서 내 캐릭터를 좌우로 돌려 보세요',                'unlock'),
    ('tut_goal',       100,  0, '목표 열어 O1 보드 확인',          '목표 화면에서 우리 지점 O1 목표와 팀원 보드를 확인해 보세요',     'target'),
    ('tut_reward_box', 100, 20, '보상함 열어 첫 보상 확인',        '보상함을 열어 오늘 받을 보상을 확인해 보세요',                    'gift'),
    ('tut_stats',      100,  0, '스탯 열어 강점·보완 팁 확인',     '캐릭터 화면에서 스탯을 열어 강점과 보완 팁을 확인해 보세요',       'bolt'),
    ('tut_store',      100,  0, '스토어 구경 · 포인트·다이아 확인', '스토어에서 포인트와 다이아로 받을 수 있는 보상을 둘러보세요',     'coin'),
    ('tut_titles',     100,  0, '도감 열어 다음 칭호 1개 확인',    '칭호 도감을 열어 다음에 받을 칭호를 확인해 보세요',               'trophy'),
    ('tut_quotes',     100,  0, '로비 말풍선 3번 탭해 팁 보기',    '로비 말풍선을 세 번 탭해 오늘의 팁을 확인해 보세요',              'sparkle'),
    ('tut_upload',     100,  0, '+ 일지 창 열어 작성법 미리 보기', '+ 일지 버튼을 눌러 업무일지 작성 창을 열어 보세요',              'check'),
    ('tut_all_clear',    0, 50, '튜토리얼 올클리어 보너스',        '8개 튜토리얼을 모두 완료하면 자동으로 쌓여요',                    'diamond')
  ) as t(mission_key, points, diamonds, title, description, icon)
  where t.mission_key = p_key;
$$;

-- ---------------------------------------------------------------------------
-- A-3. 튜토리얼 보상 -> reward_inbox 적립 (평생 1회 · 멱등)
-- ---------------------------------------------------------------------------
create or replace function private.v46_grant_tutorial_reward(p_uid uuid, p_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_spec record;
  v_event text;
  v_row public.reward_inbox;
  v_inserted boolean := false;
  v_type text;
  v_core integer := 0;
begin
  select * into v_spec from private.v46_tutorial_spec(p_key);
  if not found then
    raise exception '알 수 없는 튜토리얼 미션입니다.';
  end if;

  if p_key = 'tut_all_clear' then
    select count(*) into v_core
      from public.tutorial_mission_progress t
     where t.user_id = p_uid
       and t.mission_key in ('tut_character','tut_goal','tut_reward_box','tut_stats','tut_store','tut_titles','tut_quotes','tut_upload');
    if v_core < 8 then
      raise exception '8개 튜토리얼을 모두 완료하면 올클리어 보너스를 받을 수 있습니다.';
    end if;
    insert into public.tutorial_mission_progress (user_id, mission_key) values (p_uid, 'tut_all_clear')
    on conflict (user_id, mission_key) do nothing;
  end if;

  v_event := left('tutorial:' || p_uid::text || ':' || p_key, 140);

  select * into v_row from public.reward_inbox rb where rb.user_id = p_uid and rb.event_key = v_event;
  if found then
    return jsonb_build_object('ok', true, 'inserted', false, 'duplicate', true, 'event_key', v_event,
      'reward_inbox_id', v_row.id, 'status', v_row.status, 'points', v_row.points, 'diamonds', v_row.diamonds);
  end if;
  if exists (select 1 from public.point_ledger l where l.user_id = p_uid and l.event_key = v_event) then
    return jsonb_build_object('ok', true, 'inserted', false, 'duplicate', true, 'event_key', v_event,
      'status', 'claimed', 'points', 0, 'diamonds', 0);
  end if;

  v_type := case when v_spec.points > 0 and v_spec.diamonds > 0 then 'bundle'
                 when v_spec.diamonds > 0 then 'diamonds' else 'points' end;

  insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
  values (p_uid, 'special', v_type, v_event, left(v_spec.title, 120), left(v_spec.description, 240), v_spec.icon,
          v_spec.points, v_spec.diamonds,
          jsonb_build_object('source', 'tutorial', 'mission_key', p_key))
  on conflict (user_id, event_key) do nothing
  returning * into v_row;

  v_inserted := found;
  if not v_inserted then
    select * into v_row from public.reward_inbox rb where rb.user_id = p_uid and rb.event_key = v_event;
  end if;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'duplicate', not v_inserted, 'event_key', v_event,
    'reward_inbox_id', v_row.id, 'status', v_row.status, 'points', v_spec.points, 'diamonds', v_spec.diamonds);
end $$;

-- ---------------------------------------------------------------------------
-- A-4. 튜토리얼 완료 기록 + 보상 적립 (+ 8종 완료 시 올클리어 자동 적립)
-- ---------------------------------------------------------------------------
create or replace function private.v46_complete_tutorial(p_uid uuid, p_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_core_keys text[] := array['tut_character','tut_goal','tut_reward_box','tut_stats','tut_store','tut_titles','tut_quotes','tut_upload'];
  v_first boolean := false;
  v_res jsonb;
  v_all jsonb := null;
  v_core_done integer := 0;
  v_keys text[];
  v_points integer := 0;
  v_diamonds integer := 0;
begin
  if p_key is null or p_key = 'tut_all_clear' or not (p_key = any(v_core_keys)) then
    raise exception '알 수 없는 튜토리얼 미션입니다.';
  end if;

  insert into public.tutorial_mission_progress (user_id, mission_key) values (p_uid, p_key)
  on conflict (user_id, mission_key) do nothing;
  v_first := found;

  v_res := private.v46_grant_tutorial_reward(p_uid, p_key);
  if coalesce((v_res->>'inserted')::boolean, false) then
    v_points := v_points + coalesce((v_res->>'points')::int, 0);
    v_diamonds := v_diamonds + coalesce((v_res->>'diamonds')::int, 0);
  end if;

  select count(*) into v_core_done
    from public.tutorial_mission_progress t
   where t.user_id = p_uid and t.mission_key = any(v_core_keys);

  if v_core_done >= 8 then
    v_all := private.v46_grant_tutorial_reward(p_uid, 'tut_all_clear');
    if coalesce((v_all->>'inserted')::boolean, false) then
      v_points := v_points + coalesce((v_all->>'points')::int, 0);
      v_diamonds := v_diamonds + coalesce((v_all->>'diamonds')::int, 0);
    end if;
  end if;

  select coalesce(array_agg(t.mission_key order by t.mission_key), array[]::text[]) into v_keys
    from public.tutorial_mission_progress t where t.user_id = p_uid;

  return jsonb_build_object(
    'ok', true, 'mission_key', p_key, 'first_time', v_first,
    'inserted', coalesce((v_res->>'inserted')::boolean, false),
    'reward_points', v_points, 'reward_diamonds', v_diamonds,
    'all_clear_inserted', coalesce((v_all->>'inserted')::boolean, false),
    'all_clear_done', v_core_done >= 8,
    'completed_keys', to_jsonb(v_keys));
end $$;

-- ---------------------------------------------------------------------------
-- A-5. 공개 RPC (authenticated 전용 · SECURITY DEFINER)
-- ---------------------------------------------------------------------------
create or replace function public.complete_tutorial_mission(p_mission_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 튜토리얼 미션에 참여할 수 있습니다.';
  end if;
  return private.v46_complete_tutorial(v_uid, btrim(coalesce(p_mission_key, '')));
end $$;

create or replace function public.claim_tutorial_mission(p_mission_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_key text := btrim(coalesce(p_mission_key, ''));
  v_core_keys text[] := array['tut_character','tut_goal','tut_reward_box','tut_stats','tut_store','tut_titles','tut_quotes','tut_upload'];
  v_core_done integer := 0;
  v_res jsonb;
  v_all jsonb := null;
  v_points integer := 0;
  v_diamonds integer := 0;
  v_keys text[];
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 튜토리얼 보상을 받을 수 있습니다.';
  end if;
  if v_key <> 'tut_all_clear' and not (v_key = any(v_core_keys)) then
    raise exception '알 수 없는 튜토리얼 미션입니다.';
  end if;
  if v_key <> 'tut_all_clear'
     and not exists (select 1 from public.tutorial_mission_progress t where t.user_id = v_uid and t.mission_key = v_key) then
    raise exception '튜토리얼 미션을 먼저 완료해 주세요.';
  end if;

  v_res := private.v46_grant_tutorial_reward(v_uid, v_key);
  if coalesce((v_res->>'inserted')::boolean, false) then
    v_points := v_points + coalesce((v_res->>'points')::int, 0);
    v_diamonds := v_diamonds + coalesce((v_res->>'diamonds')::int, 0);
  end if;

  select count(*) into v_core_done
    from public.tutorial_mission_progress t
   where t.user_id = v_uid and t.mission_key = any(v_core_keys);

  if v_core_done >= 8 then
    v_all := private.v46_grant_tutorial_reward(v_uid, 'tut_all_clear');
    if coalesce((v_all->>'inserted')::boolean, false) then
      v_points := v_points + coalesce((v_all->>'points')::int, 0);
      v_diamonds := v_diamonds + coalesce((v_all->>'diamonds')::int, 0);
    end if;
  end if;

  select coalesce(array_agg(t.mission_key order by t.mission_key), array[]::text[]) into v_keys
    from public.tutorial_mission_progress t where t.user_id = v_uid;

  return jsonb_build_object(
    'ok', true, 'mission_key', v_key,
    'inserted', coalesce((v_res->>'inserted')::boolean, false),
    'duplicate', coalesce((v_res->>'duplicate')::boolean, false),
    'reward_points', v_points, 'reward_diamonds', v_diamonds,
    'all_clear_inserted', coalesce((v_all->>'inserted')::boolean, false),
    'all_clear_done', v_core_done >= 8,
    'completed_keys', to_jsonb(v_keys));
end $$;

-- ---------------------------------------------------------------------------
-- B-2. 신입 판정 — 활동 개월 수(DISTINCT YYYY-MM, p_date 이전) <= 3
-- ---------------------------------------------------------------------------
create or replace function private.v46_is_new_hire(p_uid uuid, p_date date)
returns boolean
language sql stable security definer set search_path = public as $$
  select (count(distinct to_char(r.report_date, 'YYYY-MM')) <= 3)
    from public.daily_performance_reports r
   where r.author_id = p_uid
     and r.report_date < p_date;
$$;

-- ---------------------------------------------------------------------------
-- B-3. 결정적 개인 맞춤 미션 계산 (AI 0원 · 쓰기 없음)
--      - 최근 14일(p_date-14 ~ p_date-1) daily_performance_reports, 이상치(development_amount >= 100) 제외
--      - 슬롯 1 고정 +100P / 슬롯 2 결손 기본기 +150P / 슬롯 3 성장 효율 +200P / 슬롯 4 올클리어 +100P·💎5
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
  v_from date := p_date - 14;
  v_to date := p_date - 1;
  v_rows integer := 0;
  v_avg_h numeric := 0;
  v_avg_c numeric := 0;
  v_avg_s numeric := 0;
  v_avg_dev numeric := 0;
  v_last_date date;
  v_last_sales numeric := 0;
  v_new boolean := false;
  v_target numeric := 0;
  v_key_prefix text := 'daily_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':';
begin
  select count(*),
         coalesce(avg(r.field_hours), 0),
         coalesce(avg(r.contacts), 0),
         coalesce(avg(r.sales), 0),
         coalesce(avg(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_rows, v_avg_h, v_avg_c, v_avg_s, v_avg_dev
    from public.daily_performance_reports r
   where r.author_id = p_user_id
     and r.report_date between v_from and v_to
     and coalesce(r.development_amount, 0) < 100;

  select max(r.report_date) into v_last_date
    from public.daily_performance_reports r
   where r.author_id = p_user_id and r.report_date < p_date;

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
  meta := jsonb_build_object('role', 'habit', 'icon', 'check', 'window_days', v_rows);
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
    reason := '최근 14일 평균 ' || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
              || trim(to_char(v_target, 'FM999990.0')) || 'h (+5% · 상한 7.5h)';
    meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 7.5,
                               'avg', round(v_avg_h, 2), 'window_days', v_rows);
  else
    v_target := least(50, greatest(1, ceil(v_avg_c * 1.05)));
    mission_key := v_key_prefix || '2';
    title := '컨택 +5%';
    metric := 'contacts';
    target_value := v_target;
    baseline_value := round(v_avg_c, 2);
    reason := '최근 14일 평균 ' || trim(to_char(round(v_avg_c, 1), 'FM999990.0')) || '명 → 오늘 '
              || trim(to_char(v_target, 'FM9999990')) || '명 (+5% · 상한 50명)';
    meta := jsonb_build_object('role', 'foundation', 'branch', 'contacts', 'icon', 'bolt', 'cap', 50,
                               'avg', round(v_avg_c, 2), 'window_days', v_rows);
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
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows);
    elsif v_last_date is null or v_avg_s < 1 then
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 기록 (탈제로)';
      reason := '신입 · 오늘 1건 이상 기록하면 자동 달성';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows);
    else
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 유지';
      reason := '신입 · 평균 ' || trim(to_char(round(v_avg_s, 1), 'FM999990.0')) || '건 페이스 → 오늘 1건+ 유지';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', false,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows);
    end if;
  elsif v_last_date is not null and v_last_sales = 0 then
    mission_key := v_key_prefix || '3';
    title := '탈제로 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    baseline_value := round(v_avg_s, 2);
    reason := '직전 근무일 0건 → 오늘 1건 이상 (탈제로)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'zero_rebound', 'icon', 'target',
                               'avg_sales', round(v_avg_s, 2), 'window_days', v_rows);
  else
    v_target := greatest(0.5, round(v_avg_dev * 1.05, 1));
    mission_key := v_key_prefix || '3';
    title := '개발액 +5%';
    metric := 'development_amount';
    target_value := v_target;
    baseline_value := round(v_avg_dev, 2);
    reason := '최근 14일 평균 ' || (case when v_avg_dev < 1 then trim(to_char(round(v_avg_dev, 2), 'FM999990.00'))
                                          else trim(to_char(round(v_avg_dev, 1), 'FM999990.0')) end) || '만 → 오늘 '
              || trim(to_char(v_target, 'FM999990.0')) || '만 (+5%)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'dev_plus5', 'icon', 'target',
                               'avg', round(v_avg_dev, 2), 'window_days', v_rows);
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
-- B-4. 스냅샷 적재 (2027-01-04 이전 가드 · 멱등 · 하루 지나면 기준선 고정)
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
  insert into public.daily_mission_assignments as a
    (user_id, mission_date, slot, mission_key, title, metric, target_value, reward_points, reward_diamonds, baseline_value, reason, meta)
  select p_user_id, p_date, c.slot, c.mission_key, c.title, c.metric, c.target_value, c.reward_points, c.reward_diamonds, c.baseline_value, c.reason, c.meta
    from private.compute_daily_missions(p_user_id, p_date) c
  on conflict (user_id, mission_date, slot) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function private.v46_daily_rows(p_uid uuid, p_date date, p_grant boolean)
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
begin
  if p_grant then
    return query
      select a.slot, a.mission_key, a.title, a.metric, a.target_value, a.reward_points, a.reward_diamonds,
             a.baseline_value, a.reason, a.meta
        from public.daily_mission_assignments a
       where a.user_id = p_uid and a.mission_date = p_date
       order by a.slot;
  else
    return query
      select c.slot, c.mission_key, c.title, c.metric, c.target_value, c.reward_points, c.reward_diamonds,
             c.baseline_value, c.reason, c.meta
        from private.compute_daily_missions(p_uid, p_date) c
       order by c.slot;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- B-5. 서버 판정 + 보상함 자동 적립 (p_grant=false 는 100% 미리보기 · 쓰기 0건)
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

  select count(distinct r.report_date) into v_win_days
    from public.daily_performance_reports r
   where r.author_id = p_uid
     and r.report_date between v_win_from and v_win_to
     and coalesce(r.development_amount, 0) < 100;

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
-- B-6. 공개 RPC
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
  if v_date > v_today then
    -- 아직 오지 않은 날짜는 절대 배정·지급하지 않고 미리보기만 돌려준다.
    return private.v46_daily_board(v_uid, v_date, false);
  end if;
  return private.v46_daily_board(v_uid, v_date, true);
end $$;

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
  if v_date > v_today then
    return private.v46_daily_board(v_uid, v_date, false);
  end if;
  return private.v46_daily_board(v_uid, v_date, true);
end $$;

create or replace function public.preview_daily_missions(p_date date default date '2027-01-04', p_user_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := coalesce(p_user_id, auth.uid());
  v_date date := coalesce(p_date, date '2027-01-04');
  v_today date := public.point_kst_today();
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 일간 미션을 미리볼 수 있습니다.';
  end if;
  if v_target is null or not exists (select 1 from public.profiles p where p.id = v_target) then
    raise exception '대상 팀원을 찾을 수 없습니다.';
  end if;
  if v_target <> v_uid and not public.is_admin() then
    raise exception '본인 일간 미션만 미리볼 수 있습니다.';
  end if;
  if v_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', true,
      'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;
  -- 미리보기는 언제나 실지급 0건 (쓰기 없음)
  return private.v46_daily_board(v_target, v_date, false);
end $$;

-- ---------------------------------------------------------------------------
-- C. claim_daily_point 갱신 — 일간 미션 슬롯 1 보상함 적립분과 이중 지급 차단
-- ---------------------------------------------------------------------------
create or replace function public.claim_daily_point(p_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if p_date is null then
    raise exception '날짜가 필요합니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  if p_date < public.point_epoch_date() then
    raise exception '2027-01-01 이전 업무일지는 포인트 대상이 아닙니다.';
  end if;
  if p_date > public.point_kst_today() then
    raise exception '아직 지나지 않은 날짜입니다.';
  end if;
  if not exists (select 1 from public.daily_performance_reports r where r.author_id = v_uid and r.report_date = p_date) then
    raise exception '해당 날짜의 업무일지 기록이 없습니다.';
  end if;

  -- v46: 같은 날 업무일지 +100P 가 일간 미션 슬롯 1 로 보상함에 적립되어 있으면 이중 지급하지 않는다.
  if exists (
    select 1 from public.reward_inbox rb
     where rb.user_id = v_uid
       and rb.event_key = left('daily_m:' || v_uid::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':1', 140)
  ) then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  select * into v_settings from public.point_settings where id = 1;
  v_delta := coalesce(v_settings.daily_report_points, 100);
  v_key := 'daily:' || to_char(p_date, 'YYYY-MM-DD');

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'daily', v_key, '업무일지 등록 · ' || to_char(p_date, 'YYYY-MM-DD'),
          jsonb_build_object('date', to_char(p_date, 'YYYY-MM-DD')), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'daily', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $$;

-- ---------------------------------------------------------------------------
-- 실행 권한 (authenticated 만 · private 함수는 외부 노출 차단)
-- ---------------------------------------------------------------------------
revoke all on function private.v46_tutorial_spec(text) from public, anon, authenticated;
revoke all on function private.v46_grant_tutorial_reward(uuid, text) from public, anon, authenticated;
revoke all on function private.v46_complete_tutorial(uuid, text) from public, anon, authenticated;
revoke all on function private.v46_is_new_hire(uuid, date) from public, anon, authenticated;
revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.ensure_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.v46_daily_rows(uuid, date, boolean) from public, anon, authenticated;
revoke all on function private.v46_daily_board(uuid, date, boolean) from public, anon, authenticated;

revoke all on function public.complete_tutorial_mission(text) from public, anon;
revoke all on function public.claim_tutorial_mission(text) from public, anon;
revoke all on function public.get_my_daily_missions(date) from public, anon;
revoke all on function public.evaluate_daily_missions(date) from public, anon;
revoke all on function public.preview_daily_missions(date, uuid) from public, anon;

grant execute on function public.complete_tutorial_mission(text) to authenticated;
grant execute on function public.claim_tutorial_mission(text) to authenticated;
grant execute on function public.get_my_daily_missions(date) to authenticated;
grant execute on function public.evaluate_daily_missions(date) to authenticated;
grant execute on function public.preview_daily_missions(date, uuid) to authenticated;

-- 끝. 적용 후 확인:
--   tables: tutorial_mission_progress, daily_mission_assignments
--   rpc: complete_tutorial_mission, claim_tutorial_mission, get_my_daily_missions, evaluate_daily_missions, preview_daily_missions
