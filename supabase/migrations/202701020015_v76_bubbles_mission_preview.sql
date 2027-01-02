-- ============================================================================
-- v76 (2027-01-02) — ① 말풍선 디자인 9종(무료 기본 1 + 유료 8) · slot 'bubble'
--                   ② 하위 팀원 1/4(월 맞춤 미션 미리보기 권한 — 팀장·리더는 본인 + 하위 팀(재귀) 승인 팀원
--
-- 1) cosmetic_items.slot CHECK 에 'bubble' 추가 (기존 행 유지 · 행 삭제 0)
-- 2) cosmetic_items 에 말풍선 9종 멱등 upsert (JS DIAMOND_ITEMS 말풍선 9종과 id/name/price/rarity 1:1)
--      · bubble_white_classic  (COMMON · 0💎    · 무료 기본 = 현행 로비 말풍선 그대로)
--      · bubble_soft_cream     (COMMON · 200💎)  · bubble_cool_mist        (COMMON · 200💎)
--      · bubble_navy_slate     (RARE   · 500💎)  · bubble_champion_sky     (RARE   · 500💎)
--      · bubble_champagne_ivory(EPIC   · 1000💎) · bubble_dark_charcoal    (EPIC   · 1000💎)
--      · bubble_black_gold     (LEGEND · 2000💎) · bubble_full_gold        (LEGEND · 2000💎)
-- 3) buy_cosmetic_item · equip_cosmetic_item · migrate_cosmetics — 지원 슬롯에 'bubble' 추가
--      · 기본 말풍선 = bubble_white_classic (bg_default · np_white_acrylic 처럼 토글 해제 시 기본 복귀)
-- 4) public.get_branch_public_roster() — 결과에 bubble text (장착 말풍선 id) 추가
--      · 타인 로비(publicMode)에서도 상대가 장착한 말풍선 디자인 노출 (금액·비밀·보유 목록 노출 0건 유지)
-- 5) public.preview_daily_missions(p_date, p_user_id) — 권한 확장
--      · 관리자: 전원
--      · 팀장·리더(team_leader): 본인 + 하위 팀(재귀, private.manageable_team_ids()) 승인 팀원만
--      · 일반 팀원: 본인만 · 동료·상위 팀원 데이터는 여전히 차단(예외)
-- 6) public.get_daily_mission_preview_members() — 미리보기 이름 칩 목록 (권한 범위 내 승인 팀원만)
--      · 관리자 = 팀 소속 승인 팀원 전원(본인 제외 · 10명)
--      · 팀장·리더 = 본인 + 하위 팀(재귀) 승인 팀원 (본인 먼저)
--      · 일반 팀원 = 본인 1명
-- 7) 불변 테이블(reward_inbox · point_ledger · title_earn_history · baseline_unlocked_titles ·
--    shop_orders · daily_performance_reports · point_balances) 무변경 · 기존 cosmetic_items 208행 무변경
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. slot CHECK 확장 — 'bubble' 허용
-- ---------------------------------------------------------------------------
alter table public.cosmetic_items drop constraint if exists cosmetic_items_slot_check;
alter table public.cosmetic_items add constraint cosmetic_items_slot_check
  check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient','nameplate','bubble']::text[]));

-- ---------------------------------------------------------------------------
-- 2. 말풍선 9종 멱등 upsert (JS DIAMOND_ITEMS 말풍선 9종과 1:1)
-- ---------------------------------------------------------------------------
insert into public.cosmetic_items (id, slot, species, price, unlock_level, name, rarity, active) values
  ('bubble_white_classic','bubble',null,0,0,'클래식 화이트','COMMON',true),
  ('bubble_soft_cream','bubble',null,200,0,'소프트 크림 페이퍼','COMMON',true),
  ('bubble_cool_mist','bubble',null,200,0,'쿨 미스트 그레이','COMMON',true),
  ('bubble_navy_slate','bubble',null,500,0,'네이비 슬레이트','RARE',true),
  ('bubble_champion_sky','bubble',null,500,0,'챔피언 스카이','RARE',true),
  ('bubble_champagne_ivory','bubble',null,1000,0,'샴페인 아이보리 골드','EPIC',true),
  ('bubble_dark_charcoal','bubble',null,1000,0,'다크 차콜 헤어라인','EPIC',true),
  ('bubble_black_gold','bubble',null,2000,0,'블랙×골드 리미티드','LEGEND',true),
  ('bubble_full_gold','bubble',null,2000,0,'풀 골드 크라운 버블','LEGEND',true)
on conflict (id) do update
  set slot = excluded.slot, species = excluded.species, price = excluded.price,
      unlock_level = excluded.unlock_level, name = excluded.name, rarity = excluded.rarity, active = excluded.active;

