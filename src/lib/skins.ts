// 🎨 100벌 트렌디 3D 스킨 카탈로그 (10종 동물 × 10벌) — DB 무변경 · 정적 에셋(public/skins)
// - 각 스킨: public/skins/{species}/{01..10}.webp (600×800 RGBA 정면 컷아웃)
// - 썸네일: public/skins/{species}/{01..10}_thumb.webp (360×480 RGBA · lazy 로딩)
// - v20 360° 시트: public/skins/{species}/{01..10}_sheet.webp (2880×3416 RGBA · 6×4=24프레임)
//   → v28: 10종 전체 100벌 hasSheet360=true (로비에서 진짜 360° 회전 · 장착한 1장만 lazily 다운로드) — cheetah·lion 마지막 20벌까지 완료
// - 해금 규칙: 해당 동물 캐릭터 해금 레벨(avatars.ts unlockLevel) 이상일 때 구매·장착 가능
// - 관리자 포함 모두 동일한 unlockLevel 기준 적용
import { AVATAR_UNLOCK_ORDER, getAvatar } from './avatars';

export type SkinRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGEND';

export interface SkinSpeciesDef {
  id: string;
  name: string;
  /** 해당 동물 캐릭터 해금 레벨 — avatars.ts unlockLevel 과 1:1 일치 */
  unlockLevel: number;
}

/** 캐릭터(종) 순서 = 캐릭터 해금 순(마루·포우 Lv.1 → 레오 Lv.100) */
export const SKIN_SPECIES: SkinSpeciesDef[] = AVATAR_UNLOCK_ORDER.map((id) => {
  const a = getAvatar(id);
  return { id, name: a.name, unlockLevel: a.unlockLevel };
});

export const SKIN_SPECIES_MAP: Record<string, SkinSpeciesDef> = Object.fromEntries(SKIN_SPECIES.map((s) => [s.id, s]));

export interface SkinItem {
  /** 고유 ID: skin_{species}_{01..10} */
  id: string;
  species: string;
  speciesName: string;
  /** 1~10 */
  number: number;
  /** 01~10 */
  code: string;
  /** 스킨 이름 (예: 성수 스트릿) */
  name: string;
  /** 캐릭터 + 이름 (예: 마루 · 성수 스트릿) */
  label: string;
  rarity: SkinRarity;
  price: number;
  /** 600×800 RGBA 정면 컷아웃 */
  image: string;
  /** 360×480 RGBA 썸네일 */
  thumb: string;
  desc: string;
  /** 해금 필요 레벨 (동물 unlockLevel) */
  unlockLevel: number;
  /** v20: 360° 24프레임 스프라이트 시트 보유 여부 — true면 로비에서 진짜 360° 회전 렌더링 */
  hasSheet360: boolean;
  /** v20: 360° 스프라이트 시트 경로 (hasSheet360=true 일 때만) — 런타임 lazy 로드 */
  sheetUrl: string | null;
}

/** v28: 360° 스프라이트 시트 변환 완료 종 — 10종 전체 100벌 (마루·포우·루비·카이·브루·젯·노아·아크·타이·레오) */
export const SHEET360_SPECIES: string[] = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah', 'lion'];
const SHEET360_SPECIES_SET: ReadonlySet<string> = new Set(SHEET360_SPECIES);

const pad2 = (n: number) => String(n).padStart(2, '0');

/** v64 Y-13: 100벌 모두 같은 문구 대신 옷 이름에 맞는 한 줄 특징 */
const SKIN_LOOK_NOTES: Array<[RegExp, string]> = [
  [/턱시도|스모킹/, '격식 있는 포멀 룩'],
  [/수트|블레이저|3피스|더블/, '단정한 재킷 라인'],
  [/코트|트렌치|파카|초어|헌팅|필드 재킷|와스드/, '길게 떨어지는 아우터 룩'],
  [/푸퍼|다운|보머|플리스|캐시미어|니트|가디건|하프집업|스웨트/, '포근한 레이어드 룩'],
  [/바시티|후드|러닝|트랙|트레이닝|애슬레저|레이싱|F1|MA-1|봄버/, '활동감 있는 스트릿 룩'],
  [/바이커|라이더|레더/, '묵직한 레더 룩'],
  [/고프코어|테크|셸|유틸리티|카고|사파리|베스트/, '실용적인 고프코어 룩'],
  [/트위드|체크|스트라이프|핀스트라이프|코듀로이|벨벳|린넨|폴로|셔츠/, '클래식 패브릭 룩'],
  [/데님|트러커|오버올|윈드브레이커|윈드/, '빈티지 데님·바람막이 룩'],
  [/리조트|썸머|테니스|마린|요트/, '가벼운 리조트 룩'],
  [/미니멀|모던|클래식|아키텍트|라운지/, '담백한 미니멀 룩'],
];
function skinLookNote(name: string): string {
  for (const [re, note] of SKIN_LOOK_NOTES) if (re.test(name)) return note;
  return '깔끔한 데일리 룩';
}

