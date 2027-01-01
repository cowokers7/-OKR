-- ============================================================================
-- v62 무료 기본 배경 맞교환 — bg_default(소프트 그레이 스튜디오) ↔ bg_studio_royal(모던 로열 스튜디오 · COMMON 300💎)
--   1. bg_default: 이름 '소프트 그레이 스튜디오' · price 0 · rarity COMMON · active (이미지 public/bg/bg_default.webp = 호리존 사진)
--   2. 기존 bg_studio_gray → bg_studio_royal 로 id 승계 + 이름 '모던 로열 스튜디오' · price 300 · rarity COMMON · active
--      (이미지 public/bg/bg_studio_royal.webp = 기존 bg_default 사진 · 버리는 사진 0 · 활성 배경 9종 그대로)
--   3. user_cosmetic_store 승계(멱등): owned 의 bg_studio_gray → bg_studio_royal · equipped.bg 가 bg_studio_gray 면 bg_studio_royal
--      → 기존 보유자는 그대로 유료 배경 1종 보유 · 사용 다이아 합계 변동 0 · 보유자 크래시 0
--   · 행 삭제 0 · 개인 재화/실적 데이터 변경 없음 · 멱등(2회 연속 적용 안전)
-- 선행: 202701020001_v60_modern_weather_store.sql
-- ============================================================================

-- 1) 무료 기본 = 소프트 그레이 스튜디오 (가격 0 유지)
update public.cosmetic_items
   set name = '소프트 그레이 스튜디오', price = 0, rarity = 'COMMON', active = true
 where id = 'bg_default';

-- 2) 기존 bg_studio_gray id → bg_studio_royal 승계 (이미 승계된 뒤 재실행이면 이름·가격만 맞춘다)
update public.cosmetic_items
   set id = 'bg_studio_royal', name = '모던 로열 스튜디오', price = 300, rarity = 'COMMON', active = true
 where id = 'bg_studio_gray'
   and not exists (select 1 from public.cosmetic_items ci where ci.id = 'bg_studio_royal');

update public.cosmetic_items
   set name = '모던 로열 스튜디오', price = 300, rarity = 'COMMON', active = true
 where id = 'bg_studio_royal';

-- 3) 보유·장착 승계 (조건부 · 멱등)
update public.user_cosmetic_store s
   set owned = (
         select coalesce(array_agg(distinct v), array[]::text[])
           from unnest(array_replace(s.owned, 'bg_studio_gray', 'bg_studio_royal')) v
       ),
       equipped = case
         when s.equipped->>'bg' = 'bg_studio_gray'
           then jsonb_set(s.equipped, '{bg}', '"bg_studio_royal"'::jsonb)
         else s.equipped end,
       updated_at = now()
 where 'bg_studio_gray' = any(s.owned)
    or s.equipped->>'bg' = 'bg_studio_gray';
