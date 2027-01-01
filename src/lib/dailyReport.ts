// 업무일지 원문 파서(규칙 백업) + AI 분석 보조 유틸
// - 1순위는 AI(analyze-daily-report Edge Function) 자동 분석이고, 규칙 파서는 AI 실패/타임아웃 시 백업으로만 쓴다.
// - 2자리 연도(26.12.29 / 26/12/29 / 26-12-29)와 4자리 연도(2026.12.29) 모두 2026-12-29로 읽는다.

export const DAILY_AI_DEBOUNCE_MS = 700;

// v52: 한글 수사 → 숫자 (예: '세일즈: 한 건' → 1, '두 건' → 2). 숫자가 없으면 null(확인 필요)을 돌려 0으로 조용히 저장하지 않는다.
const KO_COUNT: Record<string, number> = {
  '하나': 1, '한': 1, '둘': 2, '두': 2, '셋': 3, '세': 3, '넷': 4, '네': 4, '다섯': 5,
  '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10, '스물': 20,
};
const KO_COUNT_RE = /(?:^|[^가-힣])(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|스물|한|두|세|네|열)(?=$|[^가-힣]|건|회|명|분|개|시간|가지|원|번)/;
export function countNumber(v: unknown): number | null {
  const raw = String(v ?? '').trim();
  if (!raw) return null;
  const arabic = raw.replace(/,/g, '.').match(/[0-9]+(?:\.[0-9]+)?/);
  if (arabic) return Number(arabic[0]);
  const m = raw.match(KO_COUNT_RE);
  if (m && KO_COUNT[m[1]] !== undefined) return KO_COUNT[m[1]];
  return null;
}

const DATE_RE = /(?:^|[^0-9])((?:19|20)?[0-9]{2})\s*[./-]\s*([0-9]{1,2})\s*[./-]\s*([0-9]{1,2})(?![0-9])/;
const DATE_RE_GLOBAL = /(?<![0-9])((?:19|20)?[0-9]{2})\s*[./-]\s*([0-9]{1,2})\s*[./-]\s*([0-9]{1,2})(?![0-9])/g;

function pad2(value: string | number) {
  return String(value).padStart(2, '0');
}

/** 2자리 연도는 20xx로 보정해 YYYY-MM-DD 문자열을 만든다 */
export function normalizeReportDate(year: string, month: string, day: string) {
  const y = String(year).length === 2 ? '20' + year : String(year);
  return `${y}-${pad2(month)}-${pad2(day)}`;
}

export function parseDailyReport(raw = '') {
  const normalized = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ');
  const lines = normalized.split('\n').map(x => x.trim()).filter(Boolean);
  const stripNumber = (line: string) => line.replace(/^\d+\s*[.)、]?\s*/, '');
  const labelLine = (label: string) => lines.find(line => {
    const clean = stripNumber(line);
    return clean.toLowerCase().startsWith(label.toLowerCase()) &&
      (clean.length === label.length || /^[:：\s]/.test(clean.slice(label.length)));
  }) || '';
  const value = (label: string) => {
    const line = labelLine(label);
    if (!line) return '';
    return stripNumber(line).slice(label.length).replace(/^\s*[:：]?\s*/, '').trim();
  };
  const number = (v: unknown): number | null => countNumber(v);
  const dm = normalized.match(DATE_RE);
  const reportDate = dm ? normalizeReportDate(dm[1], dm[2], dm[3]) : new Date().toLocaleDateString('en-CA');
  const dateLine = lines.find(x => DATE_RE.test(x)) || '';
  const whoLine = lines.find(x => x.includes('[') && x.includes(']')) || '';
  const identity = whoLine.match(/^(.+?)\s*\[\s*(.*?)\s*\]\s*$/);
  // v42 #7: `26.12.29(화) 이도건 [ B_경북 … ]` 처럼 대괄호 앞에 날짜·요일이 붙어도 이름만 남긴다.
  const cleanWho = (value: string) => String(value || '').replace(DATE_RE_GLOBAL, '').replace(/\([^)]*\)/g, '').replace(/^[\s,·/|:：~-]+|[\s,·/|:：~-]+$/g, '').trim();
  let who = identity ? cleanWho(identity[1]) : '';
  const bracket = identity ? identity[2].trim() : whoLine.replace(/^\[\s*|\s*\]$/g, '').trim();
  if (!who && dateLine) {
    who = cleanWho(dateLine);
  }
  const place = bracket.includes('_') ? bracket.slice(bracket.indexOf('_') + 1).trim() : bracket;
  const pair = (v: unknown): [number | null, number | null] => {
    const m = String(v || '').match(/([0-9]+(?:[.,][0-9]+)?)\s*[/／]\s*([0-9]+(?:[.,][0-9]+)?)/);
    return m ? [number(m[1]), number(m[2])] : [number(v), null];
  };
  const [monthlyActual, monthlyTarget] = pair(value('월간목표'));
  const [weeklyActual, weeklyTarget] = pair(value('주간목표'));
  const activity = value('컨택');
  const contactsMatch = activity.match(/^\s*([0-9]+(?:[,.][0-9]+)?)/) || activity.match(/컨택\s*[:：]?\s*([0-9]+(?:[,.][0-9]+)?)/i);
  const closeMatch = activity.match(/클로즈\s*[:：]?\s*([0-9]+(?:[,.][0-9]+)?)/i) || activity.match(/[/／]\s*([0-9]+(?:[,.][0-9]+)?)\s*$/);
  const contacts = contactsMatch ? number(contactsMatch[1]) : null;
  const closes = closeMatch ? number(closeMatch[1]) : null;
  const codeHeader = lines.findIndex(x => /^(?:\d+\s*[.)、]?\s*)?마지막코드\s*[:：]?$/i.test(x));
  const codes: Record<string, string> = {};
  if (codeHeader >= 0) {
    for (const line of lines.slice(codeHeader + 1)) {
      const k = Math.max(line.indexOf(':'), line.indexOf('：'));
      if (k > 0) { const key = line.slice(0, k).trim(), code = line.slice(k + 1).trim(); if (key && code) codes[key] = code; }
    }
  }
  const improve = value('개선점');
  const next = (improve.match(/재클로즈[^.!?。]*/) || [])[0] || '';
  return {
    report_date: reportDate, member_name: who, location: place, campaign: null,
    monthly_actual: monthlyActual, monthly_target: monthlyTarget,
    weekly_actual: weeklyActual, weekly_target: weeklyTarget,
    sales: number(value('세일즈')), field_hours: number(value('필드시간')),
    development_amount: number(value('개발액')), contacts, closes,
    good_point: value('잘된점'), improvement_point: improve,
    last_codes: codes,
  };
}