function makeSkins(): SkinItem[] {
  const out: SkinItem[] = [];
  for (const sp of SKIN_SPECIES) {
    const rows = SKIN_ROWS[sp.id] || [];
    rows.forEach(([name, rarity, price], i) => {
      const number = i + 1;
      const code = pad2(number);
      const hasSheet360 = SHEET360_SPECIES_SET.has(sp.id);
      out.push({
        id: 'skin_' + sp.id + '_' + code,
        species: sp.id,
        speciesName: sp.name,
        number,
        code,
        name,
        label: sp.name + ' · ' + name,
        rarity,
        price,
        image: '/skins/' + sp.id + '/' + code + '.webp',
        thumb: '/skins/' + sp.id + '/' + code + '_thumb.webp',
        desc: skinLookNote(name),
        unlockLevel: sp.unlockLevel,
        hasSheet360,
        sheetUrl: hasSheet360 ? '/skins/' + sp.id + '/' + code + '_sheet.webp' : null,
      });
    });
  }
  return out;
}

const SKIN_ROWS: Record<string, Array<[string, SkinRarity, number]>> = {
  shiba: [ // 마루
    ['성수 스트릿', 'RARE', 750],
    ['올블랙 고프코어', 'RARE', 850],
    ['데님 트러커', 'COMMON', 450],
    ['90s 윈드브레이커', 'RARE', 700],
    ['아이보리 니트', 'COMMON', 400],
    ['네이비 더블 수트', 'LEGEND', 1900],
    ['카키 필드 재킷', 'EPIC', 1100],
    ['화이트·레드 레이싱', 'EPIC', 1250],
    ['그레이 애슬레저', 'COMMON', 500],
    ['카멜 오버코트', 'LEGEND', 2200],
  ],
  panda: [ // 포우
    ['고프코어 테크', 'RARE', 850],
    ['크림·브라운 푸퍼', 'EPIC', 1150],
    ['캠퍼스 바시티', 'RARE', 750],
    ['차콜 블레이저', 'EPIC', 1200],
    ['올리브 MA-1', 'RARE', 800],
    ['빈티지 데님 셋업', 'COMMON', 500],
    ['오프화이트 썸머', 'RARE', 700],
    ['버건디 가디건', 'COMMON', 450],
    ['딥그린 럭비 티', 'COMMON', 400],
    ['블랙 바이커', 'LEGEND', 2000],
  ],
  fox: [ // 루비
    ['도쿄 유틸리티', 'RARE', 750],
    ['블랙 롱 트렌치', 'LEGEND', 2100],
    ['마린 스트라이프', 'COMMON', 450],
    ['테라코타 코듀로이', 'RARE', 700],
    ['테니스 클럽', 'COMMON', 500],
    ['F1 피트크루', 'EPIC', 1250],
    ['데님 오버올', 'RARE', 800],
    ['핀스트라이프 수트', 'LEGEND', 1900],
    ['크림 플리스', 'COMMON', 400],
    ['에메랄드 봄버', 'EPIC', 1100],
  ],
  wolf: [ // 카이
    ['블랙 미니멀', 'COMMON', 450],
    ['요트 윈드브레이커', 'RARE', 750],
    ['버건디 레이서', 'EPIC', 1150],
    ['그레이 트위드', 'EPIC', 1200],
    ['아이스블루 데님', 'RARE', 800],
    ['올리브 카고', 'COMMON', 500],
    ['딥그린 니트', 'COMMON', 400],
    ['블랙·화이트 푸퍼', 'EPIC', 1300],
    ['네이비 3피스', 'LEGEND', 2200],
    ['샌드 사파리', 'RARE', 850],
  ],
  bear: [ // 브루
    ['캠퍼스 프레피', 'COMMON', 500],
    ['카키 왁스드 필드', 'RARE', 750],
    ['블랙 다운 푸퍼', 'EPIC', 1150],
    ['브라운 스웨이드 보머', 'EPIC', 1250],
    ['오트밀 플리스', 'COMMON', 400],
    ['네이비 3버튼 수트', 'LEGEND', 1900],
    ['인디고 초어 코트', 'EPIC', 1300],
    ['레드 체크 셔츠', 'RARE', 700],
    ['차콜 하프집업', 'COMMON', 450],
    ['올리브 MA-1', 'RARE', 850],
  ],
  cheetah: [ // 젯
    ['F1 레이싱', 'EPIC', 1250],
    ['올블랙 테크웨어', 'RARE', 850],
    ['라임 러닝 트랙', 'RARE', 750],
    ['카멜 바시티', 'COMMON', 500],
    ['차콜 크롭 블레이저', 'EPIC', 1200],
    ['올리브 유틸리티 베스트', 'RARE', 800],
    ['워시드 데님 셋업', 'COMMON', 450],
    ['크림 테니스 폴로', 'COMMON', 400],
    ['버건디 레더 바이커', 'LEGEND', 2000],
    ['샌드 린넨 리조트', 'EPIC', 1100],
  ],
  owl: [ // 노아
    ['아키텍트 룩', 'RARE', 800],
    ['올리브 트위드 헌팅', 'EPIC', 1200],
    ['네이비 골드 더블', 'LEGEND', 1900],
    ['블랙 레더 롱코트', 'LEGEND', 2200],
    ['그레이 케이블 프레피', 'RARE', 750],
    ['크림 코듀로이 셋업', 'COMMON', 500],
    ['네이비 3피스 수트', 'LEGEND', 2100],
    ['카키 피시테일 파카', 'EPIC', 1300],
    ['버건디 벨벳 스모킹', 'LEGEND', 2000],
    ['화이트 린넨 셔츠', 'COMMON', 450],
  ],
  eagle: [ // 아크
    ['클래식 파일럿', 'RARE', 800],
    ['네이비 피코트 마린', 'EPIC', 1200],
    ['블랙 레더 라이더', 'EPIC', 1300],
    ['딥 네이비 더블 수트', 'LEGEND', 1900],
    ['베이지 트렌치', 'RARE', 750],
    ['레드 캠퍼스 바시티', 'COMMON', 500],
    ['차콜 테크 셸', 'COMMON', 450],
    ['빈티지 데님 초어코트', 'RARE', 850],
    ['그레이 트레이닝', 'COMMON', 400],
    ['카멜 스웨이드', 'EPIC', 1100],
  ],
  tiger: [ // 타이
    ['레트로 코트', 'EPIC', 1100],
    ['화이트·오렌지 F1', 'EPIC', 1250],
    ['올블랙 레더 바이커', 'LEGEND', 2000],
    ['네이비 바시티+후드', 'RARE', 750],
    ['올리브 MA-1', 'RARE', 800],
    ['크림·브라운 푸퍼', 'EPIC', 1150],
    ['차콜 롱 울코트', 'LEGEND', 2100],
    ['인디고 데님 트러커', 'COMMON', 450],
    ['딥그린 럭비 스웨트', 'COMMON', 500],
    ['버건디·골드 블레이저', 'LEGEND', 1900],
  ],
  lion: [ // 레오
    ['라운지 수트', 'RARE', 850],
    ['카멜 캐시미어 롱코트', 'LEGEND', 2200],
    ['올블랙 모던 턱시도', 'LEGEND', 2100],
    ['크림 린넨 수트', 'EPIC', 1300],
    ['블랙 레더 바이커', 'EPIC', 1250],
    ['네이비 바시티', 'RARE', 750],
    ['올리브 사파리 재킷', 'RARE', 800],
    ['차콜 고프코어 셸', 'COMMON', 500],
    ['브라운 스웨이드 보머', 'EPIC', 1150],
    ['화이트·골드 트랙셋업', 'LEGEND', 1900],
  ],
};

