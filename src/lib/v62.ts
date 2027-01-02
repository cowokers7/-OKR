// v62 UX·비주얼 완성 패치 — 순수 계산 헬퍼 (칭호 도감 4탭 · 월간 목표 최근 기록 비교 · 이번 주 목표 요일별 기록 · 보상 미리보기)
//  · 모두 기존 데이터(업무일지 행 · 칭호 목록 · 포인트 설정)만 읽어 계산한다 (DB 변경 0)
import { normalizeDevelopmentAmount } from './monthly';
import { getTitleRewardPoints, getTitleRewardDiamonds, KR_REWARD_DIAMONDS, INITIATIVE_REWARD_DIAMONDS } from './points';
import { TITLE_DEFS } from './titles';

// ---------------------------------------------------------------------------
// 1) 칭호 도감 4탭 — 전체 · 월간 · 평생 · 달성임박(70% 이상 ~ 100% 미만)
// ---------------------------------------------------------------------------
export const TITLE_BOOK_TABS = ['전체', '월간', '평생', '달성임박'] as const;
export const NEAR_TITLE_MIN = 70;
export const NEAR_TITLE_TOP_N = 3;

const RARITY_RANK: Record<string, number> = { LEGEND: 4, EPIC: 3, RARE: 2, NORMAL: 1 };

export interface TitleBookViewResult {
  /** 화면에 그릴 칭호 목록(정렬 완료) */
  list: any[];
  /** 달성임박 탭에서 70% 이상이 하나도 없어 '가까운 Top 3' 를 대신 보여주는 중인지 */
  fallback: boolean;
  /** 70% 이상 ~ 100% 미만(진행률 높은 순) */
  near: any[];
}

/**
 * 칭호 도감 탭별 목록.
 * - 전체/월간/평생: 보유 우선 → 등급 → (미보유는 진행률 높은 순) → 이름
 * - 달성임박: 미보유 & 70% ≤ progress < 100 (진행률 내림차순). 0개면 가장 가까운 진행 중 Top 3.
 */
export function titleBookView(
  titles: any[] | null | undefined,
  filter: string,
  opts: { previewActive?: (t: any) => boolean } = {},
): TitleBookViewResult {
  const list0 = Array.isArray(titles) ? titles.filter(Boolean) : [];
  const previewActive = opts.previewActive || (() => false);
  const near = list0
    .filter((t) => !t.unlocked && Number(t.progress) >= NEAR_TITLE_MIN && Number(t.progress) < 100)
    .sort((a, b) => Number(b.progress) - Number(a.progress) || RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || String(a.name).localeCompare(String(b.name), 'ko'));
  if (filter === '달성임박') {
    if (near.length) return { list: near, fallback: false, near };
    const closest = list0
      .filter((t) => !t.unlocked && Number(t.progress) > 0 && Number(t.progress) < 100)
      .sort((a, b) => Number(b.progress) - Number(a.progress) || RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || String(a.name).localeCompare(String(b.name), 'ko'))
      .slice(0, NEAR_TITLE_TOP_N);
    return { list: closest, fallback: true, near };
  }
  const scoped = list0.filter((t) => filter === '전체' || (filter === '월간' && t.scope === 'monthly') || (filter === '평생' && t.scope === 'lifetime'));
  const sorted = scoped.slice().sort((a, b) =>
    Number(previewActive(b)) - Number(previewActive(a))
    || Number(b.unlocked) - Number(a.unlocked)
    || (RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0)
    || (!a.unlocked ? Number(b.progress) - Number(a.progress) : 0)
    || String(a.name).localeCompare(String(b.name), 'ko'));
  return { list: sorted, fallback: false, near };
}

// ---------------------------------------------------------------------------
// 2) 월간 목표 팝업 — 내 최근 기록 비교 (지난 달 실적 · 최근 최고 월 실적)
// ---------------------------------------------------------------------------
export interface MonthActual { ym: string; actual: number }

const isValidYm = (s: unknown): s is string => /^\d{4}-\d{2}$/.test(String(s || ''));

