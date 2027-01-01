// 💎 다이아 2재화 (캐릭터 꾸미기 전용 재화) — DB 무변경 · localStorage 영속 어댑터
// 업무일지·칭호 실데이터에서 자동 산출하고, 꾸미기 아이템 구매/장착만 로컬에 저장한다.
// 나중에 DB 동기화가 필요하면 load/save 어댑터만 교체하면 되도록 상태를 한 곳에 모은다.
//
// v16 (2026-12-31):
// - 2D 겹침 스티커 배지 슬롯 완전 삭제 — 기존 localStorage 값은 알 수 없는 슬롯으로 안전하게 무시
// - 100벌 트렌디 3D 스킨(slot 'skin') 추가 — 동물별 장착 스킨 기억(equippedSkinsBySpecies)
// - 스킨 해금: 동물 캐릭터 unlockLevel 기준 — 구매·장착 시 maxLevelEver로 검증 (v40: 관리자 테스트 계정은 호출부 main.jsx에서 100을 넘겨 전체 해금)

import { SKINS, SKIN_SPECIES_MAP, isSkinUnlocked, skinById } from './skins';

export type DiamondSlot = 'skin' | 'bg' | 'aura' | 'tap_fx' | 'companion';
export type DiamondRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGEND';

export interface DiamondItem {
  id: string;
  slot: DiamondSlot;
  name: string;
  price: number;
  desc: string;
  /** 등급 — 스킨샵 카드 · 배지 색상 구분 (COMMON/RARE/EPIC/LEGEND) */
  rarity: DiamondRarity;
  /** 아이템 이미지 경로 (배경 아트 · 스킨 컷아웃) */
  image?: string;
  /** 썸네일 경로 (스킨 360×480) */
  thumb?: string;
  /** 구 버전 평면 이모지 (참고용) */
  icon?: string;
  /** 스킨 전용 메타 */
  species?: string;
  speciesName?: string;
  number?: number;
  /** 해금 필요 레벨 (스킨 = 해당 동물 unlockLevel) */
  unlockLevel?: number;
  /** v58: 슬롯 안에서 시각 아트를 구분하는 키 (CSS 클래스 · 팔레트 조회용) */
  art?: string;
  /** v20: 360° 24프레임 스프라이트 시트 보유 여부 — 스토어 카드·확인창 360° 배지 */
  hasSheet360?: boolean;
  /** v20: 360° 스프라이트 시트 경로 (미변환 스킨은 null) */
  sheetUrl?: string | null;
}

export const DIAMOND_RARITY_ORDER: DiamondRarity[] = ['COMMON', 'RARE', 'EPIC', 'LEGEND'];
export const DIAMOND_RARITY_LABEL: Record<DiamondRarity, string> = {
  COMMON: 'COMMON', RARE: 'RARE', EPIC: 'EPIC', LEGEND: 'LEGEND',
};

export const DIAMOND_STORAGE_KEY = 'champions-diamond-store-v1';
/** 다이아 적립 기준일 (KST) — 2027-01-01 이전 기록·기존 칭호 소급 0💎 */
export const DIAMOND_EPOCH = '2027-01-01';
/** 시즌 레벨 다이아 보상 규칙 */
export const SEASON_DIAMOND_RULES = {
  levelStep: 5, // 5레벨 달성마다
  perStep: 100, // +100💎
  maxLevel: 100, // Lv.100 MAX
  maxBonus: 1500, // +1,500💎
} as const;

export const DIAMOND_SLOT_LABEL: Record<DiamondSlot, string> = {
  skin: '스킨',
  bg: '배경',
  aura: '오라',
  tap_fx: '탭이펙트',
  companion: '동반자',
};

/** 꾸미기 슬롯 순서 (스킨은 종별 1벌씩 — equippedSkinsBySpecies 로 관리) · v58: 탭이펙트·동반자 추가, 파티클은 오라로 편입 */
export const DIAMOND_SLOT_ORDER: DiamondSlot[] = ['bg', 'aura', 'companion', 'tap_fx'];

/** 스토어 다이아 탭 — 스킨 · 배경 · 오라 · 동반자 · 탭이펙트 (5탭 · v58) */
export const DIAMOND_STORE_TABS: Array<{ slot: 'skin' | 'bg' | 'aura' | 'companion' | 'tap_fx'; label: string }> = [
  { slot: 'skin', label: '스킨' },
  { slot: 'bg', label: '배경' },
  { slot: 'aura', label: '오라' },
  { slot: 'companion', label: '동반자' },
  { slot: 'tap_fx', label: '탭이펙트' },
];

