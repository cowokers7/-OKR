// 10종 독점 3D 피규어 캐릭터(360° 턴어라운드 스프라이트) 메타 + 멤버별 기본 배정 + 사용자 선택 저장
export interface AvatarDef {
  id: string;
  name: string;
  statLabel: string;
  accent: string;
  desc: string;
  sheetUrl: string;
  headUrl: string;
  frontUrl: string;
  /** 시즌 최고 레벨(maxLevelEver) 해금 기준 — 한 번 해금하면 영구 소장 */
  unlockLevel: number;
  /** 추후 시즌 한정 캐릭터 확장용 */
  seasonOnly?: boolean;
  /** 해금 조건 안내 문구 (선택) */
  unlockNote?: string;
}

/** 6×4 그리드 24프레임 스프라이트 시트 규격 (HD: 셀 480×854 · 2880×3416 WebP, 정면 720×1280 WebP) */
export const AVATAR_SHEET = { cols: 6, rows: 4, frames: 24, cellW: 480, cellH: 854, aspect: 240 / 427 } as const;

const base = (id: string) => `/avatars/${id}`;

export const AVATARS: AvatarDef[] = [
  { id: 'fox', name: '여우', statLabel: '돌파력', accent: '#22D3EE', desc: '기회를 보면 누구보다 빠르게 달려드는 시안빛 돌격수', sheetUrl: `${base('fox')}/sheet_cut.webp`, headUrl: `${base('fox')}/head.webp`, frontUrl: `${base('fox')}/front_cut.webp` , unlockLevel: 10 },
  { id: 'lion', name: '사자', statLabel: '화력', accent: '#F5C044', desc: '한 번 물면 놓치지 않는 골드빛 해결사', sheetUrl: `${base('lion')}/sheet_cut.webp`, headUrl: `${base('lion')}/head.webp`, frontUrl: `${base('lion')}/front_cut.webp` , unlockLevel: 100 },
  { id: 'eagle', name: '독수리', statLabel: '마무리', accent: '#3B82F6', desc: '높은 곳에서 내려앉아 마지막 한 끗을 닫는 블루 피니셔', sheetUrl: `${base('eagle')}/sheet_cut.webp`, headUrl: `${base('eagle')}/head.webp`, frontUrl: `${base('eagle')}/front_cut.webp` , unlockLevel: 75 },
  { id: 'wolf', name: '늑대', statLabel: '지구력', accent: '#7DD3FC', desc: '긴 하루도 흔들림 없이 달리는 아이스블루 러너', sheetUrl: `${base('wolf')}/sheet_cut.webp`, headUrl: `${base('wolf')}/head.webp`, frontUrl: `${base('wolf')}/front_cut.webp` , unlockLevel: 20 },
  { id: 'bear', name: '곰', statLabel: '안정감', accent: '#F59E0B', desc: '언제나 묵직하게 제로를 막아내는 앰버 수호자', sheetUrl: `${base('bear')}/sheet_cut.webp`, headUrl: `${base('bear')}/head.webp`, frontUrl: `${base('bear')}/front_cut.webp` , unlockLevel: 30 },
  { id: 'owl', name: '부엉이', statLabel: '효율성', accent: '#8B5CF6', desc: '밤에도 눈을 뜨고 가장 짧은 길을 찾는 바이올렛 전략가', sheetUrl: `${base('owl')}/sheet_cut.webp`, headUrl: `${base('owl')}/head.webp`, frontUrl: `${base('owl')}/front_cut.webp` , unlockLevel: 60 },
  { id: 'tiger', name: '호랑이', statLabel: '승부사', accent: '#FB923C', desc: '이기는 판을 직감하는 오렌지 승부사', sheetUrl: `${base('tiger')}/sheet_cut.webp`, headUrl: `${base('tiger')}/head.webp`, frontUrl: `${base('tiger')}/front_cut.webp` , unlockLevel: 88 },
  { id: 'panda', name: '판다', statLabel: '밸런스', accent: '#34D399', desc: '어떤 날에도 흔들리지 않는 민트빛 균형 잡힌 플레이어', sheetUrl: `${base('panda')}/sheet_cut.webp`, headUrl: `${base('panda')}/head.webp`, frontUrl: `${base('panda')}/front_cut.webp` , unlockLevel: 1 },
  { id: 'cheetah', name: '치타', statLabel: '오픈런', accent: '#FDE047', desc: '문 열리는 순간 이미 현장에 도착한 네온옐로 스프린터', sheetUrl: `${base('cheetah')}/sheet_cut.webp`, headUrl: `${base('cheetah')}/head.webp`, frontUrl: `${base('cheetah')}/front_cut.webp` , unlockLevel: 45 },
  { id: 'shiba', name: '시바견', statLabel: '친화력', accent: '#FB7185', desc: '첫인사 한 마디로 마음을 여는 코랄빛 친화력 담당', sheetUrl: `${base('shiba')}/sheet_cut.webp`, headUrl: `${base('shiba')}/head.webp`, frontUrl: `${base('shiba')}/front_cut.webp` , unlockLevel: 1 },
];