export function shiftYm(ym: string, delta: number): string {
  const [y, m] = String(ym).split('-').map(Number);
  const total = y * 12 + (m - 1) + delta;
  const yy = Math.floor(total / 12);
  const mm = (total % 12 + 12) % 12 + 1;
  return `${yy}-${String(mm).padStart(2, '0')}`;
}

/** 업무일지 행 → 월별 개발액 합계(만원) 목록 (오름차순 · 개발액 0인 달도 기록이 있으면 포함) */
export function monthlyHistoryOf(rows: any[] | null | undefined): MonthActual[] {
  const map = new Map<string, number>();
  for (const r of Array.isArray(rows) ? rows : []) {
    const ym = String(r && r.report_date || '').slice(0, 7);
    if (!isValidYm(ym)) continue;
    const dev = normalizeDevelopmentAmount(r && r.development_amount);
    map.set(ym, (map.get(ym) || 0) + dev);
  }
  return [...map.entries()]
    .map(([ym, actual]) => ({ ym, actual: Math.round(actual * 100) / 100 }))
    .sort((a, b) => a.ym.localeCompare(b.ym));
}

export interface MonthlyComparison {
  /** 업무일지 기록이 한 달이라도 있는지 (없으면 첫 달 응원 문구) */
  hasRecord: boolean;
  /** 기준 월의 지난 달 (YYYY-MM) */
  prevYm: string;
  /** 지난 달 실적 (기록 없으면 null) */
  lastMonth: MonthActual | null;
  /** 최근 6개월(지난 달 포함) 중 최고 월 실적 (기록 없으면 null) */
  best: MonthActual | null;
}

/** 월간 목표 팝업용 '내 최근 기록 비교' — 기준 월(YYYY-MM)의 지난 달 실적과 최근 6개월 최고 월 실적 */
export function monthlyComparison(rows: any[] | null | undefined, month: string): MonthlyComparison {
  const history = monthlyHistoryOf(rows);
  const prevYm = shiftYm(month, -1);
  const byYm = new Map(history.map((h) => [h.ym, h.actual]));
  const lastMonth = byYm.has(prevYm) ? { ym: prevYm, actual: byYm.get(prevYm) as number } : null;
  const windowStart = shiftYm(prevYm, -5);
  const recent = history.filter((h) => h.ym >= windowStart && h.ym <= prevYm && h.actual > 0);
  const best = recent.length
    ? recent.reduce((a, b) => (b.actual > a.actual || (b.actual === a.actual && b.ym > a.ym) ? b : a))
    : null;
  return { hasRecord: history.length > 0, prevYm, lastMonth, best };
}

/** '2026-12' → '12월' (연도가 다르면 '2026년 12월') */
export function monthShortLabel(ym: string, baseYm?: string): string {
  if (!isValidYm(ym)) return '';
  const [y, m] = ym.split('-');
  const baseYear = baseYm && isValidYm(baseYm) ? baseYm.slice(0, 4) : '';
  return baseYear && baseYear !== y ? `${y}년 ${Number(m)}월` : `${Number(m)}월`;
}

/** 만원 숫자 짧게 — 12.00 → 12, 6.40 → 6.4 */
export function fmtManwon(v: number | null | undefined): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  return String(Math.round(n * 100) / 100);
}

// ---------------------------------------------------------------------------
// 3) 이번 주 목표 팝업 — 월~일 요일별 기록
// ---------------------------------------------------------------------------
export const WEEK_DOW_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
export interface WeekDayCell {
  date: string;
  /** 0=월 … 6=일 */
  dow: number;
  label: string;
  /** 그날 개발액 합계(만원) */
  amount: number;
  /** 그날 업무일지 기록이 있는지 */
  hasRecord: boolean;
  isToday: boolean;
  isFuture: boolean;
  /** 이번 달 밖(지난달) 날짜 — 이번 주 합계에서 제외 */
  outsideMonth: boolean;
}

