-- ============================================================================
-- Champions OKR · 🚀 v53 — 오픈 전 아키텍처·UX 7대 통합 업그레이드 (DB)
-- 2027-01-01 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전)
--
-- 구성
--   B1  · public.get_reward_inbox_summary()   : 대기/누적 수령 합계·건수 서버 집계 (200행 컷 제거의 정본)
--       · public.claim_reward_inbox           : 대기 보상 전량 수령 (limit 200 제거)
--   B2  · public.cosmetic_items               : 꾸미기 119종 서버 카탈로그 (가격·슬롯·해금 레벨)
--       · public.user_cosmetic_store          : 본인 SELECT + RPC 전용 쓰기 RLS (기기 변경에도 소유권 유지)
--       · public.get_my_cosmetics · migrate_cosmetics · buy_cosmetic_item · equip_cosmetic_item
--       · private.diamond_earned_total · private.member_max_level_ever
--   B4  · private.kr_auto_eval                : end_date 클램프 제거 — 시작 전이면 시작 월, 그 외 현재 KST 월 평가
--   #4  · public.title_earn_history           : 월간 칭호 획득 이력 (user_id, title_id, period_key ['YYYY-MM'|'lifetime'])
--       · public.point_title_repeat_amount · point_title_amount_for · get_my_title_earn_history
--       · reward_inbox_sync · claim_title_point : 최초 100% / 반복 달 25%(최소 250P·기본값 상한) 재계산 + 이력 기록
--   #6  · public.weekend_mission_optin        : 주말 [오늘 나가요] 자율 보너스 opt-in
--       · public.opt_in_weekend_mission       : 주말 보너스 3종(출석 +150P · 1건+ +300P · 올클리어 +10다이아) 오픈
--       · v46_daily_board · compute_daily_missions · ensure_daily_missions : 주말 rest_day 기본 유지 + opt_in 분기
--
-- 선행: 202612310002_reward_inbox.sql, 202701010001_v41_security_auto_kr.sql,
--       202701010005_v46_tutorial_and_dynamic_daily_missions.sql, 202701010007_v52_rookie_fixes.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- B1-1. 보상함 서버 집계 RPC — 대기 전량 합계 + 누적 수령 합계·건수 (200행 컷 무관)
-- ---------------------------------------------------------------------------
create or replace function public.get_reward_inbox_summary()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_pending jsonb := '{}'::jsonb;
  v_claimed jsonb := '{}'::jsonb;
  v_tut jsonb := '{}'::jsonb;
  v_daily jsonb := '[]'::jsonb;
  v_items jsonb := '[]'::jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 보상함을 볼 수 있습니다.';
  end if;
  select jsonb_build_object('count', count(*), 'points', coalesce(sum(points), 0), 'diamonds', coalesce(sum(diamonds), 0))
    into v_pending from public.reward_inbox where user_id = v_uid and status = 'pending';
  select jsonb_build_object('count', count(*),
      'points', coalesce(sum(case when meta ? 'claimed_points' then coalesce((meta->>'claimed_points')::int, 0) else points end), 0),
      'diamonds', coalesce(sum(diamonds), 0))
    into v_claimed from public.reward_inbox where user_id = v_uid and status = 'claimed';
  select coalesce(jsonb_object_agg(sub, st), '{}'::jsonb) into v_tut from (
    select substring(event_key from ('^tutorial:' || v_uid::text || ':(.+)$')) as sub,
           case when bool_or(status = 'claimed') then 'claimed' else 'pending' end as st
      from public.reward_inbox
     where user_id = v_uid and event_key like ('tutorial:' || v_uid::text || ':%')
     group by 1) t where sub is not null;
  select coalesce(jsonb_agg(distinct d), '[]'::jsonb) into v_daily from (
    select substring(event_key from ('^daily_m:' || v_uid::text || ':([0-9]{4}-[0-9]{2}-[0-9]{2}):1$')) as d
      from public.reward_inbox
     where user_id = v_uid and event_key ~ ('^daily_m:' || v_uid::text || ':[0-9]{4}-[0-9]{2}-[0-9]{2}:1$')
  ) x where d is not null;
  select coalesce(jsonb_agg(distinct item_id), '[]'::jsonb) into v_items
    from public.reward_inbox where user_id = v_uid and status = 'claimed' and item_id is not null;
  return jsonb_build_object('ok', true, 'pending', v_pending, 'claimed', v_claimed,
    'tutorial', v_tut, 'daily_paid_dates', v_daily, 'claimed_item_ids', v_items);
end $$;
revoke all on function public.get_reward_inbox_summary() from public, anon;
grant execute on function public.get_reward_inbox_summary() to authenticated;

-- ---------------------------------------------------------------------------
-- B1-2. claim_reward_inbox — 대기 보상 전량 수령 (limit 200 제거)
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
-- B2-1. 꾸미기 서버 카탈로그 119종 (스킨 100 + 꾸미기 19)
-- ---------------------------------------------------------------------------
create table if not exists public.cosmetic_items (
  id text primary key,
  slot text not null check (slot in ('skin', 'bg', 'aura', 'frame', 'particle')),
  species text,
  price integer not null default 0 check (price >= 0),
  unlock_level integer not null default 0,
  name text not null,
  rarity text not null default 'COMMON'
);
alter table public.cosmetic_items enable row level security;
revoke all on public.cosmetic_items from anon, authenticated;
grant select on public.cosmetic_items to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cosmetic_items' and policyname = 'cosmetic_items_read') then
    create policy cosmetic_items_read on public.cosmetic_items for select to authenticated using (true);
  end if;