-- ---------------------------------------------------------------------------
-- 3-1. migrate_cosmetics — 지원 슬롯에 bubble 추가
-- ---------------------------------------------------------------------------
create or replace function public.migrate_cosmetics(p_owned text[] default '{}'::text[], p_equipped jsonb default '{}'::jsonb, p_skins jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_owned text[];
  v_eq jsonb := '{}'::jsonb;
  v_sk jsonb := '{}'::jsonb;
  v_created boolean := false;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 꾸미기 정보를 옮길 수 있습니다.';
  end if;
  select coalesce(array_agg(distinct x), array[]::text[]) into v_owned
    from unnest(coalesce(p_owned, '{}'::text[])) x
   where x in (select id from public.cosmetic_items);
  select coalesce(jsonb_object_agg(e.key, e.value #>> '{}'), '{}'::jsonb) into v_eq
    from jsonb_each(case when jsonb_typeof(coalesce(p_equipped, '{}'::jsonb)) = 'object' then coalesce(p_equipped, '{}'::jsonb) else '{}'::jsonb end) e
    join public.cosmetic_items ci on ci.id = (e.value #>> '{}') and ci.slot = e.key and ci.active
   where e.key in ('bg', 'skin', 'ambient', 'tap_fx', 'nameplate', 'bubble');
  select coalesce(jsonb_object_agg(e.key, e.value #>> '{}'), '{}'::jsonb) into v_sk
    from jsonb_each(case when jsonb_typeof(coalesce(p_skins, '{}'::jsonb)) = 'object' then coalesce(p_skins, '{}'::jsonb) else '{}'::jsonb end) e
    join public.cosmetic_items ci on ci.id = (e.value #>> '{}') and ci.slot = 'skin' and ci.species = e.key;
  insert into public.user_cosmetic_store (user_id, owned, equipped, equipped_skins, migrated_from_local, updated_at)
  values (v_uid, v_owned, v_eq, v_sk, true, now())
  on conflict (user_id) do nothing;
  v_created := found;
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'created', v_created);
end $$;
revoke all on function public.migrate_cosmetics(text[], jsonb, jsonb) from public, anon;
grant execute on function public.migrate_cosmetics(text[], jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 3-2. buy_cosmetic_item — 지원 슬롯 (skin · bg · ambient · tap_fx · nameplate · bubble)
--   · 오류 코드: PT402 잔액 부족 · PT403 해금 레벨/미보유 · PT404 없는 아이템 · PT409 중복 · PT400 비활성/미지원
-- ---------------------------------------------------------------------------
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate', 'bubble') then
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

-- ---------------------------------------------------------------------------
-- 3-3. equip_cosmetic_item — 지원 슬롯 (skin · bg · ambient · tap_fx · nameplate · bubble)
--   · 기본 있는 슬롯(bg · nameplate · bubble)은 토글 해제 시 기본으로 복귀 · ambient · tap_fx 는 키 제거
-- ---------------------------------------------------------------------------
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
  v_defaults jsonb := jsonb_build_object('bg', 'bg_default', 'nameplate', 'np_white_acrylic', 'bubble', 'bubble_white_classic');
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate', 'bubble') then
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
    v_equipped := coalesce(nullif(v_eq ->> v_item.slot, ''), coalesce(v_defaults ->> v_item.slot, '')) = p_item_id;
    if v_equipped and p_toggle and v_item.price > 0 then
      if v_item.slot in ('ambient', 'tap_fx') then
        v_new_eq := v_eq - v_item.slot;
      else
        v_new_eq := v_eq || jsonb_build_object(v_item.slot, v_defaults ->> v_item.slot);
      end if;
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
-- 4. get_branch_public_roster — bubble text 추가 (장착 말풍선 id · 기본 bubble_white_classic)
--   · 반환 열이 바뀌므로 drop 후 재생성 · 승인된 팀원만 실행 · 금액/비밀/보유 목록 노출 0
-- ---------------------------------------------------------------------------
drop function if exists public.get_branch_public_roster();
create function public.get_branch_public_roster()
returns table(user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb, ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[], season_level integer, season_xp integer, top_stat text, report_month text, nameplate jsonb, bubble text)
language plpgsql
stable security definer
set search_path to 'public', 'private'
as $$
declare
  rec record;
  v_month text; v_from date; v_to date;
  v_ovr integer; v_stats integer[];
  v_unlocked text[]; v_rep text;
  v_lv integer; v_xp integer;
  v_np_id text; v_np_text text; v_np_x numeric; v_np_y numeric;
  v_b_id text;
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
    -- v74/v75: 공개 로비 명패 — 장착 중인 명패 디자인 id + 직접 기입 문구 + 옮겨 둔 위치(x,y %)만 노출
    v_np_id := null; v_np_text := ''; v_np_x := null; v_np_y := null;
    select s.equipped ->> 'nameplate', coalesce(s.nameplate_text, ''), s.nameplate_x, s.nameplate_y
      into v_np_id, v_np_text, v_np_x, v_np_y
      from public.user_cosmetic_store s where s.user_id = rec.id;
    if v_np_id is null or not exists (
      select 1 from public.cosmetic_items ci where ci.id = v_np_id and ci.slot = 'nameplate' and ci.active
    ) then
      v_np_id := 'np_white_acrylic';
    end if;
    if char_length(coalesce(v_np_text, '')) > 12 or coalesce(v_np_text, '') ~ E'[\\r\\n\\t]' then
      v_np_text := '';
    end if;
    if v_np_x is null or v_np_y is null
       or v_np_x < 0 or v_np_x > 100 or v_np_y < 0 or v_np_y > 100 then
      v_np_x := null; v_np_y := null;
    else
      v_np_x := round(v_np_x, 2); v_np_y := round(v_np_y, 2);
    end if;
    -- v76: 공개 로비 말풍선 — 장착 중인 말풍선 디자인 id 만 노출 (기본 bubble_white_classic)
    v_b_id := null;
    select s.equipped ->> 'bubble' into v_b_id from public.user_cosmetic_store s where s.user_id = rec.id;
    if v_b_id is null or not exists (
      select 1 from public.cosmetic_items ci where ci.id = v_b_id and ci.slot = 'bubble' and ci.active
    ) then
      v_b_id := 'bubble_white_classic';
    end if;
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
    nameplate := jsonb_build_object('id', v_np_id, 'text', coalesce(v_np_text, ''), 'x', v_np_x, 'y', v_np_y);
    bubble := v_b_id;
    return next;
  end loop;
end $$;
revoke all on function public.get_branch_public_roster() from public, anon;
grant execute on function public.get_branch_public_roster() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. preview_daily_missions — 권한 확장 (관리자 전원 · 팀장·리더는 본인 + 하위 팀(재귀) 승인 팀원)
--   · 일반 팀원·동료·상위 팀원 데이터는 예외로 차단 · 미리보기는 언제나 실지급 0건
-- ---------------------------------------------------------------------------
create or replace function public.preview_daily_missions(p_date date default date '2027-01-04', p_user_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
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
    if not exists (
      select 1 from public.profiles p
       where p.id = v_target
         and p.status = 'approved'
         and p.team_id = any(private.manageable_team_ids())
    ) then
      raise exception '본인과 하위 팀원의 일간 미션만 미리볼 수 있습니다.';
    end if;
  end if;
  if v_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', true,
      'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;
  -- 미리보기는 언제나 실지급 0건 (쓰기 없음)
  return private.v46_daily_board(v_target, v_date, false);
end $$;
revoke all on function public.preview_daily_missions(date, uuid) from public, anon;
grant execute on function public.preview_daily_missions(date, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. get_daily_mission_preview_members — 미리보기 이름 칩 목록 (권한 범위 내 승인 팀원만)
--   · 관리자 = 팀 소속 승인 팀원 전원(본인 제외 · 10명)
--   · 팀장·리더 = 본인 + 하위 팀(재귀) 승인 팀원 (본인 먼저 · 동료·상위 제외)
--   · 일반 팀원 = 본인 1명
-- ---------------------------------------------------------------------------
drop function if exists public.get_daily_mission_preview_members();
create function public.get_daily_mission_preview_members()
returns table(user_id uuid, full_name text, team_id uuid, team_name text, is_self boolean)
language plpgsql
stable security definer
set search_path to 'public', 'private'
as $$
declare
  v_uid uuid := auth.uid();
  v_scope uuid[];
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 일간 미션을 미리볼 수 있습니다.';
  end if;
  if public.is_admin() then
    return query
      select p.id, coalesce(p.full_name, '팀원'), p.team_id, t.name, false
      from public.profiles p
      left join public.teams t on t.id = p.team_id
      where p.status = 'approved' and p.team_id is not null and p.id <> v_uid
      order by t.name nulls last, p.full_name nulls last, p.id;
    return;
  end if;
  v_scope := private.manageable_team_ids();
  if coalesce(array_length(v_scope, 1), 0) = 0 then
    return query
      select p.id, coalesce(p.full_name, '팀원'), p.team_id, t.name, true
      from public.profiles p
      left join public.teams t on t.id = p.team_id
      where p.id = v_uid;
    return;
  end if;
  return query
    select p.id, coalesce(p.full_name, '팀원'), p.team_id, t.name, (p.id = v_uid)
    from public.profiles p
    left join public.teams t on t.id = p.team_id
    where p.status = 'approved' and (p.id = v_uid or p.team_id = any(v_scope))
    order by (p.id = v_uid) desc, t.name nulls last, p.full_name nulls last, p.id;
  return;
end $$;
revoke all on function public.get_daily_mission_preview_members() from public, anon;
grant execute on function public.get_daily_mission_preview_members() to authenticated;

-- 끝.