const NUMERIC_FIELDS = ['monthly_actual', 'monthly_target', 'weekly_actual', 'weekly_target', 'sales', 'field_hours', 'development_amount', 'contacts', 'closes'];

/** AI 분석 결과(또는 규칙 파싱 결과)를 저장 가능한 형태로 정규화한다 */
export function normalizeDailyAiReport(value: Record<string, any>) {
  const result: Record<string, any> = { ...value };
  NUMERIC_FIELDS.forEach(key => {
    const raw = result[key];
    result[key] = raw === null || raw === undefined || raw === '' ? null : Number(String(raw).replace(/,/g, '.'));
    if (!Number.isFinite(result[key])) result[key] = null;
  });
  if (Array.isArray(result.last_codes)) result.last_codes = Object.fromEntries((result.last_codes as any[]).filter(x => x && x.organization && x.code).map(x => [String(x.organization).trim(), String(x.code).trim()]));
  if (!result.last_codes || typeof result.last_codes !== 'object' || Array.isArray(result.last_codes)) result.last_codes = {};
  result.member_name = String(result.member_name || '').trim();
  result.location = String(result.location || '').trim();
  result.good_point = String(result.good_point || '').trim();
  result.improvement_point = String(result.improvement_point || '').trim();
  // v52: sales 를 0 으로 채워 넣지 않는다 — 못 읽으면 null(확인 필요)로 남겨 화면에서 경고한다.
  return result;
}

/** v52: "모두 읽었어요" 대신 확인 필요 필드를 강조하기 위한 누락 목록 */
export function dailyReportMissingFields(report: Record<string, any> | null | undefined): Array<{ key: string; label: string }> {
  if (!report) return [];
  const out: Array<{ key: string; label: string }> = [];
  if (!String(report.member_name || '').trim()) out.push({ key: 'member_name', label: '이름' });
  for (const [key, label] of [['sales', '세일즈'], ['field_hours', '필드시간'], ['development_amount', '개발액'], ['contacts', '컨택'], ['closes', '클로즈']] as Array<[string, string]>) {
    const v = report[key];
    if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) out.push({ key, label });
  }
  return out;
}

/** 원문 해시(FNV-1a 32bit) — 같은 원문으로 AI를 중복 호출하지 않기 위한 캐시 키 */
export function dailyReportHash(text: string) {
  const s = String(text || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

/** AI 자동 분석을 호출할 만큼 의미 있는 업무일지 원문인지: 10자 이상 + 핵심 키워드 1개 이상 */
export function hasDailyReportCoreKeywords(text: string) {
  const s = String(text || '').trim();
  if (s.length < 10) return false;
  return /(월간\s*목표|주간\s*목표|세일즈|컨택|클로즈|개발액|필드\s*시간|잘된\s*점|개선점)/.test(s);
}
