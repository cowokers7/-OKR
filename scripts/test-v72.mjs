// v72 — O2·O3 누적형 KR 단위 문구 '회' 통일 + DB 마이그레이션 202701020011
//  · O2: 탈제로 성공일 누적 unit '회' (0 / 152회 · 목표 152회)
//  · O3: 업무일지 등록 200회 (100%) · 평일 출근 완료 200회 (100%) · 이정표 100회 / 150회 / 200회
//  · 집계 로직·목표 숫자·O1·v69/v70 배점/용어·점검 모드 ON·불변 테이블 무변경
//  · src/·public/·신규 마이그레이션에 '인·일' 0건 · sw team-okr-v76
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v72-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ v45: 'src/lib/v45.ts', krAuto: 'src/lib/krAuto.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const V = await import(outs.v45);
const K = await import(outs.krAuto);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const goal = read('src/components/GoalBoard.jsx');
const v45 = read('src/lib/v45.ts');
const krAuto = read('src/lib/krAuto.ts');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020011_v72_unit_hoe.sql');
const OLD = '인\u00b7일'; // '인·일'

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v76'"), 'sw.js team-okr-v76');
assert.ok(!sw.includes('team-okr-v71'), 'sw.js v71 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v72.mjs'), 'package.json test 에 v72 포함');
assert.equal(readdirSync('supabase/migrations').length, 43, '마이그레이션 40개 (v72 1개 추가)');

// ---------- 1) 마이그레이션 — 단위 '회' 통일, 숫자·집계 로직·행 불변 ----------
for (const needle of [
  "'탈제로 성공일 152회(제로율 24%↓) · 정상 유지 390건(비고율 2.5%↓) · 평균 19,000원+ 15일'",
  "'업무일지 등록 200회(100%) · 평일 출근 완료 200회(100%)'",
  "set unit = '회'",
  "set title = '업무일지 등록 200회 (100%)'",
  "set title = '평일 출근 완료 200회 (100%)'",
  "k.title = '탈제로 성공일 누적 (제로율 24% 이하)'",
  "k.title ~ '^업무일지\\s*등록\\s*200'",
  "k.title ~ '^평일\\s*출근\\s*완료\\s*200'",
  "[0-9]+\\s*(회|인)",
  "'branch_zero_clear_days'", "'report_registration_person_days'", "'weekday_attendance_person_days'",
  'private.kr_auto_eval(p_kr_id uuid)',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
assert.ok(!mig.includes(OLD), '신규 마이그레이션에 구 단위 표기 0건');
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!migCode.includes('target_value ='), '목표 숫자(target_value) 변경 0건');
assert.ok(!migCode.includes('current_value ='), 'current_value 변경 0건');
assert.ok(!migCode.includes('insert into'), 'INSERT 0건');
assert.ok(!/update\s+public\.daily_performance_reports/.test(migCode), 'daily_performance_reports UPDATE 0건');
for (const keep of ['reward_inbox', 'point_ledger', 'title_earn_history', 'shop_orders', 'initiatives', '월 개발 체급 올리기']) {
  assert.ok(!migCode.includes(keep.toLowerCase()), '불변 영역 무변경: ' + keep);
}

// ---------- 2) 자동 지표 판별 — 신 제목('회') 1:1 + 구 제목 호환 ----------
const mk = (title, unit, shared = true) => ({ title, unit, is_shared: shared, owner_id: shared ? 'admin' : 'u1' });
assert.equal(K.detectAutoMetric(mk('탈제로 성공일 누적 (제로율 24% 이하)', '회')), 'branch_zero_clear_days');
assert.equal(K.detectAutoMetric(mk('업무일지 등록 200회 (100%)', '회')), 'report_registration_person_days');
assert.equal(K.detectAutoMetric(mk('평일 출근 완료 200회 (100%)', '회')), 'weekday_attendance_person_days');
assert.equal(K.detectAutoMetric(mk('정상 유지 누적 (즉탈·비고율 2.5% 이하)', '건')), 'branch_normal_sales');
assert.equal(K.detectAutoMetric(mk('건당 평균 19,000원+ 달성일 누적', '일')), 'branch_avg_target_days');
// 구 단위 제목 호환 (패턴 유지)
assert.equal(K.detectAutoMetric(mk('업무일지 등록 200' + OLD + ' (100%)', OLD)), 'report_registration_person_days');
assert.equal(K.detectAutoMetric(mk('평일 출근 완료 200' + OLD + ' (100%)', OLD)), 'weekday_attendance_person_days');
for (const metric of ['branch_zero_clear_days', 'branch_normal_sales', 'branch_avg_target_days', 'report_registration_person_days', 'weekday_attendance_person_days']) {
  assert.ok(krAuto.includes(metric) && mig.includes(metric), 'JS↔DB 지표 1:1: ' + metric);
}

// ---------- 3) 0건 클린 시작 + 누적형 수치 동일 (숫자 로직 무변경) ----------
const objectives = [
  { id: 'o2', period: '2027-Q1', title: '건당 어마운트·퀄리티 끌어올리기', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
    { id: 'k2a', title: '탈제로 성공일 누적 (제로율 24% 이하)', target_value: 152, unit: '회', is_shared: true },
    { id: 'k2b', title: '정상 유지 누적 (즉탈·비고율 2.5% 이하)', target_value: 390, unit: '건', is_shared: true },
    { id: 'k2c', title: '건당 평균 19,000원+ 달성일 누적', target_value: 15, unit: '일', is_shared: true },
  ] },
  { id: 'o3', period: '2027-Q1', title: '누락 제로(0) 운영 체계', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
    { id: 'k3a', title: '업무일지 등록 200회 (100%)', target_value: 200, unit: '회', is_shared: true },
    { id: 'k3b', title: '평일 출근 완료 200회 (100%)', target_value: 200, unit: '회', is_shared: true },
  ] },
];
const days = [
  { d: '2027-01-04', n: 10, sales_sum: 15, dev_sum: 40, zero_clear: 9, worked: 10 },
  { d: '2027-01-05', n: 9, sales_sum: 12, dev_sum: 18, zero_clear: 6, worked: 9 },
];
const sum = { eligible_count: 10, months: [{ ym: '2027-01', report_count: 19, dev_sum: 58, sales_sum: 27, zero_count: 1 }], days };
const rep = [];
for (const d of days) for (let i = 0; i < d.n; i++) rep.push({ author_id: 'u' + i, report_date: d.d, sales: 1, development_amount: 2.9, field_hours: 5 });
const jan5 = new Date('2027-01-05T10:00:00+09:00');
const applied = K.applyAutoKeyResults(objectives, { members: [], performanceReports: rep, now: jan5, branchSummary: sum });
const by = Object.fromEntries(applied.flatMap((o) => o.key_results).map((k) => [k.id, k]));
assert.equal(by.k2a.current_value, 15); assert.equal(by.k2b.current_value, 27); assert.equal(by.k2c.current_value, 1);
assert.equal(by.k3a.current_value, 19); assert.equal(by.k3b.current_value, 19);
for (const id of ['k2a', 'k3a', 'k3b']) {
  assert.ok(by[id].auto_detail.includes('회'), id + ' 상세 문구는 회');
  assert.ok(!by[id].auto_detail.includes(OLD) && !by[id].auto_formula.includes(OLD), id + ' 상세·산출식에 구 단위 0건');
}
assert.ok(by.k2a.auto_detail.includes('탈제로 15회'));
assert.ok(by.k3a.auto_detail.includes('등록 19회'));
assert.ok(by.k3b.auto_detail.includes('출근 19회'));
const o2s = V.o2Summary(sum, '2027-01', objectives, jan5);
const o3s = V.o3Summary(sum, '2027-01-05', '2027-01-01', objectives, jan5);
assert.equal(o2s.zeroClear, 15); assert.equal(o2s.zeroClearTarget, 152); assert.equal(o2s.normalSales, 27); assert.equal(o2s.avgDays, 1);
assert.equal(o3s.reportPd, 19); assert.equal(o3s.attendPd, 19); assert.equal(o3s.reportTarget, 200); assert.equal(o3s.attendTarget, 200);

