-- ============================================================================
-- v60 노-판타지 현실·모던 프리미엄 리뉴얼 — 배경 9(기본 무료 1 + 유료 8) · 날씨효과 8 · 절제 탭이펙트 8
--   1. cosmetic_items.slot CHECK 에 'ambient'(날씨효과) 추가
--   2. 판타지·과한 요소는 행 삭제 없이 active=false (오라 20 · 동반자 20 · 구 배경 10 · 구 탭이펙트 20)
--   3. v60 활성 카탈로그 25종 멱등 upsert — JS DIAMOND_ITEMS 와 id/price/rarity/name 1:1 일치
--      · 배경: bg_default(무료) + COMMON 2 · RARE 2 · EPIC 2 · LEGEND 2
--      · 날씨효과(ambient): COMMON 2 · RARE 2 · EPIC 2 · LEGEND 2
--      · 탭이펙트(tap_fx): COMMON 2 · RARE 2 · EPIC 2 · LEGEND 2
--   4. buy_cosmetic_item · equip_cosmetic_item · migrate_cosmetics — 지원 슬롯을 (skin·bg·ambient·tap_fx) 로 정리
--      · 기본 배경 = bg_default · 기본이 없는 슬롯(tap_fx·ambient)은 토글 해제 시 equipped 키 제거
--   5. 장착값 정리(조건부·멱등): 비활성 오라·동반자 키 제거, 비활성 배경 → bg_default, 비활성 탭이펙트 → 키 제거
--   · 행 삭제 0 · 기존 보유(owned) 목록 유지 → 사용 다이아 합계 변동 0 · 개인 재화/실적 데이터 변경 없음
-- 선행: 202701010010_v58_cosmetics_60.sql
-- ============================================================================

alter table public.cosmetic_items add column if not exists active boolean not null default true;

-- ---------------------------------------------------------------------------
-- 1. slot CHECK 확장 — 'ambient' 허용 (기존 행 유지)
-- ---------------------------------------------------------------------------
alter table public.cosmetic_items drop constraint if exists cosmetic_items_slot_check;
alter table public.cosmetic_items add constraint cosmetic_items_slot_check
  check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient']::text[]));

-- ---------------------------------------------------------------------------
-- 2. 판타지·과한 요소 비활성 (행 삭제 없이 active=false)
-- ---------------------------------------------------------------------------
update public.cosmetic_items set active = false where slot in ('aura','companion') and active = true;
update public.cosmetic_items set active = false
 where slot = 'bg'
   and id not in ('bg_default','bg_studio_gray','bg_ivory_lounge','bg_seongsu_cafe','bg_cherry_blossom','bg_hangang_sunset','bg_seoul_rooftop','bg_award_stage','bg_paris_terrace')
   and active = true;
update public.cosmetic_items set active = false
 where slot = 'tap_fx'
   and id not in ('tap_fx_white_pop','tap_fx_soft_ring','tap_fx_blossom_pinch','tap_fx_soft_spark','tap_fx_gold_confetti','tap_fx_camera_flash','tap_fx_champagne_bubble','tap_fx_gold_foil')
   and active = true;

