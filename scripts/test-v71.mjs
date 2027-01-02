// v71 — O2·O3 공통 KR 누적형(0% → 100%) 전환 + DB 마이그레이션 202701020010
//  · O2: 탈제로 성공일 152인·일 · 정상 유지 390건 · 건당 평균 19,000원+ 달성일 15일
//  · O3: 업무일지 등록 200인·일 · 평일 출근 완료 200인·일
//  · sw team-okr-v71 · 점검 모드 ON 유지 · 기존 개인 KR/initiatives/O1/보상 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v71-test-'));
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
const mig = read('supabase/migrations/202701020010_v71_o2_o3_targets.sql');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v71'"), 'sw.js team-okr-v71');
assert.ok(!sw.includes('team-okr-v70'), 'sw.js v70 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v71.mjs'), 'package.json test 에 v71 포함');
assert.equal(readdirSync('supabase/migrations').length, 39, '마이그레이션 39개 (v71 1개 추가)');

// ---------- 1) 마이그레이션 — 누적형 제목/목표/지표, 삭제 없음 ----------
for (const needle of [
  "'탈제로 성공일 누적 (제로율 24% 이하)'", 'target_value = 152', "unit = '인·일'",
  "'정상 유지 누적 (즉탈·비고율 2.5% 이하)'", 'target_value = 390', "unit = '건'",
  "'건당 평균 19,000원+ 달성일 누적'", 'target_value = 15', "unit = '일'",
  "'업무일지 등록 200인·일 (100%)'", "'평일 출근 완료 200인·일 (100%)'", 'target_value = 200',
  "'branch_zero_clear_days'", "'branch_normal_sales'", "'branch_avg_target_days'",
  "'report_registration_person_days'", "'weekday_attendance_person_days'",
  "btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')",
  "'zero_clear', d.zero_clear", "'worked', d.worked", "coalesce(r.field_hours, 0) > 0",
  '>= 19000', '비고/즉탈 컬럼 없음',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 60));
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건 (개인 KR·initiatives 보존)');
assert.ok(!migCode.includes('reward_inbox') && !migCode.includes('point_ledger') && !migCode.includes('title_earn_history') && !migCode.includes('shop_orders') && !migCode.includes("'월 개발 체급 올리기'"), '보상 테이블·O1 무변경');

// ---------- 2) 자동 지표 판별 (JS ↔ DB 1:1) ----------
const mk = (title, unit, shared = true) => ({ title, unit, is_shared: shared, owner_id: shared ? 'admin' : 'u1' });
assert.equal(K.detectAutoMetric(mk('탈제로 성공일 누적 (제로율 24% 이하)', '인·일')), 'branch_zero_clear_days');
assert.equal(K.detectAutoMetric(mk('정상 유지 누적 (즉탈·비고율 2.5% 이하)', '건')), 'branch_normal_sales');
assert.equal(K.detectAutoMetric(mk('건당 평균 19,000원+ 달성일 누적', '일')), 'branch_avg_target_days');
assert.equal(K.detectAutoMetric(mk('업무일지 등록 200인·일 (100%)', '인·일')), 'report_registration_person_days');
assert.equal(K.detectAutoMetric(mk('평일 출근 완료 200인·일 (100%)', '인·일')), 'weekday_attendance_person_days');
// 레거시 제목 호환 유지
assert.equal(K.detectAutoMetric(mk('지점 평균 제로율 24.4% → 15% 이하', '%')), 'branch_zero_rate');
assert.equal(K.detectAutoMetric(mk('건당 평균 개발액 18,500원 → 22,000원', '원')), 'branch_avg_dev_won');
assert.equal(K.detectAutoMetric(mk('업무일지 등록률 100%', '%')), 'report_registration');
for (const metric of ['branch_zero_clear_days', 'branch_normal_sales', 'branch_avg_target_days', 'report_registration_person_days', 'weekday_attendance_person_days']) {
  assert.ok(krAuto.includes(metric) && mig.includes(metric), 'JS↔DB 지표 1:1: ' + metric);
}

