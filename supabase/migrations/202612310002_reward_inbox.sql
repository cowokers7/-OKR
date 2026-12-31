-- ============================================================================
-- Champions OKR · 🎁 보상함(Reward Inbox) — 2026-12-31 작성
--
-- 목적: 해금된 칭호·KR·실행 과제·시즌 레벨업·특수(관리자) 보상을 한 곳(보상함)에
--       DB로 적립해 두고, '받기' / '모두 받기' 로 한 번에 수령한다.
--       · 업무일지 일일 +100P·시즌 XP 는 기존처럼 즉시 반영(보상함에 넣지 않음).
--       · 휴대폰을 바꿔도 보상함 내용·수령 기록이 남는다(DB 영속).
--       · 초기 백필 없음: 마이그레이션은 어떤 보상 행도 자동 생성하지 않는다.
--       · 이미 point_ledger 로 지급 완료된 이벤트(기존 칭호·KR·수동 1억P 등)는
--         event_key 가 달라 중복 지급되지 않으며, sync 시 claimed 로 정리된다.
--       · 멱등 DDL/RPC (여러 번 실행해도 안전 · 개인 데이터 없음).
--
-- 구성
--   1) public.reward_inbox  (RLS: 본인·관리자 SELECT만 · 쓰기는 RPC만)
--   2) public.reward_inbox_sync(p_items jsonb)   — 후보 적립 + 레벨업 보상 서버 산출 + 지급완료 정리
--   3) public.claim_reward_inbox(p_ids uuid[])   — 수령(개별/전체) · 기존 적립 RPC 재검증 호출
--   4) public.admin_grant_reward(...)           — 특수/이벤트 보상 지급(관리자 전용)
--
-- 선행: 202612300002_points_and_shop.sql, 202612300003_title_individual_rewards.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. 보상함 테이블
-- ---------------------------------------------------------------------------
create table if not exists public.reward_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('title','kr','levelup','special')),
  reward_type text not null default 'points' check (reward_type in ('points','diamonds','unlock','cosmetic','bundle')),
  event_key text not null,
  title text not null,
  description text not null default '',
  icon text not null default '🎁',
  points integer not null default 0 check (points >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  item_id text,
  item_name text,
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','claimed','expired')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  constraint reward_inbox_user_event_unique unique (user_id, event_key)
);

create index if not exists reward_inbox_user_status_idx on public.reward_inbox (user_id, status, created_at desc);
create index if not exists reward_inbox_user_claimed_idx on public.reward_inbox (user_id, claimed_at desc);
create index if not exists reward_inbox_category_idx on public.reward_inbox (category);

