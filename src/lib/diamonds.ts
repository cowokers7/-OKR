// 💎 다이아 2재화 (원가 0원 인게임 재화) — DB 무변경 · localStorage 영속 어댑터
// 업무일지·칭호 실데이터에서 자동 산출하고, 꾸미기 아이템 구매/장착만 로컬에 저장한다.
// 나중에 DB 동기화가 필요하면 load/save 어댑터만 교체하면 되도록 상태를 한 곳에 모은다.

export type DiamondSlot = 'bg' | 'aura' | 'frame' | 'particle' | 'badge';

export interface DiamondItem {
  id: string;
  slot: DiamondSlot;
  name: string;
  price: number;
  desc: string;
  icon?: string;
}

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
  bg: '배경',
  aura: '오라',
  frame: '프레임',
  particle: '이펙트',
  badge: '배지',
};

export const DIAMOND_SLOT_ORDER: DiamondSlot[] = ['bg', 'aura', 'frame', 'particle', 'badge'];

/** 카탈로그 16종 (5슬롯 동시 장착 → 조합 무한, 전부 CSS/SVG 레이어 · 재생성 0회) */
export const DIAMOND_ITEMS: DiamondItem[] = [
  // 배경 테마 4종
  { id: 'bg_navy', slot: 'bg', name: '기본 네이비', price: 0, desc: '챔피언 아카데미 기본 네이비 스테이지' },
  { id: 'bg_cyan', slot: 'bg', name: '시안 아레나', price: 300, desc: '시안빛이 감도는 아레나' },
  { id: 'bg_gold', slot: 'bg', name: '로열 골드', price: 600, desc: '챔피언만 서는 골드 스테이지' },
  { id: 'bg_purple', slot: 'bg', name: '미드나잇 퍼플', price: 1000, desc: '자정의 퍼플 네온' },
  // 발밑 오라 3종
  { id: 'aura_default', slot: 'aura', name: '기본', price: 0, desc: '기본 발밑 조명' },
  { id: 'aura_gold', slot: 'aura', name: '플라즈마 골드', price: 500, desc: '황금빛이 일렁이는 발밑 오라' },
  { id: 'aura_emerald', slot: 'aura', name: '에메랄드 펄스', price: 800, desc: '에메랄드빛 맥동 오라' },
  // 프레임 테두리 3종
  { id: 'frame_default', slot: 'frame', name: '기본', price: 0, desc: '기본 테두리' },
  { id: 'frame_neon', slot: 'frame', name: '네온 시안', price: 400, desc: '시안 네온 프레임' },
  { id: 'frame_gold', slot: 'frame', name: '챔피언 골드', price: 1200, desc: '챔피언의 골드 프레임' },
  // 파티클 이펙트 3종
  { id: 'particle_none', slot: 'particle', name: '없음', price: 0, desc: '파티클 없음' },
  { id: 'particle_gold', slot: 'particle', name: '골드 스파크', price: 450, desc: '골드 스파크가 흩날림' },
  { id: 'particle_ember', slot: 'particle', name: '불꽃 엠버', price: 900, desc: '불꽃 엠버가 타오름' },
  // 상단 배지 3종
  { id: 'badge_none', slot: 'badge', name: '없음', price: 0, desc: '배지 없음' },
  { id: 'badge_crown', slot: 'badge', name: '미니 왕관 👑', price: 700, desc: '챔피언의 미니 왕관', icon: '👑' },
  { id: 'badge_bolt', slot: 'badge', name: '번개 마크 ⚡', price: 350, desc: '전광석화 번개 마크', icon: '⚡' },
];

export const DIAMOND_ITEM_MAP: Record<string, DiamondItem> = Object.fromEntries(DIAMOND_ITEMS.map(it => [it.id, it]));

export const DIAMOND_DEFAULTS: Record<DiamondSlot, string> = {
  bg: 'bg_navy',
  aura: 'aura_default',
  frame: 'frame_default',
  particle: 'particle_none',
  badge: 'badge_none',
};

/** 다이아 지급 규칙 (전부 실데이터 산출 · 원가 0원) */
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
}

