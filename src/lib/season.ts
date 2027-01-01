// 2027 Q1 분기 시즌 XP · 레벨(Lv.1~100) 계산 엔진
// - 시즌 기준: 2027-01-01 00:00 (KST)부터 분기별(Q1 1~3월 · Q2 4~6월 · Q3 7~9월 · Q4 10~12월) 운영
// - 2026-12-31 이전 기록은 소급 해금에 사용하지 않는다 (2027-01-01 Q1 · Lv.1 공평 출발)
// - XP 적립: 출근(일지 1일당) +100 · 세일즈(1건당) +30 · 개발액(1만원당) +10 (소수점 반올림)
//   컨택·클로즈는 XP에서 완전 제외 (숫자 채우기 방지)
// - 레벨 곡선: 고정 140 XP / 레벨 · Lv.1 ~ Lv.100 (MAX)
//   v57: 175 → 140 XP (20% 완화) — 중견·신입도 꾸준히 뛰면 타이(Lv.88)·레오(Lv.100)가 보이는 곡선
// - v57: Lv.100 도달 후 추가 XP는 300 XP마다 오버레벨 보너스 상자 1개 (서버 claim_overlevel_bonus 가 검증)
// - v41: 개발액은 monthly.normalizeDevelopmentAmount 와 같은 규칙(0 < x < 100 만 반영 · >=100 이상치 0 처리)으로 합산한다.
import { normalizeDevelopmentAmount } from './monthly';

export const SEASON_EPOCH = '2027-01-01'; // KST 기준 시즌 시작일
export const SEASON_EPOCH_YEAR = 2027;
export const SEASON_STEP_XP = 140;
export const SEASON_MAX_LEVEL = 100;
/** Lv.100 도달에 필요한 누적 XP (99 × 140 = 13,860) */
export const SEASON_MAX_XP = (SEASON_MAX_LEVEL - 1) * SEASON_STEP_XP;
/** Lv.100 초과 XP 1상자당 요구량 */
export const SEASON_OVERLEVEL_BOX_XP = 300;
export const SEASON_XP_RULES = {
  attendancePerDay: 100, // 출근(업무일지 1일당) +100 XP
  salePerCount: 30, // 세일즈 1건당 +30 XP
  developmentPerManwon: 10, // 개발액 1만원당 +10 XP
} as const;

export interface SeasonInfo {
  seasonKey: string; // '2027-Q1'
  year: number;
  quarter: number; // 1~4
  seasonLabel: string; // '2027 Q1'
  shortLabel: string; // 'Q1'
  startDate: string; // '2027-01-01'
  endDate: string; // '2027-03-31'
  months: string[]; // ['2027-01','2027-02','2027-03']
  beforeSeason: boolean; // 아직 시즌 시작 전(2026년 → 다가오는 2027 Q1)
}

export interface SeasonXpBreakdown {
  attendanceDays: number;
  attendanceXp: number;
  sales: number;
  salesXp: number;
  development: number;
  developmentXp: number;
  xp: number;
}