/** 카탈로그 70종 — 배경 10 · 오라 20 · 동반자 20 · 탭이펙트 20 (v58 · 각 20종 슬롯은 COMMON 6 · RARE 6 · EPIC 5 · LEGEND 3) */
export const DIAMOND_ITEMS: DiamondItem[] = [
  // ===== 배경 아레나 10종 (기본 네이비 무료 + 3D 아레나 9종) =====
  { id: 'bg_navy', slot: 'bg', name: '기본 네이비', price: 0, rarity: 'COMMON', desc: '챔피언 아카데미 기본 네이비 아레나' },
  { id: 'bg_sunset_plaza', slot: 'bg', name: '노을 광장', price: 250, rarity: 'COMMON', desc: '노을빛으로 물든 광장 아레나', image: '/cosmetics/bg_sunset_plaza.webp' },
  { id: 'bg_rainy_city', slot: 'bg', name: '비 오는 도심', price: 300, rarity: 'COMMON', desc: '네온이 젖어드는 빗속 도심 스테이지', image: '/cosmetics/bg_rainy_city.webp' },
  { id: 'bg_night_stadium', slot: 'bg', name: '야간 스타디움', price: 600, rarity: 'RARE', desc: '조명이 쏟아지는 야간 챔피언 스타디움', image: '/cosmetics/bg_night_stadium.webp' },
  { id: 'bg_cyber_seoul', slot: 'bg', name: '사이버 서울', price: 700, rarity: 'RARE', desc: '네온이 번지는 사이버 서울 루프탑', image: '/cosmetics/bg_cyber_seoul.webp' },
  { id: 'bg_han_fireworks', slot: 'bg', name: '한강 불꽃 루프탑', price: 750, rarity: 'RARE', desc: '한강 위로 불꽃이 터지는 루프탑 아레나', image: '/cosmetics/bg_han_fireworks.webp' },
  { id: 'bg_ice_temple', slot: 'bg', name: '얼음 신전', price: 1200, rarity: 'EPIC', desc: '빙결의 기둥이 빛나는 크리스털 신전', image: '/cosmetics/bg_ice_temple.webp' },
  { id: 'bg_lava_colosseum', slot: 'bg', name: '용암 콜로세움', price: 1300, rarity: 'EPIC', desc: '용암이 흐르는 흑요석 콜로세움', image: '/cosmetics/bg_lava_colosseum.webp' },
  { id: 'bg_vip_gold_lounge', slot: 'bg', name: '골드 VIP 라운지', price: 2200, rarity: 'LEGEND', desc: '트로피가 반짝이는 황금 VIP 라운지', image: '/cosmetics/bg_vip_gold_lounge.webp' },
  { id: 'bg_space_station', slot: 'bg', name: '우주 정거장', price: 2500, rarity: 'LEGEND', desc: '지구와 성운이 펼쳐진 우주 정거장 전망대', image: '/cosmetics/bg_space_station.webp' },
  // ===== 발밑 오라 20종 (v58: 기존 오라 3종 + 파티클 골드·엠버 편입 2종 + 신규 15종) =====
  // COMMON 6 (aura_default 무료 + 5)
  { id: 'aura_default', slot: 'aura', art: 'default', name: '기본', price: 0, rarity: 'COMMON', desc: '기본 발밑 조명' },
  { id: 'aura_mint', slot: 'aura', art: 'mint', name: '민트 링', price: 150, rarity: 'COMMON', desc: '민트빛 링 하나가 잔잔히 숨 쉬어요' },
  { id: 'aura_peach', slot: 'aura', art: 'peach', name: '피치 글로우', price: 150, rarity: 'COMMON', desc: '복숭아빛 온기가 발밑에 번져요' },
  { id: 'aura_azure', slot: 'aura', art: 'azure', name: '스카이 서클', price: 200, rarity: 'COMMON', desc: '하늘빛 원형 조명이 발밑을 감싸요' },
  { id: 'aura_sunbeam', slot: 'aura', art: 'sunbeam', name: '선샤인 링', price: 200, rarity: 'COMMON', desc: '햇살빛 링이 부드럽게 번져요' },
  { id: 'aura_violet', slot: 'aura', art: 'violet', name: '바이올렛 헤일로', price: 250, rarity: 'COMMON', desc: '보랏빛 헤일로가 은은하게 떠올라요' },
  // RARE 6 (기존 플라즈마 골드 · 골드 스파크 + 4)
  { id: 'particle_gold', slot: 'aura', art: 'particle_gold', name: '골드 스파크', price: 450, rarity: 'RARE', desc: '황금빛 링과 금가루가 함께 일렁여요' },
  { id: 'aura_rose', slot: 'aura', art: 'rose', name: '로즈 펄스', price: 400, rarity: 'RARE', desc: '장미빛 두 겹 링이 맥동해요' },
  { id: 'aura_gold', slot: 'aura', art: 'gold', name: '플라즈마 골드', price: 500, rarity: 'RARE', desc: '황금빛이 일렁이는 발밑 오라' },
  { id: 'aura_cyan', slot: 'aura', art: 'cyan', name: '사이버 서클', price: 500, rarity: 'RARE', desc: '시안 네온 링과 반짝임이 감도는 오라' },
  { id: 'aura_amber', slot: 'aura', art: 'amber', name: '앰버 링', price: 550, rarity: 'RARE', desc: '호박빛 링과 불티가 어우러져요' },
  { id: 'aura_ice', slot: 'aura', art: 'ice', name: '프로스트 링', price: 600, rarity: 'RARE', desc: '서리빛 링과 눈가루가 흩날려요' },
  // EPIC 5 (기존 에메랄드 펄스 · 불꽃 엠버 + 3)
  { id: 'aura_emerald', slot: 'aura', art: 'emerald', name: '에메랄드 펄스', price: 800, rarity: 'EPIC', desc: '에메랄드빛 맥동 오라' },
  { id: 'particle_ember', slot: 'aura', art: 'particle_ember', name: '불꽃 엠버', price: 900, rarity: 'EPIC', desc: '불꽃 고리와 불티가 타오르는 오라' },
  { id: 'aura_thunder', slot: 'aura', art: 'thunder', name: '썬더 크라운', price: 1000, rarity: 'EPIC', desc: '골드 번개 고리가 발밑을 돌며 번쩍여요' },
  { id: 'aura_aurora', slot: 'aura', art: 'aurora', name: '오로라 웨이브', price: 1150, rarity: 'EPIC', desc: '초록·하늘 오로라 물결이 두 겹으로 퍼져요' },
  { id: 'aura_phoenix', slot: 'aura', art: 'phoenix', name: '피닉스 블레이즈', price: 1300, rarity: 'EPIC', desc: '불사조 불꽃 고리와 불티가 솟구쳐요' },
  // LEGEND 3
  { id: 'aura_champion', slot: 'aura', art: 'champion', name: '챔피언 골든 오라', price: 1800, rarity: 'LEGEND', desc: '회전하는 골드 링과 빛기둥이 솟는 전설의 오라' },
  { id: 'aura_cosmic', slot: 'aura', art: 'cosmic', name: '코스믹 오비탈', price: 2200, rarity: 'LEGEND', desc: '보라·하늘 궤도 링과 별가루가 공전해요' },
  { id: 'aura_celestial', slot: 'aura', art: 'celestial', name: '셀레스티얼 게이트', price: 2500, rarity: 'LEGEND', desc: '다중 회전 링과 황금 빛기둥, 상승 파티클이 펼쳐져요' },
  // ===== 미니 동반자 20종 (v58 신규) =====
  // COMMON 6
  { id: 'companion_star', slot: 'companion', art: 'star', name: '작은 별', price: 150, rarity: 'COMMON', image: '/companions/companion_star.webp', desc: '반짝이며 따라다니는 작은 별' },
  { id: 'companion_paper_plane', slot: 'companion', art: 'paper_plane', name: '종이비행기', price: 150, rarity: 'COMMON', image: '/companions/companion_paper_plane.webp', desc: '살랑살랑 미끄러지는 종이비행기' },
  { id: 'companion_cloud', slot: 'companion', art: 'cloud', name: '구름', price: 200, rarity: 'COMMON', image: '/companions/companion_cloud.webp', desc: '몽글몽글 둥실 떠다니는 구름' },
  { id: 'companion_heart', slot: 'companion', art: 'heart', name: '하트', price: 200, rarity: 'COMMON', image: '/companions/companion_heart.webp', desc: '콩닥콩닥 뛰는 분홍 하트' },
  { id: 'companion_coffee_cup', slot: 'companion', art: 'coffee_cup', name: '커피컵', price: 250, rarity: 'COMMON', image: '/companions/companion_coffee_cup.webp', desc: '김이 모락모락 나는 커피컵' },
  { id: 'companion_clover', slot: 'companion', art: 'clover', name: '네잎클로버', price: 250, rarity: 'COMMON', image: '/companions/companion_clover.webp', desc: '행운을 부르는 네잎클로버' },
  // RARE 6
  { id: 'companion_moon_lantern', slot: 'companion', art: 'moon_lantern', name: '달빛 등불', price: 400, rarity: 'RARE', image: '/companions/companion_moon_lantern.webp', desc: '은은한 달빛을 비추는 작은 등불' },
  { id: 'companion_blue_cube', slot: 'companion', art: 'blue_cube', name: '블루 큐브', price: 450, rarity: 'RARE', image: '/companions/companion_blue_cube.webp', desc: '두 가지 파란빛이 도는 미니 큐브' },
  { id: 'companion_mini_balloon', slot: 'companion', art: 'mini_balloon', name: '미니 풍선', price: 500, rarity: 'RARE', image: '/companions/companion_mini_balloon.webp', desc: '두 가지 색이 어우러진 미니 풍선' },
  { id: 'companion_gem_shard', slot: 'companion', art: 'gem_shard', name: '보석 샤드', price: 500, rarity: 'RARE', image: '/companions/companion_gem_shard.webp', desc: '빛을 받으면 반짝이는 보석 조각' },
  { id: 'companion_butterfly', slot: 'companion', art: 'butterfly', name: '나비', price: 600, rarity: 'RARE', image: '/companions/companion_butterfly.webp', desc: '팔랑팔랑 날갯짓하는 나비' },
  { id: 'companion_note', slot: 'companion', art: 'note', name: '음표', price: 600, rarity: 'RARE', image: '/companions/companion_note.webp', desc: '경쾌하게 떠다니는 음표' },
  // EPIC 5
  { id: 'companion_holo_drone', slot: 'companion', art: 'holo_drone', name: '홀로 드론', price: 900, rarity: 'EPIC', image: '/companions/companion_holo_drone.webp', desc: '홀로 고리를 두른 미니 드론이 8자로 유영해요' },
  { id: 'companion_gold_compass', slot: 'companion', art: 'gold_compass', name: '골드 나침반', price: 1000, rarity: 'EPIC', image: '/companions/companion_gold_compass.webp', desc: '바늘이 천천히 도는 골드 나침반' },
  { id: 'companion_ember_wisp', slot: 'companion', art: 'ember_wisp', name: '불꽃 위습', price: 1100, rarity: 'EPIC', image: '/companions/companion_ember_wisp.webp', desc: '불티를 흘리며 8자로 떠도는 불꽃 위습' },
  { id: 'companion_aurora_orb', slot: 'companion', art: 'aurora_orb', name: '오로라 오브', price: 1200, rarity: 'EPIC', image: '/companions/companion_aurora_orb.webp', desc: '오로라 빛 고리가 둘린 신비한 오브' },
  { id: 'companion_crystal_feather', slot: 'companion', art: 'crystal_feather', name: '크리스탈 깃털', price: 1300, rarity: 'EPIC', image: '/companions/companion_crystal_feather.webp', desc: '빛을 머금고 떠다니는 크리스탈 깃털' },
  // LEGEND 3
  { id: 'companion_champion_crown', slot: 'companion', art: 'champion_crown', name: '챔피언 미니 왕관', price: 1800, rarity: 'LEGEND', image: '/companions/companion_champion_crown.webp', desc: '회전 후광과 위성 별을 거느린 골드 왕관' },
  { id: 'companion_galaxy_saturn', slot: 'companion', art: 'galaxy_saturn', name: '갤럭시 새턴', price: 2200, rarity: 'LEGEND', image: '/companions/companion_galaxy_saturn.webp', desc: '고리가 회전하고 위성이 공전하는 미니 행성' },
  { id: 'companion_sun_phoenix', slot: 'companion', art: 'sun_phoenix', name: '태양 불사조 엠블럼', price: 2500, rarity: 'LEGEND', image: '/companions/companion_sun_phoenix.webp', desc: '회전하는 태양 후광과 불꽃 위성을 품은 불사조 문장' },
  // ===== 탭 이펙트 20종 (v58 신규 · 캐릭터를 톡 누른 좌표에서 터짐) =====
  // COMMON 6
  { id: 'tap_fx_white_spark', slot: 'tap_fx', art: 'white_spark', name: '화이트 스파크', price: 150, rarity: 'COMMON', desc: '하얀 스파크가 톡 터져요' },
  { id: 'tap_fx_blue_dot', slot: 'tap_fx', art: 'blue_dot', name: '블루 도트', price: 150, rarity: 'COMMON', desc: '파란 도트가 가볍게 퍼져요' },
  { id: 'tap_fx_silver_ring', slot: 'tap_fx', art: 'silver_ring', name: '실버 링', price: 200, rarity: 'COMMON', desc: '은색 링 하나가 잔잔히 퍼져요' },
  { id: 'tap_fx_mint_pop', slot: 'tap_fx', art: 'mint_pop', name: '민트 팝', price: 200, rarity: 'COMMON', desc: '민트빛 방울이 톡톡 튀어요' },
  { id: 'tap_fx_gold_dot', slot: 'tap_fx', art: 'gold_dot', name: '골드 도트', price: 250, rarity: 'COMMON', desc: '골드빛 도트가 반짝 퍼져요' },
  { id: 'tap_fx_light_bubble', slot: 'tap_fx', art: 'light_bubble', name: '라이트 버블', price: 250, rarity: 'COMMON', desc: '하얀 비눗방울이 동글게 떠올라요' },
  // RARE 6
  { id: 'tap_fx_sky_star', slot: 'tap_fx', art: 'sky_star', name: '스카이 스타', price: 400, rarity: 'RARE', desc: '하늘빛 별이 반짝이며 퍼져요' },
  { id: 'tap_fx_rose_petal', slot: 'tap_fx', art: 'rose_petal', name: '로즈 페탈', price: 450, rarity: 'RARE', desc: '장미 꽃잎이 살랑 흩날려요' },
  { id: 'tap_fx_emerald_leaf', slot: 'tap_fx', art: 'emerald_leaf', name: '에메랄드 리프', price: 500, rarity: 'RARE', desc: '에메랄드 잎사귀가 맴돌아요' },
  { id: 'tap_fx_lavender_glow', slot: 'tap_fx', art: 'lavender_glow', name: '라벤더 글로우', price: 500, rarity: 'RARE', desc: '라벤더 빛무리가 은은하게 번져요' },
  { id: 'tap_fx_ember_flare', slot: 'tap_fx', art: 'ember_flare', name: '엠버 플레어', price: 600, rarity: 'RARE', desc: '주황 불티가 플레어처럼 터져요' },
  { id: 'tap_fx_snow_crystal', slot: 'tap_fx', art: 'snow_crystal', name: '스노우 크리스탈', price: 600, rarity: 'RARE', desc: '두 가지 얼음 결정이 반짝 퍼져요' },
  // EPIC 5
  { id: 'tap_fx_blue_shockwave', slot: 'tap_fx', art: 'blue_shockwave', name: '블루 쇼크웨이브', price: 900, rarity: 'EPIC', desc: '파란 충격파 링 두 겹이 크게 퍼져요' },
  { id: 'tap_fx_cherry_storm', slot: 'tap_fx', art: 'cherry_storm', name: '벚꽃 스톰', price: 1000, rarity: 'EPIC', desc: '분홍 벚꽃잎이 소용돌이치며 쏟아져요' },
  { id: 'tap_fx_golden_crescent', slot: 'tap_fx', art: 'golden_crescent', name: '골든 크레센트', price: 1100, rarity: 'EPIC', desc: '금빛 초승달과 별가루가 퍼져요' },
  { id: 'tap_fx_neon_prism', slot: 'tap_fx', art: 'neon_prism', name: '네온 프리즘', price: 1200, rarity: 'EPIC', desc: '네온 프리즘이 무지갯빛을 쪼개요' },
  { id: 'tap_fx_ice_nova', slot: 'tap_fx', art: 'ice_nova', name: '아이스 노바', price: 1300, rarity: 'EPIC', desc: '얼음 결정과 냉기 충격파가 폭발해요' },
  // LEGEND 3
  { id: 'tap_fx_champion_holo_burst', slot: 'tap_fx', art: 'champion_holo_burst', name: '챔피언 홀로 버스트', price: 1800, rarity: 'LEGEND', desc: '방사형 홀로 광선과 회전 후광이 터져요' },
  { id: 'tap_fx_solar_comet', slot: 'tap_fx', art: 'solar_comet', name: '솔라 코멧', price: 2200, rarity: 'LEGEND', desc: '태양 불꽃과 코멧 꼬리가 원을 그려요' },
  { id: 'tap_fx_galaxy_crown_nova', slot: 'tap_fx', art: 'galaxy_crown_nova', name: '갤럭시 크라운 노바', price: 2500, rarity: 'LEGEND', desc: '왕관 엠블럼과 은하 위성이 공전하며 터져요' },
];

