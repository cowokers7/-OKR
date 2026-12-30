-- ============================================================================
-- Champions OKR · 포인트 시스템 + 사진 샵(즉시 구매) 마이그레이션
-- 2026-12-30 작성 · 1P = 1원 · 2027-01-01 00:00 KST부터 신규분만 적립(소급 없음)
--
-- · 여러 번 실행해도 안전한 멱등 DDL/RPC (데이터 삭제·변경 명령 없음)
-- · 실제 팀원 UUID·실적·개인 데이터 시드는 포함하지 않음 (공개 레포 안전)
-- · 적립/차감은 전부 SECURITY DEFINER RPC로만 수행:
--     - point_ledger 는 프론트에서 SELECT만 가능(INSERT/UPDATE/DELETE 정책 없음)
--     - UNIQUE(user_id, event_key) 로 중복 적립 차단
--     - purchase_shop_item 은 상품 행 FOR UPDATE + 사용자 행 FOR UPDATE 로
--       이중 차감(Double-Spend) 차단, shop_orders 에 상품 스냅샷 영구 저장
--
-- 실행 순서(사용자 1회성): Supabase 대시보드 > SQL Editor 에서 이 파일 전체 실행.
-- 2026-12-31 평생 칭호 스냅샷 시드는 별도 파일(work/okr-inspect/points/baseline_unlocked_titles_20261231_seed.sql)을
-- 12월 31일 이후 1회 실행한다(레포 미커밋).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 공통 날짜/타임존 헬퍼 (모든 날짜 계산은 Asia/Seoul 명시)
-- ---------------------------------------------------------------------------
create or replace function public.point_kst_today() returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'Asia/Seoul')::date;
$$;

create or replace function public.point_kst_month() returns text
language sql stable set search_path = public as $$
  select to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM');
$$;

create or replace function public.point_epoch_date() returns date
language sql immutable set search_path = public as $$
  select date '2027-01-01';
$$;

-- ---------------------------------------------------------------------------
-- 1. 포인트 단가 설정 (단일 행 id=1)
-- ---------------------------------------------------------------------------
create table if not exists public.point_settings (
  id integer primary key default 1 check (id = 1),
  daily_report_points integer not null default 100 check (daily_report_points >= 0),
  initiative_points integer not null default 500 check (initiative_points >= 0),
  kr_points integer not null default 3000 check (kr_points >= 0),
  title_normal_points integer not null default 500 check (title_normal_points >= 0),
  title_rare_points integer not null default 1500 check (title_rare_points >= 0),
  title_epic_points integer not null default 4000 check (title_epic_points >= 0),
  title_legend_points integer not null default 10000 check (title_legend_points >= 0),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.point_settings (id) values (1) on conflict (id) do nothing;

alter table public.point_settings enable row level security;
revoke all on public.point_settings from anon, authenticated;
grant select on public.point_settings to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'point_settings' and policyname = 'point_settings_read') then
    create policy point_settings_read on public.point_settings
      for select to authenticated using (public.is_approved() or public.is_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. 포인트 원장 (append-only · 프론트는 SELECT만)
-- ---------------------------------------------------------------------------
create table if not exists public.point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null check (delta <> 0),
  kind text not null check (kind in ('daily','task','kr','title','manual','purchase','adjust')),
  event_key text not null,
  title text not null,
  meta jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint point_ledger_user_event_unique unique (user_id, event_key)
);

create index if not exists point_ledger_user_created_idx on public.point_ledger (user_id, created_at desc);
create index if not exists point_ledger_created_idx on public.point_ledger (created_at desc);
create index if not exists point_ledger_kind_idx on public.point_ledger (kind);

alter table public.point_ledger enable row level security;
revoke all on public.point_ledger from anon, authenticated;
grant select on public.point_ledger to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'point_ledger' and policyname = 'point_ledger_read') then
    create policy point_ledger_read on public.point_ledger
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- 잔액 뷰: 원장 합산을 즉시 조회(매번 전체 행 재계산 방지 · security_invoker 로 RLS 상속)
create or replace view public.point_balances with (security_invoker = true) as
  select
    user_id,
    coalesce(sum(delta), 0)::bigint as balance,
    coalesce(sum(case when delta > 0 then delta else 0 end), 0)::bigint as total_earned,
    coalesce(sum(case when delta < 0 then -delta else 0 end), 0)::bigint as total_spent,
    max(created_at) as updated_at
  from public.point_ledger
  group by user_id;

