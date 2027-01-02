// Champions OKR 포인트 시스템 공용 규칙 (2027-01-01 00:00 KST 시작 · 1P = 1원 · 소급 없음)
// - 모든 날짜/월 계산은 KST(Asia/Seoul) 기준 문자열로만 처리한다.
// - 적립/차감은 전부 Supabase SECURITY DEFINER RPC가 원장(point_ledger)에 기록한다.
//   여기서는 "무엇을 받을 수 있는지"를 계산하고 RPC 요청을 만들 뿐, 직접 INSERT 하지 않는다.

export const POINTS_EPOCH = '2027-01-01';
export const POINTS_MONTH_EPOCH = '2027-01';

export type TitleRarityKey = 'NORMAL' | 'RARE' | 'EPIC' | 'LEGEND';

export interface PointSettings {
  daily_report_points: number;
  initiative_points: number;
  kr_points: number;
  title_normal_points: number;
  title_rare_points: number;
  title_epic_points: number;
  title_legend_points: number;
}

export const DEFAULT_POINT_SETTINGS: PointSettings = {
  // v67: 일간 미션 포인트 절반 → 다이아 전환 (DB point_settings.daily_report_points = 50) — v69 유지
  daily_report_points: 50,
  // v68: 실행 과제 250P·💎25 — v69 유지
  initiative_points: 250,
  // v69: KR 100% 1,500P → 3,000P (×2.0 · 💎150 유지 · DB point_settings 와 동일)
  kr_points: 3000,
  // v69: 칭호 등급 폴백 기본값 ×1.35 (5P 단위 반올림 · DB point_settings 와 동일)
  title_normal_points: 340,
  title_rare_points: 1015,
  title_epic_points: 2700,
  title_legend_points: 6750,
};

/** v68/v69: KR 100% 달성 · 실행 과제 완료의 전환 다이아 (DB reward_inbox_sync 상수와 동일 · v69 다이아 유지) */
export const KR_REWARD_DIAMONDS = 150;
export const INITIATIVE_REWARD_DIAMONDS = 25;

export function normalizePointSettings(raw: any): PointSettings {
  const n = (v: any, def: number) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= 0 ? Math.round(x) : def;
  };
  const r = raw || {};
  return {
    daily_report_points: n(r.daily_report_points, DEFAULT_POINT_SETTINGS.daily_report_points),
    initiative_points: n(r.initiative_points, DEFAULT_POINT_SETTINGS.initiative_points),
    kr_points: n(r.kr_points, DEFAULT_POINT_SETTINGS.kr_points),
    title_normal_points: n(r.title_normal_points, DEFAULT_POINT_SETTINGS.title_normal_points),
    title_rare_points: n(r.title_rare_points, DEFAULT_POINT_SETTINGS.title_rare_points),
    title_epic_points: n(r.title_epic_points, DEFAULT_POINT_SETTINGS.title_epic_points),
    title_legend_points: n(r.title_legend_points, DEFAULT_POINT_SETTINGS.title_legend_points),
  };
}

export function titleRewardPoints(rarity: string, settings: PointSettings = DEFAULT_POINT_SETTINGS): number {
  switch (String(rarity || '').toUpperCase()) {
    case 'LEGEND': return settings.title_legend_points;
    case 'EPIC': return settings.title_epic_points;
    case 'RARE': return settings.title_rare_points;
    default: return settings.title_normal_points;
  }
}

/**
 * 73종 칭호 개별 배정표 (2026-12-30 확정, 합계 808,300P)
 * - 2026-12-30 축소 조정 11종(합계 19,600P): contact_10k 10,000 / contact_monster 5,000 / handshake_god 1,000 /
 *   contact_collector 1,000 / talk_rookie 300 / closing_lover 300 / thousand_contacts 500 / machine_gun 500 /
 *   time_wizard 500 / month_contact_500 300 / closing_master 200
 * - 나머지 62종은 기존 배점 그대로. DB public.point_title_rewards 와 100% 동일한 폴백 표시값이다.
 */
/**
 * 75종 칭호 개별 배정표 — v69: 전 칭호 포인트 ×1.35 (DB public.point_title_rewards.reward_points 와 100% 동일한 폴백)
 *  · v68 배점(합계 406,900P)의 1.35배를 5P 단위로 반올림 = 합계 549,375P · 다이아 배정표는 v68 그대로.
 */