export interface MemberSeasonStats {
  seasonKey: string;
  seasonLabel: string;
  shortLabel: string;
  year: number;
  quarter: number;
  startDate: string;
  endDate: string;
  beforeSeason: boolean;
  xp: number;
  level: number;
  currentInLevel: number;
  stepXp: number;
  progressPct: number;
  maxed: boolean;
  xpToNext: number;
  /** v57: Lv.100 초과 XP · 보너스 상자 진행도 */
  overlevelXp: number;
  overlevelBoxes: number;
  boxProgress: number;
  boxProgressPct: number;
  xpToNextBox: number;
  maxLevelEver: number;
  attendanceDays: number;
  sales: number;
  development: number;
  breakdown: SeasonXpBreakdown;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const QUARTER_END_DAY = ['03-31', '06-30', '09-30', '12-31'];

/** 분기 정보 생성 (year >= 2027) */
export function seasonInfoOf(year: number, quarter: number): SeasonInfo {
  const q = Math.min(4, Math.max(1, Math.floor(Number(quarter) || 1)));
  const y = Math.floor(Number(year) || SEASON_EPOCH_YEAR);
  const months = [(q - 1) * 3 + 1, (q - 1) * 3 + 2, (q - 1) * 3 + 3].map((m) => `${y}-${pad2(m)}`);
  return {
    seasonKey: `${y}-Q${q}`,
    year: y,
    quarter: q,
    seasonLabel: `${y} Q${q}`,
    shortLabel: `Q${q}`,
    startDate: `${y}-${pad2((q - 1) * 3 + 1)}-01`,
    endDate: `${y}-${QUARTER_END_DAY[q - 1]}`,
    months,
    beforeSeason: false,
  };
}

/** KST 기준 연·월 (now는 Date/타임스탬프/ISO 문자열 허용) */
function kstYearMonth(now: Date | number | string = new Date()): { year: number; month: number } {
  const d = now instanceof Date ? now : new Date(now);
  const t = d.getTime();
  if (!Number.isFinite(t)) {
    const fallback = new Date();
    const fb = new Date(fallback.getTime() + 9 * 3600 * 1000);
    return { year: fb.getUTCFullYear(), month: fb.getUTCMonth() + 1 };
  }
  const kst = new Date(t + 9 * 3600 * 1000);
  return { year: kst.getUTCFullYear(), month: kst.getUTCMonth() + 1 };
}

/** 현재 분기 시즌. 2027-01-01 이전에는 다가오는 2027 Q1(pre-season)을 돌려준다. */
export function getCurrentSeason(now: Date | number | string = new Date()): SeasonInfo {
  const { year, month } = kstYearMonth(now);
  if (year < SEASON_EPOCH_YEAR) {
    return { ...seasonInfoOf(SEASON_EPOCH_YEAR, 1), beforeSeason: true };
  }
  const quarter = Math.floor((month - 1) / 3) + 1;
  return seasonInfoOf(year, quarter);
}

/** report_date(YYYY-MM-DD)가 속한 시즌. 2027-01-01 이전 날짜는 null (소급 제외) */
export function seasonOfDate(dateStr: unknown): SeasonInfo | null {
  const d = String(dateStr ?? '').slice(0, 10);
  const m = d.match(/^(\d{4})-(\d{2})-\d{2}$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (!(year >= SEASON_EPOCH_YEAR) || !(month >= 1 && month <= 12)) return null;
  return seasonInfoOf(year, Math.floor((month - 1) / 3) + 1);
}

const toPositiveNumber = (v: unknown): number => {
  const num = Number(v);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const dateOf = (row: any): string => String(row?.report_date ?? '').slice(0, 10);

/** 해당 시즌 업무일지 rows의 XP 계산 (출근·세일즈·개발액만 · 컨택·클로즈 제외) */
export function computeSeasonXp(rows: any[]): SeasonXpBreakdown {
  const list = Array.isArray(rows) ? rows : [];
  const days = new Set<string>();
  let sales = 0;
  let development = 0;
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const d = dateOf(r);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) days.add(d);
    sales += toPositiveNumber(r.sales);
    // v41 #16·#26: 원 단위 오입력(>=100)은 0 처리 — 시즌 레벨 MAX 폭등 방지 (monthly.ts 와 동일 규칙)
    development += normalizeDevelopmentAmount(r.development_amount);
  }
  const attendanceDays = days.size;
  const attendanceXp = attendanceDays * SEASON_XP_RULES.attendancePerDay;
  const salesXp = Math.round(sales * SEASON_XP_RULES.salePerCount);
  const developmentXp = Math.round(development * SEASON_XP_RULES.developmentPerManwon);
  return {
    attendanceDays,
    attendanceXp,
    sales,
    salesXp,
    development,
    developmentXp,
    xp: attendanceXp + salesXp + developmentXp,
  };
}

export interface LevelProgress {
  level: number;
  currentInLevel: number;
  stepXp: number;
  progressPct: number;
  maxed: boolean;
  xp: number;
  xpToNext: number;
  overlevelXp: number;
  overlevelBoxes: number;
  boxProgress: number;
  boxProgressPct: number;
  xpToNextBox: number;
}

/** xp → 레벨 (고정 140 XP / 레벨, Lv.1 ~ Lv.100 MAX · Lv.100 이후 300 XP마다 보너스 상자) */
export function levelFromXp(xp: unknown): LevelProgress {
  const raw = Number(xp);
  const safeXp = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  const level = Math.min(SEASON_MAX_LEVEL, 1 + Math.floor(safeXp / SEASON_STEP_XP));
  const maxed = level >= SEASON_MAX_LEVEL;
  const currentInLevel = maxed ? SEASON_STEP_XP : safeXp % SEASON_STEP_XP;
  const progressPct = maxed ? 100 : Math.floor((currentInLevel / SEASON_STEP_XP) * 100);
  const xpToNext = maxed ? 0 : SEASON_STEP_XP - currentInLevel;
  const overlevelXp = maxed ? Math.max(0, safeXp - SEASON_MAX_XP) : 0;
  const overlevelBoxes = maxed ? Math.floor(overlevelXp / SEASON_OVERLEVEL_BOX_XP) : 0;
  const boxProgress = maxed ? overlevelXp % SEASON_OVERLEVEL_BOX_XP : 0;
  const boxProgressPct = maxed ? Math.floor((boxProgress / SEASON_OVERLEVEL_BOX_XP) * 100) : 0;
  const xpToNextBox = maxed ? SEASON_OVERLEVEL_BOX_XP - boxProgress : 0;
  return { level, currentInLevel, stepXp: SEASON_STEP_XP, progressPct, maxed, xp: safeXp, xpToNext, overlevelXp, overlevelBoxes, boxProgress, boxProgressPct, xpToNextBox };
}

function inSeason(row: any, season: SeasonInfo): boolean {
  const d = dateOf(row);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return season.months.includes(d.slice(0, 7));
}

/** 시즌 시작 전(기본값) */
export function defaultSeasonStats(now: Date | number | string = new Date()): MemberSeasonStats {
  const season = getCurrentSeason(now);
  const lv = levelFromXp(0);
  return {
    seasonKey: season.seasonKey,
    seasonLabel: season.seasonLabel,
    shortLabel: season.shortLabel,
    year: season.year,
    quarter: season.quarter,
    startDate: season.startDate,
    endDate: season.endDate,
    beforeSeason: season.beforeSeason,
    xp: 0,
    level: lv.level,
    currentInLevel: lv.currentInLevel,
    stepXp: lv.stepXp,
    progressPct: lv.progressPct,
    maxed: lv.maxed,
    xpToNext: lv.xpToNext,
    overlevelXp: lv.overlevelXp,
    overlevelBoxes: lv.overlevelBoxes,
    boxProgress: lv.boxProgress,
    boxProgressPct: lv.boxProgressPct,
    xpToNextBox: lv.xpToNextBox,
    maxLevelEver: lv.level,
    attendanceDays: 0,
    sales: 0,
    development: 0,
    breakdown: { attendanceDays: 0, attendanceXp: 0, sales: 0, salesXp: 0, development: 0, developmentXp: 0, xp: 0 },
  };
}

/**
 * 멤버 1명의 현재 분기 시즌 스탯 + 역대(2027-01-01 이후 분기) 최고 레벨.
 * maxLevelEver: 2027-01-01 이후 분기별 레벨 중 최댓값 — 한 번 해금한 캐릭터는 영구 소장.
 */
export function computeMemberSeasonStats(
  reports: any[] | null | undefined,
  userId: string | null | undefined,
  now: Date | number | string = new Date()
): MemberSeasonStats {
  const season = getCurrentSeason(now);
  const base = defaultSeasonStats(now);
  if (!userId) return base;
  const list = Array.isArray(reports) ? reports : [];
  const userRows = list.filter((r) => r && r.author_id === userId);

  const currentRows = userRows.filter((r) => inSeason(r, season));
  const breakdown = computeSeasonXp(currentRows);
  const lv = levelFromXp(breakdown.xp);

  // 2027-01-01 이후 분기별 XP 집계 → 역대 최고 레벨 (소급 해금 없음)
  const bySeason = new Map<string, any[]>();
  for (const r of userRows) {
    const d = dateOf(r);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < SEASON_EPOCH) continue;
    const s = seasonOfDate(d);
    if (!s) continue;
    const arr = bySeason.get(s.seasonKey);
    if (arr) arr.push(r);
    else bySeason.set(s.seasonKey, [r]);
  }
  let maxLevelEver = lv.level;
  for (const [key, rows] of bySeason) {
    if (key === season.seasonKey) continue; // 현재 시즌은 lv.level로 이미 반영
    const prev = levelFromXp(computeSeasonXp(rows).xp);
    if (prev.level > maxLevelEver) maxLevelEver = prev.level;
  }