revoke all on public.point_balances from anon, authenticated;
grant select on public.point_balances to authenticated;

-- ---------------------------------------------------------------------------
-- 3. 샵 상품 / 주문 (주문은 상품 스냅샷 영구 저장)
-- ---------------------------------------------------------------------------
create table if not exists public.shop_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price integer not null check (price > 0),
  stock integer check (stock is null or stock >= 0),
  sold_count integer not null default 0 check (sold_count >= 0),
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shop_items_sort_idx on public.shop_items (active, sort_order, created_at);

alter table public.shop_items enable row level security;
revoke all on public.shop_items from anon, authenticated;
grant select, insert, update, delete on public.shop_items to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_items' and policyname = 'shop_items_read') then
    create policy shop_items_read on public.shop_items
      for select to authenticated using (public.is_approved() or public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_items' and policyname = 'shop_items_admin_insert') then
    create policy shop_items_admin_insert on public.shop_items
      for insert to authenticated with check (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_items' and policyname = 'shop_items_admin_update') then
    create policy shop_items_admin_update on public.shop_items
      for update to authenticated using (public.is_admin()) with check (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_items' and policyname = 'shop_items_admin_delete') then
    create policy shop_items_admin_delete on public.shop_items
      for delete to authenticated using (public.is_admin());
  end if;
end $$;

create table if not exists public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid references public.shop_items(id) on delete set null,
  item_name text not null,
  unit_price integer not null check (unit_price > 0),
  quantity integer not null default 1 check (quantity > 0),
  total_price integer not null check (total_price > 0),
  item_image_url text,
  status text not null default 'paid' check (status in ('paid','fulfilled','canceled')),
  fulfilled_at timestamptz,
  fulfilled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists shop_orders_user_created_idx on public.shop_orders (user_id, created_at desc);
create index if not exists shop_orders_created_idx on public.shop_orders (created_at desc);

alter table public.shop_orders enable row level security;
revoke all on public.shop_orders from anon, authenticated;
grant select, update on public.shop_orders to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_orders' and policyname = 'shop_orders_read') then
    create policy shop_orders_read on public.shop_orders
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shop_orders' and policyname = 'shop_orders_admin_update') then
    create policy shop_orders_admin_update on public.shop_orders
      for update to authenticated using (public.is_admin()) with check (public.is_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. 칭호 보상 레지스트리(73종: id·이름·scope·rarity 메타데이터만) + 2026-12-31 기준선
-- ---------------------------------------------------------------------------
create table if not exists public.point_title_rewards (
  title_id text primary key,
  name text not null,
  scope text not null check (scope in ('monthly','lifetime')),
  rarity text not null check (rarity in ('NORMAL','RARE','EPIC','LEGEND')),
  created_at timestamptz not null default now()
);

insert into public.point_title_rewards (title_id, name, scope, rarity) values
  ('ace', '이달의 에이스', 'monthly', 'LEGEND'),
  ('amount_sniper', '어마운트 저격수', 'monthly', 'LEGEND'),
  ('clean_finisher', '클린 피니셔', 'monthly', 'RARE'),
  ('closing_master', '클로징 장인', 'monthly', 'NORMAL'),
  ('openrun_killer', '오픈런 킬러', 'monthly', 'NORMAL'),
  ('rocket_start', '로켓 스타트', 'monthly', 'NORMAL'),
  ('rising_curve', '상승 커브', 'monthly', 'EPIC'),
  ('field_king', '필드의 왕', 'monthly', 'NORMAL'),
  ('bulldozer', '불도저', 'monthly', 'NORMAL'),
  ('zero_breaker', '제로 브레이커', 'monthly', 'NORMAL'),
  ('perfect_attendance', '개근상', 'monthly', 'RARE'),
  ('iron_streak', '무적의 허리', 'monthly', 'NORMAL'),
  ('weekend_warrior', '주말 전사', 'monthly', 'RARE'),
  ('club_100h', '백시간 클럽', 'monthly', 'NORMAL'),
  ('no_zero_week', '노제로 위크', 'monthly', 'NORMAL'),
  ('sniper', '스나이퍼', 'monthly', 'NORMAL'),
  ('machine_gun', '기관총 토크', 'monthly', 'LEGEND'),
  ('thousand_contacts', '천인참', 'monthly', 'LEGEND'),
  ('sharpshooter', '백발백중', 'monthly', 'NORMAL'),
  ('time_wizard', '시간의 마법사', 'monthly', 'EPIC'),
  ('one_shot', '원샷원킬', 'monthly', 'RARE'),
  ('hat_trick', '해트트릭', 'monthly', 'NORMAL'),
  ('focus_king', '포커스 킹', 'monthly', 'RARE'),
  ('monthly_finisher', '월간 완주자', 'monthly', 'EPIC'),
  ('overachiever', '초과 달성자', 'monthly', 'LEGEND'),
  ('first_step', '첫 발걸음', 'lifetime', 'NORMAL'),
  ('veteran', '베테랑 캠페이너', 'lifetime', 'NORMAL'),
  ('hundred_battles', '백전노장', 'lifetime', 'NORMAL'),
  ('contact_collector', '컨택 수집가', 'lifetime', 'NORMAL'),
  ('contact_monster', '컨택 괴물', 'lifetime', 'RARE'),
  ('half_century', '하프 센추리', 'lifetime', 'NORMAL'),
  ('centurion', '센추리온', 'lifetime', 'NORMAL'),
  ('nomad', '전국 유랑단', 'lifetime', 'NORMAL'),
  ('local_boss', '터줏대감', 'lifetime', 'RARE'),
  ('phoenix', '불사조', 'lifetime', 'EPIC'),
  ('rookie_grad', '루키 졸업', 'lifetime', 'NORMAL'),
  ('half_hundred_days', '반백의 필드', 'lifetime', 'NORMAL'),
  ('hours_300', '300시간 전설', 'lifetime', 'NORMAL'),
  ('hours_1000', '1000시간 마스터', 'lifetime', 'RARE'),
  ('talk_rookie', '수다쟁이 입문', 'lifetime', 'NORMAL'),
  ('contact_10k', '만인의 친구', 'lifetime', 'LEGEND'),
  ('closing_lover', '클로징 러버', 'lifetime', 'NORMAL'),
  ('handshake_god', '악수의 신', 'lifetime', 'NORMAL'),
  ('first_harvest', '첫 수확', 'lifetime', 'NORMAL'),
  ('legend_200', '레전드 200', 'lifetime', 'NORMAL'),
  ('sales_300', '스파르타', 'lifetime', 'RARE'),
  ('sales_400', '도장깨기 장인', 'lifetime', 'RARE'),
  ('sales_500', '하프 밀레니엄', 'lifetime', 'RARE'),
  ('sales_600', '고지 정복자', 'lifetime', 'EPIC'),
  ('sales_700', '잭팟 메이커', 'lifetime', 'EPIC'),
  ('sales_800', '필드의 제왕', 'lifetime', 'LEGEND'),
  ('sales_900', '아홉수 파괴자', 'lifetime', 'LEGEND'),
  ('sales_1000', '밀레니엄 킹', 'lifetime', 'LEGEND'),
  ('million_field', '백만장자 필드', 'lifetime', 'NORMAL'),
  ('three_million_club', '삼백클럽', 'lifetime', 'NORMAL'),
  ('town_explorer', '동네 탐색꾼', 'lifetime', 'NORMAL'),
  ('map_master', '대동여지도', 'lifetime', 'NORMAL'),
  ('alley_captain', '골목 대장', 'lifetime', 'EPIC'),
  ('weekend_artisan', '주말 누적 장인', 'lifetime', 'NORMAL'),
  ('four_seasons', '사계절 러너', 'lifetime', 'NORMAL'),
  ('half_year_runner', '반년 개근러', 'lifetime', 'NORMAL'),
  ('multikill_artisan', '멀티킬 장인', 'lifetime', 'NORMAL'),
  ('iron_stamina', '무쇠 체력', 'lifetime', 'NORMAL'),
  ('month_sales_10', '열 걸음 달성', 'monthly', 'NORMAL'),
  ('month_sales_20', '스무고개 돌파', 'monthly', 'NORMAL'),
  ('month_sales_30', '서른 컷 명장', 'monthly', 'RARE'),
  ('month_dev_30', '삼십만 슛', 'monthly', 'NORMAL'),
  ('month_dev_60', '육십만 캐논', 'monthly', 'RARE'),
  ('month_dev_100', '월간 백만 클럽', 'monthly', 'EPIC'),
  ('month_hours_50', '하프 마라톤', 'monthly', 'NORMAL'),
  ('month_hours_150', '철인 150', 'monthly', 'LEGEND'),
  ('month_regions_5', '다섯 동네 섭렵', 'monthly', 'NORMAL'),
  ('month_contact_500', '오백 목소리', 'monthly', 'RARE')
on conflict (title_id) do update set name = excluded.name, scope = excluded.scope, rarity = excluded.rarity;

alter table public.point_title_rewards enable row level security;
revoke all on public.point_title_rewards from anon, authenticated;
grant select on public.point_title_rewards to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'point_title_rewards' and policyname = 'point_title_rewards_read') then
    create policy point_title_rewards_read on public.point_title_rewards
      for select to authenticated using (public.is_approved() or public.is_admin());
  end if;
end $$;

-- 2026-12-31 시점 이미 해금된 '평생 칭호' 스냅샷. 여기 있는 (user_id, title_id)는 영구 적립 제외.
create table if not exists public.baseline_unlocked_titles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null references public.point_title_rewards(title_id) on delete cascade,
  scope text not null default 'lifetime' check (scope in ('monthly','lifetime')),
  captured_at date not null default date '2026-12-31',
  primary key (user_id, title_id)
);

alter table public.baseline_unlocked_titles enable row level security;
revoke all on public.baseline_unlocked_titles from anon, authenticated;
grant select on public.baseline_unlocked_titles to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'baseline_unlocked_titles' and policyname = 'baseline_unlocked_titles_read') then
    create policy baseline_unlocked_titles_read on public.baseline_unlocked_titles
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. 보상 단가(개별 조정) 컬럼: 실행 과제·KR
-- ---------------------------------------------------------------------------
alter table public.initiatives add column if not exists reward_points integer;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'initiatives' and column_name = 'reward_points')
     and not exists (select 1 from pg_constraint where conname = 'initiatives_reward_points_nonnegative') then
    alter table public.initiatives add constraint initiatives_reward_points_nonnegative check (reward_points is null or reward_points >= 0);
  end if;
