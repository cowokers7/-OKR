-- ============================================================================
-- v58 다이아 스토어 코스메틱 60종 — 탭 이펙트 20 · 미니 동반자 20 · 발밑 오라 20
--   1. cosmetic_items.slot CHECK 확장 ('tap_fx' · 'companion' 추가)
--   2. 기존 particle_gold · particle_ember 를 오라(aura)로 편입 (ID·가격·보유 유지) · particle_none 비활성
--   3. 코스메틱 60종 멱등 upsert (aura 20 · companion 20 · tap_fx 20) — JS 카탈로그와 id/price/rarity 100% 일치
--      · 각 20종 공통 등급 비율: COMMON 6 · RARE 6 · EPIC 5 · LEGEND 3
--   4. buy_cosmetic_item · equip_cosmetic_item · migrate_cosmetics 확장
--      - 지원 슬롯: skin · bg · aura · tap_fx · companion (frame · particle 은 비활성 유지)
--      - get_my_cosmetics(private.cosmetic_state_json) 는 슬롯 무관 조인이라 새 슬롯도 그대로 내려준다
--      - tap_fx · companion 은 기본(default) 아이템이 없어 toggle 해제 시 equipped 키를 제거한다
-- 선행: 202701010009_v57_retention_engine.sql
-- 멱등: 여러 번 실행해도 같은 결과. 개인 재화·실적 데이터 변경 0 (장착값 정리 1건은 아래 조건부·보존용).
-- ============================================================================

alter table public.cosmetic_items add column if not exists active boolean not null default true;

-- ---------------------------------------------------------------------------
-- 1. slot CHECK 확장 — 기존 frame · particle 행은 남겨 두고 새 슬롯만 허용한다
-- ---------------------------------------------------------------------------
alter table public.cosmetic_items drop constraint if exists cosmetic_items_slot_check;
alter table public.cosmetic_items add constraint cosmetic_items_slot_check
  check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion']::text[]));

-- ---------------------------------------------------------------------------
-- 2. 파티클 골드·엠버 → 오라 편입 (기존 구매자 영향 0 · 같은 ID·가격·등급 유지)
--    · particle_gold '골드 스파크'(RARE 450) · particle_ember '불꽃 엠버'(EPIC 900) 는 오라 아트로 다시 태어난다
--    · particle_none 은 기본값 '없음' 이라 비활성화 (행 삭제 0)
-- ---------------------------------------------------------------------------
update public.cosmetic_items set slot = 'aura' where id in ('particle_gold','particle_ember') and slot <> 'aura';
update public.cosmetic_items set active = false where id = 'particle_none' and active = true;

-- particle_gold/ember 를 장착 중이면서 오라가 기본이던 사용자는 같은 아이템이 오라로 보이도록 옮겨 둔다 (조건부·멱등)
update public.user_cosmetic_store s
   set equipped = (s.equipped - 'particle') || jsonb_build_object('aura', s.equipped->>'particle'),
       updated_at = now()
 where s.equipped ? 'particle'
   and s.equipped->>'particle' in ('particle_gold','particle_ember')
   and coalesce(nullif(s.equipped->>'aura',''),'aura_default') in ('aura_default');