  return {
    seasonKey: season.seasonKey,
    seasonLabel: season.seasonLabel,
    shortLabel: season.shortLabel,
    year: season.year,
    quarter: season.quarter,
    startDate: season.startDate,
    endDate: season.endDate,
    beforeSeason: season.beforeSeason,
    xp: breakdown.xp,
    level: lv.level,
    currentInLevel: lv.currentInLevel,
    stepXp: lv.stepXp,
    progressPct: lv.progressPct,
    maxed: lv.maxed,
    xpToNext: lv.xpToNext,
    overlevelXp: lv.overlevelXp,
    overlevelBoxes: lv.overlevelBoxes,
    boxProgress: lv.boxProgress,
    boxProgressPct: lv.boxProgressPct,
    xpToNextBox: lv.xpToNextBox,
    maxLevelEver,
    attendanceDays: breakdown.attendanceDays,
    sales: breakdown.sales,
    development: breakdown.development,
    breakdown,
  };
}

/** 전체 멤버(또는 지정 id 목록) 시즌 스탯 맵 */
export function computeSeasonStatsByMember(
  reports: any[] | null | undefined,
  userIds?: string[] | null,
  now: Date | number | string = new Date()
): Record<string, MemberSeasonStats> {
  const list = Array.isArray(reports) ? reports : [];
  const ids = Array.isArray(userIds) && userIds.length
    ? userIds.filter(Boolean)
    : [...new Set(list.map((r) => r && r.author_id).filter(Boolean))];
  const out: Record<string, MemberSeasonStats> = {};
  for (const id of ids) out[id] = computeMemberSeasonStats(list, id, now);
  return out;
}