end $$;

alter table public.key_results add column if not exists reward_points integer;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'key_results' and column_name = 'reward_points')
     and not exists (select 1 from pg_constraint where conname = 'key_results_reward_points_nonnegative') then
    alter table public.key_results add constraint key_results_reward_points_nonnegative check (reward_points is null or reward_points >= 0);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 6. 적립 RPC (서버 재검증 · SECURITY DEFINER · UNIQUE(user_id, event_key))
-- ---------------------------------------------------------------------------
create or replace function public.point_title_amount(p_rarity text)
returns integer language plpgsql stable security definer set search_path = public as $$
declare s public.point_settings;
begin
  select * into s from public.point_settings where id = 1;
  if not found then
    return case upper(coalesce(p_rarity,'NORMAL')) when 'LEGEND' then 10000 when 'EPIC' then 4000 when 'RARE' then 1500 else 500 end;
  end if;
  return case upper(coalesce(p_rarity,'NORMAL'))
    when 'LEGEND' then s.title_legend_points
    when 'EPIC' then s.title_epic_points
    when 'RARE' then s.title_rare_points
    else s.title_normal_points end;
end $$;

create or replace function public.point_balance_of(p_user_id uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::bigint from public.point_ledger where user_id = p_user_id;
$$;

-- 6-1. 업무일지 등록 +100P (일 1회 · daily_performance_reports 실존 확인)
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

-- 6-2. 실행 과제 완료 +500P (과제별 reward_points 우선 · 복원→재완료해도 1회만)
create or replace function public.claim_task_point(p_initiative_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.initiatives;
  v_json jsonb;
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
  v_completed_at timestamptz;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  select * into v_row from public.initiatives where id = p_initiative_id;
  if not found then
    raise exception '실행 과제를 찾을 수 없습니다.';
  end if;
  if v_row.assigned_to is distinct from v_uid then
    raise exception '이 실행 과제의 담당자만 받을 수 있습니다.';
  end if;
  if v_row.status <> 'completed' then
    raise exception '완료된 실행 과제만 포인트를 받을 수 있습니다.';
  end if;

  v_json := to_jsonb(v_row);
  v_completed_at := nullif(v_json->>'completed_at', '')::timestamptz;
  if v_completed_at is null then
    v_completed_at := nullif(v_json->>'updated_at', '')::timestamptz;
  end if;
  if v_completed_at is not null and (v_completed_at at time zone 'Asia/Seoul')::date < public.point_epoch_date() then
    raise exception '2027-01-01 이전에 완료된 실행 과제는 포인트 대상이 아닙니다.';
  end if;

  select * into v_settings from public.point_settings where id = 1;
  v_delta := coalesce(v_row.reward_points, v_settings.initiative_points, 500);
  if v_delta <= 0 then
    raise exception '이 실행 과제는 지급 포인트가 0P로 설정되어 있습니다.';
  end if;
  v_key := 'task:' || p_initiative_id::text;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'task', v_key, '실행 과제 완료 · ' || left(v_row.title, 80),
          jsonb_build_object('initiative_id', p_initiative_id, 'key_result_id', v_row.key_result_id), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'task', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $$;

-- 6-3. KR 100% 달성 +3,000P (KR별 reward_points 우선 · 기간당 1회)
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

  v_current := coalesce(p_current, v_kr.current_value);
  v_target := v_kr.target_value;
  if v_current is null or v_target is null then
    raise exception 'KR의 현재값과 목표값이 있어야 달성 여부를 확인할 수 있습니다.';
  end if;
  v_lower := (v_kr.measurement_direction = 'lower')
    or (v_kr.baseline_value is not null and v_target < v_kr.baseline_value);
  if v_lower then
    v_achieved := v_current <= v_target;
  else
    v_achieved := case when v_target <= 0 then v_current >= v_target else v_current >= v_target end;
  end if;
  if not v_achieved then
    raise exception '아직 KR 100%%를 달성하지 않았습니다. (현재 % / 목표 %)', v_current, v_target;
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

-- 6-4. 칭호 해금 보상 (월간: 2027-01부터 매월 1회 · 평생: 2026-12-31 기준선 제외 후 영구 1회)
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

  v_delta := public.point_title_amount(v_title.rarity);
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
-- 7. 샵 즉시 구매 RPC (원자적 · Double-Spend 방지)
--    상품 행 FOR UPDATE + 사용자 행 FOR UPDATE → 잔액/재고/판매중 검증
--    → shop_orders 스냅샷 저장 → point_ledger 음수 기록(event_key='order:{order_id}') → 재고 차감
-- ---------------------------------------------------------------------------
create or replace function public.purchase_shop_item(p_item_id uuid, p_quantity integer default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item public.shop_items;
  v_qty integer := coalesce(p_quantity, 1);
  v_total integer;
  v_balance bigint;
  v_order public.shop_orders;
  v_key text;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 구매할 수 있습니다.';
  end if;
  if v_qty < 1 or v_qty > 99 then
    raise exception '수량이 올바르지 않습니다.';
  end if;

  -- 사용자 단위 직렬화: 서로 다른 상품 동시 구매로 인한 이중 차감 방지
  perform 1 from public.profiles where id = v_uid for update;
  -- 상품 행 잠금: 재고 동시 차감 방지
  select * into v_item from public.shop_items where id = p_item_id for update;
  if not found then
    raise exception '상품을 찾을 수 없습니다.';
  end if;
  if not coalesce(v_item.active, true) then
    raise exception '판매가 종료된 상품입니다.';
  end if;
  if v_item.stock is not null and v_item.stock < v_qty then
    raise exception '재고가 부족합니다.';
  end if;

  v_total := v_item.price * v_qty;
  v_balance := public.point_balance_of(v_uid);
  if v_balance < v_total then
    raise exception '포인트가 부족합니다. (보유 %P · 필요 %P)', v_balance, v_total;
  end if;

  insert into public.shop_orders (user_id, item_id, item_name, unit_price, quantity, total_price, item_image_url)
  values (v_uid, v_item.id, v_item.name, v_item.price, v_qty, v_total, v_item.image_url)
  returning * into v_order;

  v_key := 'order:' || v_order.id::text;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, -v_total, 'purchase', v_key, '샵 구매 · ' || v_item.name,
          jsonb_build_object('order_id', v_order.id, 'item_id', v_item.id, 'item_name', v_item.name,
                             'unit_price', v_item.price, 'quantity', v_qty, 'total_price', v_total,
                             'item_image_url', v_item.image_url), v_uid);

  update public.shop_items
     set stock = case when stock is null then null else stock - v_qty end,
         sold_count = coalesce(sold_count, 0) + v_qty,
         updated_at = now()
   where id = v_item.id;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'order_id', v_order.id, 'item_id', v_item.id, 'item_name', v_item.name,
    'item_image_url', v_item.image_url, 'unit_price', v_item.price, 'quantity', v_qty, 'total_price', v_total,
    'balance', v_balance, 'event_key', v_key, 'created_at', v_order.created_at);
end $$;

-- ---------------------------------------------------------------------------
-- 8. 관리자 RPC: 단가 설정 · 수동 지급/회수(사유 필수) · 주문 지급 완료 토글
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_point_settings(
  p_daily_report_points integer,
  p_initiative_points integer,
  p_kr_points integer,
  p_title_normal_points integer,
  p_title_rare_points integer,
  p_title_epic_points integer,
  p_title_legend_points integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.point_settings;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if least(p_daily_report_points, p_initiative_points, p_kr_points, p_title_normal_points, p_title_rare_points, p_title_epic_points, p_title_legend_points) < 0
     or greatest(p_daily_report_points, p_initiative_points, p_kr_points, p_title_normal_points, p_title_rare_points, p_title_epic_points, p_title_legend_points) > 1000000 then
    raise exception '포인트 단가는 0 ~ 1,000,000 사이로 입력해 주세요.';
  end if;

  insert into public.point_settings (id, daily_report_points, initiative_points, kr_points, title_normal_points, title_rare_points, title_epic_points, title_legend_points, updated_by, updated_at)
  values (1, p_daily_report_points, p_initiative_points, p_kr_points, p_title_normal_points, p_title_rare_points, p_title_epic_points, p_title_legend_points, auth.uid(), now())
  on conflict (id) do update set
    daily_report_points = excluded.daily_report_points,
    initiative_points = excluded.initiative_points,
    kr_points = excluded.kr_points,
    title_normal_points = excluded.title_normal_points,
    title_rare_points = excluded.title_rare_points,
    title_epic_points = excluded.title_epic_points,
    title_legend_points = excluded.title_legend_points,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
  returning * into v;

  return to_jsonb(v);
end $$;

create or replace function public.admin_adjust_points(p_user_id uuid, p_delta integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_key text;
  v_id uuid;
  v_balance bigint;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_user_id is null then
    raise exception '대상 팀원을 선택해 주세요.';
  end if;
  if p_delta is null or p_delta = 0 then
    raise exception '지급/회수 포인트는 0이 아닌 값으로 입력해 주세요.';
  end if;
  if abs(p_delta) > 1000000 then
    raise exception '한 번에 조정할 수 있는 포인트는 1,000,000P 이하입니다.';
  end if;
  if v_reason = '' then
    raise exception '사유를 입력해 주세요.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception '대상 팀원을 찾을 수 없습니다.';
  end if;

  perform 1 from public.profiles where id = p_user_id for update;
  v_balance := public.point_balance_of(p_user_id);
  if p_delta < 0 and v_balance + p_delta < 0 then
    raise exception '보유 포인트보다 많이 회수할 수 없습니다. (보유 %P)', v_balance;
  end if;

  v_key := 'manual:' || gen_random_uuid()::text;
  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (p_user_id, p_delta, 'manual', v_key,
          (case when p_delta > 0 then '관리자 지급' else '관리자 회수' end) || ' · ' || left(v_reason, 80),
          jsonb_build_object('reason', v_reason, 'delta', p_delta), v_uid)
  returning id into v_id;

  v_balance := public.point_balance_of(p_user_id);
  return jsonb_build_object('ok', true, 'ledger_id', v_id, 'event_key', v_key, 'delta', p_delta, 'balance', v_balance);
end $$;

create or replace function public.admin_fulfill_order(p_order_id uuid, p_fulfilled boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.shop_orders;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  update public.shop_orders
     set status = case when coalesce(p_fulfilled, false) then 'fulfilled' else 'paid' end,
         fulfilled_at = case when coalesce(p_fulfilled, false) then now() else null end,
         fulfilled_by = case when coalesce(p_fulfilled, false) then auth.uid() else null end
   where id = p_order_id
  returning * into v;
  if not found then
    raise exception '주문을 찾을 수 없습니다.';
  end if;
  return to_jsonb(v);
end $$;

-- ---------------------------------------------------------------------------
-- 9. 실행 권한 (함수는 authenticated 만)
-- ---------------------------------------------------------------------------
revoke all on function public.point_kst_today() from public, anon;
revoke all on function public.point_kst_month() from public, anon;
revoke all on function public.point_epoch_date() from public, anon;
revoke all on function public.point_title_amount(text) from public, anon;
revoke all on function public.point_balance_of(uuid) from public, anon;
revoke all on function public.claim_daily_point(date) from public, anon;
revoke all on function public.claim_task_point(uuid) from public, anon;
revoke all on function public.claim_kr_point(uuid, text, numeric) from public, anon;
revoke all on function public.claim_title_point(text, text) from public, anon;
revoke all on function public.purchase_shop_item(uuid, integer) from public, anon;
revoke all on function public.admin_update_point_settings(integer, integer, integer, integer, integer, integer, integer) from public, anon;
revoke all on function public.admin_adjust_points(uuid, integer, text) from public, anon;
revoke all on function public.admin_fulfill_order(uuid, boolean) from public, anon;

grant execute on function public.point_kst_today() to authenticated;
grant execute on function public.point_kst_month() to authenticated;
grant execute on function public.point_epoch_date() to authenticated;
grant execute on function public.point_title_amount(text) to authenticated;
grant execute on function public.claim_daily_point(date) to authenticated;
grant execute on function public.claim_task_point(uuid) to authenticated;
grant execute on function public.claim_kr_point(uuid, text, numeric) to authenticated;
grant execute on function public.claim_title_point(text, text) to authenticated;
grant execute on function public.purchase_shop_item(uuid, integer) to authenticated;
grant execute on function public.admin_update_point_settings(integer, integer, integer, integer, integer, integer, integer) to authenticated;
grant execute on function public.admin_adjust_points(uuid, integer, text) to authenticated;
grant execute on function public.admin_fulfill_order(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Storage 버킷 'shop-images' + 관리자 업로드 정책
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-images', 'shop-images', true, 524288, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'shop_images_public_read') then
    create policy shop_images_public_read on storage.objects
      for select to public using (bucket_id = 'shop-images');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'shop_images_admin_insert') then
    create policy shop_images_admin_insert on storage.objects
      for insert to authenticated with check (bucket_id = 'shop-images' and public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'shop_images_admin_update') then
    create policy shop_images_admin_update on storage.objects
      for update to authenticated using (bucket_id = 'shop-images' and public.is_admin())
      with check (bucket_id = 'shop-images' and public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'shop_images_admin_delete') then
    create policy shop_images_admin_delete on storage.objects
      for delete to authenticated using (bucket_id = 'shop-images' and public.is_admin());
  end if;
end $$;

-- 끝. 적용 후 Supabase > API Docs 에서 아래가 보이면 정상:
--   tables: point_settings, point_ledger, point_balances(view), shop_items, shop_orders,
--           point_title_rewards, baseline_unlocked_titles
--   rpc: claim_daily_point, claim_task_point, claim_kr_point, claim_title_point,
--        purchase_shop_item, admin_update_point_settings, admin_adjust_points, admin_fulfill_order