alter table public.reward_inbox enable row level security;
revoke all on public.reward_inbox from anon, authenticated;
grant select on public.reward_inbox to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'reward_inbox' and policyname = 'reward_inbox_read') then
    create policy reward_inbox_read on public.reward_inbox
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. 후보 적립 + 시즌 레벨업 보상 서버 산출 + 지급 완료 정리
--    · 클라이언트 후보(category 'title' | 'kr'): event_key 접두사만 허용, 실제 지급은
--      수령 시 기존 claim_title_point / claim_kr_point / claim_task_point 가 재검증한다.
--    · 시즌 레벨업(category 'levelup'): daily_performance_reports 의 2027-01-01 이후
--      업무일지로 서버가 XP·레벨을 직접 계산해 보상 행을 만든다(클라이언트 값 불신).
--    · point_ledger 에 이미 같은 event_key 가 있으면 건너뛰고, 대기 행은 claimed 로 정리.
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
             + coalesce(sum(greatest(coalesce(r.development_amount, 0), 0)), 0) * 10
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
                 + coalesce(sum(greatest(coalesce(r.development_amount, 0), 0)), 0) * 10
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
-- 3. 보상 수령 RPC — 개별(p_ids) / 전체(p_ids null)
--    · 사용자 행 FOR UPDATE 로 동시 '모두 받기' 중복 수령 차단
--    · title / kr 은 기존 적립 RPC(claim_title_point·claim_kr_point·claim_task_point)를
--      그대로 호출해 서버 재검증 + point_ledger 유니크 키로 이중 지급을 막는다.
--    · 이미 지급된 건(PT409)은 수령 완료로만 정리하고 금액 0.
--    · special 포인트는 point_ledger(kind='manual', event_key='reward:<reward_id>')에 기록.
--    · 다이아·아이템은 행의 값으로 집계해 반환(클라이언트는 수령 완료 행의 다이아 합계를 잔액에 반영).
-- ---------------------------------------------------------------------------
create or replace function public.claim_reward_inbox(p_ids uuid[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.reward_inbox;
  v_meta jsonb;
  v_payload jsonb;
  v_delta integer := 0;
  v_pts_total integer := 0;
  v_dia_total integer := 0;
  v_count integer := 0;
  v_ok boolean;
  v_items jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
  v_ledger_id uuid;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 보상을 받을 수 있습니다.';
  end if;

  perform 1 from public.profiles where id = v_uid for update;

  for v_row in
    select * from public.reward_inbox r
     where r.user_id = v_uid
       and r.status = 'pending'
       and (p_ids is null or r.id = any(p_ids))
     order by r.created_at asc
     limit 200
     for update
  loop
    v_ok := false;
    v_delta := 0;

    if v_row.category = 'title' then
      begin
        v_meta := coalesce(v_row.meta, '{}'::jsonb);
        v_payload := public.claim_title_point(
          coalesce(v_meta->>'title_id', ''),
          nullif(v_meta->>'month', '')
        );
        v_delta := coalesce((v_payload->>'delta')::int, 0);
        v_ok := true;
      exception when others then
        if sqlstate = 'PT409' then
          v_ok := true; v_delta := 0; -- 이미 지급 완료 → 수령 처리만
        else
          v_skipped := v_skipped || jsonb_build_array(jsonb_build_object('id', v_row.id, 'title', v_row.title, 'reason', sqlerrm));
        end if;
      end;
    elsif v_row.category = 'kr' then
      begin
        v_meta := coalesce(v_row.meta, '{}'::jsonb);
        if coalesce(v_meta->>'source', '') = 'task' then
          v_payload := public.claim_task_point((v_meta->>'initiative_id')::uuid);
        else
          v_payload := public.claim_kr_point(
            (v_meta->>'kr_id')::uuid,
            nullif(v_meta->>'period', ''),
            nullif(v_meta->>'kr_current', '')::numeric
          );
        end if;
        v_delta := coalesce((v_payload->>'delta')::int, 0);
        v_ok := true;
      exception when others then
        if sqlstate = 'PT409' then
          v_ok := true; v_delta := 0;
        else
          v_skipped := v_skipped || jsonb_build_array(jsonb_build_object('id', v_row.id, 'title', v_row.title, 'reason', sqlerrm));
        end if;
      end;
    elsif v_row.category = 'special' then
      v_ok := true;
      if v_row.points > 0 then
        insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
        values (v_uid, v_row.points, 'manual', 'reward:' || v_row.id::text,
                '보상함 · ' || left(v_row.title, 80),
                jsonb_build_object('reward_inbox_id', v_row.id, 'category', 'special'), v_uid)
        on conflict (user_id, event_key) do nothing
        returning id into v_ledger_id;
        if v_ledger_id is not null then
          v_delta := v_row.points;
        else
          v_delta := 0; -- 이미 지급된 특수 보상
        end if;
      end if;
    elsif v_row.category = 'levelup' then
      v_ok := true;
    end if;

    if v_ok then
      update public.reward_inbox
         set status = 'claimed',
             claimed_at = now(),
             meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('claimed_points', v_delta)
       where id = v_row.id;
      v_count := v_count + 1;
      v_pts_total := v_pts_total + v_delta;
      v_dia_total := v_dia_total + coalesce(v_row.diamonds, 0);
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'id', v_row.id, 'category', v_row.category, 'title', v_row.title, 'icon', v_row.icon,
        'points', v_delta, 'diamonds', coalesce(v_row.diamonds, 0),
        'item_id', v_row.item_id, 'item_name', v_row.item_name
      ));
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true, 'claimed', v_count, 'points', v_pts_total, 'diamonds', v_dia_total,
    'items', v_items, 'skipped', v_skipped
  );