/** 100벌 트렌디 3D 스킨 — 스토어(스킨 탭)용 아이템 목록 (slot: 'skin') */
export const SKIN_STORE_ITEMS: DiamondItem[] = SKINS.map((s) => ({
  id: s.id,
  slot: 'skin',
  name: s.label,
  price: s.price,
  rarity: s.rarity,
  desc: s.desc,
  image: s.image,
  thumb: s.thumb,
  species: s.species,
  speciesName: s.speciesName,
  number: s.number,
  unlockLevel: s.unlockLevel,
  hasSheet360: s.hasSheet360,
  sheetUrl: s.sheetUrl,
}));

/** 스토어 전체(스킨 100 + 꾸미기 16 = 116종) — 스킨이 앞 (해금 순) */
export const ALL_STORE_ITEMS: DiamondItem[] = [...SKIN_STORE_ITEMS, ...DIAMOND_ITEMS];

/** 구 버전 배경 ID — localStorage에 남아 있으면 알 수 없는 아이템으로 안전 무시(기본 배경으로 대체) */
export const LEGACY_DIAMOND_IDS = ['bg_cyan', 'bg_gold', 'bg_purple'] as const;

export const DIAMOND_ITEM_MAP: Record<string, DiamondItem> = Object.fromEntries(DIAMOND_ITEMS.map(it => [it.id, it]));
export const SKIN_STORE_ITEM_MAP: Record<string, DiamondItem> = Object.fromEntries(SKIN_STORE_ITEMS.map(it => [it.id, it]));
/** 스킨 + 꾸미기 전체 조회 */
export const STORE_ITEM_MAP: Record<string, DiamondItem> = Object.fromEntries(ALL_STORE_ITEMS.map(it => [it.id, it]));