end $$;
insert into public.cosmetic_items (id, slot, species, price, unlock_level, name, rarity) values
  ('skin_shiba_01','skin','shiba',750,1,'마루 · 성수 스트릿','RARE'),
  ('skin_shiba_02','skin','shiba',850,1,'마루 · 올블랙 고프코어','RARE'),
  ('skin_shiba_03','skin','shiba',450,1,'마루 · 데님 트러커','COMMON'),
  ('skin_shiba_04','skin','shiba',700,1,'마루 · 90s 윈드브레이커','RARE'),
  ('skin_shiba_05','skin','shiba',400,1,'마루 · 아이보리 니트','COMMON'),
  ('skin_shiba_06','skin','shiba',1900,1,'마루 · 네이비 더블 수트','LEGEND'),
  ('skin_shiba_07','skin','shiba',1100,1,'마루 · 카키 필드 재킷','EPIC'),
  ('skin_shiba_08','skin','shiba',1250,1,'마루 · 화이트·레드 레이싱','EPIC'),
  ('skin_shiba_09','skin','shiba',500,1,'마루 · 그레이 애슬레저','COMMON'),
  ('skin_shiba_10','skin','shiba',2200,1,'마루 · 카멜 오버코트','LEGEND'),
  ('skin_panda_01','skin','panda',850,1,'포우 · 고프코어 테크','RARE'),
  ('skin_panda_02','skin','panda',1150,1,'포우 · 크림·브라운 푸퍼','EPIC'),
  ('skin_panda_03','skin','panda',750,1,'포우 · 캠퍼스 바시티','RARE'),
  ('skin_panda_04','skin','panda',1200,1,'포우 · 차콜 블레이저','EPIC'),
  ('skin_panda_05','skin','panda',800,1,'포우 · 올리브 MA-1','RARE'),
  ('skin_panda_06','skin','panda',500,1,'포우 · 빈티지 데님 셋업','COMMON'),
  ('skin_panda_07','skin','panda',700,1,'포우 · 오프화이트 썸머','RARE'),
  ('skin_panda_08','skin','panda',450,1,'포우 · 버건디 가디건','COMMON'),
  ('skin_panda_09','skin','panda',400,1,'포우 · 딥그린 럭비 티','COMMON'),
  ('skin_panda_10','skin','panda',2000,1,'포우 · 블랙 바이커','LEGEND'),
  ('skin_fox_01','skin','fox',750,10,'루비 · 도쿄 유틸리티','RARE'),
  ('skin_fox_02','skin','fox',2100,10,'루비 · 블랙 롱 트렌치','LEGEND'),
  ('skin_fox_03','skin','fox',450,10,'루비 · 마린 스트라이프','COMMON'),
  ('skin_fox_04','skin','fox',700,10,'루비 · 테라코타 코듀로이','RARE'),
  ('skin_fox_05','skin','fox',500,10,'루비 · 테니스 클럽','COMMON'),
  ('skin_fox_06','skin','fox',1250,10,'루비 · F1 피트크루','EPIC'),
  ('skin_fox_07','skin','fox',800,10,'루비 · 데님 오버올','RARE'),
  ('skin_fox_08','skin','fox',1900,10,'루비 · 핀스트라이프 수트','LEGEND'),
  ('skin_fox_09','skin','fox',400,10,'루비 · 크림 플리스','COMMON'),
  ('skin_fox_10','skin','fox',1100,10,'루비 · 에메랄드 봄버','EPIC'),
  ('skin_wolf_01','skin','wolf',450,20,'카이 · 블랙 미니멀','COMMON'),
  ('skin_wolf_02','skin','wolf',750,20,'카이 · 요트 윈드브레이커','RARE'),
  ('skin_wolf_03','skin','wolf',1150,20,'카이 · 버건디 레이서','EPIC'),
  ('skin_wolf_04','skin','wolf',1200,20,'카이 · 그레이 트위드','EPIC'),
  ('skin_wolf_05','skin','wolf',800,20,'카이 · 아이스블루 데님','RARE'),
  ('skin_wolf_06','skin','wolf',500,20,'카이 · 올리브 카고','COMMON'),
  ('skin_wolf_07','skin','wolf',400,20,'카이 · 딥그린 니트','COMMON'),
  ('skin_wolf_08','skin','wolf',1300,20,'카이 · 블랙·화이트 푸퍼','EPIC'),
  ('skin_wolf_09','skin','wolf',2200,20,'카이 · 네이비 3피스','LEGEND'),
  ('skin_wolf_10','skin','wolf',850,20,'카이 · 샌드 사파리','RARE'),
  ('skin_bear_01','skin','bear',500,30,'브루 · 캠퍼스 프레피','COMMON'),
  ('skin_bear_02','skin','bear',750,30,'브루 · 카키 왁스드 필드','RARE'),
  ('skin_bear_03','skin','bear',1150,30,'브루 · 블랙 다운 푸퍼','EPIC'),
  ('skin_bear_04','skin','bear',1250,30,'브루 · 브라운 스웨이드 보머','EPIC'),
  ('skin_bear_05','skin','bear',400,30,'브루 · 오트밀 플리스','COMMON'),
  ('skin_bear_06','skin','bear',1900,30,'브루 · 네이비 3버튼 수트','LEGEND'),
  ('skin_bear_07','skin','bear',1300,30,'브루 · 인디고 초어 코트','EPIC'),
  ('skin_bear_08','skin','bear',700,30,'브루 · 레드 체크 셔츠','RARE'),
  ('skin_bear_09','skin','bear',450,30,'브루 · 차콜 하프집업','COMMON'),
  ('skin_bear_10','skin','bear',850,30,'브루 · 올리브 MA-1','RARE'),
  ('skin_cheetah_01','skin','cheetah',1250,45,'젯 · F1 레이싱','EPIC'),
  ('skin_cheetah_02','skin','cheetah',850,45,'젯 · 올블랙 테크웨어','RARE'),
  ('skin_cheetah_03','skin','cheetah',750,45,'젯 · 라임 러닝 트랙','RARE'),
  ('skin_cheetah_04','skin','cheetah',500,45,'젯 · 카멜 바시티','COMMON'),
  ('skin_cheetah_05','skin','cheetah',1200,45,'젯 · 차콜 크롭 블레이저','EPIC'),
  ('skin_cheetah_06','skin','cheetah',800,45,'젯 · 올리브 유틸리티 베스트','RARE'),
  ('skin_cheetah_07','skin','cheetah',450,45,'젯 · 워시드 데님 셋업','COMMON'),
  ('skin_cheetah_08','skin','cheetah',400,45,'젯 · 크림 테니스 폴로','COMMON'),
  ('skin_cheetah_09','skin','cheetah',2000,45,'젯 · 버건디 레더 바이커','LEGEND'),
  ('skin_cheetah_10','skin','cheetah',1100,45,'젯 · 샌드 린넨 리조트','EPIC'),
  ('skin_owl_01','skin','owl',800,60,'노아 · 아키텍트 룩','RARE'),
  ('skin_owl_02','skin','owl',1200,60,'노아 · 올리브 트위드 헌팅','EPIC'),
  ('skin_owl_03','skin','owl',1900,60,'노아 · 네이비 골드 더블','LEGEND'),
  ('skin_owl_04','skin','owl',2200,60,'노아 · 블랙 레더 롱코트','LEGEND'),
  ('skin_owl_05','skin','owl',750,60,'노아 · 그레이 케이블 프레피','RARE'),
  ('skin_owl_06','skin','owl',500,60,'노아 · 크림 코듀로이 셋업','COMMON'),
  ('skin_owl_07','skin','owl',2100,60,'노아 · 네이비 3피스 수트','LEGEND'),
  ('skin_owl_08','skin','owl',1300,60,'노아 · 카키 피시테일 파카','EPIC'),
  ('skin_owl_09','skin','owl',2000,60,'노아 · 버건디 벨벳 스모킹','LEGEND'),
  ('skin_owl_10','skin','owl',450,60,'노아 · 화이트 린넨 셔츠','COMMON'),
  ('skin_eagle_01','skin','eagle',800,75,'아크 · 클래식 파일럿','RARE'),
  ('skin_eagle_02','skin','eagle',1200,75,'아크 · 네이비 피코트 마린','EPIC'),
  ('skin_eagle_03','skin','eagle',1300,75,'아크 · 블랙 레더 라이더','EPIC'),
  ('skin_eagle_04','skin','eagle',1900,75,'아크 · 딥 네이비 더블 수트','LEGEND'),
  ('skin_eagle_05','skin','eagle',750,75,'아크 · 베이지 트렌치','RARE'),
  ('skin_eagle_06','skin','eagle',500,75,'아크 · 레드 캠퍼스 바시티','COMMON'),
  ('skin_eagle_07','skin','eagle',450,75,'아크 · 차콜 테크 셸','COMMON'),
  ('skin_eagle_08','skin','eagle',850,75,'아크 · 빈티지 데님 초어코트','RARE'),
  ('skin_eagle_09','skin','eagle',400,75,'아크 · 그레이 트레이닝','COMMON'),
  ('skin_eagle_10','skin','eagle',1100,75,'아크 · 카멜 스웨이드','EPIC'),
  ('skin_tiger_01','skin','tiger',1100,88,'타이 · 레트로 코트','EPIC'),
  ('skin_tiger_02','skin','tiger',1250,88,'타이 · 화이트·오렌지 F1','EPIC'),
  ('skin_tiger_03','skin','tiger',2000,88,'타이 · 올블랙 레더 바이커','LEGEND'),
  ('skin_tiger_04','skin','tiger',750,88,'타이 · 네이비 바시티+후드','RARE'),
  ('skin_tiger_05','skin','tiger',800,88,'타이 · 올리브 MA-1','RARE'),
  ('skin_tiger_06','skin','tiger',1150,88,'타이 · 크림·브라운 푸퍼','EPIC'),
  ('skin_tiger_07','skin','tiger',2100,88,'타이 · 차콜 롱 울코트','LEGEND'),
  ('skin_tiger_08','skin','tiger',450,88,'타이 · 인디고 데님 트러커','COMMON'),
  ('skin_tiger_09','skin','tiger',500,88,'타이 · 딥그린 럭비 스웨트','COMMON'),
  ('skin_tiger_10','skin','tiger',1900,88,'타이 · 버건디·골드 블레이저','LEGEND'),
  ('skin_lion_01','skin','lion',850,100,'레오 · 라운지 수트','RARE'),
  ('skin_lion_02','skin','lion',2200,100,'레오 · 카멜 캐시미어 롱코트','LEGEND'),
  ('skin_lion_03','skin','lion',2100,100,'레오 · 올블랙 모던 턱시도','LEGEND'),
  ('skin_lion_04','skin','lion',1300,100,'레오 · 크림 린넨 수트','EPIC'),
  ('skin_lion_05','skin','lion',1250,100,'레오 · 블랙 레더 바이커','EPIC'),
  ('skin_lion_06','skin','lion',750,100,'레오 · 네이비 바시티','RARE'),
  ('skin_lion_07','skin','lion',800,100,'레오 · 올리브 사파리 재킷','RARE'),
  ('skin_lion_08','skin','lion',500,100,'레오 · 차콜 고프코어 셸','COMMON'),
  ('skin_lion_09','skin','lion',1150,100,'레오 · 브라운 스웨이드 보머','EPIC'),
  ('skin_lion_10','skin','lion',1900,100,'레오 · 화이트·골드 트랙셋업','LEGEND'),
  ('bg_navy','bg',null,0,0,'기본 네이비','COMMON'),
  ('bg_sunset_plaza','bg',null,250,0,'노을 광장','COMMON'),
  ('bg_rainy_city','bg',null,300,0,'비 오는 도심','COMMON'),
  ('bg_night_stadium','bg',null,600,0,'야간 스타디움','RARE'),
  ('bg_cyber_seoul','bg',null,700,0,'사이버 서울','RARE'),
  ('bg_han_fireworks','bg',null,750,0,'한강 불꽃 루프탑','RARE'),
  ('bg_ice_temple','bg',null,1200,0,'얼음 신전','EPIC'),
  ('bg_lava_colosseum','bg',null,1300,0,'용암 콜로세움','EPIC'),
  ('bg_vip_gold_lounge','bg',null,2200,0,'골드 VIP 라운지','LEGEND'),
  ('bg_space_station','bg',null,2500,0,'우주 정거장','LEGEND'),
  ('aura_default','aura',null,0,0,'기본','COMMON'),
  ('aura_gold','aura',null,500,0,'플라즈마 골드','RARE'),
  ('aura_emerald','aura',null,800,0,'에메랄드 펄스','EPIC'),
  ('frame_default','frame',null,0,0,'기본','COMMON'),
  ('frame_neon','frame',null,400,0,'네온 시안','RARE'),
  ('frame_gold','frame',null,1200,0,'챔피언 골드','LEGEND'),
  ('particle_none','particle',null,0,0,'없음','COMMON'),
  ('particle_gold','particle',null,450,0,'골드 스파크','RARE'),
  ('particle_ember','particle',null,900,0,'불꽃 엠버','EPIC')