// ---------- 4) 이정표·표시 단위 '회' ----------
const m0 = V.o3Milestone(0, 200);
assert.equal(m0.curText, '0회');
assert.deepEqual(m0.nodes.map((n) => n.label), ['100회', '150회', '200회']);
const m150 = V.o3Milestone(150, 200);
assert.equal(m150.curText, '150회'); assert.equal(m150.pct, 75);
assert.deepEqual(m150.nodes.map((n) => n.done), [true, true, false]);
const m200 = V.o3Milestone(200, 200);
assert.equal(m200.curText, '200회'); assert.equal(m200.pct, 100);
assert.deepEqual(m200.nodes.map((n) => n.done), [true, true, true]);

for (const needle of [
  "fmtValue(calc.o2s.zeroClear) + '회'", "목표 {fmtValue(calc.o2s.zeroClearTarget)}회",
  "fmtValue(calc.o3.reportPd) + '회'", "목표 {fmtValue(calc.o3.reportTarget)}회",
  "fmtValue(calc.o3.attendPd) + '회'", "목표 {fmtValue(calc.o3.attendTarget)}회",
]) assert.ok(goal.includes(needle), 'GoalBoard: ' + needle);

// ---------- 5) src/·public/ 에 구 단위 0건 ----------
for (const [name, text] of Object.entries({ goal, v45, krAuto, sw })) {
  assert.ok(!text.includes(OLD), name + ' 구 단위 0건');
}
assert.ok(!read('src/lib/characterQuotes.ts').includes(OLD), 'characterQuotes 구 단위 0건');

console.log("✓ v72 tests passed: O2·O3 단위 '회' 통일(152회 · 200회 · 100/150/200회) · DB 202701020011 · 숫자/집계 로직 불변 · krAuto↔kr_auto_detect 5지표 1:1 · src/public 구 단위 0건 · sw team-okr-v76");