export const DIAMOND_DEFAULTS: Record<DiamondSlot, string> = {
  skin: '',
  bg: 'bg_navy',
  aura: 'aura_default',
  tap_fx: '', // v58: 기본 탭 이펙트 없음 (미장착)
  companion: '', // v58: 기본 동반자 없음 (미장착)
};

/** 등급별 가격 구간 (v58 코스메틱 60종 공통 기준) */
export const RARITY_PRICE_RANGE: Record<DiamondRarity, [number, number]> = {
  COMMON: [150, 250], RARE: [400, 600], EPIC: [900, 1300], LEGEND: [1800, 2500],
};

/** 다이아 지급 규칙 (전부 실데이터 산출) */
export const DIAMOND_RULES = {
  perReportDay: 50,       // 출근(일지 1일당) +50💎
  perTenContacts: 10,     // 컨택 10명당 +10💎
  perClose: 5,            // 클로즈 1건당 +5💎
  titleRarity: { NORMAL: 100, RARE: 250, EPIC: 500, LEGEND: 1000 } as Record<string, number>,
};

export interface DiamondEarningsInput {
  reportDays?: number;
  contacts?: number;
  closes?: number;
  titles?: Array<{ rarity?: string | null; unlocked?: boolean; unlockedDate?: string | null; month?: string | null }>;
  /** 시즌 최고 레벨(영구 소장 기준) — 5레벨마다 +100💎 · Lv.100 +1,500💎 */
  seasonLevel?: number;
}