/** 공개 로스터 RPC가 돌려준 시즌 레벨·XP로 화면용 시즌 스탯을 만든다(타인 프로필 표시용) */
export function seasonStatsFromPublic(level: unknown, xp: unknown, now: Date | number | string = new Date()): MemberSeasonStats {
  const season = getCurrentSeason(now);
  const lv = levelFromXp(xp);
  const safeLevel = Number.isFinite(Number(level)) && Number(level) >= 1 ? Math.min(SEASON_MAX_LEVEL, Math.floor(Number(level))) : lv.level;
  const maxed = safeLevel >= SEASON_MAX_LEVEL;
  const safeXp = Number.isFinite(Number(xp)) && Number(xp) > 0 ? Math.floor(Number(xp)) : 0;
  const currentInLevel = maxed ? SEASON_STEP_XP : safeXp % SEASON_STEP_XP;
  const overlevelXp = maxed ? Math.max(0, safeXp - SEASON_MAX_XP) : 0;
  const overlevelBoxes = maxed ? Math.floor(overlevelXp / SEASON_OVERLEVEL_BOX_XP) : 0;
  const boxProgress = maxed ? overlevelXp % SEASON_OVERLEVEL_BOX_XP : 0;
  return {
    ...defaultSeasonStats(now),
    seasonKey: season.seasonKey, seasonLabel: season.seasonLabel, shortLabel: season.shortLabel,
    beforeSeason: season.beforeSeason,
    xp: safeXp, level: safeLevel, currentInLevel, stepXp: SEASON_STEP_XP,
    progressPct: maxed ? 100 : Math.floor((currentInLevel / SEASON_STEP_XP) * 100),
    maxed, xpToNext: maxed ? 0 : SEASON_STEP_XP - currentInLevel,
    overlevelXp, overlevelBoxes, boxProgress,
    boxProgressPct: maxed ? Math.floor((boxProgress / SEASON_OVERLEVEL_BOX_XP) * 100) : 0,
    xpToNextBox: maxed ? SEASON_OVERLEVEL_BOX_XP - boxProgress : 0,
    maxLevelEver: safeLevel,
  };
}
