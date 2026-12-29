// Monthly goal progress rules (2026-12-30)
// - A month closes on day 25 (KST date of report_date).
// - Some members reset the monthly counter before the 25th (e.g. 108 -> 2),
//   so the representative row is the MAX monthly_actual among rows dated day 1~25.
// - If there is no valid row in day 1~25, fall back to all valid rows of the month.
// - Original DB rows are never modified; this is a read-time calculation only.

export const MONTHLY_CUTOFF_DAY = 25;

export interface MonthlyProgressRow {
  id?: unknown;
  report_date?: string | null;
  monthly_actual?: unknown;
  monthly_target?: unknown;
}

export interface EffectiveMonthlyProgress {
  /** Effective monthly actual (max within day 1~25, or fallback). null when no valid actual exists. */
  actual: number | null;
  /** Effective monthly target (representative row's target, else latest valid target). */
  target: number | null;
  /** Ratio actual/target as a fraction (e.g. 1.08). 0 when not computable. */
  ratio: number;
  /** Rounded integer percent (e.g. 108). null when target/actual is missing. */
  ratePercent: number | null;
  /** report_date (YYYY-MM-DD) of the row that supplied actual. */
  sourceDate: string | null;
  /** The row that supplied actual. */
  sourceRow: MonthlyProgressRow | null;
  /** True when day 1~25 rows supplied the result. */
  usedCutoff: boolean;
  /** True when there was no valid day 1~25 row and all month rows were used instead. */
  isFallback: boolean;
  /** Whether rows after day 25 exist for the month. */
  hasPostCutoffRows: boolean;
}

const toFiniteNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const toPositiveTarget = (value: unknown): number | null => {
  const num = toFiniteNumber(value);
  return num !== null && num > 0 ? num : null;
};

const dateText = (row: MonthlyProgressRow | null | undefined): string =>
  String(row?.report_date ?? "").slice(0, 10);

const dayOf = (row: MonthlyProgressRow | null | undefined): number | null => {
  const date = dateText(row);
  const match = date.match(/^\d{4}-\d{2}-(\d{2})$/);
  return match ? Number(match[1]) : null;
};

/**
 * Resolve the effective monthly goal progress for a member's report rows.
 * @param rows daily report rows (any order); pass one member's rows or filter with `month`.
 * @param month optional YYYY-MM to restrict rows to that month.
 */
export function getEffectiveMonthlyProgress(
  rows: MonthlyProgressRow[] | null | undefined,
  month?: string | null
): EffectiveMonthlyProgress {
  const source = Array.isArray(rows) ? rows : [];
  const monthRows = source.filter(
    (row) => row && typeof row === "object" && (!month || dateText(row).slice(0, 7) === month)
  );

  const dated = monthRows.map((row, index) => ({
    row,
    index,
    date: dateText(row),
    day: dayOf(row),
    actual: toFiniteNumber(row.monthly_actual),
    target: toPositiveTarget(row.monthly_target),
  }));

  const hasPostCutoffRows = dated.some((entry) => entry.day !== null && entry.day > MONTHLY_CUTOFF_DAY);
  const withActual = dated.filter(
    (entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && entry.day !== null && entry.actual !== null
  );
  const inCutoff = withActual.filter((entry) => (entry.day as number) <= MONTHLY_CUTOFF_DAY);
  const usedCutoff = inCutoff.length > 0;
  const pool = usedCutoff ? inCutoff : withActual;

  // Latest valid target: prefer day <= 25, else whole month.
  const latestTargetIn = (entries: typeof dated): number | null => {
    const candidates = entries
      .filter((entry) => entry.target !== null)
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        const ai = String(a.row.id ?? ""), bi = String(b.row.id ?? "");
        if (ai !== bi) return ai < bi ? 1 : -1;
        return b.index - a.index;
      });
    return candidates.length ? (candidates[0].target as number) : null;
  };

  if (!pool.length) {
    const fallbackTarget =
      latestTargetIn(dated.filter((entry) => entry.day !== null && entry.day <= MONTHLY_CUTOFF_DAY)) ??
      latestTargetIn(dated);
    return {
      actual: null,
      target: fallbackTarget,
      ratio: 0,
      ratePercent: null,
      sourceDate: null,
      sourceRow: null,
      usedCutoff: false,
      isFallback: false,
      hasPostCutoffRows,
    };
  }

  // Representative row: max monthly_actual; tie -> latest report_date; same date -> id/order.
  let best = pool[0];
  for (let i = 1; i < pool.length; i++) {
    const candidate = pool[i];
    const a = candidate.actual as number;
    const b = best.actual as number;
    if (a > b) {
      best = candidate;
      continue;
    }
    if (a === b) {
      if (candidate.date > best.date) {
        best = candidate;
      } else if (candidate.date === best.date) {
        const ci = String(candidate.row.id ?? ""), bi = String(best.row.id ?? "");
        if (ci !== bi ? ci > bi : candidate.index > best.index) best = candidate;
      }
    }
  }

  const target =
    best.target ??
    latestTargetIn(dated.filter((entry) => entry.day !== null && entry.day <= MONTHLY_CUTOFF_DAY)) ??
    latestTargetIn(dated);
  const actual = best.actual as number;
  const ratio = target !== null && target > 0 ? actual / target : 0;
  const ratePercent = target !== null && target > 0 ? Math.round(actual / target * 100) : null;

  return {
    actual,
    target,
    ratio,
    ratePercent,
    sourceDate: best.date || null,
    sourceRow: best.row,
    usedCutoff,
    isFallback: !usedCutoff,
    hasPostCutoffRows,
  };
}
