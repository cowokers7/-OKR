// 2027-Q1 KR 자동 연동 — daily_performance_reports(업무일지) 실시간 계산
// - 집계 기준은 KR/목표 기간의 2027-01부터. 2026-12 등 이전 달 폴백 없음.
// - 데이터가 없을 때는 0 / 0% + "2027-01 집계 대기"로만 표시 (NaN·Infinity 금지).
// - 매칭할 수 없는 정성 KR(즉탈·비고율, 반론 숙지 등)은 null을 돌려 수동 입력을 유지한다.
// - v41: 개발액은 monthly.normalizeDevelopmentAmount 규칙(0 < x < 100)으로만 합산한다.
// - v41 #24: 지점 공통 자동 KR(월 개발액·제로율·건당 평균·업무일지 등록률)은 서버 요약 RPC
//   (get_branch_auto_kr_summary)가 준 지점 전체 집계(branchSummary)로 계산한다. RPC 값이 없으면 기존처럼
//   화면에 보이는 performanceReports 로 폴백한다.
import { normalizeDevelopmentAmount } from './monthly';

export type AutoMetric =
  | 'branch_monthly_dev'
  | 'branch_zero_rate'
  | 'branch_avg_dev_won'
  | 'report_registration'
  | 'branch_zero_clear_days'
  | 'branch_normal_sales'
  | 'branch_avg_target_days'
  | 'report_registration_person_days'
  | 'weekday_attendance_person_days'
  | 'sales_sum'
  | 'dev_sum'
  | 'avg_dev_won'
  | 'sales_per_day'
  | 'close_rate'
  | 'contacts_per_hour'
  | 'work_days'
  | 'field_hours';

export interface AutoComputation {
  metric: AutoMetric;
  value: number;
  pending: boolean;
  label: string;
  formula: string;
  detail: string;
  month: string;
}

export interface BranchAutoKrSummary {
  eligible_count?: number;
  months?: Array<{ ym: string; report_count: number; dev_sum: number; sales_sum: number; zero_count: number }>;
  days?: Array<{ d: string; n: number; sales_sum?: number; dev_sum?: number; zero_clear?: number; worked?: number }>;
}

export interface AutoContext {
  members?: any[];
  performanceReports?: any[];
  now?: Date;
  branchSummary?: BranchAutoKrSummary | null;
}

const KST_MS = 9 * 3600 * 1000;
const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const sumKey = (rows: any[], key: string) => rows.reduce((a, r) => a + num(r[key]), 0);
/** v41 #16·#26: 개발액 합계는 이상치(>=100)·0 이하를 0으로 보는 단일 규칙으로 합산 */
const sumDev = (rows: any[]) => rows.reduce((a, r) => a + normalizeDevelopmentAmount(r?.development_amount), 0);
const uniqueDays = (rows: any[]) =>
  new Set(rows.map((r) => String(r.report_date || '').slice(0, 10)).filter(Boolean)).size;

export function kstDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + KST_MS).toISOString().slice(0, 10);
}