export const TITLE_REWARD_MAP: Record<string, number> = {
  ace: 3375,
  alley_captain: 8100,
  amount_sniper: 2365,
  bulldozer: 340,
  centurion: 5400,
  clean_finisher: 1015,
  closing_lover: 205,
  closing_master: 135,
  club_100h: 810,
  contact_10k: 6750,
  contact_collector: 675,
  contact_monster: 3375,
  field_king: 1350,
  first_harvest: 1350,
  first_step: 675,
  focus_king: 1350,
  four_seasons: 4050,
  half_century: 3040,
  half_hundred_days: 4050,
  half_year_runner: 6750,
  handshake_god: 675,
  hat_trick: 270,
  hours_1000: 14850,
  hours_300: 4725,
  hundred_battles: 8100,
  iron_stamina: 1690,
  iron_streak: 340,
  legend_200: 10125,
  local_boss: 3375,
  machine_gun: 340,
  map_master: 5400,
  million_field: 1690,
  month_contact_500: 205,
  month_dev_100: 2365,
  month_dev_30: 540,
  month_dev_60: 1215,
  month_hours_150: 2700,
  month_hours_50: 540,
  month_regions_5: 475,
  month_sales_10: 540,
  month_sales_20: 1015,
  month_sales_30: 1690,
  monthly_finisher: 2025,
  multikill_artisan: 1350,
  no_zero_week: 405,
  nomad: 2700,
  one_shot: 810,
  openrun_killer: 405,
  overachiever: 3040,
  perfect_attendance: 1215,
  phoenix: 6750,
  rising_curve: 2025,
  rocket_start: 675,
  rookie_grad: 1690,
  sales_1000: 101250,
  sales_300: 14850,
  sales_400: 20250,
  sales_500: 28350,
  sales_600: 37125,
  sales_700: 47250,
  sales_800: 60750,
  sales_900: 81000,
  sharpshooter: 1015,
  sniper: 675,
  talk_rookie: 205,
  thousand_contacts: 340,
  three_million_club: 4725,
  time_wizard: 340,
  town_explorer: 1015,
  veteran: 2700,
  weekend_artisan: 1690,
  weekend_champion: 2700,
  weekend_pioneer: 1015,
  weekend_warrior: 675,
  zero_breaker: 340,
};

/** v68: 칭호 75종 전환 다이아 배정표 (DB public.point_title_rewards.reward_diamonds 와 동일 · reward_points / 10 · 최소 10💎) */
export const TITLE_DIAMOND_MAP: Record<string, number> = {
  ace: 250,
  alley_captain: 600,
  amount_sniper: 175,
  bulldozer: 25,
  centurion: 400,
  clean_finisher: 75,
  closing_lover: 15,
  closing_master: 10,
  club_100h: 60,
  contact_10k: 500,
  contact_collector: 50,
  contact_monster: 250,
  field_king: 100,
  first_harvest: 100,
  first_step: 50,
  focus_king: 100,
  four_seasons: 300,
  half_century: 225,
  half_hundred_days: 300,
  half_year_runner: 500,
  handshake_god: 50,
  hat_trick: 20,
  hours_1000: 1100,
  hours_300: 350,
  hundred_battles: 600,
  iron_stamina: 125,
  iron_streak: 25,
  legend_200: 750,
  local_boss: 250,
  machine_gun: 25,
  map_master: 400,
  million_field: 125,
  month_contact_500: 15,
  month_dev_100: 175,
  month_dev_30: 40,
  month_dev_60: 90,
  month_hours_150: 200,
  month_hours_50: 40,
  month_regions_5: 35,
  month_sales_10: 40,
  month_sales_20: 75,
  month_sales_30: 125,
  monthly_finisher: 150,
  multikill_artisan: 100,
  no_zero_week: 30,
  nomad: 200,
  one_shot: 60,
  openrun_killer: 30,
  overachiever: 225,
  perfect_attendance: 90,
  phoenix: 500,
  rising_curve: 150,
  rocket_start: 50,
  rookie_grad: 125,
  sales_1000: 7500,
  sales_300: 1100,
  sales_400: 1500,
  sales_500: 2100,
  sales_600: 2750,
  sales_700: 3500,
  sales_800: 4500,
  sales_900: 6000,
  sharpshooter: 75,
  sniper: 50,
  talk_rookie: 15,
  thousand_contacts: 25,
  three_million_club: 350,
  time_wizard: 25,
  town_explorer: 75,
  veteran: 200,
  weekend_artisan: 125,
  weekend_champion: 200,
  weekend_pioneer: 75,
  weekend_warrior: 50,
  zero_breaker: 25,
};

/** 칭호 1종의 지급 포인트 — DB point_title_rewards.reward_points 우선 → 73종 개별 배정표(11종 축소 조정) → 등급 단가 폴백 */
export function getTitleRewardPoints(titleId: string | null | undefined, rarity: string, settings: PointSettings = DEFAULT_POINT_SETTINGS, rewardsMap?: Record<string, number> | null): number {
  const id = String(titleId || '');
  if (id) {
    const dbVal = rewardsMap && Object.prototype.hasOwnProperty.call(rewardsMap, id) ? Number(rewardsMap[id]) : NaN;
    if (Number.isFinite(dbVal) && dbVal >= 0) return Math.round(dbVal);
    if (Object.prototype.hasOwnProperty.call(TITLE_REWARD_MAP, id)) return TITLE_REWARD_MAP[id];
  }
  return titleRewardPoints(rarity, settings);
}

