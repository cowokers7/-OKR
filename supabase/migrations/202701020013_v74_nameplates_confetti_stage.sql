-- ============================================================================
-- v74 (2027-01-02) — 팀 이름 명패 9종(무료 기본 1 + 유료 8) + 직접 기입 문구(nameplate_text)
--   + 공개 로비 노출(get_branch_public_roster 확장) + 골드 컨페티/노을 테라스/골드 스테이지 강화는 프론트(CSS)에서 처리
--
-- 1) cosmetic_items.slot CHECK 에 'nameplate' 추가 (기존 행 유지 · 행 삭제 0)
-- 2) cosmetic_items 에 명패 9종 멱등 upsert (JS DIAMOND_ITEMS 명패 9종과 id/name/price/rarity 1:1)
--      · np_white_acrylic  (COMMON · 0💎 · 무료 기본)
--      · np_matte_gray     (COMMON · 200💎) · np_clean_sand      (COMMON · 200💎)
--      · np_navy_metallic  (RARE   · 500💎) · np_silver_hairline (RARE   · 500💎)
--      · np_brushed_gold   (EPIC   · 1000💎) · np_champion_blue_edge (EPIC · 1000💎)
--      · np_black_gold_ltd (LEGEND · 2000💎) · np_full_gold_crown (LEGEND · 2000💎)
-- 3) user_cosmetic_store.nameplate_text text not null default '' 컬럼 추가 + CHECK
--      · 최대 12자(char_length) · 앞뒤 공백 없음 · 개행/탭 불가 · 금지어 불가
-- 4) private.cosmetic_state_json — 응답에 nameplateText 포함
-- 5) buy_cosmetic_item · equip_cosmetic_item · migrate_cosmetics — 지원 슬롯에 'nameplate' 추가
--      · 기본 명패 = np_white_acrylic (bg_default 와 같은 기본 슬롯으로 토글 해제 시 기본 복귀)
-- 6) public.set_nameplate_text(p_text text) — 직접 기입 문구 저장 RPC
--      · trim · 연속 공백 1칸 · 제어문자/개행 제거 · 12자 제한 · 금지어 차단(PT422/PT423)
-- 7) public.get_branch_public_roster() — 결과에 nameplate jsonb { id, text } 추가
--      · 타인 로비(publicMode)에서도 장착 명패 디자인 + 직접 기입 문구 노출
--      · 금액·비밀·보유 목록 등은 노출하지 않음 (nameplate id/text 만)
-- 8) 불변 테이블(reward_inbox · point_ledger · title_earn_history · baseline_unlocked_titles ·
--    shop_orders · daily_performance_reports · point_balances) 무변경 · 기존 cosmetic_items 199행 무변경
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. slot CHECK 확장 — 'nameplate' 허용
-- ---------------------------------------------------------------------------
alter table public.cosmetic_items drop constraint if exists cosmetic_items_slot_check;
alter table public.cosmetic_items add constraint cosmetic_items_slot_check
  check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient','nameplate']::text[]));

-- ---------------------------------------------------------------------------
-- 2. 명패 9종 멱등 upsert (JS DIAMOND_ITEMS 명패 9종과 1:1)
-- ---------------------------------------------------------------------------
insert into public.cosmetic_items (id, slot, species, price, unlock_level, name, rarity, active) values
  ('np_white_acrylic','nameplate',null,0,0,'화이트 아크릴 명패','COMMON',true),
  ('np_matte_gray','nameplate',null,200,0,'매트 그레이 아크릴','COMMON',true),
  ('np_clean_sand','nameplate',null,200,0,'클린 샌드 아크릴','COMMON',true),
  ('np_navy_metallic','nameplate',null,500,0,'네이비 메탈릭','RARE',true),
  ('np_silver_hairline','nameplate',null,500,0,'실버 헤어라인','RARE',true),
  ('np_brushed_gold','nameplate',null,1000,0,'브러시드 골드','EPIC',true),
  ('np_champion_blue_edge','nameplate',null,1000,0,'챔피언 블루 엣지','EPIC',true),
  ('np_black_gold_ltd','nameplate',null,2000,0,'블랙×골드 리미티드','LEGEND',true),
  ('np_full_gold_crown','nameplate',null,2000,0,'풀 골드 크라운 플레이트','LEGEND',true)