export interface DiamondEarnings {
  reportDays: number;
  dayDiamonds: number;
  contacts: number;
  contactDiamonds: number;
  closes: number;
  closeDiamonds: number;
  titleCount: number;
  titleDiamonds: number;
  seasonLevel: number;
  seasonDiamonds: number;
  seasonMilestoneDiamonds: number;
  seasonMaxBonus: number;
  total: number;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);

/** 시즌 레벨 다이아 보상: 5레벨 달성마다 +100💎 (Lv.5~95 = 19회) · Lv.100 MAX +1,500💎 (최대 3,400💎) */
export function calcSeasonDiamondReward(level: unknown): { level: number; milestones: number; milestoneDiamonds: number; maxBonus: number; total: number } {
  const lv = Math.max(0, Math.min(SEASON_DIAMOND_RULES.maxLevel, Math.floor(num(level))));
  const milestones = Math.floor(Math.min(lv, SEASON_DIAMOND_RULES.maxLevel - 1) / SEASON_DIAMOND_RULES.levelStep);
  const milestoneDiamonds = milestones * SEASON_DIAMOND_RULES.perStep;
  const maxBonus = lv >= SEASON_DIAMOND_RULES.maxLevel ? SEASON_DIAMOND_RULES.maxBonus : 0;
  return { level: lv, milestones, milestoneDiamonds, maxBonus, total: milestoneDiamonds + maxBonus };
}

export function calcDiamondEarnings(input: DiamondEarningsInput = {}): DiamondEarnings {
  const reportDays = Math.floor(num(input.reportDays));
  const contacts = Math.floor(num(input.contacts));
  const closes = Math.floor(num(input.closes));
  const dayDiamonds = reportDays * DIAMOND_RULES.perReportDay;
  const contactDiamonds = Math.floor(contacts / 10) * DIAMOND_RULES.perTenContacts;
  const closeDiamonds = closes * DIAMOND_RULES.perClose;
  const unlockedTitles = (input.titles || []).filter(t => t && t.unlocked !== false);
  const titleDiamonds = unlockedTitles.reduce((sum, t) => sum + (DIAMOND_RULES.titleRarity[String(t.rarity || '').toUpperCase()] || 0), 0);
  const seasonReward = calcSeasonDiamondReward(input.seasonLevel);
  return {
    reportDays,
    dayDiamonds,
    contacts,
    contactDiamonds,
    closes,
    closeDiamonds,
    titleCount: unlockedTitles.length,
    titleDiamonds,
    seasonLevel: seasonReward.level,
    seasonDiamonds: seasonReward.total,
    seasonMilestoneDiamonds: seasonReward.milestoneDiamonds,
    seasonMaxBonus: seasonReward.maxBonus,
    total: dayDiamonds + contactDiamonds + closeDiamonds + titleDiamonds + seasonReward.total,
  };
}

export interface PersonalDiamondEarningsInput {
  userId?: string | null;
  reports?: any[];
  titles?: Array<{ rarity?: string | null; unlocked?: boolean; unlockedDate?: string | null; month?: string | null }>;
  seasonLevel?: number;
  epoch?: string;
}

const reportDateOf = (row: any): string => String(row?.report_date ?? '').slice(0, 10);

/**
 * 일반 팀원용 다이아 적립 — 2027-01-01(KST) 이후 '본인(userId)' 업무일지/칭호만 집계 (0💎 공평 출발).
 * - 타인 실적·2026-12-31 이전 기록·기존 칭호(소급)는 완전히 제외한다.
 * - 제목의 unlockedDate(또는 month)가 기준일 이전이면 칭호 보상 0💎.
 */
export function calcPersonalDiamondEarnings(input: PersonalDiamondEarningsInput = {}): DiamondEarnings {
  const epoch = input.epoch || DIAMOND_EPOCH;
  const uid = input.userId || '';
  const allRows = Array.isArray(input.reports) ? input.reports : [];
  const rows = uid ? allRows.filter(r => r && r.author_id === uid && reportDateOf(r) >= epoch) : [];
  const days = new Set(rows.map(reportDateOf).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))).size;
  const contacts = rows.reduce((sum, r) => sum + num(r.contacts), 0);
  const closes = rows.reduce((sum, r) => sum + num(r.closes), 0);
  const titles = (input.titles || []).filter(t => {
    if (!t || t.unlocked === false) return false;
    const d = t.unlockedDate ? String(t.unlockedDate).slice(0, 10) : (t.month ? `${String(t.month).slice(0, 7)}-01` : '');
    return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= epoch;
  });
  return calcDiamondEarnings({ reportDays: days, contacts, closes, titles, seasonLevel: input.seasonLevel });
}