/**
 * 3D 장식(crown/bolt/wings) 캐릭터별 좌표 — front_cut.webp 알파 실측(2026-12-31).
 * - headTopPct : 머리 실루엣 최상단 Y (% of wrap height) — u2netp 컷아웃 알파 > 0.5 첫 행
 * - shoulderPct: 어깨선 Y (neck 최소폭 → 어깨 확장 지점) — 날개 중심 높이
 * - headWidthPct: 머리 최상단 +6% 행의 머리 너비 (% of wrap width)
 * 2026-12-31: `scripts/measure-avatar-badges.py` 자동 실측으로 headTopPct/shoulderPct 검증(오차 0.5%p 이내).
 *            shoulderPct 4종(panda·eagle·tiger·lion)을 실측값으로 보정, headTopPct(왕관 정위치)는 무변경.
 */
export interface AvatarBadgeGeometry { headTopPct: number; shoulderPct: number; headWidthPct: number }
export const AVATAR_BADGE_GEOMETRY: Record<string, AvatarBadgeGeometry> = {
  shiba:   { headTopPct: 13.05, shoulderPct: 45, headWidthPct: 43.9 },
  panda:   { headTopPct: 11.24, shoulderPct: 42.3, headWidthPct: 52.9 },
  fox:     { headTopPct: 11.24, shoulderPct: 45, headWidthPct: 47.9 },
  wolf:    { headTopPct: 11.45, shoulderPct: 45, headWidthPct: 45.0 },
  bear:    { headTopPct: 14.06, shoulderPct: 43, headWidthPct: 51.1 },
  cheetah: { headTopPct: 13.45, shoulderPct: 43, headWidthPct: 49.6 },
  owl:     { headTopPct: 12.25, shoulderPct: 43, headWidthPct: 49.6 },
  eagle:   { headTopPct: 11.24, shoulderPct: 40.8, headWidthPct: 36.4 },
  tiger:   { headTopPct: 12.65, shoulderPct: 42.0, headWidthPct: 48.2 },
  lion:    { headTopPct: 8.43,  shoulderPct: 38.7, headWidthPct: 40.7 },
};
/** crown = 현재 40%의 52.5% 크기(21%), 머리 위 1.2% 갭 플로팅. 이미지 요소 높이 = 21% * (240/427) = 11.8% of wrapH, 내용 하단 = 요소의 90.6% (232/256) */
export const CROWN_WIDTH_PCT = 21;
export const CROWN_GAP_PCT = 1.2;
export const WINGS_WIDTH_PCT = 126;
export function badgeCssVars(avatarId?: string | null): Record<string, string> {
  const g = AVATAR_BADGE_GEOMETRY[getAvatar(avatarId).id];
  const crownHeightPct = CROWN_WIDTH_PCT * (240 / 427); // 11.80
  const crownTop = g.headTopPct - CROWN_GAP_PCT - crownHeightPct * (232 / 256);
  const wingsHeightPct = WINGS_WIDTH_PCT * (240 / 427); // 70.8
  const wingsTop = g.shoulderPct - wingsHeightPct * 0.5; // 내용 중심 = 요소 중심(62..194 대칭)
  return {
    '--crown-top': crownTop.toFixed(2) + '%',
    '--crown-w': CROWN_WIDTH_PCT + '%',
    '--wings-top': wingsTop.toFixed(2) + '%',
    '--wings-w': WINGS_WIDTH_PCT + '%',
    '--head-top': g.headTopPct + '%',
  };
}

