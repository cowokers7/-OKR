// v45 — 목표(우리 지점 전광판) · 미션(내 퀘스트 2안) 순수 계산 라이브러리
//  - 2027 Q1 O1(매출 900만 분산) · O2(퀄리티) · O3(운영) 마일스톤과 내 퀘스트(일간/주간/월간)를 계산한다.
//  - 화면에 타인의 금액·건수·포인트를 만들지 않는다. O1 팀원 보드 % 는 서버 RPC(get_branch_o1_progress_pct)만 사용.
//  - 포인트: DB 룰이 있는 것(일지 +100P · 실행 과제 +500P · KR +3,000P)만 coin 배지를 단다.
//           주간 페이스·월간 KR 은 v66 마일스톤(evaluate_goal_milestones RPC)이 단계별 보상을 지급한다.
//           v73 부터 O2(19,000원+ 달성일 5·10·15일) · O3(업무일지 등록 100·150·200회) 지점 공통
//           마일스톤도 같은 RPC 가 대상 10명 보상함에 자동 적립한다(O1 월간 50·75·100% 와 동일 배점).
//           공 스매셔·제로일·지점 돌파는 지급 룰이 아직 없으므로 soon(준비중)로 표시만 한다.
import { detectAutoMetric, countWeekdays } from './krAuto';
import { KR_REWARD_DIAMONDS, INITIATIVE_REWARD_DIAMONDS } from './points';

