// Unit tests for dailyReport.ts — 2자리 연도 파싱 · AI 호출 조건 · 해시 캐시 키 · 정규화
// Run: node scripts/test-daily-report.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-daily-test-'));
const outFile = join(outDir, 'dailyReport.mjs');
await build({ entryPoints: ['src/lib/dailyReport.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const SAMPLE = (dateLine) => [
  dateLine,
  '이도건 [ B_경상북도 울진군 ]',
  '0.월간목표: 12/20',
  '1.주간목표: 3/5',
  '2.세일즈: 2',
  '3.필드시간: 6.5시간',
  '4.개발액: 4',
  '5.잘된점: 첫 방문에 반응이 좋았다',
  '6.개선점: 재클로즈 시도를 늘리자',
  '7.컨택: 30 / 클로즈: 8',
  '8.마지막코드:',
  '월드비전: W1234567',
].join('\n');

// 1) 2자리 연도 4가지 표기 → 모두 2026-12-29 / 이도건
for (const head of ['26.12.29(화) 이도건', '26/12/29 이도건', '26-12-29 이도건', '2026.12.29(화) 이도건']) {
  const r = D.parseDailyReport(SAMPLE(head));
  assert.equal(r.report_date, '2026-12-29', `${head} → 보고일 2026-12-29 (got ${r.report_date})`);
  assert.equal(r.member_name, '이도건', `${head} → 이름 이도건 (got ${r.member_name})`);
  assert.equal(r.location, '경상북도 울진군');
  assert.equal(r.sales, 2);
  assert.equal(r.development_amount, 4);
  assert.equal(r.contacts, 30);
  assert.equal(r.closes, 8);
  assert.equal(r.monthly_actual, 12);
  assert.equal(r.monthly_target, 20);
  assert.equal(r.last_codes['월드비전'], 'W1234567');
}

// 2) 4자리 연도 회귀: 2026.12.29(화) 박민석
{
  const raw = SAMPLE('2026.12.29(화) 박민석').replace('이도건 [ B_경상북도 울진군 ]', '박민석 [ B_경상북도 구미시 ]');
  const r = D.parseDailyReport(raw);
  assert.equal(r.report_date, '2026-12-29');
  assert.equal(r.member_name, '박민석');
  assert.equal(r.location, '경상북도 구미시');
}

// 3) 개발액 >= 100 경고용 숫자 인식 유지
{
  const r = D.parseDailyReport(SAMPLE('26.12.29 이도건').replace('4.개발액: 4', '4.개발액: 150'));
  assert.equal(r.development_amount, 150);
  assert.ok(Number(r.development_amount) >= 100, '개발액 100 이상은 경고 확인 대상');
}

// 4) AI 자동 호출 조건: 10자 미만·핵심 키워드 없음 → 호출 생략
assert.equal(D.hasDailyReportCoreKeywords('짧음'), false);
assert.equal(D.hasDailyReportCoreKeywords('오늘은 바람이 많이 불었다 그리고 밥을 먹었다'), false, '키워드 없으면 생략');
assert.equal(D.hasDailyReportCoreKeywords(SAMPLE('26.12.29 이도건')), true);

// 5) 해시 캐시 키: 같은 원문 = 같은 키, 다른 원문 = 다른 키
assert.equal(D.dailyReportHash('abc'), D.dailyReportHash('abc'));
assert.notEqual(D.dailyReportHash('abc'), D.dailyReportHash('abd'));

// 6) 정규화: 문자열 숫자 → 숫자, last_codes 배열 → 객체
{
  const n = D.normalizeDailyAiReport({ report_date: '2026-12-29', member_name: ' 이도건 ', monthly_actual: '12,5', contacts: '30', closes: '8', sales: null, last_codes: [{ organization: '월드비전', code: 'W1' }] });
  assert.equal(n.monthly_actual, 12.5);
  assert.equal(n.contacts, 30);
  assert.equal(n.closes, 8);
  // v52: sales 를 못 읽으면 0 으로 채우지 않고 null(확인 필요)로 둔다
  assert.equal(n.sales, null);
  assert.equal(n.member_name, '이도건');
  assert.deepEqual(n.last_codes, { 월드비전: 'W1' });
}

// 6-2) v52: 한글 수사 → 숫자 파싱 · 못 읽으면 null (조용한 0 저장 차단)
{
  const ko = SAMPLE('26.12.29 이도건').replace('2.세일즈: 2', '2.세일즈: 한 건');
  const r = D.parseDailyReport(ko);
  assert.equal(r.sales, 1, '세일즈: 한 건 → 1');
  for (const [word, expected] of [['하나', 1], ['한', 1], ['두', 2], ['둘', 2], ['세', 3], ['셋', 3], ['네', 4], ['넷', 4], ['다섯', 5], ['여섯', 6], ['열', 10]]) {
    const rr = D.parseDailyReport(SAMPLE('26.12.29 이도건').replace('2.세일즈: 2', '2.세일즈: ' + word + ' 건'));
    assert.equal(rr.sales, expected, `세일즈: ${word} 건 → ${expected}`);
  }
  const none = D.parseDailyReport(SAMPLE('26.12.29 이도건').replace('2.세일즈: 2', '2.세일즈: 기록 없음'));
  assert.equal(none.sales, null, '숫자가 없으면 0 이 아니라 null');
  assert.deepEqual(D.dailyReportMissingFields({ ...none, contacts: 10, closes: 2, field_hours: 4, development_amount: 1 }).map(f => f.key), ['sales'], '확인 필요 필드 = 세일즈');
  assert.equal(D.countNumber('세 건'), 3);
  assert.equal(D.countNumber('네시간'), 4);
  assert.equal(D.countNumber('네이버'), null, '단어 속 글자는 수사로 읽지 않는다');
}

// 7) 디바운스 상수 0.7초
assert.equal(D.DAILY_AI_DEBOUNCE_MS, 700);

// 8) v42 #7: 대괄호 헤더 앞에 날짜·요일이 붙어도 이름만 인식 (26.12.29(화) 이도건 [ B_대구 달서구 ])
for (const head of ['26.12.29(화) 이도건 [ B_대구 달서구 ]', '2026.12.29(화) 이도건 [ B_대구 달서구 ]', '26.12.29 이도건 [ B_대구 달서구 ]']) {
  const raw = SAMPLE(head).replace('0.월간목표: 12/20', '0.월간목표: 12/20');
  const r = D.parseDailyReport(raw);
  assert.equal(r.report_date, '2026-12-29', `${head} → 보고일`);
  assert.equal(r.member_name, '이도건', `${head} → 이름에 날짜가 남지 않아야 함 (got ${r.member_name})`);
  assert.equal(r.location, '대구 달서구');
}
{
  // 대괄호 안에 지역만 있고 이름이 날짜 줄에 있는 형식도 이름만 남는다
  const raw = ['26.12.29(화) 이도건 [ B_대구 달서구 ]', '0.월간목표: 12/20', '2.세일즈: 1', '3.필드시간: 4시간', '4.개발액: 2', '5.잘된점: 좋음', '6.개선점: 보완', '7.컨택: 20 / 클로즈: 5'].join('\n');
  const r = D.parseDailyReport(raw);
  assert.equal(r.member_name, '이도건');
  assert.equal(r.location, '대구 달서구');
}

console.log('dailyReport tests passed: 8 groups');