export function formatDiamonds(value: unknown): string {
  return Math.max(0, Math.round(num(value))).toLocaleString('ko-KR');
}

/** 좁은 상단 바용 축약 (예: 12,340 → 1.2만 / 100,000,000 → 1억) */
export function compactNumber(value: unknown): string {
  const v = Math.max(0, Math.round(num(value)));
  const trim = (x: number) => String(Number(x.toFixed(1)));
  if (v >= 100000000) return trim(v / 100000000) + '억';
  if (v >= 10000) return trim(v / 10000) + '만';
  return v.toLocaleString('ko-KR');
}

export interface UserDiamondStore {
  owned: string[];
  equipped: Partial<Record<DiamondSlot, string>>;
  /** 캐릭터(종)별 장착 스킨 기억 — 마루에도 포우에도 각자 코디 보존 */
  equippedSkinsBySpecies: Record<string, string>;
}

export interface DiamondStoreState {
  version: 1;
  users: Record<string, UserDiamondStore>;
}

export function emptyDiamondStore(): DiamondStoreState {
  return { version: 1, users: {} };
}

export function emptyUserDiamondStore(): UserDiamondStore {
  return { owned: [], equipped: {}, equippedSkinsBySpecies: {} };
}

/**
 * 확정 슬롯 별칭 — 예전/오염된 키(theme·background·effect)도 같은 슬롯으로 합쳐
 * '슬롯당 정확히 1개 id'만 남긴다. (구 badge·crown 키는 슬롯이 사라져 자동 무시)
 */
const SLOT_ALIASES: Record<string, DiamondSlot> = {
  bg: 'bg', background: 'bg', theme: 'bg', stage: 'bg',
  aura: 'aura', glow: 'aura',
  tap_fx: 'tap_fx', tapfx: 'tap_fx', tapseffect: 'tap_fx',
  companion: 'companion', buddy: 'companion', pet: 'companion',
  skin: 'skin', outfit: 'skin', costume: 'skin',
  // v58: 구 particle 슬롯은 오라로 편입 · frame 은 v57 에서 삭제 — 저장값은 알 수 없는 슬롯으로 안전하게 무시
};

const NORMALIZE_SLOTS: DiamondSlot[] = ['skin', ...DIAMOND_SLOT_ORDER];

/**
 * 장착 상태 정규화 — 슬롯마다 항상 정확히 1개 id만 유지한다.
 * - 배열이면 마지막 유효 id 1개만 사용
 * - 다른 슬롯 아이템이 잘못 들어 있으면 버림
 * - 별칭 키(theme 등)는 본키(bg 등)로 합침 (본키 우선)
 * - 삭제된 배지 슬롯 키는 알 수 없는 아이템이 되어 안전하게 무시
 */
export function normalizeEquipped(raw: any): Partial<Record<DiamondSlot, string>> {
  const out: Partial<Record<DiamondSlot, string>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const slot of NORMALIZE_SLOTS) {
    const aliasKeys = Object.keys(SLOT_ALIASES).filter(k => k !== slot && SLOT_ALIASES[k] === slot);
    const keys = [slot, ...aliasKeys];
    let picked = '';
    for (const key of keys) {
      const candidates = Array.isArray(raw[key]) ? raw[key] : [raw[key]];
      for (const c of candidates) {
        if (typeof c === 'string' && STORE_ITEM_MAP[c] && STORE_ITEM_MAP[c].slot === slot) picked = c;
      }
      if (picked) break;
    }
    if (picked) out[slot] = picked;
  }
  return out;
}

function normalizeSkinsBySpecies(raw: any, equipped: Partial<Record<DiamondSlot, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [species, skinId] of Object.entries(raw)) {
      if (typeof skinId !== 'string') continue;
      const s = skinById(skinId);
      if (s && s.species === species && SKIN_SPECIES_MAP[species]) out[species] = skinId;
    }
  }
  // equipped.skin 이 있으면 해당 종 기억에 반영 (기억이 우선)
  const eqSkin = equipped.skin ? skinById(equipped.skin) : null;
  if (eqSkin && !out[eqSkin.species]) out[eqSkin.species] = eqSkin.id;
  return out;
}

export function normalizeUserStore(raw: any): UserDiamondStore {
  const owned = Array.isArray(raw?.owned) ? raw.owned.filter((id: unknown) => typeof id === 'string' && STORE_ITEM_MAP[id]) : [];
  const equipped = normalizeEquipped(raw?.equipped);
  const equippedSkinsBySpecies = normalizeSkinsBySpecies(raw?.equippedSkinsBySpecies, equipped);
  // equipped.skin 은 종별 기억과 항상 일치시킨다 (없으면 비움)
  if (equipped.skin) {
    const s = skinById(equipped.skin);
    equipped.skin = s && equippedSkinsBySpecies[s.species] === s.id ? s.id : '';
    if (!equipped.skin) delete equipped.skin;
  }
  // 장착 중인 아이템은 보유 목록에도 반드시 포함 (장착·보유 상태 불일치 방지)
  const ownedSet = new Set<string>([
    ...owned,
    ...Object.values(equipped).filter(Boolean) as string[],
    ...Object.values(equippedSkinsBySpecies),
  ]);
  return { owned: [...ownedSet], equipped, equippedSkinsBySpecies };
}

/** 전체 스토어 상태 정규화 (localStorage 오염·구버전 상태 복구용) */
export function normalizeDiamondStore(state: any): DiamondStoreState {
  const users: Record<string, UserDiamondStore> = {};
  if (state && typeof state === 'object' && state.users && typeof state.users === 'object') {
    for (const [uid, st] of Object.entries(state.users)) {
      if (typeof uid === 'string' && uid) users[uid] = normalizeUserStore(st);
    }
  }
  return { version: 1, users };
}

export function loadDiamondStore(): DiamondStoreState {
  try {
    if (typeof localStorage === 'undefined') return emptyDiamondStore();
    const raw = localStorage.getItem(DIAMOND_STORAGE_KEY);
    if (!raw) return emptyDiamondStore();
    const parsed = JSON.parse(raw);
    return normalizeDiamondStore(parsed);
  } catch {
    return emptyDiamondStore();
  }
}