on conflict (id) do update
  set slot = excluded.slot, species = excluded.species, price = excluded.price,
      unlock_level = excluded.unlock_level, name = excluded.name, rarity = excluded.rarity;

-- ---------------------------------------------------------------------------
-- B2-2. 사용자 꾸미기 보유·장착 저장소 (본인 SELECT + RPC 전용 쓰기)
-- ---------------------------------------------------------------------------
create table if not exists public.user_cosmetic_store (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  owned text[] not null default '{}'::text[],
  equipped jsonb not null default '{}'::jsonb,
  equipped_skins jsonb not null default '{}'::jsonb,
  migrated_from_local boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.user_cosmetic_store enable row level security;
revoke all on public.user_cosmetic_store from anon, authenticated;
grant select on public.user_cosmetic_store to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_cosmetic_store' and policyname = 'user_cosmetic_store_read') then
    create policy user_cosmetic_store_read on public.user_cosmetic_store
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- B2-3. 헬퍼: 2027-01-01 이후 분기 최고 레벨 (영구 소장 기준 · reward_inbox_sync 와 동일 공식)
create or replace function private.member_max_level_ever(p_uid uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(max(s.lv), 1)
    from (
      select least(100, 1 + floor(round(
               count(distinct r.report_date) * 100
               + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
               + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
             ) / 175.0)::int) as lv
        from public.daily_performance_reports r
       where r.author_id = p_uid and r.report_date >= date '2027-01-01'
       group by extract(year from r.report_date)::int,
                (floor((extract(month from r.report_date)::int - 1) / 3.0)::int + 1)
    ) s;
$$;

-- B2-4. 헬퍼: 보상함에서 받은 꾸미기 아이템(유료) — 소유 인정 + 사용액 제외
create or replace function private.cosmetic_claimed_items(p_uid uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct r.item_id), array[]::text[])
    from public.reward_inbox r
    join public.cosmetic_items ci on ci.id = r.item_id
   where r.user_id = p_uid and r.status = 'claimed' and r.item_id is not null and ci.price > 0;
$$;

-- B2-5. 헬퍼: 서버 계산 다이아 적립 총액 (클라 calcPersonalDiamondEarnings + 보상함 수령 다이아와 동일 규칙)
create or replace function private.diamond_earned_total(p_uid uuid)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  v_days integer := 0; v_contacts numeric := 0; v_closes numeric := 0;
  v_base integer := 0; v_titles integer := 0;
  v_this_month text := public.point_kst_month();
  v_months text[];
  v_m text; v_tid text; v_scope text; v_rarity text; v_d integer;
  v_max_lv integer := 1; v_season integer := 0;
  v_inbox integer := 0;
begin
  if p_uid is null then return 0; end if;
  select count(distinct r.report_date),
         coalesce(sum(greatest(coalesce(r.contacts, 0), 0)), 0),
         coalesce(sum(greatest(coalesce(r.closes, 0), 0)), 0)
    into v_days, v_contacts, v_closes
    from public.daily_performance_reports r
   where r.author_id = p_uid and r.report_date >= date '2027-01-01';
  v_base := v_days * 50 + floor(v_contacts / 10)::int * 10 + round(v_closes)::int * 5;

  select array_agg(g.m order by g.m) into v_months
    from (
      select to_char(d, 'YYYY-MM') as m
        from generate_series(date '2027-01-01', (v_this_month || '-01')::date, interval '1 month') g(d)
    ) g
   where g.m = v_this_month
      or exists (select 1 from public.daily_performance_reports r
                  where r.author_id = p_uid and to_char(r.report_date, 'YYYY-MM') = g.m);

  if v_months is not null then
    foreach v_m in array v_months loop
      for v_tid in select unnest(coalesce(private.branch_member_titles(p_uid, v_m), array[]::text[])) loop
        select t.scope, t.rarity into v_scope, v_rarity from public.point_title_rewards t where t.title_id = v_tid;
        if not found then continue; end if;
        v_d := case upper(coalesce(v_rarity, 'NORMAL'))
                 when 'LEGEND' then 1000 when 'EPIC' then 500 when 'RARE' then 250 else 100 end;
        if v_scope = 'monthly' then
          v_titles := v_titles + v_d;
        elsif v_m = v_this_month then
          if not exists (select 1 from public.baseline_unlocked_titles b where b.user_id = p_uid and b.title_id = v_tid) then
            v_titles := v_titles + v_d;
          end if;
        end if;
      end loop;
    end loop;
  end if;

  v_max_lv := private.member_max_level_ever(p_uid);
  v_season := floor(least(v_max_lv, 99)::numeric / 5)::int * 100 + case when v_max_lv >= 100 then 1500 else 0 end;

  select coalesce(sum(diamonds), 0) into v_inbox from public.reward_inbox where user_id = p_uid and status = 'claimed';
  return greatest(0, v_base + v_titles + v_season + v_inbox);
end $$;

-- B2-6. 헬퍼: 꾸미기 상태 JSON (보상함 수령 아이템 · 장착 값 합산 정규화)
create or replace function private.cosmetic_state_json(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r public.user_cosmetic_store;
  v_owned text[] := array[]::text[];
  v_equipped jsonb := '{}'::jsonb;
  v_skins jsonb := '{}'::jsonb;
  v_migrated boolean := false;
  v_updated timestamptz;
  v_out text[];
begin
  select * into r from public.user_cosmetic_store where user_id = p_uid;
  if found then
    v_owned := coalesce(r.owned, array[]::text[]);
    v_equipped := coalesce(r.equipped, '{}'::jsonb);
    v_skins := coalesce(r.equipped_skins, '{}'::jsonb);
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
                            'migrated', v_migrated, 'updatedAt', v_updated);
end $$;

-- ---------------------------------------------------------------------------
-- B2-7. RPC: 내 꾸미기 조회 / 최초 1회 localStorage 이관
-- ---------------------------------------------------------------------------
create or replace function public.get_my_cosmetics()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 꾸미기 정보를 볼 수 있습니다.';
  end if;
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true,
    'has_row', exists(select 1 from public.user_cosmetic_store where user_id = v_uid));