// ---------- 3) 2027-01-02 0건 클린 시작 — 0 / 0% / pending 아님 ----------
const newObjectives = [
  { id: 'o1', period: '2027-Q1', title: '월 개발 체급 올리기', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
    { id: 'k1', title: '월 누적 원금 개발 900만 원', target_value: 900, unit: '만원', is_shared: true },
  ] },
  { id: 'o2', period: '2027-Q1', title: '건당 어마운트·퀄리티 끌어올리기', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
    { id: 'k2a', title: '탈제로 성공일 누적 (제로율 24% 이하)', target_value: 152, unit: '인·일', is_shared: true },
    { id: 'k2b', title: '정상 유지 누적 (즉탈·비고율 2.5% 이하)', target_value: 390, unit: '건', is_shared: true },
    { id: 'k2c', title: '건당 평균 19,000원+ 달성일 누적', target_value: 15, unit: '일', is_shared: true },
  ] },
  { id: 'o3', period: '2027-Q1', title: '누락 제로(0) 운영 체계', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
    { id: 'k3a', title: '업무일지 등록 200인·일 (100%)', target_value: 200, unit: '인·일', is_shared: true },
    { id: 'k3b', title: '평일 출근 완료 200인·일 (100%)', target_value: 200, unit: '인·일', is_shared: true },
  ] },
];
const jan2 = new Date('2027-01-02T10:00:00+09:00');
const zeroApp = K.applyAutoKeyResults(newObjectives, {
  members: [], performanceReports: [], now: jan2,
  branchSummary: { eligible_count: 10, months: [], days: [] },
});
const zBy = Object.fromEntries(zeroApp.flatMap((o) => o.key_results).map((k) => [k.id, k]));
for (const [id, metric] of [['k2a', 'branch_zero_clear_days'], ['k2b', 'branch_normal_sales'], ['k2c', 'branch_avg_target_days'], ['k3a', 'report_registration_person_days'], ['k3b', 'weekday_attendance_person_days']]) {
  assert.equal(zBy[id].auto_metric, metric);
  assert.equal(zBy[id].current_value, 0, id + ' = 0');
  assert.equal(zBy[id].auto_pending, false, id + ' 1/2 평일 경과 → 대기 아님');
}
const zeroO2 = V.o2Summary({ eligible_count: 10, months: [], days: [] }, '2027-01', newObjectives, jan2);
assert.equal(zeroO2.zeroClear, 0); assert.equal(zeroO2.zeroClearTarget, 152); assert.equal(zeroO2.zeroClearPct, 0);
assert.equal(zeroO2.normalSales, 0); assert.equal(zeroO2.normalTarget, 390); assert.equal(zeroO2.normalPct, 0);
assert.equal(zeroO2.avgDays, 0); assert.equal(zeroO2.avgTarget, 15); assert.equal(zeroO2.avgPct, 0);
assert.equal(zeroO2.pending, false, '1/2 은 평일 1일 경과 → 집계 전 아님');
const zeroO3 = V.o3Summary({ eligible_count: 10, months: [], days: [] }, '2027-01-02', '2027-01-01', newObjectives, jan2);
assert.equal(zeroO3.reportPd, 0); assert.equal(zeroO3.attendPd, 0);
assert.equal(zeroO3.reportTarget, 200); assert.equal(zeroO3.attendTarget, 200);
assert.equal(zeroO3.pctRaw, 0);