const addDays = (dateStr: string, delta: number): string => {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

/** KST 오늘 날짜(YYYY-MM-DD) 기준 월~일 7칸. 그 주가 이번 달을 벗어나면 outsideMonth 로 표시 */
export function weekDaysOf(todayKst: string, rows: any[] | null | undefined, uid?: string | null): WeekDayCell[] {
  const today = String(todayKst || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return [];
  const ym = today.slice(0, 7);
  const dowOf = (dateStr: string) => (new Date(dateStr + 'T00:00:00Z').getUTCDay() + 6) % 7; // 월=0
  const weekStart = addDays(today, -dowOf(today));
  const list = Array.isArray(rows) ? rows : [];
  const byDate = new Map<string, { amount: number; hasRecord: boolean }>();
  for (const r of list) {
    if (!r) continue;
    if (uid && r.author_id !== uid) continue;
    const d = String(r.report_date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const cur = byDate.get(d) || { amount: 0, hasRecord: false };
    cur.amount += normalizeDevelopmentAmount(r.development_amount);
    cur.hasRecord = true;
    byDate.set(d, cur);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const rec = byDate.get(date) || { amount: 0, hasRecord: false };
    const outsideMonth = date.slice(0, 7) !== ym;
    return {
      date, dow: i, label: WEEK_DOW_LABELS[i],
      amount: outsideMonth ? 0 : Math.round(rec.amount * 100) / 100,
      hasRecord: !outsideMonth && rec.hasRecord,
      isToday: date === today, isFuture: date > today, outsideMonth,
    };
  });
}

/** '1월 1일(금) ~ 1월 3일(일)' 같은 주간 범위 라벨 (월~일) */
export function weekRangeLabel(days: WeekDayCell[]): string {
  if (!days || days.length < 7) return '';
  const f = (d: WeekDayCell) => `${Number(d.date.slice(5, 7))}월 ${Number(d.date.slice(8, 10))}일(${d.label})`;
  return f(days[0]) + ' ~ ' + f(days[6]);
}

// ---------------------------------------------------------------------------
// 4) 달성 보상 미리보기 · 포인트 획득 안내
// ---------------------------------------------------------------------------
/** 목표 100% 달성 시 받는 월간 칭호 + 포인트 + 다이아 (초과 달성 120% 보너스 포함) */
export function monthlyRewardPreview(settings: any, titleRewards?: Record<string, number> | null) {
  const st = settings || undefined;
  const pts = getTitleRewardPoints('monthly_finisher', 'EPIC', st, titleRewards || null);
  const overPts = getTitleRewardPoints('overachiever', 'LEGEND', st, titleRewards || null);
  const defOf = (id: string) => TITLE_DEFS.find((d: any) => d.id === id) || null;
  const fin = defOf('monthly_finisher');
  const over = defOf('overachiever');
  // v68: 기존 등급별 다이아(DIAMOND_RULES.titleRarity) + 전환 다이아(reward_diamonds · 10P = 1💎) 합산
  const newDia = getTitleRewardDiamonds('monthly_finisher', 'EPIC', st, titleRewards || null);
  const overDia = getTitleRewardDiamonds('overachiever', 'LEGEND', st, titleRewards || null);
  return {
    title: { id: 'monthly_finisher', name: fin ? fin.name : '월간 완주자', emoji: fin ? fin.icon : '', rarity: fin ? fin.rarity : 'EPIC' },
    points: pts,
    diamonds: 500 + newDia, // v68: EPIC 등급 다이아 500 + 전환 다이아(150) = 650💎
    over: { id: 'overachiever', name: over ? over.name : '초과 달성자', emoji: over ? over.icon : '', rarity: over ? over.rarity : 'LEGEND', points: overPts, diamonds: 1000 + overDia },
  };
}

/** 포인트 내역·안내 모달의 '이렇게 쌓여요' 요약 (포인트 설정값 기준) */
export function pointsEarnGuide(settings: any): Array<{ key: string; label: string; points: number; diamonds: number }> {
  const s = settings || {};
  const n = (v: any, def: number) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : def);
  // v68: 포인트 절반 + 다이아 전환 (initiative 250P·💎25 / KR 1,500P·💎150)
  return [
    { key: 'daily_report', label: '일지 쓰기', points: n(s.daily_report_points, 50), diamonds: 0 },
    { key: 'initiative', label: '실행 과제 완료', points: n(s.initiative_points, 250), diamonds: INITIATIVE_REWARD_DIAMONDS },
    { key: 'kr', label: '핵심 결과 달성', points: n(s.kr_points, 1500), diamonds: KR_REWARD_DIAMONDS },
  ];
}