export function saveDiamondStore(state: DiamondStoreState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DIAMOND_STORAGE_KEY, JSON.stringify(state));
  } catch { /* 저장 불가 환경은 메모리 상태만 유지 */ }
}

export function userDiamondStore(state: DiamondStoreState, uid?: string | null): UserDiamondStore {
  if (!state || !uid || !state.users[uid]) return emptyUserDiamondStore();
  return state.users[uid];
}

export function isDiamondOwned(state: DiamondStoreState, uid: string | null | undefined, itemId: string): boolean {
  const item = STORE_ITEM_MAP[itemId];
  if (!item) return false;
  if (item.price === 0) return true;
  return !!uid && userDiamondStore(state, uid).owned.includes(itemId);
}

/** 동물(종)별 현재 장착 스킨 id (없으면 '') */
export function equippedSkinIdFor(state: DiamondStoreState, uid: string | null | undefined, species?: string | null): string {
  if (!species) return '';
  const st = userDiamondStore(state, uid);
  const id = st.equippedSkinsBySpecies?.[species] || '';
  const s = id ? skinById(id) : null;
  return s && s.species === species ? s.id : '';
}

/** 슬롯별 장착 상태 (비어 있으면 무료 기본 아이템) + 해당 동물의 장착 스킨(skin) */
export function equippedDiamondsOf(
  state: DiamondStoreState,
  uid?: string | null,
  species?: string | null,
): Record<DiamondSlot, DiamondItem | null> & { skin: DiamondItem | null } {
  const st = userDiamondStore(state, uid);
  const out = { skin: null } as Record<DiamondSlot, DiamondItem | null> & { skin: DiamondItem | null };
  for (const slot of DIAMOND_SLOT_ORDER) {
    const id = st.equipped[slot] || DIAMOND_DEFAULTS[slot];
    const item = id ? STORE_ITEM_MAP[id] : undefined;
    out[slot] = item && item.slot === slot ? item : (STORE_ITEM_MAP[DIAMOND_DEFAULTS[slot]] || null);
  }
  const skinId = equippedSkinIdFor(state, uid, species);
  out.skin = skinId ? SKIN_STORE_ITEM_MAP[skinId] || null : null;
  return out;
}

export function diamondSpentOf(state: DiamondStoreState, uid?: string | null, freeItemIds?: string[] | null): number {
  const st = userDiamondStore(state, uid);
  const free = new Set(Array.isArray(freeItemIds) ? freeItemIds : []);
  return st.owned.reduce((sum, id) => sum + (free.has(id) ? 0 : (STORE_ITEM_MAP[id]?.price || 0)), 0);
}

export function diamondBalanceOf(state: DiamondStoreState, uid: string | null | undefined, earnedTotal: number): number {
  return Math.max(0, Math.round(num(earnedTotal)) - diamondSpentOf(state, uid));
}

function withUser(state: DiamondStoreState, uid: string, updater: (st: UserDiamondStore) => UserDiamondStore): DiamondStoreState {
  const prev = normalizeUserStore(userDiamondStore(state, uid));
  const next = updater({
    owned: [...prev.owned],
    equipped: normalizeEquipped(prev.equipped),
    equippedSkinsBySpecies: { ...(prev.equippedSkinsBySpecies || {}) },
  });
  return { ...state, version: 1, users: { ...state.users, [uid]: normalizeUserStore(next) } };
}

export interface DiamondActionOptions {
  /** 현재 사용자의 시즌 최고 레벨 — 스킨 해금 검증(unlockLevel)에 사용 (v40: 관리자는 호출부에서 100을 넘김) */
  maxLevelEver?: number;
}

/** 스킨 해금 검증 — 잠긴 스킨이면 실패 결과, 아니면 null */
function skinLockFailure(state: DiamondStoreState, item: DiamondItem, opts?: DiamondActionOptions): DiamondActionResult | null {
  if (item.slot !== 'skin') return null;
  if (opts && opts.maxLevelEver != null && !isSkinUnlocked(item.id, opts.maxLevelEver)) {
    return { ok: false, message: 'Lv.' + (item.unlockLevel || 1) + '에서 ' + item.speciesName + ' 캐릭터가 열려요.', state, item };
  }
  return null;
}

function equipInStore(st: UserDiamondStore, item: DiamondItem): void {
  if (item.slot === 'skin' && item.species) {
    st.equippedSkinsBySpecies = { ...(st.equippedSkinsBySpecies || {}), [item.species]: item.id };
    st.equipped = normalizeEquipped({ ...st.equipped, skin: item.id });
  } else {
    st.equipped = normalizeEquipped({ ...st.equipped, [item.slot]: item.id });
  }
  if (!st.owned.includes(item.id)) st.owned.push(item.id);
}

function isEquippedInStore(st: UserDiamondStore, item: DiamondItem): boolean {
  if (item.slot === 'skin' && item.species) {
    return (st.equippedSkinsBySpecies?.[item.species] || '') === item.id;
  }
  const id = st.equipped[item.slot] || DIAMOND_DEFAULTS[item.slot];
  return id === item.id;
}

function revertInStore(st: UserDiamondStore, item: DiamondItem): void {
  if (item.slot === 'skin' && item.species) {
    const nextMap = { ...(st.equippedSkinsBySpecies || {}) };
    delete nextMap[item.species];
    st.equippedSkinsBySpecies = nextMap;
    const remaining = Object.values(nextMap)[0] || '';
    st.equipped = normalizeEquipped({ ...st.equipped, skin: remaining });
  } else {
    st.equipped = normalizeEquipped({ ...st.equipped, [item.slot]: DIAMOND_DEFAULTS[item.slot] });
  }
}

export interface DiamondActionResult {
  ok: boolean;
  message?: string;
  state: DiamondStoreState;
  item?: DiamondItem;
  balance?: number;
  equipped?: boolean;
  changed?: boolean;
  reverted?: boolean;
}