export const SKINS: SkinItem[] = makeSkins();
export const SKIN_ITEM_MAP: Record<string, SkinItem> = Object.fromEntries(SKINS.map((s) => [s.id, s]));

export function skinById(id?: string | null): SkinItem | null {
  return (id && SKIN_ITEM_MAP[id]) || null;
}

export function skinsOfSpecies(species: string): SkinItem[] {
  return SKINS.filter((s) => s.species === species);
}

/** 스킨(또는 스킨 id)의 360° 스프라이트 시트 URL — 미변환 스킨이면 null */
export function skinSheetUrl(skinOrId?: string | SkinItem | null): string | null {
  const s = typeof skinOrId === 'string' ? SKIN_ITEM_MAP[skinOrId] : skinOrId;
  return (s && s.hasSheet360 && s.sheetUrl) || null;
}

/** 스킨(또는 스킨 id)의 해금 레벨 — 동물 unlockLevel */
export function skinUnlockLevel(skinOrId: string | SkinItem): number {
  const s = typeof skinOrId === 'string' ? SKIN_ITEM_MAP[skinOrId] : skinOrId;
  return s ? s.unlockLevel : 1;
}

/** 해금 여부 — 관리자 포함 maxLevelEver >= unlockLevel 기준 (2027 Q1 시즌 레벨) */
export function isSkinUnlocked(skinOrId: string | SkinItem, maxLevelEver: unknown): boolean {
  const s = typeof skinOrId === 'string' ? SKIN_ITEM_MAP[skinOrId] : skinOrId;
  if (!s) return false;
  const lv = Number.isFinite(Number(maxLevelEver)) ? Math.max(1, Math.floor(Number(maxLevelEver))) : 1;
  return lv >= s.unlockLevel;
}

/** 해당 동물(종) 해금 여부 */
export function isSpeciesUnlocked(species: string, maxLevelEver: unknown): boolean {
  const sp = SKIN_SPECIES_MAP[species];
  if (!sp) return false;
  const lv = Number.isFinite(Number(maxLevelEver)) ? Math.max(1, Math.floor(Number(maxLevelEver))) : 1;
  return lv >= sp.unlockLevel;
}