// ---------- 4) 누적 단조 증가 — 날짜가 쌓일수록 0% → 100% ----------
const days = [
  { d: '2027-01-04', n: 10, sales_sum: 15, dev_sum: 40, zero_clear: 9, worked: 10 }, // avg 26,667 → 달성일
  { d: '2027-01-05', n: 9, sales_sum: 12, dev_sum: 18, zero_clear: 6, worked: 9 },   // avg 15,000 → 미달
  { d: '2027-01-06', n: 10, sales_sum: 14, dev_sum: 28, zero_clear: 8, worked: 10 }, // avg 20,000 → 달성일
];
const sum = { eligible_count: 10, months: [{ ym: '2027-01', report_count: 29, dev_sum: 86, sales_sum: 41, zero_count: 2 }], days };
const rep = [];
for (const d of days) for (let i = 0; i < d.n; i++) rep.push({ author_id: 'u' + i, report_date: d.d, sales: 1, development_amount: 2.9, field_hours: 5 });
const seq = ['2027-01-04', '2027-01-05', '2027-01-06'].map((today) => {
  const now = new Date(today + 'T10:00:00+09:00');
  const o2 = V.o2Summary(sum, '2027-01', newObjectives, now);
  const o3 = V.o3Summary(sum, today, '2027-01-01', newObjectives, now);
  const applied = K.applyAutoKeyResults(newObjectives, { members: [], performanceReports: rep, now, branchSummary: sum });
  const by = Object.fromEntries(applied.flatMap((o) => o.key_results).map((k) => [k.id, k]));
  return { o2, o3, by };
});
assert.deepEqual(seq.map((s) => s.o2.zeroClear), [9, 15, 23], '탈제로 성공일 9 → 15 → 23 (단조 증가)');
assert.deepEqual(seq.map((s) => s.o2.normalSales), [15, 27, 41], '정상 유지 세일즈 15 → 27 → 41');
assert.deepEqual(seq.map((s) => s.o2.avgDays), [1, 1, 2], '19,000원+ 달성일 1 → 1 → 2');
assert.deepEqual(seq.map((s) => s.o3.reportPd), [10, 19, 29], '업무일지 등록 10 → 19 → 29');
assert.deepEqual(seq.map((s) => s.o3.attendPd), [10, 19, 29], '평일 출근 완료 10 → 19 → 29');
assert.deepEqual(seq.map((s) => s.by.k2a.current_value), [9, 15, 23]);
assert.deepEqual(seq.map((s) => s.by.k2b.current_value), [15, 27, 41]);
assert.deepEqual(seq.map((s) => s.by.k2c.current_value), [1, 1, 2]);
assert.deepEqual(seq.map((s) => s.by.k3a.current_value), [10, 19, 29]);
assert.deepEqual(seq.map((s) => s.by.k3b.current_value), [10, 19, 29]);
assert.ok(seq[0].o2.zeroClearPct <= seq[1].o2.zeroClearPct && seq[1].o2.zeroClearPct <= seq[2].o2.zeroClearPct, '진척도 % 단조 증가');
const m15 = V.o2Milestone(15, 15);
assert.equal(m15.pct, 100);
assert.deepEqual(m15.nodes.map((n) => n.done), [true, true, true]);
const m200 = V.o3Milestone(200, 200);
assert.equal(m200.pct, 100);
assert.equal(m200.curText, '200인·일');
assert.deepEqual(m200.nodes.map((n) => n.label), ['100인·일', '150인·일', '200인·일']);
const o3Pend = V.o3Summary({ eligible_count: 10, months: [], days: [] }, '2026-12-31', '2027-01-01', newObjectives, new Date('2026-12-31T10:00:00+09:00'));
assert.equal(o3Pend.pending, true, '기간 시작 전이면 집계 전');
const o2Pend = V.o2Summary({ eligible_count: 10, months: [], days: [] }, '2026-12', newObjectives, new Date('2026-12-31T10:00:00+09:00'));
assert.equal(o2Pend.pending, true, '기간 시작 전 O2 집계 전');

// ---------- 5) GoalBoard 표시 — 누적형 카드·안내, 구수치 0건 ----------
for (const needle of ['탈제로 성공일', '정상 유지 누적', '건당 평균 19,000원+ 달성일', '업무일지 등록', '평일 출근 완료',
  '매일 쌓이는 누적 기준이에요.', '비고·즉탈 구분 기록이 없어 일지의 세일즈 건수 기준으로 집계해요.', '현장 근무시간이 기록된 업무일지 기준으로 집계해요.']) {
  assert.ok(goal.includes(needle), 'GoalBoard: ' + needle);
}
for (const old of ['22,000', '15% 이하', '1% 미만', "개발액 18,500", 'data-v45-gauge="zero"', 'data-v45-gauge="quit"']) {
  assert.ok(!goal.includes(old) && !v45.includes(old), '구수치/구게이지 잔여 0: ' + old);
}
assert.ok(goal.includes("calc.o2s.pending ? '집계 전'") && goal.includes("calc.o2s.pending ? '—'"), 'O2 pending 표시 유지');
assert.ok(goal.includes('o3Milestone(o3s.reportPd, o3s.reportTarget)'), 'O3 누적 이정표 연결');

console.log('✓ v71 tests passed: O2 3건·O3 2건 누적형(0%→100%) · DB 202701020010 · krAuto↔kr_auto_eval 5지표 1:1 · 1/2 0 클린 시작 · 단조 증가 · 구수치 0 · sw team-okr-v71');