-- ---------------------------------------------------------------------------
-- 3. v60 활성 카탈로그 25종 멱등 upsert (JS DIAMOND_ITEMS 25종과 1:1)
-- ---------------------------------------------------------------------------
insert into public.cosmetic_items (id, slot, species, price, unlock_level, name, rarity, active) values
  ('bg_default','bg',null,0,0,'모던 로열 스튜디오','COMMON',true),
  ('bg_studio_gray','bg',null,300,0,'소프트 그레이 스튜디오','COMMON',true),
  ('bg_ivory_lounge','bg',null,350,0,'미니멀 아이보리 라운지','COMMON',true),
  ('bg_seongsu_cafe','bg',null,650,0,'성수 브릭 카페','RARE',true),
  ('bg_cherry_blossom','bg',null,800,0,'봄 벚꽃 가로수길','RARE',true),
  ('bg_hangang_sunset','bg',null,1300,0,'한강 노을 데크','EPIC',true),
  ('bg_seoul_rooftop','bg',null,1500,0,'도심 야경 루프탑','EPIC',true),
  ('bg_award_stage','bg',null,2400,0,'시상식 골드 스테이지','LEGEND',true),
  ('bg_paris_terrace','bg',null,2800,0,'파리 노을 테라스','LEGEND',true),
  ('amb_soft_dust','ambient',null,200,0,'잔잔한 빛먼지','COMMON',true),
  ('amb_spring_rain','ambient',null,300,0,'가느다란 봄비','COMMON',true),
  ('amb_cherry_petals','ambient',null,550,0,'봄 벚꽃 잎','RARE',true),
  ('amb_summer_sunbeam','ambient',null,650,0,'여름 햇살 윤슬','RARE',true),
  ('amb_autumn_leaves','ambient',null,1050,0,'가을 단풍·은행잎','EPIC',true),
  ('amb_first_snow','ambient',null,1200,0,'첫눈 보케','EPIC',true),
  ('amb_winter_snowfall','ambient',null,2000,0,'설경 함박눈','LEGEND',true),
  ('amb_gold_confetti','ambient',null,2400,0,'골드 컨페티 샤워','LEGEND',true),
  ('tap_fx_white_pop','tap_fx',null,150,0,'화이트 팝','COMMON',true),
  ('tap_fx_soft_ring','tap_fx',null,200,0,'소프트 링','COMMON',true),
  ('tap_fx_blossom_pinch','tap_fx',null,400,0,'벚꽃 한 줌','RARE',true),
  ('tap_fx_soft_spark','tap_fx',null,500,0,'은은한 스파크','RARE',true),
  ('tap_fx_gold_confetti','tap_fx',null,900,0,'골드 컨페티','EPIC',true),
  ('tap_fx_camera_flash','tap_fx',null,1100,0,'카메라 플래시','EPIC',true),
  ('tap_fx_champagne_bubble','tap_fx',null,1700,0,'샴페인 버블','LEGEND',true),
  ('tap_fx_gold_foil','tap_fx',null,2100,0,'24K 골드 호일','LEGEND',true)
on conflict (id) do update
  set slot = excluded.slot, species = excluded.species, price = excluded.price,
      unlock_level = excluded.unlock_level, name = excluded.name, rarity = excluded.rarity, active = excluded.active;

-- ---------------------------------------------------------------------------
-- 4. 장착값 정리 (조건부·멱등) — 비활성 아이템은 기본으로 폴백
--    · aura · companion · frame · particle 키 제거 / 비활성 tap_fx 키 제거 / 비활성 bg → bg_default
--    · 보유(owned) 목록은 그대로 둔다 (사용 다이아 합계 변동 0)
-- ---------------------------------------------------------------------------
update public.user_cosmetic_store s
   set equipped = (
         (s.equipped - 'aura' - 'companion' - 'frame' - 'particle')
         - case when (s.equipped ? 'tap_fx')
                 and not exists (select 1 from public.cosmetic_items ci where ci.id = s.equipped->>'tap_fx' and ci.slot = 'tap_fx' and ci.active)
                then 'tap_fx' else '' end
       )
       || case when (s.equipped ? 'bg')
                and not exists (select 1 from public.cosmetic_items ci where ci.id = s.equipped->>'bg' and ci.slot = 'bg' and ci.active)
               then jsonb_build_object('bg', 'bg_default') else '{}'::jsonb end,
       updated_at = now()
 where (s.equipped ? 'aura')
    or (s.equipped ? 'companion')
    or (s.equipped ? 'frame')
    or (s.equipped ? 'particle')
    or ((s.equipped ? 'bg') and not exists (select 1 from public.cosmetic_items ci where ci.id = s.equipped->>'bg' and ci.slot = 'bg' and ci.active))
    or ((s.equipped ? 'tap_fx') and not exists (select 1 from public.cosmetic_items ci where ci.id = s.equipped->>'tap_fx' and ci.slot = 'tap_fx' and ci.active));

-- ---------------------------------------------------------------------------
-- 5-1. migrate_cosmetics — 지원 슬롯을 (skin · bg · ambient · tap_fx) 로 정리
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
   where e.key in ('bg', 'skin', 'ambient', 'tap_fx');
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
-- 5-2. buy_cosmetic_item — 지원 슬롯 가드 (skin · bg · ambient · tap_fx)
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx') then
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
-- 5-3. equip_cosmetic_item — 지원 슬롯 (skin · bg · ambient · tap_fx)
--   · 기본 없는 슬롯(ambient · tap_fx)은 토글 해제 시 equipped 키 제거 · bg 기본은 bg_default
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
  v_defaults jsonb := jsonb_build_object('bg', 'bg_default');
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx') then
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
-- 6. 실행 권한 (get_my_cosmetics 는 v53 정의 유지 — 슬롯 무관 조인으로 새 슬롯 함께 반환)
-- ---------------------------------------------------------------------------
revoke all on function public.get_my_cosmetics() from public, anon;
grant execute on function public.get_my_cosmetics() to authenticated;
revoke all on function private.cosmetic_state_json(uuid) from public, anon, authenticated;

-- 끝.