-- ---------------------------------------------------------------------------
-- 3. 코스메틱 60종 멱등 upsert (JS DIAMOND_ITEMS 60종과 1:1)
-- ---------------------------------------------------------------------------
insert into public.cosmetic_items (id, slot, species, price, unlock_level, name, rarity, active) values
  ('aura_default','aura',null,0,0,'기본','COMMON',true),
  ('aura_mint','aura',null,150,0,'민트 링','COMMON',true),
  ('aura_peach','aura',null,150,0,'피치 글로우','COMMON',true),
  ('aura_azure','aura',null,200,0,'스카이 서클','COMMON',true),
  ('aura_sunbeam','aura',null,200,0,'선샤인 링','COMMON',true),
  ('aura_violet','aura',null,250,0,'바이올렛 헤일로','COMMON',true),
  ('particle_gold','aura',null,450,0,'골드 스파크','RARE',true),
  ('aura_rose','aura',null,400,0,'로즈 펄스','RARE',true),
  ('aura_gold','aura',null,500,0,'플라즈마 골드','RARE',true),
  ('aura_cyan','aura',null,500,0,'사이버 서클','RARE',true),
  ('aura_amber','aura',null,550,0,'앰버 링','RARE',true),
  ('aura_ice','aura',null,600,0,'프로스트 링','RARE',true),
  ('aura_emerald','aura',null,800,0,'에메랄드 펄스','EPIC',true),
  ('particle_ember','aura',null,900,0,'불꽃 엠버','EPIC',true),
  ('aura_thunder','aura',null,1000,0,'썬더 크라운','EPIC',true),
  ('aura_aurora','aura',null,1150,0,'오로라 웨이브','EPIC',true),
  ('aura_phoenix','aura',null,1300,0,'피닉스 블레이즈','EPIC',true),
  ('aura_champion','aura',null,1800,0,'챔피언 골든 오라','LEGEND',true),
  ('aura_cosmic','aura',null,2200,0,'코스믹 오비탈','LEGEND',true),
  ('aura_celestial','aura',null,2500,0,'셀레스티얼 게이트','LEGEND',true),
  ('companion_star','companion',null,150,0,'작은 별','COMMON',true),
  ('companion_paper_plane','companion',null,150,0,'종이비행기','COMMON',true),
  ('companion_cloud','companion',null,200,0,'구름','COMMON',true),
  ('companion_heart','companion',null,200,0,'하트','COMMON',true),
  ('companion_coffee_cup','companion',null,250,0,'커피컵','COMMON',true),
  ('companion_clover','companion',null,250,0,'네잎클로버','COMMON',true),
  ('companion_moon_lantern','companion',null,400,0,'달빛 등불','RARE',true),
  ('companion_blue_cube','companion',null,450,0,'블루 큐브','RARE',true),
  ('companion_mini_balloon','companion',null,500,0,'미니 풍선','RARE',true),
  ('companion_gem_shard','companion',null,500,0,'보석 샤드','RARE',true),
  ('companion_butterfly','companion',null,600,0,'나비','RARE',true),
  ('companion_note','companion',null,600,0,'음표','RARE',true),
  ('companion_holo_drone','companion',null,900,0,'홀로 드론','EPIC',true),
  ('companion_gold_compass','companion',null,1000,0,'골드 나침반','EPIC',true),
  ('companion_ember_wisp','companion',null,1100,0,'불꽃 위습','EPIC',true),
  ('companion_aurora_orb','companion',null,1200,0,'오로라 오브','EPIC',true),
  ('companion_crystal_feather','companion',null,1300,0,'크리스탈 깃털','EPIC',true),
  ('companion_champion_crown','companion',null,1800,0,'챔피언 미니 왕관','LEGEND',true),
  ('companion_galaxy_saturn','companion',null,2200,0,'갤럭시 새턴','LEGEND',true),
  ('companion_sun_phoenix','companion',null,2500,0,'태양 불사조 엠블럼','LEGEND',true),
  ('tap_fx_white_spark','tap_fx',null,150,0,'화이트 스파크','COMMON',true),
  ('tap_fx_blue_dot','tap_fx',null,150,0,'블루 도트','COMMON',true),
  ('tap_fx_silver_ring','tap_fx',null,200,0,'실버 링','COMMON',true),
  ('tap_fx_mint_pop','tap_fx',null,200,0,'민트 팝','COMMON',true),
  ('tap_fx_gold_dot','tap_fx',null,250,0,'골드 도트','COMMON',true),
  ('tap_fx_light_bubble','tap_fx',null,250,0,'라이트 버블','COMMON',true),
  ('tap_fx_sky_star','tap_fx',null,400,0,'스카이 스타','RARE',true),
  ('tap_fx_rose_petal','tap_fx',null,450,0,'로즈 페탈','RARE',true),
  ('tap_fx_emerald_leaf','tap_fx',null,500,0,'에메랄드 리프','RARE',true),
  ('tap_fx_lavender_glow','tap_fx',null,500,0,'라벤더 글로우','RARE',true),
  ('tap_fx_ember_flare','tap_fx',null,600,0,'엠버 플레어','RARE',true),
  ('tap_fx_snow_crystal','tap_fx',null,600,0,'스노우 크리스탈','RARE',true),
  ('tap_fx_blue_shockwave','tap_fx',null,900,0,'블루 쇼크웨이브','EPIC',true),
  ('tap_fx_cherry_storm','tap_fx',null,1000,0,'벚꽃 스톰','EPIC',true),
  ('tap_fx_golden_crescent','tap_fx',null,1100,0,'골든 크레센트','EPIC',true),
  ('tap_fx_neon_prism','tap_fx',null,1200,0,'네온 프리즘','EPIC',true),
  ('tap_fx_ice_nova','tap_fx',null,1300,0,'아이스 노바','EPIC',true),
  ('tap_fx_champion_holo_burst','tap_fx',null,1800,0,'챔피언 홀로 버스트','LEGEND',true),
  ('tap_fx_solar_comet','tap_fx',null,2200,0,'솔라 코멧','LEGEND',true),
  ('tap_fx_galaxy_crown_nova','tap_fx',null,2500,0,'갤럭시 크라운 노바','LEGEND',true)
on conflict (id) do update
  set slot = excluded.slot, species = excluded.species, price = excluded.price,
      unlock_level = excluded.unlock_level, name = excluded.name, rarity = excluded.rarity, active = excluded.active;

-- ---------------------------------------------------------------------------
-- 4-1. migrate_cosmetics — 새 슬롯(tap_fx · companion) 장착값도 이관 허용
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
    join public.cosmetic_items ci on ci.id = (e.value #>> '{}') and ci.slot = e.key
   where e.key in ('bg', 'aura', 'frame', 'particle', 'skin', 'tap_fx', 'companion');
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
-- 4-2. buy_cosmetic_item — 지원 슬롯 가드(skin · bg · aura · tap_fx · companion) 추가
--   · 신규 슬롯도 같은 규칙: 서버 가격·잔액 검증 → 보유 추가 → 해당 슬롯에 바로 장착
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
  if v_item.slot not in ('skin', 'bg', 'aura', 'tap_fx', 'companion') then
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
-- 4-3. equip_cosmetic_item — 새 슬롯(tap_fx · companion) 지원
--   · 지원 슬롯 가드 · 기본 아이템이 없는 슬롯은 해제(toggle) 시 equipped 키를 지운다
--   · aura · bg · skin 은 기존 기본 아이템(bg_navy · aura_default · 종별 스킨 기억)으로 되돌린다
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
  v_defaults jsonb := jsonb_build_object('bg', 'bg_navy', 'aura', 'aura_default');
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
  if v_item.slot not in ('skin', 'bg', 'aura', 'tap_fx', 'companion') then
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
      if v_item.slot in ('tap_fx', 'companion') then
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
-- 5. 실행 권한 (get_my_cosmetics 는 v53 정의 유지 · 슬롯 무관 조인으로 새 슬롯 함께 반환)
-- ---------------------------------------------------------------------------
revoke all on function public.get_my_cosmetics() from public, anon;
grant execute on function public.get_my_cosmetics() to authenticated;
revoke all on function private.cosmetic_state_json(uuid) from public, anon, authenticated;

-- 끝.