end $$;
revoke all on function public.get_my_cosmetics() from public, anon;
grant execute on function public.get_my_cosmetics() to authenticated;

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
   where e.key in ('bg', 'aura', 'frame', 'particle', 'skin');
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
-- B2-8. RPC: 구매 (서버 가격·해금 레벨·잔액 검증 + 원자적 소유·장착 저장)
--   · 일반 팀원: 서버가 계산한 다이아 적립(private.diamond_earned_total) − 사용액 기준으로 검증
--   · 관리자: 테스트 전체 해금 + 클라이언트 적립 힌트 허용(기존 테스트 경험 유지)
--   · 오류 코드: PT402 잔액 부족 · PT403 해금 레벨/미보유 · PT404 없는 아이템 · PT409 중복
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
-- B2-9. RPC: 장착·해제 (p_toggle=true 이면 장착 중인 유료 아이템을 기본으로 되돌림)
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
-- B4. private.kr_auto_eval — end_date 클램프 제거 (Q2 이후 3월 값 고정 방지)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.kr_auto_eval(p_kr_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
v_pstart date; v_pend date;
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
-- #4-1. 월간 칭호 획득 이력 (향후 x2·x3·x6 연속 배지 기반)
--   period_key: 월간 'YYYY-MM' · 평생 'lifetime' · UNIQUE (user_id, title_id, period_key)
-- ---------------------------------------------------------------------------
create table if not exists public.title_earn_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null,
  period_key text not null check (period_key = 'lifetime' or period_key ~ '^[0-9]{4}-[0-9]{2}$'),
  is_repeat boolean not null default false,
  points_awarded integer not null default 0,
  earned_at timestamptz not null default now(),
  unique (user_id, title_id, period_key)
);
create index if not exists title_earn_history_user_title_idx on public.title_earn_history (user_id, title_id, period_key);
alter table public.title_earn_history enable row level security;
revoke all on public.title_earn_history from anon, authenticated;
grant select on public.title_earn_history to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'title_earn_history' and policyname = 'title_earn_history_read') then
    create policy title_earn_history_read on public.title_earn_history
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- #4-2. 기존 보상함(title) 행 → 이력 백필 (멱등)
insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)
select s.user_id, s.title_id, s.period_key, false,
       coalesce(nullif(s.cp, '')::int, nullif(s.sp, '')::int, s.points, 0),
       s.ts
  from (
    select r.user_id,
           coalesce(nullif(btrim(r.meta->>'title_id'), ''),
                    case when r.event_key ~ '^title:life:' then substring(r.event_key from '^title:life:(.+)$')
                         when r.event_key ~ '^title:[0-9]{4}-[0-9]{2}:' then substring(r.event_key from '^title:[0-9]{4}-[0-9]{2}:(.+)$')
                         else split_part(r.event_key, ':', 3) end) as title_id,
           case when r.event_key ~ '^title:life:' then 'lifetime'
                when r.event_key ~ '^title:[0-9]{4}-[0-9]{2}:' then substring(r.event_key from '^title:([0-9]{4}-[0-9]{2}):')
                when coalesce(r.meta->>'month', '') ~ '^[0-9]{4}-[0-9]{2}$' then r.meta->>'month'
                else 'lifetime' end as period_key,
           r.meta->>'claimed_points' as cp,
           r.meta->>'server_points' as sp,
           r.points,
           coalesce(r.claimed_at, r.created_at) as ts
      from public.reward_inbox r
     where r.category = 'title'
       and (r.event_key like 'title:life:%' or r.event_key ~ '^title:[0-9]{4}-[0-9]{2}:')
  ) s
 where coalesce(s.title_id, '') <> ''
   and (s.period_key = 'lifetime' or s.period_key ~ '^[0-9]{4}-[0-9]{2}$')