end $$;

-- ---------------------------------------------------------------------------
-- 4. 특수 / 이벤트 보상 지급 (관리자 전용)
-- ---------------------------------------------------------------------------
create or replace function public.admin_grant_reward(
  p_user_id uuid,
  p_title text,
  p_description text default '',
  p_points integer default 0,
  p_diamonds integer default 0,
  p_icon text default '🎁',
  p_event_key text default null,
  p_item_id text default null,
  p_item_name text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_title text := left(btrim(coalesce(p_title, '')), 120);
  v_desc text := left(coalesce(p_description, ''), 240);
  v_points integer := coalesce(p_points, 0);
  v_diamonds integer := coalesce(p_diamonds, 0);
  v_key text := btrim(coalesce(p_event_key, ''), ' ');
  v_type text;
  v_row public.reward_inbox;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception '대상 팀원을 찾을 수 없습니다.';
  end if;
  if v_title = '' then
    raise exception '보상 이름을 입력해 주세요.';
  end if;
  if v_points < 0 or v_points > 1000000 then
    raise exception '포인트 보상은 0 ~ 1,000,000 사이의 정수로 입력해 주세요.';
  end if;
  if v_diamonds < 0 or v_diamonds > 100000 then
    raise exception '다이아 보상은 0 ~ 100,000 사이의 정수로 입력해 주세요.';
  end if;
  if v_points = 0 and v_diamonds = 0 and nullif(btrim(coalesce(p_item_id, '')), '') is null then
    raise exception '포인트·다이아·아이템 중 하나 이상을 입력해 주세요.';
  end if;

  if v_key = '' then
    v_key := 'special:' || gen_random_uuid()::text;
  elsif v_key !~ '^special:' then
    v_key := 'special:' || v_key;
  end if;
  v_key := left(v_key, 140);

  v_type := case
    when v_points > 0 and v_diamonds > 0 then 'bundle'
    when v_diamonds > 0 then 'diamonds'
    when v_points > 0 then 'points'
    else 'cosmetic'
  end;

  insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, item_id, item_name, meta, created_by)
  values (p_user_id, 'special', v_type, v_key, v_title, v_desc,
          left(coalesce(nullif(btrim(coalesce(p_icon, '')), ''), '🎁'), 8),
          v_points, v_diamonds,
          nullif(left(btrim(coalesce(p_item_id, '')), 64), ''),
          nullif(left(btrim(coalesce(p_item_name, '')), 80), ''),
          jsonb_build_object('reason', v_desc), auth.uid())
  on conflict (user_id, event_key) do nothing
  returning * into v_row;

  if v_row.id is null then
    raise exception '같은 이벤트 키의 보상이 이미 있습니다.';
  end if;
  return to_jsonb(v_row);
end $$;

-- ---------------------------------------------------------------------------
-- 5. 실행 권한 (authenticated 만)
-- ---------------------------------------------------------------------------
revoke all on function public.reward_inbox_sync(jsonb) from public, anon;
revoke all on function public.claim_reward_inbox(uuid[]) from public, anon;
revoke all on function public.admin_grant_reward(uuid, text, text, integer, integer, text, text, text, text) from public, anon;

grant execute on function public.reward_inbox_sync(jsonb) to authenticated;
grant execute on function public.claim_reward_inbox(uuid[]) to authenticated;
grant execute on function public.admin_grant_reward(uuid, text, text, integer, integer, text, text, text, text) to authenticated;

-- 끝. 적용 후 확인:
--   tables: reward_inbox
--   rpc: reward_inbox_sync, claim_reward_inbox, admin_grant_reward