/** 구매 → 보유 추가 + 바로 장착 (구매 즉시 캐릭터 탭에 실시간 반영) */
export function purchaseDiamondItem(
  state: DiamondStoreState,
  uid: string | null | undefined,
  itemId: string,
  earnedTotal: number,
  opts?: DiamondActionOptions,
): DiamondActionResult {
  const item = STORE_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  const locked = skinLockFailure(state, item, opts);
  if (locked) return locked;
  if (isDiamondOwned(state, uid, itemId)) return { ok: false, message: '이미 보유한 아이템이에요.', state, item };
  const balance = diamondBalanceOf(state, uid, earnedTotal);
  if (item.price > balance) return { ok: false, message: formatDiamonds(item.price - balance) + '💎 더 있으면 살 수 있어요. 보유 ' + formatDiamonds(balance) + '💎 · 필요 ' + formatDiamonds(item.price) + '💎', state, item };
  const next = withUser(state, uid, st => {
    equipInStore(st, item);
    return st;
  });
  return { ok: true, state: next, item, balance: balance - item.price, equipped: true, changed: true };
}

/** 구매 = 보유 추가 + 해당 슬롯에 즉시 장착 (purchaseDiamondItem 별칭) */
export const buyDiamondItem = purchaseDiamondItem;

/** 같은 슬롯의 다른 아이템을 교체 장착 — 항상 슬롯당 1개 id만 남는다 (스킨은 종별 1벌) */
export function equipDiamondItem(
  state: DiamondStoreState,
  uid: string | null | undefined,
  itemId: string,
  opts?: DiamondActionOptions,
): DiamondActionResult {
  const item = STORE_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  const locked = skinLockFailure(state, item, opts);
  if (locked) return locked;
  if (!isDiamondOwned(state, uid, itemId)) return { ok: false, message: '먼저 구매해 주세요.', state, item };
  const st = userDiamondStore(state, uid);
  if (isEquippedInStore(st, item)) return { ok: true, state, item, equipped: true, changed: false };
  const next = withUser(state, uid, s => {
    equipInStore(s, item);
    return s;
  });
  return { ok: true, state: next, item, equipped: true, changed: true };
}

/** 장착 토글: 미장착 → 장착 / 장착 중(유료) → 기본으로 되돌리기 (스킨은 해당 동물만 해제) */
export function toggleDiamondItem(
  state: DiamondStoreState,
  uid: string | null | undefined,
  itemId: string,
  opts?: DiamondActionOptions,
): DiamondActionResult {
  const item = STORE_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  const locked = skinLockFailure(state, item, opts);
  if (locked) return locked;
  if (!isDiamondOwned(state, uid, itemId)) return { ok: false, message: '먼저 구매해 주세요.', state, item };
  const st = userDiamondStore(state, uid);
  if (isEquippedInStore(st, item)) {
    // 무료 기본 아이템은 해제 대상 없음
    if (item.price === 0) return { ok: true, state, item, equipped: true, changed: false };
    const next = withUser(state, uid, s => { revertInStore(s, item); return s; });
    return { ok: true, state: next, item, equipped: false, changed: true, reverted: true };
  }
  const next = withUser(state, uid, s => { equipInStore(s, item); return s; });
  return { ok: true, state: next, item, equipped: true, changed: true };
}

/**
 * v53 B2: DB 꾸미기 저장소 이관.
 * - userHasLocalCosmetics: 기기 localStorage 에 유료 구매/장착 내역이 있는지 (최초 1회 이관 대상)
 * - mergeDbUserCosmetics: DB(get_my_cosmetics) 응답을 로컬 diamondStore 형태로 병합 (해당 사용자만 DB 정본으로 교체)
 */
export function userHasLocalCosmetics(st: UserDiamondStore | null | undefined): boolean {
  if (!st) return false;
  const owned = Array.isArray(st.owned) ? st.owned : [];
  if (owned.some(id => STORE_ITEM_MAP[id] && STORE_ITEM_MAP[id].price > 0)) return true;
  const eq = st.equipped && typeof st.equipped === 'object' ? Object.values(st.equipped).filter(Boolean) : [];
  const skins = st.equippedSkinsBySpecies && typeof st.equippedSkinsBySpecies === 'object' ? Object.values(st.equippedSkinsBySpecies).filter(Boolean) : [];
  return eq.length > 0 || skins.length > 0;
}

export function mergeDbUserCosmetics(state: DiamondStoreState, uid: string | null | undefined, raw: any): DiamondStoreState {
  if (!uid || !raw || typeof raw !== 'object') return normalizeDiamondStore(state);
  const prev = normalizeDiamondStore(state);
  const user = normalizeUserStore({
    owned: Array.isArray(raw.owned) ? raw.owned : [],
    equipped: raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {},
    equippedSkinsBySpecies: raw.equippedSkins && typeof raw.equippedSkins === 'object'
      ? raw.equippedSkins
      : (raw.equippedSkinsBySpecies && typeof raw.equippedSkinsBySpecies === 'object' ? raw.equippedSkinsBySpecies : {}),
  });
  return { ...prev, version: 1, users: { ...prev.users, [uid]: user } };
}

/**
 * 🎁 v23 보상함 전용: DB(reward_inbox 수령 완료)에서 받은 꾸미기 아이템을 보유 목록에 합친다.
 * - 장착은 사용자가 스토어에서 직접 한다(자동 장착 없음).
 * - 이미 보유 중이면 changed:false 로 그대로 둔다.
 */
export function grantOwnedItem(
  state: DiamondStoreState,
  uid: string | null | undefined,
  itemId: string,
): DiamondActionResult {
  if (!uid) return { ok: false, state };
  const item = STORE_ITEM_MAP[itemId];
  if (!item || item.price === 0) return { ok: true, state, item, changed: false };
  const st = userDiamondStore(state, uid);
  if (st.owned.includes(itemId)) return { ok: true, state, item, changed: false };
  const next = withUser(state, uid, s => { s.owned = [...new Set([...s.owned, itemId])]; return s; });
  return { ok: true, state: next, item, changed: true };
}