on conflict (user_id, title_id, period_key) do nothing;
update public.title_earn_history h
   set is_repeat = true
 where h.period_key <> 'lifetime'
   and exists (select 1 from public.title_earn_history p
                where p.user_id = h.user_id and p.title_id = h.title_id
                  and p.period_key <> 'lifetime' and p.period_key < h.period_key);

-- #4-3. 반복 월간 칭호 재도전 보너스 — 기본값의 25%, 최소 250P, 기본값 상한 (JS pointTitleAwardAmount 와 동일)
create or replace function public.point_title_repeat_amount(p_base integer)
returns integer language sql immutable set search_path = public as $$
  select least(greatest(coalesce(p_base, 0), 0),
               greatest(250, round(coalesce(p_base, 0) * 0.25)::int))
$$;
revoke all on function public.point_title_repeat_amount(integer) from public, anon;
grant execute on function public.point_title_repeat_amount(integer) to authenticated;

-- #4-4. 사용자·기간별 칭호 지급액 — 이력에 더 이른 달이 있으면 반복(25%), 없으면 처음(100%)
create or replace function public.point_title_amount_for(p_title_id text, p_user_id uuid, p_period_key text default 'lifetime')
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  v_base integer;
  v_pk text := coalesce(nullif(btrim(coalesce(p_period_key, '')), ''), 'lifetime');
  v_prior boolean := false;
begin
  v_base := public.point_title_amount(p_title_id);
  if v_pk = 'lifetime' or p_user_id is null then
    return v_base;
  end if;
  select exists (
    select 1 from public.title_earn_history h
     where h.user_id = p_user_id and h.title_id = p_title_id
       and h.period_key <> 'lifetime' and h.period_key < v_pk
  ) into v_prior;
  if v_prior then
    return public.point_title_repeat_amount(v_base);
  end if;
  return v_base;
end $$;
revoke all on function public.point_title_amount_for(text, uuid, text) from public, anon;
grant execute on function public.point_title_amount_for(text, uuid, text) to authenticated;

-- #4-5. 내 칭호 획득 이력 조회 (향후 연속 배지 UI 기반 · title 별 횟수/반복 횟수 포함)
create or replace function public.get_my_title_earn_history()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_items jsonb := '[]'::jsonb;
  v_totals jsonb := '{}'::jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 칭호 이력을 볼 수 있습니다.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('title_id', h.title_id, 'period_key', h.period_key,
           'is_repeat', h.is_repeat, 'points_awarded', h.points_awarded, 'earned_at', h.earned_at)
           order by h.earned_at desc), '[]'::jsonb) into v_items
    from public.title_earn_history h where h.user_id = v_uid;
  select coalesce(jsonb_object_agg(t.title_id, jsonb_build_object('count', t.n, 'repeat_count', t.rep, 'last_period', t.last_pk)), '{}'::jsonb) into v_totals
    from (
      select title_id, count(*)::int as n, count(*) filter (where is_repeat)::int as rep,
             max(period_key) as last_pk
        from public.title_earn_history where user_id = v_uid group by title_id
    ) t;
  return jsonb_build_object('ok', true, 'items', v_items, 'totals', v_totals);