// v53 B4: O1·O2·O3 고정 UUID 하드코딩 제거 — 현재 KST 분기(YYYY-QN) 또는 최신 활성 목표의
// 코드·제목·KR 패턴으로 동적 매칭한다 (4/1·7/1·10/1·해 넘김에도 새 목표를 바로 인식).
const KST_MS = 9 * 3600 * 1000;
/** KST 기준 분기 코드 — 예: 2027-01-15 → '2027-Q1' */
export function kstQuarterOf(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + KST_MS);
  const y = kst.getUTCFullYear(), m = kst.getUTCMonth() + 1;
  return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
}
/** KST 기준 분기 시작일 — 예: '2027-Q2' → '2027-04-01' */
export function quarterStartDate(quarter: string): string {
  const m = /^(\d{4})-Q([1-4])$/.exec(String(quarter || ''));
  if (!m) return kstTodayOf(new Date()).slice(0, 7) + '-01';
  const month = (Number(m[2]) - 1) * 3 + 1;
  return `${m[1]}-${String(month).padStart(2, '0')}-01`;
}
function createdAsc(list: any[]): any[] {
  return [...list].sort((a, b) => String(a?.created_at || '').localeCompare(String(b?.created_at || '')) || String(a?.id || '').localeCompare(String(b?.id || '')));
}
/** 현재 분기(또는 최신 활성 분기)의 목표 목록 — 분기 전환 후 새 목표를 우선한다 */
export function activeQuarterObjectives(objectives: any[], now: Date = new Date()): any[] {
  const today = kstTodayOf(now);
  const q = kstQuarterOf(now);
  const all = (objectives || []).filter(Boolean);
  const live = all.filter((o) => o.objective_status !== 'completed');
  const pool = live.length ? live : all;
  const cur = pool.filter((o) => String(o.period || '') === q);
  if (cur.length) return createdAsc(cur);
  const dated = pool.filter((o) => {
    const s = String(o.start_date || '').slice(0, 10), e = String(o.end_date || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && /^\d{4}-\d{2}-\d{2}$/.test(e) && s <= today && today <= e;
  });
  if (dated.length) return createdAsc(dated);
  const latest = pool.reduce((mx, o) => { const p = String(o.period || o.start_date || ''); return p > mx ? p : mx; }, '');
  const latestList = latest ? pool.filter((o) => String(o.period || o.start_date || '') === latest) : [];
  return createdAsc(latestList.length ? latestList : pool);
}
export interface CoreObjectives { o1: any | null; o2: any | null; o3: any | null; list: any[] }
/** 현재 분기 목표들 중 O1(매출·월 개발)·O2(건당·퀄리티)·O3(누락 제로·등록률)를 코드/제목/KR 패턴으로 찾는다 */
export function resolveCoreObjectives(objectives: any[], now: Date = new Date()): CoreObjectives {
  const list = activeQuarterObjectives(objectives, now);
  const krs = (o: any) => (Array.isArray(o?.key_results) ? o.key_results : []);
  const shared = (k: any) => k && (k.is_shared === true || k.is_common === true);
  const o1 = list.find((o) => krs(o).some((k: any) => shared(k) && detectAutoMetric(k) === 'branch_monthly_dev'))
    || list.find((o) => krs(o).some((k: any) => k && k.owner_id && !shared(k) && detectAutoMetric(k) === 'dev_sum'))
    || list.find((o) => /매출|체급|월\s*개발|성장/.test(String(o.title || '')))
    || list[0] || null;
  const o3 = list.find((o) => o !== o1 && krs(o).some((k: any) => {
    const m = detectAutoMetric(k);
    return m === 'report_registration' || m === 'report_registration_person_days' || m === 'weekday_attendance_person_days' || /누락|등록률|업무일지\s*등록|평일\s*출근/.test(String(k.title || ''));
  }))
    || list.find((o) => o !== o1 && /누락|운영\s*체계|제로/.test(String(o.title || '')))
    || null;
  const o2 = list.find((o) => o !== o1 && o !== o3 && krs(o).some((k: any) => {
    const m = detectAutoMetric(k);
    return m === 'branch_zero_rate' || m === 'branch_avg_dev_won' || m === 'branch_zero_clear_days' || m === 'branch_normal_sales' || m === 'branch_avg_target_days';
  }))
    || list.find((o) => o !== o1 && o !== o3 && /건당|어마운트|퀄리티|품질/.test(String(o.title || '')))
    || list.find((o) => o !== o1 && o !== o3)
    || null;
  return { o1, o2, o3, list };
}
export function objectiveByCode(objectives: any[], code: 'O1' | 'O2' | 'O3', now: Date = new Date()): any | null {
  const core = resolveCoreObjectives(objectives, now);
  return code === 'O1' ? core.o1 : code === 'O2' ? core.o2 : core.o3;
}
export function sharedKrsOfObjective(objective: any): any[] {
  return (Array.isArray(objective?.key_results) ? objective.key_results : []).filter((k: any) => k && (k.is_shared === true || k.is_common === true));
}

export interface BranchMonthRow {
  ym: string; report_count: number; dev_sum: number; sales_sum: number; zero_count: number;
}
export interface BranchSummaryLike {
  eligible_count?: number | null;
  months?: Array<Partial<BranchMonthRow>> | null;
  days?: Array<{ d: string; n: number; sales_sum?: number; dev_sum?: number; zero_clear?: number; worked?: number }> | null;
}

export const num = (v: any): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const round1 = (v: number) => Math.round(v * 10) / 10;
export const round2 = (v: number) => Math.round(v * 100) / 100;
export const clampPct = (v: number) => Math.max(0, Math.min(100, Math.round(num(v))));
/** 개발액 이상치 단일 규칙(v41): 0 < x < 100 만 정상 개발액(만원) */
export const normalizeDev = (v: any): number => {
  const n = num(v);
  return n > 0 && n < 100 ? n : 0;
};
export const fmtMan = (v: number): string => {
  const r = round1(num(v));
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
export const fmtWon = (v: number): string => Math.round(num(v)).toLocaleString('en-US');
/** v70: 링커스 현장 하루 세일즈 건수 별칭 — 2건=벨링어 · 3건=공 스매셔 · 4건=4공 · 5건=혼 · 6건+=N혼 */
export function salesCountLabel(v: any): string {
  const n = Math.floor(num(v));
  if (n === 2) return '벨링어';
  if (n === 3) return '공 스매셔';
  if (n === 4) return '4공';
  if (n === 5) return '혼';
  if (n >= 6) return n + '혼';
  return '';
}

export function kstTodayOf(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
export function addDaysStr(dateStr: string, days: number): string {
  const t = Date.parse(dateStr + 'T00:00:00Z');
  if (!Number.isFinite(t)) return dateStr;
  return new Date(t + days * 86400000).toISOString().slice(0, 10);
}

export function objectiveById(objectives: any[], id: string): any | null {
  return (objectives || []).find((o) => o && o.id === id) || null;
}
export function krsOf(objectives: any[], id: string): any[] {
  const o = objectiveById(objectives, id);
  return Array.isArray(o?.key_results) ? o.key_results : [];
}
export function sharedKrsOf(objectives: any[], id: string): any[] {
  return krsOf(objectives, id).filter((k) => k && (k.is_shared === true || k.is_common === true));
}
export function findO1CommonKr(objectives: any[], now: Date = new Date()): any | null {
  const o1 = resolveCoreObjectives(objectives, now).o1;
  return krsOfObjective(o1).find(
    (k) => k && (k.is_shared === true || k.is_common === true) && detectAutoMetric(k) === 'branch_monthly_dev'
  ) || null;
}
export function findO1PersonalKr(objectives: any[], uid: string, now: Date = new Date()): any | null {
  if (!uid) return null;
  const o1 = resolveCoreObjectives(objectives, now).o1;
  return krsOfObjective(o1).find(
    (k) => k && k.owner_id === uid && k.is_shared !== true && k.is_common !== true && detectAutoMetric(k) === 'dev_sum'
  ) || null;
}
function krsOfObjective(o: any): any[] {
  return Array.isArray(o?.key_results) ? o.key_results : [];
}

export function monthRowOf(summary: BranchSummaryLike | null | undefined, ym: string): BranchMonthRow {
  const m = summary && Array.isArray(summary.months)
    ? summary.months.find((x) => String(x?.ym || '') === ym)
    : null;
  return m
    ? { ym, report_count: num(m.report_count), dev_sum: num(m.dev_sum), sales_sum: num(m.sales_sum), zero_count: num(m.zero_count) }
    : { ym, report_count: 0, dev_sum: 0, sales_sum: 0, zero_count: 0 };
}

// ---------------------------------------------------------------------------
// O1 / O2 / O3 마일스톤
// ---------------------------------------------------------------------------
export interface MilestoneNode { value: number; label: string; done: boolean; goal: boolean }
export function o1Milestone(devMan: number, target: number) {
  const tgt = num(target) > 0 ? num(target) : 900;
  const cur = round2(num(devMan));
  const pctRaw = tgt > 0 ? Math.round((cur / tgt) * 100) : 0;
  const nodes: MilestoneNode[] = [1, 2, 3].map((i) => {
    const value = (tgt * i) / 3;
    return { value, label: fmtMan(value) + '만', done: cur + 1e-9 >= value, goal: i === 3 };
  });
  return {
    cur, target: tgt, pct: Math.max(0, pctRaw), barPct: clampPct(pctRaw),
    curText: fmtMan(cur) + '만', nodes,
  };
}

export function o2Milestone(avgDays: number, target: number = 15) {
  const tgt = num(target) > 0 ? num(target) : 15;
  const cur = Math.max(0, Math.round(num(avgDays)));
  const pctRaw = tgt > 0 ? Math.round((cur / tgt) * 100) : 0;
  const nodes: MilestoneNode[] = [1, 2, 3].map((i) => {
    const value = Math.round((tgt * i) / 3);
    return { value, label: fmtMan(value) + '일', done: cur + 1e-9 >= value, goal: i === 3 };
  });
  return {
    cur, target: tgt, pct: Math.max(0, pctRaw), barPct: clampPct(pctRaw),
    curText: cur + '일', nodes,
  };
}

/** v71 O3 누적 이정표 — 업무일지 등록 횟수 (회 · 반·3/4·목표) */
export function o3Milestone(personDays: number, target: number = 200) {
  const tgt = num(target) > 0 ? num(target) : 200;
  const cur = Math.max(0, Math.round(num(personDays)));
  const pctRaw = tgt > 0 ? Math.round((cur / tgt) * 100) : 0;
  const nodes: MilestoneNode[] = [tgt / 2, (tgt * 3) / 4, tgt].map((value, i) => ({
    value, label: fmtMan(value) + '회', done: cur + 1e-9 >= value, goal: i === 2,
  }));
  return {
    cur, target: tgt, pct: Math.max(0, pctRaw), barPct: clampPct(pctRaw),
    curText: cur + '회', nodes,
  };
}

export function o2Summary(branchSummary: BranchSummaryLike | null | undefined, ym: string, objectives: any[], now: Date = new Date()) {
  const row = monthRowOf(branchSummary, ym);
  const pending = row.report_count === 0;
  const today = kstTodayOf(now);
  const avgWon = !pending && row.sales_sum > 0 ? Math.round((row.dev_sum * 10000) / row.sales_sum) : 0;
  const zeroRate = pending ? 0 : round1((row.zero_count / row.report_count) * 100);
  const coreO2 = resolveCoreObjectives(objectives, now).o2;
  const o2Krs = krsOfObjective(coreO2);

  const zkr = o2Krs.find(
    (k) => k && k.is_shared === true && detectAutoMetric(k) === 'branch_zero_rate'
  ) || null;
  const zeroTarget = zkr ? num(zkr.target_value) : 15;
  const zeroBaseline = zkr && zkr.baseline_value !== null && zkr.baseline_value !== undefined ? num(zkr.baseline_value) : 24.4;
  let zeroPct = 0;
  if (!pending) {
    if (zeroRate <= zeroTarget) zeroPct = 100;
    else if (zeroBaseline > zeroTarget) zeroPct = clampPct(((zeroBaseline - zeroRate) / (zeroBaseline - zeroTarget)) * 100);
  }

  const qkr = o2Krs.find(
    (k) => k && k.is_shared === true && detectAutoMetric(k) === null && /즉탈|비고/.test(String(k.title || ''))
  ) || null;
  const qTarget = qkr ? num(qkr.target_value) : 1;
  const qCurrent = qkr ? num(qkr.current_value) : 0;
  const qBaseline = qkr && qkr.baseline_value !== null && qkr.baseline_value !== undefined ? num(qkr.baseline_value) : qCurrent;
  let qPct = 0;
  if (qkr) {
    if (qCurrent <= qTarget) qPct = 100;
    else if (qBaseline > qTarget) qPct = clampPct(((qBaseline - qCurrent) / (qBaseline - qTarget)) * 100);
  }

  // v71 누적형 — 해당 월 평일 days[] 를 오늘까지 합산 (0% → 100% 단조 증가)
  let zeroClear = 0, normalSales = 0, avgDays = 0;
  for (const r of (branchSummary?.days || [])) {
    const d = String(r?.d || '').slice(0, 10);
    if (d.slice(0, 7) !== ym || d > today) continue;
    const ss = num(r?.sales_sum);
    const dev = num(r?.dev_sum);
    zeroClear += r?.zero_clear === undefined || r?.zero_clear === null ? 0 : num(r?.zero_clear);
    normalSales += ss;
    if (ss > 0 && (dev * 10000) / ss >= 19000) avgDays += 1;
  }
  const zckr = o2Krs.find((k) => k && k.is_shared === true && detectAutoMetric(k) === 'branch_zero_clear_days') || null;
  const nkr = o2Krs.find((k) => k && k.is_shared === true && detectAutoMetric(k) === 'branch_normal_sales') || null;
  const ackr = o2Krs.find((k) => k && k.is_shared === true && detectAutoMetric(k) === 'branch_avg_target_days') || null;
  const zeroClearTarget = zckr ? num(zckr.target_value) : 152;
  const normalTarget = nkr ? num(nkr.target_value) : 390;
  const avgTarget = ackr ? num(ackr.target_value) : 15;
  const zeroClearPct = zeroClearTarget > 0 ? clampPct((zeroClear / zeroClearTarget) * 100) : 0;
  const normalPct = normalTarget > 0 ? clampPct((normalSales / normalTarget) * 100) : 0;
  const avgPct = avgTarget > 0 ? clampPct((avgDays / avgTarget) * 100) : 0;
  const pstart = String(coreO2?.start_date || ym + '-01').slice(0, 10);
  const pstartM = pstart > ym + '-01' ? pstart : ym + '-01';
  const elapsedWeekdays = today >= pstartM ? countWeekdays(pstartM, today).length : 0;
  const eligibleN = branchSummary && branchSummary.eligible_count !== undefined && branchSummary.eligible_count !== null ? num(branchSummary.eligible_count) : 10;
  const cumPending = elapsedWeekdays === 0 || eligibleN === 0;

  return {
    row, pending: cumPending, avgWon, zeroRate, zeroTarget, zeroBaseline, zeroPct,
    qTarget, qCurrent, qBaseline, qPct, qTitle: qkr ? String(qkr.title || '') : '',
    zeroClear, zeroClearTarget, zeroClearPct,
    normalSales, normalTarget, normalPct,
    avgDays, avgTarget, avgPct,
    cumPending, elapsedWeekdays,
  };
}

export function o3Summary(
  branchSummary: BranchSummaryLike | null | undefined,
  today: string,
  startDate: string,
  objectives: any[],
  now: Date = new Date()
) {
  const ym = today.slice(0, 7);
  const row = monthRowOf(branchSummary, ym);
  const o3 = resolveCoreObjectives(objectives, now).o3;
  const pstart0 = String(startDate || o3?.start_date || '').slice(0, 10);
  const eligible = num(branchSummary?.eligible_count) || 10;
  const monthFirst = ym + '-01';
  const pstart = pstart0 && pstart0 > monthFirst ? pstart0 : monthFirst;
  const endStr = String(o3?.end_date || '').slice(0, 10);
  const pend = endStr && endStr < today ? endStr : today;
  const weekdays = /^\d{4}-\d{2}-\d{2}$/.test(today) && today >= pstart && pend >= pstart ? countWeekdays(pstart, pend) : [];
  const dayMap = new Map<string, { n: number; worked: number }>();
  for (const d of (branchSummary?.days || [])) {
    if (!d || !d.d) continue;
    const n = num(d.n);
    dayMap.set(String(d.d).slice(0, 10), { n, worked: d.worked === undefined || d.worked === null ? n : num(d.worked) });
  }
  let registered = 0, reportPd = 0, attendPd = 0;
  for (const d of weekdays) {
    const got = dayMap.get(d);
    registered += got ? got.n : 0;
    reportPd += got ? got.n : 0;
    attendPd += got ? got.worked : 0;
  }
  const slots = weekdays.length * eligible;
  const pending = slots === 0;
  const rate = pending ? 0 : round1((registered / slots) * 100);
  const rateText = (Number.isInteger(rate) ? String(rate) : rate.toFixed(1)) + '%';
  const nodes: MilestoneNode[] = [80, 90, 100].map((v, i) => ({
    value: v, label: v + '%', done: !pending && rate + 1e-9 >= v, goal: i === 2,
  }));
  // v71 누적형 KR 목표
  const o3Krs = krsOfObjective(o3);
  const rkr = o3Krs.find((k) => k && k.is_shared === true && detectAutoMetric(k) === 'report_registration_person_days') || null;
  const akr = o3Krs.find((k) => k && k.is_shared === true && detectAutoMetric(k) === 'weekday_attendance_person_days') || null;
  const reportTarget = rkr ? num(rkr.target_value) : 200;
  const attendTarget = akr ? num(akr.target_value) : 200;
  const reportPct = reportTarget > 0 ? clampPct((reportPd / reportTarget) * 100) : 0;
  const attendPct = attendTarget > 0 ? clampPct((attendPd / attendTarget) * 100) : 0;
  return {
    row, eligible, weekdays: weekdays.length, registered, slots, pending, rate, rateText,
    pct: reportPct, pctRaw: Math.round(reportPct),
    reportCount: row.report_count, devSum: row.dev_sum, nodes,
    periodStart: pstart,
    reportPd, attendPd, reportTarget, attendTarget, reportPct, attendPct,
  };
}

export interface WeeklyPace { ym: string; weekStart: string; weekEnd: string; actual: number; weeklyTarget: number; pct: number; }
/**
 * v52: 주간 페이스 자동 집계 — 미션 주간 퀘스트와 로비 주간 게이지가 같은 함수를 쓴다.
 *  · 기준일(today KST)이 속한 주(월~일) 중 그 달 안의 구간만 합산
 *  · 주간 목표 = 월 목표 ÷ 4 (최소 1만) · 실적 = 개발액 합(이상치 제외)
 */
export function getWeeklyPace(params: { reports?: any[]; uid?: string; today?: string; monthTarget?: number | null }): WeeklyPace | null {
  const uid = String(params.uid || '');
  const today = String(params.today || kstTodayOf(new Date())).slice(0, 10);
  const target = num(params.monthTarget);
  if (!(target > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return null;
  const ym = today.slice(0, 7);
  const rows = Array.isArray(params.reports) ? params.reports : [];
  const weekStartRaw = addDaysStr(today, -(((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7)));
  const weekEndRaw = addDaysStr(weekStartRaw, 6);
  const monthFirst = ym + '-01';
  const weekStart = weekStartRaw < monthFirst ? monthFirst : weekStartRaw;
  const weekEnd = weekEndRaw > today ? today : weekEndRaw;
  const weekRows = rows.filter((r) => {
    if (!r || (uid && r.author_id !== uid)) return false;
    const d = String(r.report_date || '').slice(0, 10);
    return d >= weekStart && d <= weekEnd && d.slice(0, 7) === ym;
  });
  const actual = round2(weekRows.reduce((a, r) => a + normalizeDev(r.development_amount), 0));
  const weeklyTarget = Math.max(1, Math.round(target / 4));
  return { ym, weekStart, weekEnd, actual, weeklyTarget, pct: Math.round((actual / weeklyTarget) * 100) };
}

// ---------------------------------------------------------------------------
// 내 퀘스트 (일간 / 주간 / 월간) — 2안 퀘스트 트랙
// ---------------------------------------------------------------------------
export type QuestStatus = 'done' | 'now' | 'locked' | 'over';
export interface QuestView {
  id: string;
  status: QuestStatus;
  statusLabel: string;
  title: string;
  /** DB 룰이 있는 실제 포인트(일지·실행 과제·KR)만 숫자. 없으면 null */
  coin: number | null;
  /** v68: 같은 보상에 함께 지급되는 전환 다이아 (실행 과제 25 · KR 150) — 없으면 생략 */
  coinDiamonds?: number;
  /** 지급 룰 미구현 → '준비중' 배지 */
  soon: boolean;
  /** '보너스' 문구 표시(지점 돌파) */
  bonus: boolean;
  bar: { pct: number; big: boolean } | null;
  dots: { on: number; total: number } | null;
  valueMain: string;
  valueRest: string;
  valueEm: string;
  hint: string;
  /** 완료 시 '보상함으로 →' 버튼 노출 */
  inbox: boolean;
  note: string;
  /** v66: 주간 페이스·월간 KR 마일스톤 트랙의 기준값(목표·실적·달성률) */
  msMeta?: { target: number; actual: number; pct: number } | null;
}

export interface QuestBoardInput {
  uid?: string;
  name?: string;
  now?: Date;
  today?: string;
  reports?: any[];
  objectives?: any[];
  branchSummary?: BranchSummaryLike | null;
  settings?: any;
  /** buildMissions 결과(보상함 sync 와 동일한 룰) — 실행 과제 완료 여부 확인용 */
  missions?: any[];
}

export interface QuestBoard {
  today: string;
  month: string;
  daily: QuestView[];
  weekly: QuestView[];
  monthly: QuestView[];
  /** v66: 본인 O1 개인 월 목표(만원) — 없으면 null(마일스톤 '목표 미설정' 안내) */
  monthlyTarget: number | null;
}

export function buildQuestBoard(input: QuestBoardInput): QuestBoard {
  const uid = String(input.uid || '');
  const name = String(input.name || '').trim() || '내';
  const today = input.today || kstTodayOf(input.now || new Date());
  const ym = today.slice(0, 7);
  const reports = Array.isArray(input.reports) ? input.reports : [];
  const objectives = Array.isArray(input.objectives) ? input.objectives : [];
  const settings = input.settings || {};
  const missions = Array.isArray(input.missions) ? input.missions : [];
  const summary = input.branchSummary || null;
  const dailyPoints = num(settings.daily_report_points) || 50; // v67: 일지 기본 100P → 50P
  const initiativePoints = num(settings.initiative_points) || 250; // v68: 실행 과제 500P → 250P
  const krPoints = num(settings.kr_points) || 3000; // v69: KR 100% 3,000P (x2.0)

  const myRows = uid ? reports.filter((r) => r && r.author_id === uid) : [];
  const rowsWithDate = myRows.map((r) => ({ ...r, _d: String(r.report_date || '').slice(0, 10) })).filter((r) => r._d);
  const monthRows = rowsWithDate.filter((r) => r._d.slice(0, 7) === ym && r._d <= today);

  // 주(월~일) 안에서 이번 달에 속한 구간만 사용 (월 경계에서 지난달 실적을 이번 달 페이스에 넣지 않는다)
  const weekStartRaw = addDaysStr(today, -(((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7)));
  const weekEndRaw = addDaysStr(weekStartRaw, 6);
  const monthFirst = ym + '-01';
  const weekStart = weekStartRaw < monthFirst ? monthFirst : weekStartRaw;
  const weekEnd = weekEndRaw > today ? today : weekEndRaw;
  const weekRows = rowsWithDate.filter((r) => r._d >= weekStart && r._d <= weekEnd && r._d.slice(0, 7) === ym);

  const daySales = (rows: any[]) => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r._d, (map.get(r._d) || 0) + num(r.sales));
    return map;
  };
  const monthSalesDays = daySales(monthRows);
  const weekSalesDays = daySales(weekRows);
  const bigDayCount = (m: Map<string, number>) => [...m.values()].filter((v) => v >= 3).length;
  const zeroDayCount = (rows: any[], m: Map<string, number>) => {
    const dates = new Set(rows.map((r) => r._d));
    let z = 0;
    for (const d of dates) if ((m.get(d) || 0) === 0) z += 1;
    return z;
  };
  const sumDev = (rows: any[]) => round2(rows.reduce((a, r) => a + normalizeDev(r.development_amount), 0));

  // ---------------- 일간 ----------------
  const doneToday = rowsWithDate.some((r) => r._d === today);
  const daily: QuestView[] = [
    {
      id: 'daily_report',
      status: doneToday ? 'done' : 'now',
      statusLabel: doneToday ? '완료' : '진행 중',
      title: '오늘 업무일지 등록',
      coin: dailyPoints,
      soon: false,
      bonus: false,
      bar: { pct: doneToday ? 100 : 0, big: false },
      dots: null,
      valueMain: doneToday ? '1' : '0',
      valueRest: ' / 1건',
      valueEm: doneToday ? ' (100%)' : ' (0%)',
      hint: doneToday ? '' : '오늘 1건',
      inbox: doneToday,
      note: doneToday ? '받으러 가기' : '',
    },
  ];

  // ---------------- 주간 ----------------
  const weekly: QuestView[] = [];
  const pkr = findO1PersonalKr(objectives, uid);
  const monthTarget = pkr ? num(pkr.target_value) : 0;
  if (monthTarget > 0) {
    // v52: 로비 주간 게이지와 같은 getWeeklyPace 자동 집계를 쓴다(수동 weekly_* 값 무시).
    const wp = getWeeklyPace({ reports: rowsWithDate, uid, today, monthTarget });
    const weeklyTarget = wp ? wp.weeklyTarget : Math.max(1, Math.round(monthTarget / 4));
    const weekActual = wp ? wp.actual : sumDev(weekRows);
    const pctRaw = Math.round((weekActual / weeklyTarget) * 100);
    const done = weekActual >= weeklyTarget;
    weekly.push({
      id: 'weekly_pace',
      status: done ? 'done' : 'now',
      statusLabel: done ? '완료' : '진행 중',
      title: '주간 페이스 달성',
      coin: null,
      soon: false,
      bonus: false,
      bar: { pct: clampPct(pctRaw), big: false },
      dots: null,
      valueMain: fmtMan(weekActual),
      valueRest: ' / ' + fmtMan(weeklyTarget) + '만',
      valueEm: ' (' + pctRaw + '%)',
      hint: '월 목표를 4등분한 이번 주 몫이에요',
      inbox: false,
      note: '',
      msMeta: { target: weeklyTarget, actual: weekActual, pct: pctRaw },
    });
  }
  const wBig = bigDayCount(weekSalesDays);
  weekly.push({
    id: 'weekly_bigday',
    status: wBig >= 1 ? 'done' : 'now',
    statusLabel: wBig >= 1 ? '완료' : '진행 중',
    title: '이번 주 공 스매셔 도전',
    coin: null,
    soon: true,
    bonus: false,
    bar: { pct: wBig >= 1 ? 100 : 0, big: false },
    dots: null,
    valueMain: String(wBig),
    valueRest: ' / 1일',
    valueEm: wBig >= 1 ? ' (100%)' : ' (0%)',
    hint: '하루 3건+',
    inbox: false,
    note: '',
  });

  // 실행 과제 (내게 배정된 실행 과제 — 기존 +500P 룰)
  const taskQuest = (i: any): QuestView => {
    const completed = i.status === 'completed';
    const m = missions.find((x) => x && x.kind === 'task' && x.initiativeId === i.id);
    const reward = m ? num(m.reward) : (i.reward_points !== null && i.reward_points !== undefined ? num(i.reward_points) : initiativePoints);
    const claimable = completed && !!m && !!m.claimable;
    const progress = completed ? 100 : i.status === 'in_progress' ? 50 : 0;
    const due = i.due_date ? String(i.due_date).slice(5).replace('-', '.') : '';
    return {
      id: 'task:' + i.id,
      status: completed ? 'done' : 'now',
      statusLabel: completed ? '완료' : '진행 중',
      title: String(i.title || '실행 과제'),
      coin: reward > 0 ? reward : null,
      coinDiamonds: reward > 0 ? INITIATIVE_REWARD_DIAMONDS : 0, // v68: 과제 완료 💎25
      soon: false,
      bonus: false,
      bar: { pct: progress, big: false },
      dots: null,
      valueMain: String(progress) + '%',
      valueRest: '',
      valueEm: '',
      hint: completed ? '' : (due ? '마감 ' + due : ''),
      inbox: claimable,
      note: completed ? (claimable ? '받으러 가기' : '받았어요') : '',
    };
  };
  const tasks: QuestView[] = [];
  for (const o of objectives) {
    if (!o || o.objective_status === 'completed') continue;
    for (const k of (o.key_results || [])) {
      for (const i of (k.initiatives || [])) {
        if (!i || i.assigned_to !== uid) continue;
        tasks.push(taskQuest(i));
      }
    }
  }
  tasks.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'));
  weekly.push(...tasks);

  // ---------------- 월간 ----------------
  const monthly: QuestView[] = [];
  if (pkr) {
    const target = num(pkr.target_value);
    const pending = !!pkr.auto_pending;
    const cur = pending ? 0 : round2(num(pkr.current_value));
    const pctRaw = target > 0 ? Math.round((cur / target) * 100) : 0;
    const done = !pending && target > 0 && cur + 1e-9 >= target;
    const reward = pkr.reward_points !== null && pkr.reward_points !== undefined ? num(pkr.reward_points) : krPoints;
    monthly.push({
      id: 'monthly_kr',
      status: done ? 'done' : 'now',
      statusLabel: done ? '완료' : '진행 중',
      title: name + ' 월 개발 ' + fmtMan(target) + '만원',
      coin: reward > 0 ? reward : null,
      coinDiamonds: reward > 0 ? KR_REWARD_DIAMONDS : 0, // v68: KR 100% 💎150
      soon: false,
      bonus: false,
      bar: { pct: clampPct(pctRaw), big: true },
      dots: null,
      valueMain: fmtMan(cur),
      valueRest: ' / ' + fmtMan(target) + '만',
      valueEm: ' (' + pctRaw + '%)',
      hint: '',
      inbox: done,
      note: done ? '받으러 가기' : '',
      msMeta: { target, actual: cur, pct: pctRaw },
    });
  }
  const mBig = bigDayCount(monthSalesDays);
  monthly.push({
    id: 'monthly_bigday',
    status: mBig >= 3 ? 'done' : 'now',
    statusLabel: mBig >= 3 ? '완료' : '진행 중',
    title: '공 스매셔(하루 3건+) 3회',
    coin: null,
    soon: true,
    bonus: false,
    bar: { pct: clampPct((mBig / 3) * 100), big: false },
    dots: null,
    valueMain: String(mBig),
    valueRest: ' / 3회',
    valueEm: '',
    hint: '',
    inbox: false,
    note: '',
  });
  const zeroDays = zeroDayCount(monthRows, monthSalesDays);
  const zeroOver = zeroDays > 3;
  monthly.push({
    id: 'monthly_zero',
    status: zeroOver ? 'over' : 'now',
    statusLabel: zeroOver ? '4일째' : '진행 중',
    title: '0건인 날 3일 이하로 지키기',
    coin: null,
    soon: true,
    bonus: false,
    bar: null,
    dots: { on: Math.min(zeroDays, 3), total: 3 },
    valueMain: zeroDays === 0 ? '0건인 날 없음' : '0건인 날 ' + zeroDays + '일',
    valueRest: '',
    valueEm: '',
    hint: zeroOver ? '오늘 한 건이면 다시 기준 안으로' : (zeroDays === 0 ? '이대로 이어가요' : '다음 날 한 건이면 다시 이어가요'),
    inbox: false,
    note: '',
  });
  const commonKr = findO1CommonKr(objectives);
  const branchTarget = commonKr ? num(commonKr.target_value) : 900;
  const branchRow = monthRowOf(summary, ym);
  const branchPctRaw = branchTarget > 0 ? Math.round((branchRow.dev_sum / branchTarget) * 100) : 0;
  const branchDone = branchTarget > 0 && branchRow.dev_sum + 1e-9 >= branchTarget;
  monthly.push({
    id: 'monthly_branch',
    status: branchDone ? 'done' : 'locked',
    statusLabel: branchDone ? '달성' : '준비 중',
    title: '우리 지점 ' + fmtMan(branchTarget) + '만원 돌파',
    coin: null,
    soon: true,
    bonus: true,
    bar: { pct: clampPct(branchPctRaw), big: false },
    dots: null,
    valueMain: branchDone ? '돌파 완료' : (branchPctRaw > 0 ? branchPctRaw + '% 진행 중' : '보상 준비 중'),
    valueRest: '',
    valueEm: '',
    hint: '',
    inbox: false,
    note: '',
  });

  return { today, month: ym, daily, weekly, monthly, monthlyTarget: monthTarget > 0 ? monthTarget : null };
}

// ---------------------------------------------------------------------------
// v66: 주간·월간 목표 마일스톤 — DB evaluate_goal_milestones(date) RPC 와 1:1 스펙
//   · 주간(weekly_pace · 기준 = 본인 월 목표 ÷ 4 · 월~일 KST) [v69]: 25% +65P·💎5 · 50% +125P·💎5 · 75% +190P·💎10 · 100% +375P·💎25 (주당 755P·💎45)
//   · 월간(monthly_kr · 기준 = 본인 O1 개인 월 목표 · 1일~말일 KST) [v69]: 25% +190P·💎10 · 50% +315P·💎15 · 75% +440P·💎20 · 100% +625P·💎45 · 120% +500P·💎50 (월간 2,070P·💎140)
//   · 상태: locked(잠금) / reached(수령 가능 — 보상함 대기) / claimed(수령 완료)
//   · 서버 RPC 응답이 정본. RPC 미적용·타인 화면(viewingOther)에서는 같은 스펙으로 로컬 진행 상태만 계산한다(source 'local').
// ---------------------------------------------------------------------------
export interface MilestoneTierSpec { tier: number; points: number; diamonds: number }
export const WEEKLY_MILESTONE_SPEC: MilestoneTierSpec[] = [
  // v69: 포인트 ×2.5 (다이아 배점은 v68 그대로) — 풀 755P·💎45
  { tier: 25, points: 65, diamonds: 5 },
  { tier: 50, points: 125, diamonds: 5 },
  { tier: 75, points: 190, diamonds: 10 },
  { tier: 100, points: 375, diamonds: 25 },
];
export const MONTHLY_MILESTONE_SPEC: MilestoneTierSpec[] = [
  // v69: 포인트 ×2.5 (다이아 배점은 v68 그대로) — 풀 2,070P·💎140
  { tier: 25, points: 190, diamonds: 10 },
  { tier: 50, points: 315, diamonds: 15 },
  { tier: 75, points: 440, diamonds: 20 },
  { tier: 100, points: 625, diamonds: 45 },
  { tier: 120, points: 500, diamonds: 50 },
];
// v73: 지점 공통 O2·O3 마일스톤 보상 — v69 O1 월간 50·75·100% 와 동일 배점 (풀 1,380P·💎80)
//   O2 5일 / 10일 / 15일  ·  O3 100회 / 150회 / 200회  (DB evaluate_goal_milestones 와 1:1)
export interface BranchMilestoneReward { points: number; diamonds: number }
export const O2_MILESTONE_REWARDS: BranchMilestoneReward[] = [
  { points: 315, diamonds: 15 },
  { points: 440, diamonds: 20 },
  { points: 625, diamonds: 45 },
];
export const O3_MILESTONE_REWARDS: BranchMilestoneReward[] = [
  { points: 315, diamonds: 15 },
  { points: 440, diamonds: 20 },
  { points: 625, diamonds: 45 },
];
export type MilestoneTierStatus = 'locked' | 'reached' | 'claimed';
export interface MilestoneTier {
  tier: number; points: number; diamonds: number;
  threshold: number | null;
  status: MilestoneTierStatus;
  eventKey: string;
}
export interface GoalMilestoneBoard {
  scope: 'week' | 'month';
  enabled: boolean;
  periodKey: string;
  target: number | null;
  actual: number;
  pct: number;
  tiers: MilestoneTier[];
}
export interface GoalMilestones {
  source: 'rpc' | 'local';
  reason: string | null;
  granted: number;
  weekly: GoalMilestoneBoard | null;
  monthly: GoalMilestoneBoard | null;
  date?: string;
}

/** 소수 둘째 자리까지 — 값이 깔끔하면 정수, 아니면 최대 2자리(예: 6.25만) */
export const fmtMan2 = (v: number): string => String(Math.round(num(v) * 100) / 100);

function normMilestoneBoard(scope: 'week' | 'month', b: any): GoalMilestoneBoard | null {
  if (!b || typeof b !== 'object') return null;
  const spec = scope === 'week' ? WEEKLY_MILESTONE_SPEC : MONTHLY_MILESTONE_SPEC;
  const enabled = b.enabled === true;
  if (!enabled) return { scope, enabled: false, periodKey: '', target: null, actual: 0, pct: 0, tiers: [] };
  const raw = Array.isArray(b.tiers) ? b.tiers : [];
  const tiers: MilestoneTier[] = spec.map((s) => {
    const t = raw.find((x: any) => x && Number(x.tier) === s.tier) || {};
    const st: MilestoneTierStatus = t.status === 'claimed' ? 'claimed' : t.status === 'reached' ? 'reached' : 'locked';
    return {
      tier: s.tier,
      points: t.points === undefined || t.points === null ? s.points : num(t.points),
      diamonds: t.diamonds === undefined || t.diamonds === null ? s.diamonds : num(t.diamonds),
      threshold: t.threshold === undefined || t.threshold === null ? null : num(t.threshold),
      status: st,
      eventKey: String(t.event_key || ''),
    };
  });
  return {
    scope, enabled: true,
    periodKey: String(b.period_key || b.ym || b.week_start || ''),
    target: num(b.target), actual: num(b.actual), pct: Math.round(num(b.pct)), tiers,
  };
}

/** evaluate_goal_milestones() 응답 정규화 — ok:true 가 아니면 null(호출부는 로컬 폴백) */
export function normalizeGoalMilestones(raw: any): GoalMilestones | null {
  const d = Array.isArray(raw) ? raw[0] : raw;
  if (!d || typeof d !== 'object' || d.ok !== true) return null;
  return {
    source: 'rpc',
    reason: d.reason ? String(d.reason) : null,
    granted: Math.max(0, Math.round(num(d.granted))),
    weekly: normMilestoneBoard('week', d.weekly),
    monthly: normMilestoneBoard('month', d.monthly),
    date: String(d.date || ''),
  };
}

function localMilestoneBoard(scope: 'week' | 'month', meta: any): GoalMilestoneBoard | null {
  if (!meta || !(num(meta.target) > 0)) return null;
  const spec = scope === 'week' ? WEEKLY_MILESTONE_SPEC : MONTHLY_MILESTONE_SPEC;
  const target = num(meta.target), actual = num(meta.actual), pct = Math.round(num(meta.pct));
  const tiers: MilestoneTier[] = spec.map((s) => {
    const thr = target * s.tier / 100;
    return {
      tier: s.tier, points: s.points, diamonds: s.diamonds,
      threshold: round2(thr),
      status: (actual + 1e-9 >= thr ? 'reached' : 'locked') as MilestoneTierStatus,
      eventKey: '',
    };
  });
  return { scope, enabled: true, periodKey: '', target, actual, pct, tiers };
}

/** RPC 를 못 쓸 때(미적용 DB · 타인 미리보기) 퀘스트 보드의 진행률만으로 그리는 로컬 폴백 */
export function buildLocalGoalMilestones(questBoard: any): GoalMilestones {
  const weeklyQ = Array.isArray(questBoard?.weekly) ? questBoard.weekly.find((q: any) => q && q.id === 'weekly_pace') : null;
  const monthlyQ = Array.isArray(questBoard?.monthly) ? questBoard.monthly.find((q: any) => q && q.id === 'monthly_kr') : null;
  const weekly = localMilestoneBoard('week', weeklyQ && weeklyQ.msMeta);
  const monthly = localMilestoneBoard('month', monthlyQ && monthlyQ.msMeta);
  return { source: 'local', reason: (weekly || monthly) ? null : 'no_target', granted: 0, weekly, monthly };
}