const AVATAR_MAP: Record<string, AvatarDef> = Object.fromEntries(AVATARS.map(a => [a.id, a]));

/** 캐릭터 선택·해금 로드 정렬 순서 — 왼쪽 위부터 기본(무료) → Lv.10 → Lv.20 → … → Lv.100 */
export const AVATAR_UNLOCK_ORDER = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'cheetah', 'owl', 'eagle', 'tiger', 'lion'];
export const AVATARS_BY_UNLOCK: AvatarDef[] = [...AVATARS].sort(
  (a, b) => a.unlockLevel - b.unlockLevel
    || (AVATAR_UNLOCK_ORDER.indexOf(a.id) + 1 || 99) - (AVATAR_UNLOCK_ORDER.indexOf(b.id) + 1 || 99)
    || a.name.localeCompare(b.name, 'ko')
);
export function getAvatar(id?: string | null): AvatarDef {
  return (id && AVATAR_MAP[id]) || AVATARS[0];
}
export function avatarHeadUrl(id?: string | null): string { return getAvatar(id).headUrl; }
export function avatarFrontUrl(id?: string | null): string { return getAvatar(id).frontUrl; }
export function avatarSheetUrl(id?: string | null): string { return getAvatar(id).sheetUrl; }

function hashString(input: string): number {
  let h = 2166136261;
  const s = String(input || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** 최고 스탯(6종) → 잘 어울리는 기본 캐릭터 */
const TOP_STAT_AVATAR: Record<string, string> = {
  '돌파력': 'fox', '마무리': 'eagle', '화력': 'lion', '지구력': 'wolf', '안정감': 'bear', '효율성': 'owl',
};

type MemberLike = { id: string; full_name?: string | null; status?: string | null };
type RowLike = Record<string, any>;

/** 멤버별 최고 스탯 이름 (PlayerCard 6스탯과 같은 산식, 전체 업무일지 기준) */
export function topStatByMember(members: MemberLike[], reports: RowLike[]): Record<string, string> {
  const out: Record<string, string> = {};
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const score = (value: number, max: number) => Math.max(40, Math.min(99, Math.round(40 + Math.max(0, value) / max * 59)));
  for (const m of members || []) {
    const rows = (reports || []).filter(r => r && r.author_id === m.id);
    if (!rows.length) continue;
    const sum = (key: string) => rows.reduce((a, r) => a + n(r[key]), 0);
    const contacts = sum('contacts'), closes = sum('closes'), sales = sum('sales'), hours = sum('field_hours');
    const devRows = rows.filter(r => n(r.development_amount) < 100);
    const dev = devRows.reduce((a, r) => a + n(r.development_amount), 0);
    const devSales = devRows.reduce((a, r) => a + n(r.sales), 0);
    const days = new Set(rows.map(r => String(r.report_date || '').slice(0, 10)).filter(Boolean)).size;
    const positiveDays = new Set(rows.filter(r => n(r.sales) > 0).map(r => String(r.report_date || '').slice(0, 10))).size;
    const stats: Array<{ name: string; value: number | null }> = [
      { name: '돌파력', value: hours > 0 && contacts > 0 ? score(contacts / hours, 8) : null },
      { name: '마무리', value: contacts > 0 ? score(closes / contacts, 0.5) : null },
      { name: '화력', value: devSales > 0 ? score(dev / devSales, 2.5) : null },
      { name: '지구력', value: days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null },
      { name: '안정감', value: days > 0 ? score(positiveDays / days, 1) : null },
      { name: '효율성', value: hours > 0 && dev > 0 ? score(dev / hours, 10) : null },
    ].filter(s => s.value !== null) as Array<{ name: string; value: number }>;
    if (!stats.length) continue;
    out[m.id] = [...stats].sort((a, b) => b.value - a.value)[0].name;
  }
  return out;
}

/**
 * 멤버별 기본 캐릭터 배정(결정적, 승인 멤버 10명까지 서로 겹치지 않음).
 * 1순위: 최고 스탯에 맞는 캐릭터(비어 있을 때) · 남는 멤버는 id+이름 해시 순서로 남은 캐릭터를 채운다.
 */
export function assignAvatars(members: MemberLike[], reports: RowLike[] = []): Record<string, string> {
  const list = (members || []).filter(m => m && m.id);
  const out: Record<string, string> = {};
  if (!list.length) return out;
  const topStat = topStatByMember(list, reports);
  const order = [...list].sort((a, b) => hashString(`${a.id}|${a.full_name || ''}`) - hashString(`${b.id}|${b.full_name || ''}`) || String(a.id).localeCompare(String(b.id)));
  const used = new Set<string>();
  for (const m of order) {
    const preferred = TOP_STAT_AVATAR[topStat[m.id] || ''];
    if (preferred && !used.has(preferred)) { out[m.id] = preferred; used.add(preferred); }
  }
  for (const m of order) {
    if (out[m.id]) continue;
    const start = hashString(String(m.id)) % AVATARS.length;
    let picked = '';
    for (let i = 0; i < AVATARS.length; i++) {
      const id = AVATARS[(start + i) % AVATARS.length].id;
      if (!used.has(id)) { picked = id; break; }
    }
    if (!picked) picked = AVATARS[start].id;
    out[m.id] = picked;
    used.add(picked);
  }
  return out;
}

const OVERRIDE_KEY = 'champions-avatar-overrides-v1';

export function loadAvatarOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [uid, id] of Object.entries(parsed)) if (typeof id === 'string' && AVATAR_MAP[id]) out[uid] = id;
    return out;
  } catch { return {}; }
}