end $$;
revoke all on function public.get_my_title_earn_history() from public, anon;
grant execute on function public.get_my_title_earn_history() to authenticated;

-- #4-6. reward_inbox_sync · claim_title_point — 반복 25% 재계산 + title_earn_history 기록 연동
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
    v_cur_lv := least(100, 1 + floor(v_cur_xp / 175.0)::int);

    -- 2027-01-01 이후 분기별 최고 레벨(영구 소장 캐릭터 해금 기준)
    select coalesce(max(s.lv), 1)
      into v_max_lv
      from (
        select least(100, 1 + floor(round(
                 count(distinct r.report_date) * 100
                 + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
                 + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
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
  v_verify_month text;
  v_period_key text;
  v_is_repeat boolean := false;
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
    -- v52: 순위형 월간 칭호(ace · field_king)는 월 마감 전 · 지점 보고일 10일 미만이면 청구 금지
    if private.v52_rank_title_locked(p_title_id, v_month) then
      raise exception '순위형 월간 칭호는 아직 집계 중이에요. 지점 보고일이 10일 이상 쌓이면 받을 수 있어요.' using errcode = 'PT400';
    end if;
    v_key := 'title:' || v_month || ':' || p_title_id;
  else
    if exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = p_title_id) then
      raise exception '2026-12-31 시점 이미 보유한 평생 칭호는 포인트 대상이 아닙니다.';
    end if;
    v_month := null;
    v_key := 'title:life:' || p_title_id;
  end if;

  -- [v41 P0 #01] 달성 검증: 서버가 DB 데이터로 실제 해금 여부를 계산한다 (일반 팀원은 관리자 우회 불가)
  if not public.is_admin() then
    v_verify_month := case when v_title.scope = 'monthly' then v_month else public.point_kst_month() end;
    if not (p_title_id = any(coalesce(private.branch_member_titles(v_uid, v_verify_month), array[]::text[]))) then
      raise exception '아직 달성하지 않은 칭호입니다: %', v_title.name using errcode = 'PT403';
    end if;
  end if;

  -- v53 #4: 월간 칭호 반복 달은 재도전 보너스로 재계산 (JS pointTitleAwardAmount 와 동일 규칙)
  v_period_key := case when v_title.scope = 'monthly' then v_month else 'lifetime' end;
  v_is_repeat := (v_period_key <> 'lifetime' and exists (
    select 1 from public.title_earn_history h
     where h.user_id = v_uid and h.title_id = p_title_id
       and h.period_key <> 'lifetime' and h.period_key < v_period_key));
  v_delta := public.point_title_amount_for(p_title_id, v_uid, v_period_key);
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

  -- v53 #4: 획득 이력 기록 (향후 x2·x3·x6 연속 배지 기반 · 최초 100% / 반복 25% 재계산 근거)
  insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)
  values (v_uid, p_title_id, v_period_key, v_is_repeat, v_delta, now())
  on conflict (user_id, title_id, period_key) do update
    set points_awarded = excluded.points_awarded, is_repeat = excluded.is_repeat;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'title', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id, 'repeat', v_is_repeat);
end $$;

-- ---------------------------------------------------------------------------
-- #6-1. 주말 [오늘 나가요] 자율 보너스 opt-in 테이블 (본인 SELECT + RPC 전용 쓰기)
-- ---------------------------------------------------------------------------
create table if not exists public.weekend_mission_optin (
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_date date not null,
  opted_in_at timestamptz not null default now(),
  primary key (user_id, mission_date)
);
alter table public.weekend_mission_optin enable row level security;
revoke all on public.weekend_mission_optin from anon, authenticated;
grant select on public.weekend_mission_optin to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'weekend_mission_optin' and policyname = 'weekend_mission_optin_read') then
    create policy weekend_mission_optin_read on public.weekend_mission_optin
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- #6-2. 주말 보너스 오픈 RPC — 오늘(주말)만, 멱등. 보너스 3종 보드를 바로 돌려준다.
create or replace function public.opt_in_weekend_mission(p_date date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_date date := coalesce(p_date, v_today);
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 주말 보너스 미션을 열 수 있습니다.';
  end if;
  if v_date < date '2027-01-04' then
    raise exception '주말 보너스 미션은 1월 4일 이후 주말부터 열려요.' using errcode = 'PT400';
  end if;
  if v_date <> v_today then
    raise exception '주말 보너스 미션은 오늘 날짜만 열 수 있어요.' using errcode = 'PT400';
  end if;
  if extract(dow from v_date) not in (0, 6) then
    raise exception '주말에만 열 수 있는 보너스 미션이에요.' using errcode = 'PT400';
  end if;
  insert into public.weekend_mission_optin (user_id, mission_date)
  values (v_uid, v_date)
  on conflict (user_id, mission_date) do nothing;
  return private.v46_daily_board(v_uid, v_date, true);
end $$;
revoke all on function public.opt_in_weekend_mission(date) from public, anon;
grant execute on function public.opt_in_weekend_mission(date) to authenticated;

-- #6-3. 주말 분기 — ensure · board · compute (v52 rest_day 기본 유지 + opt_in 보너스 3종)
create or replace function private.ensure_daily_missions(p_user_id uuid, p_date date)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_n integer := 0;
begin
  if p_user_id is null or p_date is null or p_date < date '2027-01-04' then
    return 0;
  end if;
  -- v52: 토·일(KST)은 일간 미션 스냅샷을 만들지 않는다. v53: [오늘 나가요] opt_in 한 주말만 예외.
  if extract(dow from p_date) in (0, 6) then
    if not exists (select 1 from public.weekend_mission_optin o where o.user_id = p_user_id and o.mission_date = p_date) then
      return 0;
    end if;
  end if;
  insert into public.daily_mission_assignments as a
    (user_id, mission_date, slot, mission_key, title, metric, target_value, reward_points, reward_diamonds, baseline_value, reason, meta)
  select p_user_id, p_date, c.slot, c.mission_key, c.title, c.metric, c.target_value, c.reward_points, c.reward_diamonds, c.baseline_value, c.reason, c.meta
    from private.compute_daily_missions(p_user_id, p_date) c
  on conflict (user_id, mission_date, slot) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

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
  v_is_weekend boolean := false;
  v_all_clear boolean := false;
begin
  if p_uid is null or p_date is null or p_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant,
      'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;

  -- v52: 토·일(KST)은 기본 휴식(rest_day) — v53 #6: [오늘 나가요] opt_in 한 날만 주말 보너스 3종을 연다
  v_is_weekend := extract(dow from p_date) in (0, 6);
  if v_is_weekend and not exists (
    select 1 from public.weekend_mission_optin o where o.user_id = p_uid and o.mission_date = p_date
  ) then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant, 'rest_day', true,
      'weekend_optin', false, 'weekend_bonus', false,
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

  -- #11/#12 (v47): 기준선과 같은 '최신 14근무일(14행)' 수 — 1/1~1/3 휴일 0건 일지 제외
  select count(*) into v_win_days
    from (
      select r.report_date
        from public.daily_performance_reports r
       where r.author_id = p_uid
         and r.report_date < p_date
         and coalesce(r.development_amount, 0) < 100
         and not (
           r.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(r.sales, 0) = 0
           and coalesce(r.contacts, 0) = 0
         )
       order by r.report_date desc
       limit 14
    ) w;

  for v_rec in select * from private.v46_daily_rows(p_uid, p_date, p_grant) t loop
    if v_rec.slot = 4 then
      v_progress := v_done_before;
      v_achieved := (v_done_before >= v_rec.target_value);
      if v_achieved then v_all_clear := true; end if;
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
      if v_rec.slot = 1 and v_rec.mission_key like 'daily_m:%' and exists (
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
          left((case when v_rec.mission_key like 'weekend_m:%' then '주말 보너스 · ' else '일간 미션 · ' end) || v_rec.title, 120),
          left(v_rec.reason, 240),
          coalesce(nullif(v_rec.meta->>'icon', ''), 'sparkle'),
          v_rec.reward_points, v_rec.reward_diamonds,
          jsonb_build_object('source', (case when v_rec.mission_key like 'weekend_m:%' then 'weekend_mission' else 'daily_mission' end),
                             'mission_date', to_char(p_date, 'YYYY-MM-DD'),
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
    'ok', true, 'active', true, 'preview', not p_grant, 'rest_day', false,
    'weekend_optin', v_is_weekend, 'weekend_bonus', v_is_weekend,
    'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
    'name', v_name, 'new_hire', v_newhire,
    'window', jsonb_build_object('from', to_char(v_win_from, 'YYYY-MM-DD'), 'to', to_char(v_win_to, 'YYYY-MM-DD'), 'days', v_win_days),
    'granted', v_granted, 'all_clear_done', v_all_clear,
    'assignments', v_items);
end $$;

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
  v_rows integer := 0;
  v_avg_h numeric := 0;
  v_avg_c numeric := 0;
  v_avg_s numeric := 0;
  v_avg_dev numeric := 0;
  v_last_date date;
  v_last_sales numeric := 0;
  v_new boolean := false;
  v_target numeric := 0;
  v_win_label text := '첫 기록 기준 ';
  v_key_prefix text := 'daily_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':';
begin
  -- v53 #6: 주말 [오늘 나가요] 보너스 3종 (v46_daily_board · ensure_daily_missions 가 opt_in 확인 후 발급)
  if extract(dow from p_date) in (0, 6) then
    slot := 1;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':1';
    title := '주말 출석';
    metric := 'report_exists';
    target_value := 1;
    reward_points := 150;
    reward_diamonds := 0;
    baseline_value := null;
    reason := '주말에 일지를 1건 등록하면 자동 달성 (+150P)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'check');
    return next;
    slot := 2;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':2';
    title := '오늘 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    reward_points := 300;
    reward_diamonds := 0;
    baseline_value := null;
    reason := '주말에 세일즈 1건 이상 기록하면 자동 달성 (+300P)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'target');
    return next;
    slot := 4;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':4';
    title := '주말 올클리어 보너스';
    metric := 'all_clear';
    target_value := 2;
    reward_points := 0;
    reward_diamonds := 10;
    baseline_value := null;
    reason := '주말 보너스 미션 2개를 모두 달성하면 자동 적립 (+10 다이아)';
    meta := jsonb_build_object('role', 'weekend_bonus', 'source', 'weekend_mission', 'icon', 'sparkle');
    return next;
    return;
  end if;

  -- #11: 캘린더 창이 아니라 실제 기록 행 중 최신 14행(최대 14근무일)의 평균.
  --      · development_amount >= 100 이상치 행 제외
  -- #12: 2027-01-01~01-03 휴일의 0건 일지(세일즈 0 & 컨택 0)는 근무일 기록이 아니므로 제외.
  select count(*),
         coalesce(avg(r.field_hours), 0),
         coalesce(avg(r.contacts), 0),
         coalesce(avg(r.sales), 0),
         coalesce(avg(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_rows, v_avg_h, v_avg_c, v_avg_s, v_avg_dev
    from (
      select x.field_hours, x.contacts, x.sales, x.development_amount
        from public.daily_performance_reports x
       where x.author_id = p_user_id
         and x.report_date < p_date
         and coalesce(x.development_amount, 0) < 100
         and not (
           x.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(x.sales, 0) = 0
           and coalesce(x.contacts, 0) = 0
         )
       order by x.report_date desc
       limit 14
    ) r;

  if v_rows > 0 then
    v_win_label := '최근 ' || v_rows || '근무일 평균 ';
  end if;

  -- 직전 근무일(마지막 기록일) — #12 휴일 0건 일지는 건너뛴다.
  select max(r.report_date) into v_last_date
    from public.daily_performance_reports r
   where r.author_id = p_user_id
     and r.report_date < p_date
     and coalesce(r.development_amount, 0) < 100
     and not (
       r.report_date between date '2027-01-01' and date '2027-01-03'
       and coalesce(r.sales, 0) = 0
       and coalesce(r.contacts, 0) = 0
     );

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
  meta := jsonb_build_object('role', 'habit', 'icon', 'check', 'window_days', v_rows, 'window_mode', 'last14_workdays');
  return next;

  -- 슬롯 2 (결손 · 기본기) — 필드 시간(<6.0h) 또는 컨택 +5% (+150P)
  slot := 2;
  reward_points := 150;
  reward_diamonds := 0;
  if v_avg_h < 6.0 then
    -- v52: '필드 시간 +5%' 목표 계단 폭주 방지
    --   · 최근 평균이 이미 4.0h 이상이면 지금 페이스 유지(평균을 0.5h 단위 내림, 최소 4.0h)
    --   · 4.0h 미만이면 +5% 성장 목표에 상한 4.0h → 매일 4.0h를 내면 4.0h에서 안정적으로 달성
    if v_avg_h >= 4.0 then
      v_target := least(7.5, greatest(4.0, floor(v_avg_h * 2) / 2));
      mission_key := v_key_prefix || '2';
      title := '필드 시간 유지';
      metric := 'field_hours';
      target_value := v_target;
      baseline_value := round(v_avg_h, 2);
      reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                || trim(to_char(v_target, 'FM999990.0')) || 'h (지금 페이스 유지 · 최대 7.5h)';
      meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 7.5,
                                 'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                 'mode', 'hold', 'ceiling', 4.0);
    else
      v_target := least(4.0, greatest(0.2, round(v_avg_h * 1.05, 1), round(v_avg_h + 0.2, 1)));
      mission_key := v_key_prefix || '2';
      title := '필드 시간 +5%';
      metric := 'field_hours';
      target_value := v_target;
      baseline_value := round(v_avg_h, 2);
      reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                || trim(to_char(v_target, 'FM999990.0')) || 'h (+5% · 최대 4.0h)';
      meta := jsonb_build_object('role', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 4.0,
                                 'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                 'mode', 'grow', 'ceiling', 4.0);
    end if;
  else
    v_target := least(50, greatest(1, ceil(v_avg_c * 1.05)));
    mission_key := v_key_prefix || '2';
    title := '컨택 +5%';
    metric := 'contacts';
    target_value := v_target;
    baseline_value := round(v_avg_c, 2);
    reason := v_win_label || trim(to_char(round(v_avg_c, 1), 'FM999990.0')) || '명 → 오늘 '
              || trim(to_char(v_target, 'FM9999990')) || '명 (+5% · 상한 50명)';
    meta := jsonb_build_object('role', 'foundation', 'branch', 'contacts', 'icon', 'bolt', 'cap', 50,
                               'avg', round(v_avg_c, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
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
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    elsif v_last_date is null or v_avg_s < 1 then
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 기록 (탈제로)';
      reason := '신입 · 오늘 1건 이상 기록하면 자동 달성';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    else
      mission_key := v_key_prefix || '3';
      title := '오늘 1건+ 유지';
      reason := '신입 · 평균 ' || trim(to_char(round(v_avg_s, 1), 'FM999990.0')) || '건 페이스 → 오늘 1건+ 유지';
      meta := jsonb_build_object('role', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', false,
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    end if;
  elsif v_last_date is not null and v_last_sales = 0 then
    mission_key := v_key_prefix || '3';
    title := '탈제로 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    baseline_value := round(v_avg_s, 2);
    reason := '직전 근무일 0건 → 오늘 1건 이상 (탈제로)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'zero_rebound', 'icon', 'target',
                               'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
  else
    v_target := greatest(0.5, round(v_avg_dev * 1.05, 1));
    mission_key := v_key_prefix || '3';
    title := '개발액 +5%';
    metric := 'development_amount';
    target_value := v_target;
    baseline_value := round(v_avg_dev, 2);
    reason := v_win_label || (case when v_avg_dev < 1 then trim(to_char(round(v_avg_dev, 2), 'FM999990.00'))
                                    else trim(to_char(round(v_avg_dev, 1), 'FM999990.0')) end) || '만 → 오늘 '
              || trim(to_char(v_target, 'FM999990.0')) || '만 (+5%)';
    meta := jsonb_build_object('role', 'growth', 'branch', 'dev_plus5', 'icon', 'target',
                               'avg', round(v_avg_dev, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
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
-- 실행 권한 재확인 (authenticated 만 · private 은 외부 노출 차단)
-- ---------------------------------------------------------------------------
revoke all on function public.get_reward_inbox_summary() from public, anon;
grant execute on function public.get_reward_inbox_summary() to authenticated;
revoke all on function public.get_my_cosmetics() from public, anon;
grant execute on function public.get_my_cosmetics() to authenticated;
revoke all on function public.migrate_cosmetics(text[], jsonb, jsonb) from public, anon;
grant execute on function public.migrate_cosmetics(text[], jsonb, jsonb) to authenticated;
revoke all on function public.buy_cosmetic_item(text, integer) from public, anon;
grant execute on function public.buy_cosmetic_item(text, integer) to authenticated;
revoke all on function public.equip_cosmetic_item(text, boolean) from public, anon;
grant execute on function public.equip_cosmetic_item(text, boolean) to authenticated;
revoke all on function public.claim_reward_inbox(uuid[]) from public, anon;
grant execute on function public.claim_reward_inbox(uuid[]) to authenticated;
revoke all on function public.reward_inbox_sync(jsonb) from public, anon;
grant execute on function public.reward_inbox_sync(jsonb) to authenticated;
revoke all on function public.claim_title_point(text, text) from public, anon;
grant execute on function public.claim_title_point(text, text) to authenticated;
revoke all on function public.opt_in_weekend_mission(date) from public, anon;
grant execute on function public.opt_in_weekend_mission(date) to authenticated;
revoke all on function private.member_max_level_ever(uuid) from public, anon, authenticated;
revoke all on function private.cosmetic_claimed_items(uuid) from public, anon, authenticated;
revoke all on function private.diamond_earned_total(uuid) from public, anon, authenticated;
revoke all on function private.cosmetic_state_json(uuid) from public, anon, authenticated;
revoke all on function private.v46_daily_board(uuid, date, boolean) from public, anon, authenticated;
revoke all on function private.ensure_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.kr_auto_eval(uuid) from public, anon, authenticated;

-- 끝. 적용 후 확인:
--   public.get_reward_inbox_summary() → pending/claimed 합계·건수 · tutorial · daily_paid_dates · claimed_item_ids
--   public.get_my_cosmetics() · buy_cosmetic_item(...) · equip_cosmetic_item(...)
--   public.title_earn_history UNIQUE(user_id, title_id, period_key) · point_title_amount_for(...)
--   public.opt_in_weekend_mission(null) → 주말 보너스 3종(150P · 300P · 10다이아)
-- ============================================================================