/**
 * v68: 칭호 1종의 전환 다이아 — DB point_title_rewards.reward_diamonds 우선 → 75종 다이아 배정표 → 포인트/10(최소 10💎) 폴백.
 * (DB public.point_title_diamond_amount(text) 와 동일 규칙 · 10P = 1💎)
 */
export function getTitleRewardDiamonds(titleId: string | null | undefined, rarity: string, settings: PointSettings = DEFAULT_POINT_SETTINGS, rewardsMap?: Record<string, number> | null, diamondsMap?: Record<string, number> | null): number {
  const id = String(titleId || '');
  if (id) {
    const dbVal = diamondsMap && Object.prototype.hasOwnProperty.call(diamondsMap, id) ? Number(diamondsMap[id]) : NaN;
    if (Number.isFinite(dbVal) && dbVal >= 0) return Math.round(dbVal);
    if (Object.prototype.hasOwnProperty.call(TITLE_DIAMOND_MAP, id)) return TITLE_DIAMOND_MAP[id];
  }
  return Math.max(10, Math.round(getTitleRewardPoints(titleId, rarity, settings, rewardsMap) / 10));
}

/**
 * v53 #4 / v69: 반복 월간 칭호 재도전 보너스 — 기본값의 25%(5P 단위 반올림), 최소 170P, 기본값 상한.
 * v69 에서 칭호 포인트가 ×1.35 가 된 만큼 하한도 125P × 1.35 → 170P (DB public.point_title_repeat_amount 와 JS·SQL 일치).
 */
export function titleRepeatPoints(base: number): number {
  const b = Math.max(0, Math.round(Number(base) || 0));
  return Math.min(b, Math.max(170, Math.round((b * 0.25) / 5) * 5));
}

/** v68: 반복 월간 칭호 재도전 보너스 다이아 — 기본값의 25%, 최소 5💎, 5💎 단위 반올림, 기본값 상한 (DB point_title_diamonds_for 동일) */
export function titleRepeatDiamonds(base: number): number {
  const b = Math.max(0, Math.round(Number(base) || 0));
  return Math.min(b, Math.max(5, Math.round((b * 0.25) / 5) * 5));
}

/** 같은 월간 칭호를 처음(또는 평생 첫 달성)이면 100%, 반복 달이면 재도전 보너스 25% */
export function titleAwardPoints(base: number, isRepeat: boolean): number {
  const b = Math.max(0, Math.round(Number(base) || 0));
  return isRepeat ? titleRepeatPoints(b) : b;
}

/** 같은 월간 칭호의 다이아 — 처음 100%, 반복 달이면 재도전 보너스 25% */
export function titleAwardDiamonds(base: number, isRepeat: boolean): number {
  const b = Math.max(0, Math.round(Number(base) || 0));
  return isRepeat ? titleRepeatDiamonds(b) : b;
}

export function formatPoints(value: any): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('ko-KR');
}

const KST_OFFSET_MS = 9 * 3600 * 1000;

/** KST 날짜 문자열 YYYY-MM-DD */
export function kstDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** KST 월 문자열 YYYY-MM */
export function kstMonthString(now: Date = new Date()): string {
  return kstDateString(now).slice(0, 7);
}

