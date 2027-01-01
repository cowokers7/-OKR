// Monthly goal rules (final 2026-12-30)
// - The legacy monthly_target / monthly_actual text columns are NOT used for goals anymore.
//   (The DB columns stay untouched; this is a read-time calculation only.)
// - Monthly target (만원) is auto-calculated from daily_performance_reports development_amount:
//   1) 1·2·3개월차 (first record month = 1개월차): 20 / 30 / 40 만원
//   2) 4개월차 이상: average of the prior up to 6 normal months
//      (normal = >= 10 work days; if none, months with records).
//      Each month's dev = sum of development_amount excluding outliers (>= 100).
//      · avg >= 60: Math.max(10, Math.round(avg / 5) * 5)  (직전 정상월 평균 100% → 5만 단위 반올림)
//      · avg <  60: Math.max(10, Math.round((prevMonthDev + 10) / 10) * 10)
//        (if the previous month has no record/0, use the latest earlier active month, else floor 10)
// - Monthly actual is the calendar month (1일~말일, KST date of report_date):
//   sum of development_amount excluding outliers (>= 100).
// - Original DB rows are never modified.

export const MONTHLY_CUTOFF_DAY = 31; // deprecated: kept only for compatibility (month end)
export const NEW_HIRE_MONTHLY_TARGETS = [20, 30, 40] as const;
export const MONTHLY_TARGET_MIN = 10;
export const MONTHLY_TARGET_AVERAGE_THRESHOLD = 60;

export interface MonthlyProgressRow {
  id?: unknown;
  report_date?: string | null;
  monthly_actual?: unknown;
  monthly_target?: unknown;
  development_amount?: unknown;
}

export type MonthlyTargetStage = "new_hire" | "average" | "recent" | null;

export interface MonthlyTargetResult {
  /** Auto-calculated monthly target in 만원. null when the member has no report history. */
  target: number | null;
  /** One-line basis text for the target (shown on monthly goal titles). */
  basis: string;
  /** Detailed calculation sentence (shown in the player-card target popup). */
  detail: string;
  /** Section badge label: 신입 (1~3개월차) / 평균 60만+ 구간 / 평균 60만 미만 구간. */
  stageLabel: string;
  stage: MonthlyTargetStage;
  /** 1-based month index since the member's first report month. */
  monthIndex: number | null;
  firstMonth: string | null;
  /** Prior-period normal-month average (만원). */
  average: number | null;
  /** Previous-month development sum (만원) used for the avg < 60 branch. */
  prevMonthDev: number | null;
  /** Month key used as "previous month" for the avg < 60 branch. */
  prevMonthKey: string | null;
  /** Average × 110% (before 10만원 rounding and -10 완화). */
  avgScaled: number | null;
  /** Average × 110% rounded to the nearest 10만원 (before -10 완화). */
  roundedTarget: number | null;
  /** Number of months used for the average. */
  monthsUsed: number;
}

export interface EffectiveMonthlyProgress {
  /** Effective monthly actual: sum of development_amount (1일~말일, outliers >=100 excluded). null when no record exists. */
  actual: number | null;
  /** Auto-calculated monthly target (만원). */
  target: number | null;
  /** One-line target basis text. */
  targetBasis: string;
  /** Detailed calculation sentence for the target popup. */
  targetDetail: string;
  /** Section badge label for the target popup. */
  targetStageLabel: string;
  targetStage: MonthlyTargetStage;
  targetMonthIndex: number | null;
  targetAverage: number | null;
  targetPrevMonthDev: number | null;
  targetPrevMonthKey: string | null;
  targetMonthsUsed: number;
  /** Ratio actual/target as a fraction (e.g. 1.08). 0 when not computable. */
  ratio: number;
  /** Rounded integer percent (e.g. 108). null when target/actual is missing. */
  ratePercent: number | null;
  /** Latest report_date (YYYY-MM-DD) of the month that supplied actual. */
  sourceDate: string | null;
  /** The latest row of the month. */
  sourceRow: MonthlyProgressRow | null;
  /** Deprecated compatibility fields (calendar-month rule has no cutoff cycles). */
  usedCutoff: boolean;
  isFallback: boolean;
  hasPostCutoffRows: boolean;
  newCycleActual: number | null;
  newCycleTarget: number | null;
  newCycleRatio: number;
  newCycleRatePercent: number | null;
  newCycleSourceDate: string | null;
}

const toFiniteNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const dateText = (row: MonthlyProgressRow | null | undefined): string =>
  String(row?.report_date ?? "").slice(0, 10);

const dayOf = (row: MonthlyProgressRow | null | undefined): number | null => {
  const date = dateText(row);
  const match = date.match(/^\d{4}-\d{2}-(\d{2})$/);
  return match ? Number(match[1]) : null;
};

const monthOf = (row: MonthlyProgressRow | null | undefined): string | null => {
  const date = dateText(row);
  const match = date.match(/^(\d{4}-\d{2})-\d{2}$/);
  return match ? match[1] : null;
};

const normalizeMonth = (value: string | null | undefined): string | null => {
  const m = String(value ?? "").slice(0, 7);
  return /^\d{4}-\d{2}$/.test(m) ? m : null;
};

const monthNumber = (ym: string): number => {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + m;
};

export function shiftYearMonth(ym: string, delta: number): string {
  const total = monthNumber(ym) + delta;
  const year = Math.floor((total - 1) / 12);
  const month = total - year * 12;
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Development amount (만원) used for sums; outlier (>= 100) and negative/invalid values count as 0. */
export function normalizeDevelopmentAmount(value: unknown): number {
  const num = toFiniteNumber(value);
  if (num === null || num <= 0 || num >= 100) return 0;
  return num;
}

const sumDevelopment = (rows: MonthlyProgressRow[]): number =>
  rows.reduce((sum, row) => sum + normalizeDevelopmentAmount(row?.development_amount), 0);

const formatManwon = (value: number): string => value.toFixed(1);

export function calculateMonthlyTarget(
  rows: MonthlyProgressRow[] | null | undefined,
  selectedMonth: string | null | undefined
): MonthlyTargetResult {
  const empty: MonthlyTargetResult = {
    target: null,
    basis: "",
    detail: "",
    stageLabel: "",
    stage: null,
    monthIndex: null,
    firstMonth: null,
    average: null,
    prevMonthDev: null,
    prevMonthKey: null,
    avgScaled: null,
    roundedTarget: null,
    monthsUsed: 0,
  };
  const monthKey = normalizeMonth(selectedMonth);
  const source = (Array.isArray(rows) ? rows : []).filter(
    (row) => row && typeof row === "object" && monthOf(row) !== null
  );
  if (!monthKey || !source.length) return empty;

  const months = [...new Set(source.map((row) => monthOf(row) as string))].sort();
  const firstMonth = months[0];
  const monthIndex = monthNumber(monthKey) - monthNumber(firstMonth) + 1;
  if (monthIndex < 1) {
    return { ...empty, firstMonth, monthIndex };
  }

  // 1) 신입 구간 (1·2·3개월차): 20 / 30 / 40 만원
  if (monthIndex <= 3) {
    const target = NEW_HIRE_MONTHLY_TARGETS[monthIndex - 1];
    return {
      target,
      basis: `목표 ${target}만원 · 신입 ${monthIndex}개월차 기준`,
      detail: `신입 ${monthIndex}개월차 고정 목표 (1개월 20 · 2개월 30 · 3개월 40만원)`,
      stageLabel: "신입 (1~3개월차)",
      stage: "new_hire",
      monthIndex,
      firstMonth,
      average: null,
      prevMonthDev: null,
      prevMonthKey: null,
      avgScaled: null,
      roundedTarget: null,
      monthsUsed: 0,
    };
  }

  // 2) 4개월차 이상: 직전 최대 6개월 정상월 평균
  const priorMonths = Array.from({ length: 6 }, (_, i) => shiftYearMonth(monthKey, -(i + 1)));
  const monthStats = priorMonths.map((month) => {
    const monthRows = source.filter((row) => monthOf(row) === month);
    const workDays = new Set(
      monthRows.map((row) => dateText(row)).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    ).size;
    return { month, rowCount: monthRows.length, workDays, dev: sumDevelopment(monthRows) };
  });

  const normalMonths = monthStats.filter((stat) => stat.workDays >= 10);
  const recordedMonths = monthStats.filter((stat) => stat.rowCount > 0);
  const pool = normalMonths.length ? normalMonths : recordedMonths;
  const monthsUsed = pool.length;
  const average = monthsUsed ? pool.reduce((sum, stat) => sum + stat.dev, 0) / monthsUsed : 0;

  // 직전월 개발액 (직전월 기록이 0이면 직전 가장 최근 활동월 → 없으면 0)
  const prev = monthStats[0];
  let prevMonthDev = 0;
  let prevSourceMonth: string | null = null;
  if (prev.rowCount > 0 && prev.dev > 0) {
    prevMonthDev = prev.dev;
    prevSourceMonth = prev.month;
  } else {
    for (let i = 1; i < monthStats.length; i++) {
      if (monthStats[i].rowCount > 0 && monthStats[i].dev > 0) {
        prevMonthDev = monthStats[i].dev;
        prevSourceMonth = monthStats[i].month;
        break;
      }
    }
    if (prevSourceMonth === null && prev.rowCount > 0) {
      prevMonthDev = prev.dev; // 기록은 있으나 개발액 0
      prevSourceMonth = prev.month;
    }
  }

  const avgScaled = average * 1.1;
  const roundedTarget = Math.round(avgScaled / 10) * 10;
  if (average >= MONTHLY_TARGET_AVERAGE_THRESHOLD) {
    const avgRounded = Math.round(average / 5) * 5;
    const target = Math.max(MONTHLY_TARGET_MIN, Math.round(average / 5) * 5);
    return {
      target,
      basis: `목표 ${target}만원 · 직전 ${monthsUsed}개월 정상월 평균 ${formatManwon(average)}만원 (5만 단위)`,
      detail: `직전 ${monthsUsed}개월 정상월 평균 ${formatManwon(average)}만원 × 100% → 5만 단위 반올림 = ${target}만원`,
      stageLabel: "평균 60만+ 구간",
      stage: "average",
      monthIndex,
      firstMonth,
      average,
      prevMonthDev,
      prevMonthKey: prevSourceMonth,
      avgScaled: average,
      roundedTarget: avgRounded,
      monthsUsed,
    };
  }

  const target = Math.max(
    MONTHLY_TARGET_MIN,
    Math.round((prevMonthDev + 10) / 10) * 10
  );
  const prevLabel = prevSourceMonth === prev.month ? "직전월" : prevSourceMonth ? "최근 활동월" : "직전 기록";
  const prevWithMonth = prevSourceMonth ? `${prevLabel}(${prevSourceMonth})` : prevLabel;
  const basis =
    prevMonthDev > 0
      ? `목표 ${target}만원 · 평균 60만 미만 (${prevLabel} ${formatManwon(prevMonthDev)}만 + 10만)`
      : `목표 ${target}만원 · 평균 60만 미만 (${prevLabel} 0만 + 10만)`;
  const detail =
    prevMonthDev > 0
      ? `직전 ${monthsUsed}개월 평균 ${formatManwon(average)}만원 (<60만) → ${prevWithMonth} ${formatManwon(prevMonthDev)}만 + 10만 = ${formatManwon(prevMonthDev + 10)}만 → 10만 단위 반올림 = ${target}만원`
      : `직전 ${monthsUsed}개월 평균 ${formatManwon(average)}만원 (<60만) → 직전 기록이 없어 기본 목표 ${target}만원으로 계산했어요`;
  return {
    target,
    basis,
    detail,
    stageLabel: "평균 60만 미만 구간",
    stage: "recent",
    monthIndex,
    firstMonth,
    average,
    prevMonthDev,
    prevMonthKey: prevSourceMonth,
    avgScaled,
    roundedTarget,
    monthsUsed,
  };
}

/**
 * Resolve the effective monthly goal progress for a member's report rows.
 * @param rows daily report rows (any order); pass one member's rows or filter with `month`.
 * @param month optional YYYY-MM to restrict rows to that month.
 * @param allRows optional full history of the member used for the auto target (defaults to `rows`).
 * @param targetOverride v52: 팀이 정한 개인 월 목표(O1 개인 KR target_value, 만원) — 있으면 자동 산출 목표 대신 이 값을 단일 소스로 쓴다.
 */
export function getEffectiveMonthlyProgress(
  rows: MonthlyProgressRow[] | null | undefined,
  month?: string | null,
  allRows?: MonthlyProgressRow[] | null,
  targetOverride?: number | null
): EffectiveMonthlyProgress {
  const source = Array.isArray(rows) ? rows : [];
  const monthKey =
    normalizeMonth(month) ??
    (() => {
      const months = source.map((row) => monthOf(row)).filter(Boolean) as string[];
      months.sort();
      return months.length ? months[months.length - 1] : null;
    })();
  const monthRows = source.filter(
    (row) => row && typeof row === "object" && (!monthKey || monthOf(row) === monthKey)
  );

  const autoTargetInfo = calculateMonthlyTarget(allRows ?? source, monthKey);
  const overrideValue = toFiniteNumber(targetOverride);
  const useOverride = overrideValue !== null && overrideValue > 0;
  const targetInfo = useOverride
    ? {
        ...autoTargetInfo,
        target: overrideValue as number,
        basis: `목표 ${overrideValue}만원 · 팀에서 정한 내 월 목표(개인 KR)`,
        detail:
          `팀에서 정한 내 월 목표(개인 KR) ${overrideValue}만원을 기준으로 계산해요.` +
          (autoTargetInfo.target !== null ? ` (자동 산출 ${autoTargetInfo.target}만원 대신 이 목표를 써요)` : ''),
      }
    : autoTargetInfo;
  const target = targetInfo.target;

  const dated = monthRows.map((row, index) => ({
    row,
    index,
    date: dateText(row),
    dev: normalizeDevelopmentAmount(row.development_amount),
  }));
  const validDated = dated.filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date));

  const latestOf = (entries: typeof dated) => {
    if (!entries.length) return null;
    return entries.reduce((best, entry) => {
      if (entry.date > best.date) return entry;
      if (entry.date === best.date) {
        const ai = String(entry.row.id ?? "");
        const bi = String(best.row.id ?? "");
        if (ai !== bi ? ai > bi : entry.index > best.index) return entry;
      }
      return best;
    });
  };

  // 달력 월(1일~말일) 전체 실측 개발액 합계 — 이상치(>=100)는 normalizeDevelopmentAmount에서 제외
  const latest = latestOf(validDated);
  const actual = validDated.length ? Math.round(validDated.reduce((sum, entry) => sum + entry.dev, 0) * 100) / 100 : null;

  const ratio =
    actual !== null && target !== null && target > 0 ? actual / target : 0;
  const ratePercent =
    actual !== null && target !== null && target > 0
      ? Math.round((actual / target) * 100)
      : null;

  return {
    actual,
    target,
    targetBasis: targetInfo.basis,
    targetDetail: targetInfo.detail,
    targetStageLabel: targetInfo.stageLabel,
    targetStage: targetInfo.stage,
    targetMonthIndex: targetInfo.monthIndex,
    targetAverage: targetInfo.average,
    targetPrevMonthDev: targetInfo.prevMonthDev,
    targetPrevMonthKey: targetInfo.prevMonthKey,
    targetMonthsUsed: targetInfo.monthsUsed,
    ratio,
    ratePercent,
    sourceDate: latest?.date || null,
    sourceRow: latest?.row ?? null,
    usedCutoff: true,
    isFallback: false,
    hasPostCutoffRows: false,
    newCycleActual: null,
    newCycleTarget: null,
    newCycleRatio: 0,
    newCycleRatePercent: null,
    newCycleSourceDate: null,
  };
}