function monthEnd(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return `${y}-${String(m).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 목표/KR 기간 안에서 오늘(KST)이 속한(또는 시작 전이면 첫) 월을 고른다. 이전 달 폴백 없음.
 *  v53 B4: end_date 클램프 제거 — 분기가 끝난 뒤에도 끝 달(예: 2027-03)에 가두면 새 분기 목표를 만들기 전까지
 *  값이 영원히 멈춘다. 시작 전이면 시작 월, 그 외에는 항상 현재 KST 월로 평가한다. */
export function resolveEvalMonth(start: string, end: string, today: string): string {
  const sm = start ? start.slice(0, 7) : today.slice(0, 7);
  const tm = today.slice(0, 7);
  if (tm < sm) return sm;
  return tm;
}

export function countWeekdays(from: string, to: string): string[] {
  const out: string[] = [];
  if (!from || !to || from > to) return out;
  const start = Date.parse(from + 'T00:00:00Z');
  const end = Date.parse(to + 'T00:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(end)) return out;
  for (let t = start; t <= end; t += 86400000) {
    const day = new Date(t);
    const dow = day.getUTCDay();
    if (dow >= 1 && dow <= 5) out.push(day.toISOString().slice(0, 10));
  }
  return out;
}

/** 업무일지 등록률 분모: 승인된 실근무 팀원 (관리자·곽병훈·박동혁 제외, 팀 배정자만) */
export function eligibleReportMembers(members: any[]): any[] {
  const excluded = new Set(['곽병훈', '박동혁']);
  return (members || []).filter(
    (m) =>
      m &&
      m.status === 'approved' &&
      m.system_role !== 'admin' &&
      m.team_id &&
      !excluded.has(String(m.full_name || '').trim())
  );
}

export function detectAutoMetric(kr: any): AutoMetric | null {
  const raw = String(kr?.title || '');
  const t = raw.replace(/,/g, '');
  const unit = String(kr?.unit || '').trim();
  const isBranch = kr?.is_shared === true || kr?.is_common === true || /^(공통|팀 공통|지점 공통)/.test(raw);

  if (isBranch) {
    // v71 누적형 O2·O3 공통 KR — 월초 0% → 매일 차오르는 단조 증가 (DB private.kr_auto_detect 와 1:1)
    if (/탈제로\s*성공일/.test(t)) return 'branch_zero_clear_days';
    if (/정상\s*유지\s*누적/.test(t)) return 'branch_normal_sales';
    if (/건당\s*평균.*달성일|달성일\s*누적/.test(t)) return 'branch_avg_target_days';
    if (/업무일지\s*등록\s*(누적|[0-9]+\s*인)/.test(t)) return 'report_registration_person_days';
    if (/평일\s*출근\s*(완료|누적)/.test(t)) return 'weekday_attendance_person_days';
    if (/월\s*누적\s*(원금\s*)?개발|원금\s*개발/.test(t)) return 'branch_monthly_dev';
    if (/제로율/.test(t)) return 'branch_zero_rate';
    if (/건당\s*평균/.test(t)) return 'branch_avg_dev_won';
    if (/업무일지\s*등록률/.test(t)) return 'report_registration';
    return null;
  }
  if (!kr?.owner_id) return null;

  const hasAvg = /건당\s*(평균|[\d.]+\s*원|어마운트)/.test(t);
  const qualitative =
    /비고|즉탈|오류방|약정|스크립트|반론|온보딩|B2B|임팩트\s*타임|셋업|출퇴근|일지\s*당일/.test(t);
  if (qualitative && !hasAvg) return null;

  if (/근무일당|일\s*당\s*개발/.test(t)) return 'sales_per_day';
  if (/시간당\s*컨택/.test(t)) return 'contacts_per_hour';
  if (/클로즈율/.test(t)) return 'close_rate';
  if (/출근일/.test(t)) return 'work_days';
  if (/근무시간|현장\s*시간|필드\s*시간/.test(t)) return 'field_hours';

  const hasSales = /월\s*[\d.]+\s*건/.test(t) || /[\d.]+\s*건\s*(?:돌파|이상|유지|달성)/.test(t);
  if (hasSales && (unit === '건' || !hasAvg)) return 'sales_sum';
  if (hasAvg) return 'avg_dev_won';
  if (unit === '건') return 'sales_sum';
  if (unit === '만원' || /만\s*원|개발액/.test(t)) return 'dev_sum';
  if (unit === '원') return 'avg_dev_won';
  return null;
}

export function computeAutoKr(kr: any, objective: any, ctx: AutoContext = {}): AutoComputation | null {
  const metric = detectAutoMetric(kr);
  if (!metric) return null;

  const today = kstDateString(ctx.now || new Date());
  const reports = Array.isArray(ctx.performanceReports) ? ctx.performanceReports : [];
  const members = Array.isArray(ctx.members) ? ctx.members : [];
  const start = String(kr?.start_date || objective?.start_date || '').slice(0, 10);
  const end = String(kr?.end_date || objective?.end_date || '').slice(0, 10);
  const month = resolveEvalMonth(start, end, today);
  const monthRows = reports.filter((r) => String(r.report_date || '').slice(0, 7) === month);
  const pendingLabel = `${month} 실적 기다리는 중`;
  const liveLabel = `${month} 자동`;
  const unit = String(kr?.unit || '').trim();
  const make = (value: number, pending: boolean, formula: string, detail: string): AutoComputation => ({
    metric,
    value: pending ? 0 : Number.isFinite(value) ? value : 0,
    pending,
    label: pending ? pendingLabel : liveLabel,
    formula,
    detail,
    month,
  });

  const summary = ctx.branchSummary && Array.isArray(ctx.branchSummary.months) ? ctx.branchSummary : null;
  const sumRow = summary ? summary.months!.find((m) => String(m?.ym || '') === month) || null : null;

  if (metric === 'branch_monthly_dev') {
    const monthCount = sumRow ? num(sumRow.report_count) : monthRows.length;
    const devMan = round2(sumRow ? num(sumRow.dev_sum) : sumDev(monthRows));
    const inWon = unit.includes('만원') ? false : unit.includes('원');
    return make(inWon ? Math.round(devMan * 10000) : devMan, monthCount === 0,
      '지점 전체 업무일지 개발액 합계 (development_amount 합, 만원 단위)',
      `${month} 보고 ${monthCount}건`);
  }
  if (metric === 'branch_zero_rate') {
    const total = sumRow ? num(sumRow.report_count) : monthRows.length;
    const zeros = sumRow ? num(sumRow.zero_count) : monthRows.filter((r) => num(r.sales) === 0).length;
    return make(total > 0 ? round1((zeros / total) * 100) : 0, total === 0,
      '지점 전체 업무일지 중 세일즈 0건 일수 ÷ 전체 보고 일수 × 100 (낮을수록 좋음)',
      `${month} 0건 ${zeros}일 ÷ 보고 ${total}일`);
  }
  if (metric === 'branch_avg_dev_won') {
    const sales = sumRow ? num(sumRow.sales_sum) : sumKey(monthRows, 'sales');
    const devWon = (sumRow ? num(sumRow.dev_sum) : sumDev(monthRows)) * 10000;
    const monthCount = sumRow ? num(sumRow.report_count) : monthRows.length;
    return make(sales > 0 ? Math.round(devWon / sales) : 0, monthCount === 0,
      '지점 전체 개발액(원) ÷ 지점 전체 세일즈 건수',
      `${month} 개발액 ${Math.round(devWon).toLocaleString('ko-KR')}원 ÷ 세일즈 ${sales}건`);
  }
  if (metric === 'report_registration') {
    const periodStart = start || `${month}-01`;
    const periodEnd = end && end < today ? end : today;
    const weekdays = today < periodStart ? [] : countWeekdays(periodStart, periodEnd);
    if (summary && ctx.branchSummary?.eligible_count !== undefined && ctx.branchSummary?.eligible_count !== null) {
      const eligibleCount = num(ctx.branchSummary.eligible_count);
      const dayCount = new Map<string, number>();
      for (const row of (ctx.branchSummary.days || [])) dayCount.set(String(row?.d || '').slice(0, 10), num(row?.n));
      let registered = 0;
      for (const d of weekdays) registered += dayCount.get(d) || 0;
      const slots = weekdays.length * eligibleCount;
      const pending = weekdays.length === 0 || eligibleCount === 0;
      return make(slots > 0 ? round1((registered / slots) * 100) : 0, pending,
        '경과 평일(월~금) × 실근무 대상 인원 대비 업무일지 등록 건수 ÷ 전체 × 100 (관리자 제외)',
        today < periodStart
          ? `${periodStart} 경과 전 · 실근무 대상 ${eligibleCount}명 (평가 시작 후 평일 기준 누적)`
          : `${periodStart}~${periodEnd} 평일 ${weekdays.length}일 × 대상 ${eligibleCount}명 중 ${registered}건 등록`);
    }
    const eligible = eligibleReportMembers(members);
    const slots = weekdays.length * eligible.length;
    const done = new Set(
      reports
        .filter((r) => {
          const d = String(r.report_date || '').slice(0, 10);
          return d >= periodStart && d <= periodEnd;
        })
        .map((r) => `${r.author_id}|${String(r.report_date || '').slice(0, 10)}`)
    );
    let registered = 0;
    for (const d of weekdays) for (const m of eligible) if (done.has(`${m.id}|${d}`)) registered++;
    const pending = weekdays.length === 0 || eligible.length === 0;
    return make(slots > 0 ? round1((registered / slots) * 100) : 0, pending,
      '경과 평일(월~금) × 실근무 대상 인원 대비 업무일지 등록 건수 ÷ 전체 × 100 (관리자 제외)',
      today < periodStart
        ? `${periodStart} 경과 전 · 실근무 대상 ${eligible.length}명 (평가 시작 후 평일 기준 누적)`
        : `${periodStart}~${periodEnd} 평일 ${weekdays.length}일 × 대상 ${eligible.length}명 중 ${registered}건 등록`);
  }

  // ---- v71 누적형 O2·O3 공통 KR — 해당 월 평일, 오늘까지 누적 (서버 private.kr_auto_eval 과 동일 규칙) ----
  if (
    metric === 'branch_zero_clear_days' || metric === 'branch_normal_sales' || metric === 'branch_avg_target_days' ||
    metric === 'report_registration_person_days' || metric === 'weekday_attendance_person_days'
  ) {
    const eligible = eligibleReportMembers(members);
    const eligibleCount = ctx.branchSummary && ctx.branchSummary.eligible_count !== undefined && ctx.branchSummary.eligible_count !== null
      ? num(ctx.branchSummary.eligible_count) : eligible.length;
    const periodStart = start || `${month}-01`;
    const periodEnd = end && end < today ? end : today;
    const weekdays = today < periodStart ? [] : countWeekdays(periodStart, periodEnd).filter((d) => d.slice(0, 7) === month);
    type DayAgg = { d: string; n: number; sales_sum: number; dev_sum: number; zero_clear: number; worked: number };
    let dayRows: DayAgg[] = [];
    if (summary) {
      dayRows = (ctx.branchSummary!.days || []).filter((r) => String(r?.d || '').slice(0, 7) === month).map((r) => {
        const n = num(r?.n);
        return {
          d: String(r?.d || '').slice(0, 10), n,
          sales_sum: num(r?.sales_sum), dev_sum: num(r?.dev_sum),
          zero_clear: r?.zero_clear === undefined || r?.zero_clear === null ? 0 : num(r?.zero_clear),
          worked: r?.worked === undefined || r?.worked === null ? n : num(r?.worked),
        };
      });
    } else {
      const allowed = eligible.length ? new Set(eligible.map((m) => String(m.id))) : null;
      const byDay = new Map<string, { authors: Set<string>; clear: Set<string>; worked: Set<string>; sales: number; dev: number }>();
      for (const r of monthRows) {
        const d = String(r.report_date || '').slice(0, 10);
        if (allowed && !allowed.has(String(r.author_id))) continue;
        const dow = new Date(d + 'T00:00:00Z').getUTCDay();
        if (dow < 1 || dow > 5) continue;
        if (!byDay.has(d)) byDay.set(d, { authors: new Set(), clear: new Set(), worked: new Set(), sales: 0, dev: 0 });
        const g = byDay.get(d)!;
        g.authors.add(String(r.author_id));
        if (num(r.sales) > 0) g.clear.add(String(r.author_id));
        if (num(r.field_hours) > 0) g.worked.add(String(r.author_id));
        g.sales += num(r.sales);
        g.dev += normalizeDevelopmentAmount(r.development_amount);
      }
      dayRows = [...byDay.entries()].map(([d, g]) => ({ d, n: g.authors.size, sales_sum: g.sales, dev_sum: round2(g.dev), zero_clear: g.clear.size, worked: g.worked.size }));
    }
    let zeroClear = 0, normalSales = 0, avgDays = 0, reportPd = 0, attendPd = 0;
    for (const r of dayRows) {
      if (r.d < periodStart || r.d > periodEnd) continue;
      reportPd += r.n; attendPd += r.worked; zeroClear += r.zero_clear; normalSales += r.sales_sum;
      if (r.sales_sum > 0 && (r.dev_sum * 10000) / r.sales_sum >= 19000) avgDays += 1;
    }
    const pending = weekdays.length === 0 || eligibleCount === 0;
    if (metric === 'branch_zero_clear_days') {
      return make(zeroClear, pending,
        '평일 업무일지 중 세일즈 1건 이상인 (작성자·날짜) 인·일 누적',
        `${month} 평일 ${weekdays.length}일 경과 · 탈제로 ${zeroClear}인·일`);
    }
    if (metric === 'branch_normal_sales') {
      return make(normalSales, pending,
        '평일 업무일지 세일즈 합계 누적 (비고·즉탈 구분 컬럼 없음 → 세일즈 건수 기준)',
        `${month} 평일 ${weekdays.length}일 경과 · 세일즈 ${normalSales}건`);
    }
    if (metric === 'branch_avg_target_days') {
      return make(avgDays, pending,
        '평일 지점 개발액(원) ÷ 세일즈 합계 ≥ 19,000원 인 날짜 수 누적',
        `${month} 평일 ${weekdays.length}일 중 ${avgDays}일 달성`);
    }
    if (metric === 'report_registration_person_days') {
      return make(reportPd, pending,
        '경과 평일 × 대상 인원의 업무일지 등록 (작성자·날짜) 인·일 누적',
        `${month} 평일 ${weekdays.length}일 × 대상 ${eligibleCount}명 · 등록 ${reportPd}인·일`);
    }
    return make(attendPd, pending,
      '경과 평일 × 대상 인원의 현장 근무 기록(field_hours>0) 인·일 누적',
      `${month} 평일 ${weekdays.length}일 × 대상 ${eligibleCount}명 · 출근 ${attendPd}인·일`);
  }

  // ---- 개인 KR: owner_id 본인 기록만 ----
  const rows = monthRows.filter((r) => r.author_id === kr.owner_id);
  if (metric === 'sales_sum') {
    const sales = sumKey(rows, 'sales');
    return make(sales, monthRows.length === 0, '담당자 업무일지 sales 합계 (건)', `${month} 보고 ${rows.length}일 · 세일즈 ${sales}건`);
  }
  if (metric === 'work_days') {
    const days = uniqueDays(rows);
    return make(days, monthRows.length === 0, '담당자 업무일지 고유 보고일 수 (일)', `${month} 보고 ${days}일`);
  }
  if (metric === 'field_hours') {
    const hours = round1(sumKey(rows, 'field_hours'));
    return make(hours, monthRows.length === 0, '담당자 업무일지 field_hours 합계 (시간)', `${month} 보고 ${rows.length}일 · ${hours}시간`);
  }
  if (metric === 'close_rate') {
    const contacts = sumKey(rows, 'contacts');
    const closes = sumKey(rows, 'closes');
    return make(contacts > 0 ? round1((closes / contacts) * 100) : 0, monthRows.length === 0,
      '담당자 closes 합계 ÷ contacts 합계 × 100 (%)', `${month} 클로즈 ${closes} ÷ 컨택 ${contacts}`);
  }
  if (metric === 'contacts_per_hour') {
    const contacts = sumKey(rows, 'contacts');
    const hours = sumKey(rows, 'field_hours');
    return make(hours > 0 ? round1(contacts / hours) : 0, monthRows.length === 0,
      '담당자 contacts 합계 ÷ field_hours 합계 (명/시간)', `${month} 컨택 ${contacts} ÷ ${round1(hours)}시간`);
  }
  if (metric === 'sales_per_day') {
    const sales = sumKey(rows, 'sales');
    const days = uniqueDays(rows);
    return make(days > 0 ? round2(sales / days) : 0, monthRows.length === 0,
      '담당자 세일즈 합계 ÷ 업무일지 보고일 수 (건/일)', `${month} 세일즈 ${sales}건 ÷ ${days}일`);
  }
  if (metric === 'dev_sum') {
    const devMan = round2(sumDev(rows));
    const inWon = unit.includes('만원') ? false : unit.includes('원');
    return make(inWon ? Math.round(devMan * 10000) : devMan, monthRows.length === 0,
      '담당자 업무일지 개발액 합계 (만원 단위)', `${month} 보고 ${rows.length}일 · 개발액 ${devMan}만원`);
  }
  // avg_dev_won
  const sales = sumKey(rows, 'sales');
  const devWon = sumDev(rows) * 10000;
  return make(sales > 0 ? Math.round(devWon / sales) : 0, monthRows.length === 0,
    '담당자 개발액(원) ÷ 세일즈 건수 (원/건)',
    `${month} 개발액 ${Math.round(devWon).toLocaleString('ko-KR')}원 ÷ 세일즈 ${sales}건`);
}

/**
 * objectives 배열에 자동 KR 계산값을 덮어씌운 새 배열을 돌려준다.
 * 자동 매칭 KR에는 auto / auto_pending / auto_label / auto_formula / auto_detail / auto_metric / auto_month 가 붙는다.
 */
export function applyAutoKeyResults(objectives: any[], ctx: AutoContext = {}): any[] {
  return (objectives || []).map((o) => {
    const keyResults = (o?.key_results || []).map((k: any) => {
      const auto = computeAutoKr(k, o, ctx);
      if (!auto) return k;
      return {
        ...k,
        auto: true,
        auto_metric: auto.metric,
        auto_pending: auto.pending,
        auto_label: auto.label,
        auto_formula: auto.formula,
        auto_detail: auto.detail,
        auto_month: auto.month,
        current_value: auto.pending ? 0 : auto.value,
      };
    });
    return { ...o, key_results: keyResults };
  });
}