export interface DiamondStoreState {
  version: 1;
  users: Record<string, UserDiamondStore>;
}

export function emptyDiamondStore(): DiamondStoreState {
  return { version: 1, users: {} };
}

/**
 * 확정 슬롯 별칭 — 예전/오염된 키(theme·background·effect)도 같은 슬롯으로 합쳐
 * '슬롯당 정확히 1개 id'만 남긴다.
 */
const SLOT_ALIASES: Record<string, DiamondSlot> = {
  bg: 'bg', background: 'bg', theme: 'bg', stage: 'bg',
  aura: 'aura', glow: 'aura',
  frame: 'frame', border: 'frame',
  particle: 'particle', effect: 'particle', sparkle: 'particle',
  badge: 'badge', crown: 'badge',
};

/**
 * 장착 상태 정규화 — 슬롯마다 항상 정확히 1개 id만 유지한다.
 * - 배열이면 마지막 유효 id 1개만 사용
 * - 다른 슬롯 아이템이 잘못 들어 있으면 버림
 * - 별칭 키(theme 등)는 본키(bg 등)로 합침 (본키 우선)
 */
export function normalizeEquipped(raw: any): Partial<Record<DiamondSlot, string>> {
  const out: Partial<Record<DiamondSlot, string>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const slot of DIAMOND_SLOT_ORDER) {
    const aliasKeys = Object.keys(SLOT_ALIASES).filter(k => k !== slot && SLOT_ALIASES[k] === slot);
    const keys = [slot, ...aliasKeys];
    let picked = '';
    for (const key of keys) {
      const candidates = Array.isArray(raw[key]) ? raw[key] : [raw[key]];
      for (const c of candidates) {
        if (typeof c === 'string' && DIAMOND_ITEM_MAP[c] && DIAMOND_ITEM_MAP[c].slot === slot) picked = c;
      }
      if (picked) break;
    }
    if (picked) out[slot] = picked;
  }
  return out;
}

export function normalizeUserStore(raw: any): UserDiamondStore {
  const owned = Array.isArray(raw?.owned) ? raw.owned.filter((id: unknown) => typeof id === 'string' && DIAMOND_ITEM_MAP[id]) : [];
  const equipped = normalizeEquipped(raw?.equipped);
  // 장착 중인 아이템은 보유 목록에도 반드시 포함 (장착·보유 상태 불일치 방지)
  const ownedSet = new Set<string>([...owned, ...Object.values(equipped).filter(Boolean) as string[]]);
  return { owned: [...ownedSet], equipped };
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
  if (!state || !uid || !state.users[uid]) return { owned: [], equipped: {} };
  return state.users[uid];
}

export function isDiamondOwned(state: DiamondStoreState, uid: string | null | undefined, itemId: string): boolean {
  const item = DIAMOND_ITEM_MAP[itemId];
  if (!item) return false;
  if (item.price === 0) return true;
  return !!uid && userDiamondStore(state, uid).owned.includes(itemId);
}

/** 슬롯별 장착 상태 (비어 있으면 무료 기본 아이템) */
export function equippedDiamondsOf(state: DiamondStoreState, uid?: string | null): Record<DiamondSlot, DiamondItem> {
  const st = userDiamondStore(state, uid);
  const out = {} as Record<DiamondSlot, DiamondItem>;
  for (const slot of DIAMOND_SLOT_ORDER) {
    const id = st.equipped[slot] || DIAMOND_DEFAULTS[slot];
    const item = DIAMOND_ITEM_MAP[id];
    out[slot] = item && item.slot === slot ? item : DIAMOND_ITEM_MAP[DIAMOND_DEFAULTS[slot]];
  }
  return out;
}

export function diamondSpentOf(state: DiamondStoreState, uid?: string | null): number {
  const st = userDiamondStore(state, uid);
  return st.owned.reduce((sum, id) => sum + (DIAMOND_ITEM_MAP[id]?.price || 0), 0);
}

export function diamondBalanceOf(state: DiamondStoreState, uid: string | null | undefined, earnedTotal: number): number {
  return Math.max(0, Math.round(num(earnedTotal)) - diamondSpentOf(state, uid));
}