export function recordAvatarOverride(userId: string, avatarId: string): Record<string, string> {
  const prev = loadAvatarOverrides();
  const next = { ...prev, [userId]: avatarId };
  try { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(next)); } catch { /* 저장 불가 환경은 메모리 상태만 유지 */ }
  return next;
}

export function resolveAvatarId(memberId: string | null | undefined, assignments: Record<string, string>, overrides: Record<string, string>): string {
  if (!memberId) return AVATARS[0].id;
  const id = (overrides && overrides[memberId]) || (assignments && assignments[memberId]);
  return id && AVATAR_MAP[id] ? id : AVATARS[hashString(String(memberId)) % AVATARS.length].id;
}

/** 기본 무료 캐릭터 (Lv.1) */
export const FREE_AVATAR_IDS = ['shiba', 'panda'] as const;

/** 해금 배지 문구: 기본 / Lv.10 / Lv.100 */
export function avatarUnlockBadge(avatarOrId: string | AvatarDef): string {
  const a = typeof avatarOrId === 'string' ? getAvatar(avatarOrId) : avatarOrId;
  return a.unlockLevel <= 1 ? '기본' : 'Lv.' + a.unlockLevel;
}

/** 해금 여부 — 관리자는 테스트·미리보기용으로 10종 모두 선택 가능 */
export function isAvatarSelectable(avatarOrId: string | AvatarDef, maxLevelEver: number, isAdmin: boolean = false): boolean {
  if (isAdmin) return true;
  const a = typeof avatarOrId === 'string' ? getAvatar(avatarOrId) : avatarOrId;
  const lv = Number.isFinite(Number(maxLevelEver)) ? Math.max(1, Math.floor(Number(maxLevelEver))) : 1;
  return lv >= a.unlockLevel;
}

/** 잠긴 캐릭터 자리 표시용 기본 무료 캐릭터 (멤버별 결정적 배정) */
export function fallbackFreeAvatarId(userId?: string | null): string {
  const i = hashString(String(userId || '')) % FREE_AVATAR_IDS.length;
  return FREE_AVATAR_IDS[i];
}

/**
 * 실제 표시·장착에 쓸 캐릭터 id.
 * - 관리자: 현재 선택한 캐릭터 그대로 유지
 * - 일반 팀원: maxLevelEver로 해금됐으면 그대로, 잠겨 있으면 기본 무료 캐릭터(시바견/판다)로 안전 표시
 */
export function resolveEquippedAvatarId(userId: string | null | undefined, candidateId: string | null | undefined, maxLevelEver: number, isAdmin: boolean = false, fallbackId?: string): string {
  const candidate = candidateId && AVATAR_MAP[candidateId] ? candidateId : AVATARS[0].id;
  if (isAdmin || isAvatarSelectable(candidate, maxLevelEver, false)) return candidate;
  if (fallbackId && AVATAR_MAP[fallbackId] && getAvatar(fallbackId).unlockLevel <= 1) return fallbackId;
  return fallbackFreeAvatarId(userId);
}