on conflict (id) do update
  set slot = excluded.slot, species = excluded.species, price = excluded.price,
      unlock_level = excluded.unlock_level, name = excluded.name, rarity = excluded.rarity, active = excluded.active;

-- ---------------------------------------------------------------------------
-- 3. 직접 기입 문구 컬럼 + CHECK (최대 12자 · 개행/탭 불가 · 금지어 불가 · 앞뒤 공백 없음)
-- ---------------------------------------------------------------------------
alter table public.user_cosmetic_store add column if not exists nameplate_text text not null default '';
alter table public.user_cosmetic_store drop constraint if exists user_cosmetic_store_nameplate_text_check;
alter table public.user_cosmetic_store add constraint user_cosmetic_store_nameplate_text_check
  check (
    char_length(nameplate_text) <= 12
    and nameplate_text = btrim(nameplate_text)
    and nameplate_text !~ E'[\\r\\n\\t]'
    and nameplate_text !~* '(시발|씨발|ㅅㅂ|ㅆㅂ|병신|개새끼|좆|꺼져|죽어|섹스|야동|fuck|shit|bitch)'
  );

-- ---------------------------------------------------------------------------
-- 4. private.cosmetic_state_json — nameplateText 포함
-- ---------------------------------------------------------------------------
create or replace function private.cosmetic_state_json(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r public.user_cosmetic_store;
  v_owned text[] := array[]::text[];
  v_equipped jsonb := '{}'::jsonb;
  v_skins jsonb := '{}'::jsonb;
  v_text text := '';
  v_migrated boolean := false;
  v_updated timestamptz;
  v_out text[];
begin
  select * into r from public.user_cosmetic_store where user_id = p_uid;
  if found then
    v_owned := coalesce(r.owned, array[]::text[]);
    v_equipped := coalesce(r.equipped, '{}'::jsonb);
    v_skins := coalesce(r.equipped_skins, '{}'::jsonb);
    v_text := coalesce(r.nameplate_text, '');
    v_migrated := coalesce(r.migrated_from_local, false);
    v_updated := r.updated_at;
  end if;
  select coalesce(array_agg(distinct x), array[]::text[]) into v_out
    from (
      select unnest(v_owned) x
      union select unnest(private.cosmetic_claimed_items(p_uid))
      union select jsonb_array_elements_text(
        coalesce((select jsonb_agg(v) from jsonb_each_text(v_equipped) e(k, v) join public.cosmetic_items ci on ci.id = e.v and ci.slot = e.k), '[]'::jsonb))
      union select jsonb_array_elements_text(
        coalesce((select jsonb_agg(v) from jsonb_each_text(v_skins) e(k, v) join public.cosmetic_items ci on ci.id = e.v and ci.slot = 'skin' and ci.species = e.k), '[]'::jsonb))
    ) u
   where x in (select id from public.cosmetic_items);
  return jsonb_build_object('owned', to_jsonb(v_out), 'equipped', v_equipped, 'equippedSkins', v_skins,
                            'nameplateText', v_text, 'migrated', v_migrated, 'updatedAt', v_updated);
end $$;
revoke all on function private.cosmetic_state_json(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5-1. migrate_cosmetics — 지원 슬롯에 nameplate 추가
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
   where e.key in ('bg', 'skin', 'ambient', 'tap_fx', 'nameplate');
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
-- 5-2. buy_cosmetic_item — 지원 슬롯 (skin · bg · ambient · tap_fx · nameplate)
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate') then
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
-- 5-3. equip_cosmetic_item — 지원 슬롯 (skin · bg · ambient · tap_fx · nameplate)
--   · 기본 있는 슬롯(bg · nameplate)은 토글 해제 시 기본으로 복귀 · ambient · tap_fx 는 키 제거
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
  v_defaults jsonb := jsonb_build_object('bg', 'bg_default', 'nameplate', 'np_white_acrylic');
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
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate') then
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
-- 6. set_nameplate_text — 명패 직접 기입 문구 저장 (최대 12자 · trim · 개행/제어문자 제거 · 금지어 차단)
--   · 오류 코드: PT422 길이 초과 · PT423 금지어
-- ---------------------------------------------------------------------------
create or replace function public.set_nameplate_text(p_text text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_text text;
  v_bad text[] := array['시발','씨발','ㅅㅂ','ㅆㅂ','병신','개새끼','좆','꺼져','죽어','섹스','야동','fuck','shit','bitch'];
  v_word text;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 명패 문구를 저장할 수 있습니다.';
  end if;
  v_text := coalesce(p_text, '');
  -- 제어문자·개행·탭은 공백으로 바꾸고, 연속 공백은 한 칸으로 접은 뒤 앞뒤 공백 제거
  v_text := regexp_replace(v_text, '[[:cntrl:]]+', ' ', 'g');
  v_text := btrim(regexp_replace(v_text, '[[:space:]]+', ' ', 'g'));
  if char_length(v_text) > 12 then
    raise exception '명패 문구는 12자까지 쓸 수 있어요.' using errcode = 'PT422';
  end if;
  if v_text ~ E'[\\r\\n\\t]' then
    raise exception '명패 문구에는 줄바꿈을 넣을 수 없어요.' using errcode = 'PT422';
  end if;
  foreach v_word in array v_bad loop
    if position(lower(v_word) in lower(v_text)) > 0 then
      raise exception '쓸 수 없는 표현이 들어 있어요. 다시 써 주세요.' using errcode = 'PT423';
    end if;
  end loop;
  insert into public.user_cosmetic_store (user_id, nameplate_text, updated_at)
  values (v_uid, v_text, now())
  on conflict (user_id) do update
    set nameplate_text = excluded.nameplate_text, updated_at = now();
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'nameplateText', v_text);
end $$;
revoke all on function public.set_nameplate_text(text) from public, anon;
grant execute on function public.set_nameplate_text(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. get_branch_public_roster — nameplate jsonb { id, text } 추가 (타인 로비 publicMode 노출)
--   · 반환 열이 바뀌므로 drop 후 재생성 · 승인된 팀원만 실행 · 금액/비밀/보유 목록 노출 0
-- ---------------------------------------------------------------------------
drop function if exists public.get_branch_public_roster();
create function public.get_branch_public_roster()
returns table(user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb, ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[], season_level integer, season_xp integer, top_stat text, report_month text, nameplate jsonb)
language plpgsql
stable security definer
set search_path = 'public', 'private'
as $$
declare
  rec record;
  v_month text; v_from date; v_to date;
  v_ovr integer; v_stats integer[];
  v_unlocked text[]; v_rep text;
  v_lv integer; v_xp integer;
  v_np_id text; v_np_text text;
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
    -- v74: 공개 로비 명패 — 장착 중인 명패 디자인 id + 직접 기입 문구만 노출 (기본 np_white_acrylic)
    v_np_id := null; v_np_text := '';
    select s.equipped ->> 'nameplate', coalesce(s.nameplate_text, '')
      into v_np_id, v_np_text
      from public.user_cosmetic_store s where s.user_id = rec.id;
    if v_np_id is null or not exists (
      select 1 from public.cosmetic_items ci where ci.id = v_np_id and ci.slot = 'nameplate' and ci.active
    ) then
      v_np_id := 'np_white_acrylic';
    end if;
    if char_length(coalesce(v_np_text, '')) > 12 or coalesce(v_np_text, '') ~ E'[\\r\\n\\t]' then
      v_np_text := '';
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
    nameplate := jsonb_build_object('id', v_np_id, 'text', coalesce(v_np_text, ''));
    return next;
  end loop;
end $$;
revoke all on function public.get_branch_public_roster() from public, anon;
grant execute on function public.get_branch_public_roster() to authenticated;

-- ---------------------------------------------------------------------------
-- 8. 실행 권한 정리
-- ---------------------------------------------------------------------------
revoke all on function public.get_my_cosmetics() from public, anon;
grant execute on function public.get_my_cosmetics() to authenticated;

-- 끝.