/** timestamptz 문자열(UTC ISO 등) → KST 날짜 YYYY-MM-DD */
export function kstDateOfTimestamp(ts: string | null | undefined): string {
  if (!ts) return '';
  const t = Date.parse(String(ts));
  if (!Number.isFinite(t)) return String(ts).slice(0, 10);
  return new Date(t + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** YYYY-MM-DD 두 날짜 사이 일수 (b - a) */
export function daysBetween(a: string, b: string): number {
  const ta = Date.parse(a + 'T00:00:00Z');
  const tb = Date.parse(b + 'T00:00:00Z');
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 0;
  return Math.round((tb - ta) / 86400000);
}

export const pointEventKey = {
  daily: (date: string) => `daily:${date}`,
  task: (initiativeId: string) => `task:${initiativeId}`,
  kr: (period: string, krId: string) => `kr:${period}:${krId}`,
  titleMonthly: (month: string, titleId: string) => `title:${month}:${titleId}`,
  titleLifetime: (titleId: string) => `title:life:${titleId}`,
  order: (orderId: string) => `order:${orderId}`,
};

export const POINT_KIND_LABEL: Record<string, string> = {
  daily: '업무일지 등록',
  task: '실행 과제 완료',
  kr: 'KR 100% 달성',
  title: '칭호 해금',
  manual: '관리자 조정',
  adjust: '관리자 조정',
  purchase: '샵 구매',
  refund: '주문 취소 환불',
};

/** 포인트 원장 한 줄 표시용 */
export function pointLedgerKindLabel(row: any): string {
  return POINT_KIND_LABEL[String(row?.kind || '')] || String(row?.kind || '포인트');
}

/** Supabase 오류 메시지 → 사용자용 안내 (이미 우리 RPC가 한국어면 그대로) */
export function pointErrorMessage(err: any): string {
  const code = String(err?.code || '');
  const raw = String(err?.message || err || '').trim();
  if (code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01') {
    return '지금 준비 중이에요. 잠시 뒤 다시 확인해 주세요.';
  }
  if (code === 'PT409' || code === '23505' || /이미 받은 포인트/.test(raw)) return '이미 받았어요.';
  if (code === 'PT403') return /[가-힣]/.test(raw) ? raw : '아직 받지 않은 칭호예요.';
  if (code === '42501' || /permission denied/.test(raw)) return '권한이 없어요.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return '연결이 끊겼어요. 연결된 뒤 다시 시도해 주세요.';
  return /[가-힣]/.test(raw) && !/failed|error|exception|denied/i.test(raw) ? raw : '잠시 문제가 생겼어요. 다시 시도해 주세요.';
}

/** 칭호 보상 받기 가능 여부 (도감 카드 공용) */
export function titleRewardState(params: {
  title: any;
  month: string;
  todayMonth: string;
  epochOk: boolean;
  claimedKeys: Set<string> | string[];
  baselineTitleIds: Set<string> | string[];
  isSelf: boolean;
}) {
  const { title, month, todayMonth, epochOk, claimedKeys, baselineTitleIds, isSelf } = params;
  const claimed = claimedKeys instanceof Set ? claimedKeys : new Set(claimedKeys || []);
  const baseline = baselineTitleIds instanceof Set ? baselineTitleIds : new Set(baselineTitleIds || []);
  const rarity: string = title?.rarity;
  const scope: string = title?.scope === 'lifetime' ? 'lifetime' : 'monthly';
  const eventKey = scope === 'lifetime'
    ? pointEventKey.titleLifetime(title.id)
    : pointEventKey.titleMonthly(month, title.id);
  const claimedAlready = claimed.has(eventKey);
  let excluded = false;
  let reason = '';
  if (!title?.unlocked) { reason = '아직 도전 중'; }
  else if (!isSelf) { reason = '내 화면에서만 받을 수 있어요'; }
  else if (!epochOk) { reason = '1월 1일부터 받을 수 있어요'; }
  else if (scope === 'lifetime' && baseline.has(title.id)) { excluded = true; reason = '2026년까지 모은 칭호'; }
  else if (scope === 'monthly' && (month < POINTS_MONTH_EPOCH || month > todayMonth)) { reason = month < POINTS_MONTH_EPOCH ? '1월부터 받을 수 있어요' : '아직 오지 않은 달이에요'; }
  const canClaim = !!title?.unlocked && isSelf && epochOk && !excluded && !claimedAlready && (scope === 'lifetime' || (month >= POINTS_MONTH_EPOCH && month <= todayMonth));
  return { eventKey, claimed: claimedAlready, excluded, canClaim, reason, scope, month: scope === 'monthly' ? month : null };
}

export interface Mission {
  key: string;
  kind: 'daily' | 'task' | 'kr' | 'title';
  categoryLabel: string;
  eventKey: string;
  title: string;
  condition: string;
  progress: number;
  reward: number;
  claimable: boolean;
  waitLabel: string;
  // RPC 인자
  date?: string;
  initiativeId?: string;
  krId?: string;
  period?: string;
  krCurrent?: number | null;
  titleId?: string;
  scope?: 'monthly' | 'lifetime';
  month?: string | null;
}

export function buildMissions(input: {
  epochOk: boolean;
  today: string;
  month: string;
  settings: PointSettings;
  reportDates: string[];
  initiatives: Array<any>;
  krs: Array<any>;
  titles: Array<any>;
  baselineTitleIds: string[];
  claimedKeys: string[];
  titleRewards?: Record<string, number> | null;
}): Mission[] {
  const { epochOk, today, month, settings, reportDates, initiatives, krs, titles, baselineTitleIds, claimedKeys, titleRewards } = input;
  const claimed = new Set(claimedKeys || []);
  const baseline = new Set(baselineTitleIds || []);
  const out: Mission[] = [];
  const waitEpoch = `${POINTS_EPOCH} 시작`;

  // 1) 업무일지 등록 (+100P / 일) — 이번 달(KST) 내 보고일만, 중복 날짜 제거
  const dates = [...new Set((reportDates || []).filter(Boolean))]
    .filter(d => d >= POINTS_EPOCH && d <= today && d.slice(0, 7) === month)
    .sort()
    .reverse();
  for (const d of dates) {
    const eventKey = pointEventKey.daily(d);
    const isClaimed = claimed.has(eventKey);
    if (isClaimed) continue;
    out.push({
      key: eventKey, kind: 'daily', categoryLabel: '일일 퀘스트', eventKey,
      title: `업무일지 등록 · ${d.slice(5).replace('-', '.')}`,
      condition: '그날 업무일지를 제출하면 1일 1회 적립',
      progress: 100, reward: settings.daily_report_points,
      claimable: epochOk, waitLabel: epochOk ? '' : waitEpoch, date: d,
    });
  }

  // 2) 실행 과제 완료 (+250P · 💎25 기본 · 과제별 reward_points) [v68 유지]
  for (const i of initiatives || []) {
    const eventKey = pointEventKey.task(i.id);
    if (claimed.has(eventKey)) continue;
    const completed = i.status === 'completed';
    const reward = Number(i.reward_points ?? settings.initiative_points);
    const beforeEpoch = completed && i.completedAt && kstDateOfTimestamp(i.completedAt) < POINTS_EPOCH;
    const progress = completed ? 100 : i.status === 'in_progress' ? 50 : 0;
    const claimable = epochOk && completed && !beforeEpoch && reward > 0;
    let waitLabel = '';
    if (!epochOk) waitLabel = waitEpoch;
    else if (completed && beforeEpoch) waitLabel = '1월 1일 전에 완료';
    else if (completed && reward <= 0) waitLabel = '받을 포인트 없음';
    else if (!completed) waitLabel = i.status === 'in_progress' ? '진행 중' : '예정';
    out.push({
      key: eventKey, kind: 'task', categoryLabel: '실행 과제', eventKey,
      title: i.title || '실행 과제',
      condition: `${i.krTitle || '핵심 결과'} · 실행 과제 완료`,
      progress, reward, claimable, waitLabel, initiativeId: i.id,
    });
  }

  // 3) KR 100% 달성 (+3,000P · 💎150 기본 · KR별 reward_points) [v69]
  for (const k of krs || []) {
    const period = String(k.period || '2027-Q1');
    if (period < '2027') continue;
    const eventKey = pointEventKey.kr(period, k.id);
    if (claimed.has(eventKey)) continue;
    const reward = Number(k.reward_points ?? settings.kr_points);
    const achieved = !!k.achieved;
    const progressNum = Math.max(0, Math.min(100, Math.round(Number(k.progress) || 0)));
    const claimable = epochOk && achieved && reward > 0;
    let waitLabel = '';
    if (!epochOk) waitLabel = waitEpoch;
    else if (achieved && reward <= 0) waitLabel = '받을 포인트 없음';
    else if (!achieved) waitLabel = k.pending ? '실적 집계 중' : `${progressNum}%`;
    out.push({
      key: eventKey, kind: 'kr', categoryLabel: 'KR 달성', eventKey,
      title: k.title || '핵심 결과',
      condition: `${k.currentText || ''} · KR 100% 달성`.replace(/^ · /, ''),
      progress: achieved ? 100 : progressNum, reward, claimable, waitLabel,
      krId: k.id, period, krCurrent: k.currentValue ?? null,
    });
  }

  // 4) 칭호 해금 (월간: 매월 1회 · 평생: 2026-12-31 기준선 제외 후 영구 1회)
  for (const t of titles || []) {
    if (!t.unlocked) continue;
    const scope: 'monthly' | 'lifetime' = t.scope === 'lifetime' ? 'lifetime' : 'monthly';
    const eventKey = scope === 'lifetime' ? pointEventKey.titleLifetime(t.id) : pointEventKey.titleMonthly(month, t.id);
    if (claimed.has(eventKey)) continue;
    if (scope === 'lifetime' && baseline.has(t.id)) continue;
    if (scope === 'monthly' && (month < POINTS_MONTH_EPOCH || month > today.slice(0, 7))) continue;
    const reward = getTitleRewardPoints(t.id, t.rarity, settings, titleRewards);
    out.push({
      key: eventKey, kind: 'title', categoryLabel: '칭호 해금', eventKey,
      title: `${t.emoji || t.icon || '🏅'} ${t.name}`,
      condition: scope === 'monthly' ? `${month} 월간 칭호 해금` : '평생 칭호 신규 해금',
      progress: 100, reward, claimable: epochOk && reward > 0,
      waitLabel: epochOk ? '' : waitEpoch, titleId: t.id, scope, month: scope === 'monthly' ? month : null,
    });
  }

  const catOrder: Record<string, number> = { daily: 0, task: 1, kr: 2, title: 3 };
  out.sort((a, b) => Number(b.claimable) - Number(a.claimable)
    || catOrder[a.kind] - catOrder[b.kind]
    || b.reward - a.reward
    || b.progress - a.progress
    || a.title.localeCompare(b.title, 'ko'));
  return out;
}

export interface PointsData {
  ready: boolean;
  loading?: boolean;
  reason: string;
  settings: PointSettings | null;
  ledger: any[];
  balances: any[];
  /** @deprecated 샵 상품은 fetchShopItemsPage 로 서버 페이지 조회한다(전체 배열 미적재). 하위 호환용 빈 배열. */
  items: any[];
  /** 현재 잔액으로 살 수 있는 가장 싼 상품 가격(1행 조회) — 샵 탭 알림 점용. 없으면 null */
  shopMinPrice: number | null;
  orders: any[];
  baseline: any[];
  titleRewards: Record<string, number>;
}

export const EMPTY_POINTS_DATA: PointsData = {
  ready: false, loading: true, reason: '', settings: null, ledger: [], balances: [], items: [], shopMinPrice: null, orders: [], baseline: [], titleRewards: {},
};

/** 포인트·샵 관련 테이블만 조회(부분 갱신). 테이블이 아직 없으면 ready:false 로 안전 폴백. */
export async function fetchPointsData(db: any): Promise<PointsData> {
  const base: PointsData = { ready: false, loading: false, reason: '', settings: null, ledger: [], balances: [], items: [], shopMinPrice: null, orders: [], baseline: [], titleRewards: {} };
  if (!db) return { ...base, reason: '지금 연결할 수 없어요' };
  try {
    // 상품은 전체 배열을 내려받지 않는다(1만 개 대응) — 싼 순 50행만 받아 '살 수 있는 최저가'만 계산한다.
    const [s, l, b, mp, o, bl] = await Promise.all([
      db.from('point_settings').select('*').eq('id', 1).maybeSingle(),
      db.from('point_ledger').select('id,user_id,delta,kind,event_key,title,meta,created_by,created_at').order('created_at', { ascending: false }).limit(1000),
      db.from('point_balances').select('user_id,balance,total_earned,total_spent,updated_at'),
      db.from('shop_items').select('price,stock,active').eq('active', true).order('price', { ascending: true }).limit(50),
      db.from('shop_orders').select('*').order('created_at', { ascending: false }).limit(500),
      db.from('baseline_unlocked_titles').select('user_id,title_id,scope,captured_at'),
    ]);
    const firstErr = [s, l, b, mp, o, bl].find((r: any) => r && r.error)?.error;
    if (firstErr) {
      const code = String(firstErr.code || '');
      const missing = ['PGRST205', '42P01', '42703', '42883', 'PGRST202', 'PGRST200'].includes(code);
      return { ...base, reason: missing ? '' : '지금 준비 중이에요. 잠시 뒤 다시 확인해 주세요.' };
    }
    let titleRewards: Record<string, number> = {};
    try {
      const tr: any = await db.from('point_title_rewards').select('title_id,reward_points');
      if (!tr?.error && Array.isArray(tr?.data)) {
        for (const row of tr.data) {
          const v = Number(row?.reward_points);
          if (row?.title_id && row.reward_points !== null && row.reward_points !== undefined && Number.isFinite(v) && v >= 0) titleRewards[row.title_id] = Math.round(v);
        }
      }
    } catch { titleRewards = {}; }
    let shopMinPrice: number | null = null;
    for (const row of (Array.isArray(mp?.data) ? mp.data : [])) {
      const price = Number(row?.price);
      const stock = row?.stock;
      if (!Number.isFinite(price) || price <= 0) continue;
      if (stock !== null && stock !== undefined && Number(stock) <= 0) continue;
      if (shopMinPrice === null || price < shopMinPrice) shopMinPrice = price;
    }
    return {
      ready: true, loading: false, reason: '',
      settings: s.data ? normalizePointSettings(s.data) : null,
      ledger: l.data || [],
      balances: b.data || [],
      items: [],
      shopMinPrice,
      orders: o.data || [],
      baseline: bl.data || [],
      titleRewards,
    };
  } catch (e: any) {
    return { ...base, reason: '잠시 문제가 생겼어요. 다시 시도해 주세요.' };
  }
}

/** 원장 합산 잔액 (point_balances 뷰) */
export function balanceOfUserId(pd: PointsData, userId: string | null | undefined): number {
  if (!userId) return 0;
  const row = (pd.balances || []).find((b: any) => b.user_id === userId);
  const n = Number(row?.balance || 0);
  return Number.isFinite(n) ? n : 0;
}

/** 특정 사용자의 원장 event_key 집합 */
export function claimedKeysOfUser(pd: PointsData, userId: string | null | undefined): Set<string> {
  const set = new Set<string>();
  if (!userId) return set;
  for (const row of pd.ledger || []) if (row.user_id === userId) set.add(row.event_key);
  return set;
}

/** 특정 사용자의 2026-12-31 기준선 평생 칭호 id 집합 */
export function baselineTitleIdsOfUser(pd: PointsData, userId: string | null | undefined): Set<string> {
  const set = new Set<string>();
  if (!userId) return set;
  for (const row of pd.baseline || []) if (row.user_id === userId) set.add(row.title_id);
  return set;
}

/** 샵 카드 상태: 구매 가능 / 포인트 부족 / 품절 */
export function shopItemState(item: any, balance: number) {
  const price = Number(item?.price || 0);
  const stock = item?.stock;
  const soldOut = stock !== null && stock !== undefined && Number(stock) <= 0;
  const short = Math.max(0, price - Math.max(0, balance));
  const canBuy = !soldOut && !!item?.active && short === 0 && price > 0;
  return { price, soldOut, short, canBuy, affordable: !soldOut && short === 0 };
}

/** 현재 잔액으로 살 수 있는 상품이 하나라도 있는지 (샵 탭 점 표시) */
export function hasAffordableItem(items: any[], balance: number): boolean {
  return (items || []).some((it: any) => it && it.active && shopItemState(it, balance).canBuy);
}

// ---------------------------------------------------------------------------
// 샵 1만 개 대응: 서버 20개씩 페이지 조회 + 검색·카테고리·정렬·구매가능 필터
// ---------------------------------------------------------------------------
export const SHOP_PAGE_SIZE = 20;
export const SHOP_CATEGORY_LIST = ['카페·간식', '현장템', '외식·배달', '테크·생활', '프리미엄', '기타'];
const SHOP_CATEGORY_RULES: Array<[string, string[]]> = [
  ['프리미엄', ['프리미엄', '전설 보상', '전설보상']],
  ['현장템', ['현장템']],
  ['카페·간식', ['카페', '편의점', '간식', '음료', '생수']],
  ['외식·배달', ['외식', '배달', '치킨', '피자', '베이커리', '디저트', '문화']],
  ['테크·생활', ['테크', '생활', '건강', '뷰티']],
];

/** 상품 카테고리 분류: item.category 우선, 없으면 description·name 키워드 */
export function shopCategoryOf(item: any): string {
  const raw = String(item?.category || '').trim();
  if (raw) {
    if (SHOP_CATEGORY_LIST.includes(raw)) return raw;
    for (const [label, words] of SHOP_CATEGORY_RULES) if (words.some(w => raw.includes(w))) return label;
  }
  const text = `${item?.description || ''} ${item?.name || ''}`;
  for (const [label, words] of SHOP_CATEGORY_RULES) if (words.some(w => text.includes(w))) return label;
  return '기타';
}

export type ShopDeliveryType = 'gifticon' | 'shipping';
export const SHOP_DELIVERY_LABEL: Record<ShopDeliveryType, string> = { gifticon: '기프티콘', shipping: '실물 배송' };
const SHIPPING_KEYWORD_RE = /(상품권|기프트카드|교환권|관람권|식사권|금액권|예매권|모바일\s*카드|뷔페|원권)/;

/** 배송 유형: item.delivery_type 우선, 컬럼이 없으면 이름·설명 키워드로 추정(기본 실물 배송) */
export function normalizeDeliveryType(item: any): ShopDeliveryType {
  const raw = String(item?.delivery_type || '').trim().toLowerCase();
  if (raw === 'gifticon' || raw === 'shipping') return raw;
  const text = `${item?.name || ''} ${item?.description || ''}`;
  return SHIPPING_KEYWORD_RE.test(text) ? 'gifticon' : 'shipping';
}

export interface ShopItemsPageResult {
  items: any[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  /** category 컬럼 미적용(마이그레이션 전) 등으로 클라이언트 필터 폴백을 탔는지 */
  fallback: boolean;
  reason?: string;
}

export interface ShopItemsPageParams {
  category?: string;
  sort?: 'default' | 'low' | 'high' | string;
  affordableOnly?: boolean;
  balance?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

function escapeIlike(q: string): string {
  return q.replace(/[\\%_]/g, '\\$&');
}

function isMissingColumnError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return code === '42703' || code === 'PGRST204' || /column .*does not exist/i.test(msg) || /Could not find the '.*' column/i.test(msg);
}

/** 마이그레이션 전(카테고리 컬럼 없음) 폴백: 전체를 한 번에 받아 클라이언트에서 필터·정렬한다 */
async function fetchShopItemsLegacy(db: any, p: { category: string; sort: string; affordableOnly: boolean; balance: number; search: string; page: number; pageSize: number }): Promise<ShopItemsPageResult> {
  const res: any = await db.from('shop_items').select('*').eq('active', true)
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(2000);
  if (res?.error) throw res.error;
  const needle = p.search.toLowerCase();
  let list = (Array.isArray(res?.data) ? res.data : []).filter((it: any) => it && it.active !== false);
  if (p.category !== '전체') list = list.filter((it: any) => shopCategoryOf(it) === p.category);
  if (needle) list = list.filter((it: any) => String(it.name || '').toLowerCase().includes(needle));
  if (p.affordableOnly) list = list.filter((it: any) => shopItemState(it, p.balance).canBuy);
  if (p.sort === 'low') list.sort((a: any, b: any) => Number(a.price || 0) - Number(b.price || 0) || String(a.id || '').localeCompare(String(b.id || '')));
  else if (p.sort === 'high') list.sort((a: any, b: any) => Number(b.price || 0) - Number(a.price || 0) || String(a.id || '').localeCompare(String(b.id || '')));
  const total = list.length;
  const from = p.page * p.pageSize;
  const items = list.slice(from, from + p.pageSize);
  return { items, total, page: p.page, pageSize: p.pageSize, hasMore: from + p.pageSize < total, fallback: true };
}

function isMissingRpcError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return code === 'PGRST202' || code === '42883' || /Could not find the function|function .* does not exist/i.test(msg);
}

/** 샵 상품 서버 페이지 조회 (20개씩 · count exact)
 *  - 검색어가 있으면 동의어·오타 허용 RPC(search_shop_items) 우선 — 정확 부분일치 → 동의어 확장 → pg_trgm 오타
 *  - RPC가 아직 없는 DB(마이그레이션 전)면 기존 ilike 검색으로 조용히 폴백한다. */
export async function fetchShopItemsPage(db: any, params: ShopItemsPageParams = {}): Promise<ShopItemsPageResult> {
  const pageSize = Math.max(1, Math.min(100, Math.floor(Number(params.pageSize) || SHOP_PAGE_SIZE)));
  const page = Math.max(0, Math.floor(Number(params.page) || 0));
  const category = String(params.category || '전체').trim() || '전체';
  const search = String(params.search || '').trim();
  const sort = params.sort === 'low' || params.sort === 'high' ? params.sort : 'default';
  const affordableOnly = !!params.affordableOnly;
  const balance = Math.max(0, Math.floor(Number(params.balance) || 0));
  const empty: ShopItemsPageResult = { items: [], total: 0, page, pageSize, hasMore: false, fallback: false };
  if (!db) return { ...empty, reason: '지금 연결할 수 없어요' };

  if (search && typeof db.rpc === 'function') {
    const rpcSort = sort === 'low' ? 'price_asc' : sort === 'high' ? 'price_desc' : 'relevance';
    try {
      const res: any = await db.rpc('search_shop_items', {
        p_query: search,
        p_category: category !== '전체' ? category : null,
        p_sort: rpcSort,
        p_affordable_only: affordableOnly,
        p_max_price: affordableOnly ? balance : null,
        p_limit: pageSize,
        p_offset: page * pageSize,
      });
      if (!res?.error) {
        const row = Array.isArray(res?.data) ? (res.data[0] || {}) : (res?.data || {});
        const items = Array.isArray(row?.items) ? row.items : (Array.isArray(row) ? row : []);
        const totalNum = Number(row?.total_count);
        const total = Number.isFinite(totalNum) ? totalNum : items.length;
        return { items, total, page, pageSize, hasMore: (page + 1) * pageSize < total, fallback: false };
      }
      if (!isMissingRpcError(res.error)) throw res.error;
      // PGRST202/42883 = RPC 미적용 DB → 아래 기존 ilike 검색·페이지 경로로 폴백
    } catch (e: any) {
      if (!isMissingRpcError(e)) return { ...empty, reason: pointErrorMessage(e) };
    }
  }

  const build = (withCategory: boolean) => {
    let q: any = db.from('shop_items').select('*', { count: 'exact' }).eq('active', true);
    if (withCategory && category !== '전체') q = q.eq('category', category);
    if (search) q = q.ilike('name', `%${escapeIlike(search)}%`);
    if (affordableOnly) {
      q = q.lte('price', balance);
      if (typeof q.or === 'function') q = q.or('stock.is.null,stock.gt.0');
    }
    if (sort === 'low') q = q.order('price', { ascending: true }).order('id', { ascending: true });
    else if (sort === 'high') q = q.order('price', { ascending: false }).order('id', { ascending: true });
    else q = q.order('sort_order', { ascending: true }).order('created_at', { ascending: false }).order('id', { ascending: true });
    return q.range(page * pageSize, page * pageSize + pageSize - 1);
  };

  try {
    const res: any = await build(category !== '전체');
    if (res?.error) {
      if (category !== '전체' && isMissingColumnError(res.error)) {
        return await fetchShopItemsLegacy(db, { category, sort, affordableOnly, balance, search, page, pageSize });
      }
      throw res.error;
    }
    const items = Array.isArray(res?.data) ? res.data : [];
    const totalNum = Number(res?.count);
    const total = Number.isFinite(totalNum) ? totalNum : items.length;
    return { items, total, page, pageSize, hasMore: (page + 1) * pageSize < total, fallback: false };
  } catch (e: any) {
    return { ...empty, reason: pointErrorMessage(e) };
  }
}