function withUser(state: DiamondStoreState, uid: string, updater: (st: UserDiamondStore) => UserDiamondStore): DiamondStoreState {
  const prev = normalizeUserStore(userDiamondStore(state, uid));
  const next = updater({ owned: [...prev.owned], equipped: normalizeEquipped(prev.equipped) });
  return { ...state, version: 1, users: { ...state.users, [uid]: normalizeUserStore(next) } };
}

/** 해당 사용자의 특정 슬롯에 장착된 id (항상 최대 1개) */
function equippedIdInSlot(equipped: Partial<Record<DiamondSlot, string>>, slot: DiamondSlot): string {
  const id = equipped[slot];
  return id && DIAMOND_ITEM_MAP[id] && DIAMOND_ITEM_MAP[id].slot === slot ? id : '';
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
export function purchaseDiamondItem(state: DiamondStoreState, uid: string | null | undefined, itemId: string, earnedTotal: number): DiamondActionResult {
  const item = DIAMOND_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  if (isDiamondOwned(state, uid, itemId)) return { ok: false, message: '이미 보유한 아이템이에요.', state, item };
  const balance = diamondBalanceOf(state, uid, earnedTotal);
  if (item.price > balance) return { ok: false, message: '다이아가 부족해요. 보유 ' + formatDiamonds(balance) + '💎 · 필요 ' + formatDiamonds(item.price) + '💎', state, item };
  const next = withUser(state, uid, st => {
    if (!st.owned.includes(itemId)) st.owned.push(itemId);
    // 같은 슬롯의 다른 아이템은 덮어써서 슬롯당 정확히 1개만 유지
    st.equipped = normalizeEquipped({ ...st.equipped, [item.slot]: itemId });
    return st;
  });
  return { ok: true, state: next, item, balance: balance - item.price, equipped: true, changed: true };
}

/** 구매 = 보유 추가 + 해당 슬롯에 즉시 장착 (purchaseDiamondItem 별칭) */
export const buyDiamondItem = purchaseDiamondItem;

/** 같은 슬롯의 다른 아이템을 교체 장착 — 항상 슬롯당 1개 id만 남는다 */
export function equipDiamondItem(state: DiamondStoreState, uid: string | null | undefined, itemId: string): DiamondActionResult {
  const item = DIAMOND_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  if (!isDiamondOwned(state, uid, itemId)) return { ok: false, message: '먼저 구매해 주세요.', state, item };
  const current = equippedDiamondsOf(state, uid)[item.slot].id;
  if (current === itemId) return { ok: true, state, item, equipped: true, changed: false };
  const next = withUser(state, uid, st => {
    st.equipped = normalizeEquipped({ ...st.equipped, [item.slot]: itemId });
    return st;
  });
  return { ok: true, state: next, item, equipped: true, changed: true };
}

/** 장착 토글: 미장착 → 장착 / 장착 중(유료) → 기본으로 되돌리기 */
export function toggleDiamondItem(state: DiamondStoreState, uid: string | null | undefined, itemId: string): DiamondActionResult {
  const item = DIAMOND_ITEM_MAP[itemId];
  if (!uid) return { ok: false, message: '로그인 정보를 확인할 수 없어요.', state };
  if (!item) return { ok: false, message: '알 수 없는 아이템이에요.', state };
  if (!isDiamondOwned(state, uid, itemId)) return { ok: false, message: '먼저 구매해 주세요.', state, item };
  const st = userDiamondStore(state, uid);
  const current = st.equipped[item.slot] || DIAMOND_DEFAULTS[item.slot];
  if (current === itemId) {
    const def = DIAMOND_DEFAULTS[item.slot];
    if (itemId === def) return { ok: true, state, item, equipped: true, changed: false };
    const next = withUser(state, uid, s => { s.equipped = normalizeEquipped({ ...s.equipped, [item.slot]: def }); return s; });
    return { ok: true, state: next, item, equipped: false, changed: true, reverted: true };
  }
  const next = withUser(state, uid, s => { s.equipped = normalizeEquipped({ ...s.equipped, [item.slot]: itemId }); return s; });
  return { ok: true, state: next, item, equipped: true, changed: true };
}
