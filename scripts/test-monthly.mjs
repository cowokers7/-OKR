// Unit tests for src/lib/monthly.ts (monthly auto target + calendar-month actual)
// Run: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-monthly-test-'));
const outFile = join(outDir, 'monthly.mjs');
await build({
  entryPoints: ['src/lib/monthly.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
});
const { calculateMonthlyTarget, getEffectiveMonthlyProgress } = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

// Compact monthly stats derived from the live synced gammaforce data (2026-07 ~ 2026-12).
// first = first daily_performance_reports month; days = distinct work days; dev = sum of development_amount (<100).
const MEMBERS = {
  박민석: { first: '2026-04', stats: { '2026-07': [26, 118.0], '2026-08': [23, 171.12], '2026-09': [25, 143.15], '2026-10': [24, 192.44], '2026-11': [21, 72.94], '2026-12': [20, 128.39] } },
  김수현: { first: '2026-07', stats: { '2026-07': [15, 68.0], '2026-08': [20, 60.2], '2026-09': [21, 76.83], '2026-10': [23, 141.66], '2026-11': [22, 87.83], '2026-12': [17, 102.0] } },
  이수진: { first: '2025-10', stats: { '2026-07': [22, 70.0], '2026-08': [20, 93.1], '2026-09': [21, 46.0], '2026-10': [22, 112.0], '2026-11': [21, 121.0], '2026-12': [17, 70.0] } },
  김동환: { first: '2023-05', stats: { '2026-07': [25, 49.0], '2026-08': [20, 54.0], '2026-09': [27, 86.5], '2026-10': [26, 106.5], '2026-11': [24, 99.5], '2026-12': [23, 79.5] } },
  정재원: { first: '2026-09', stats: { '2026-09': [20, 56.0], '2026-10': [24, 97.5], '2026-11': [21, 66.5], '2026-12': [19, 84.5] } },
  박준서: { first: '2026-04', stats: { '2026-07': [23, 38.0], '2026-08': [22, 70.6], '2026-09': [26, 58.38], '2026-10': [24, 62.5], '2026-11': [25, 33.5], '2026-12': [22, 44.0] } },
  김지웅: { first: '2025-11', stats: { '2026-07': [24, 57.2], '2026-08': [20, 45.0], '2026-09': [23, 40.95], '2026-10': [23, 33.0], '2026-11': [22, 65.0], '2026-12': [18, 41.0] } },
  전석재: { first: '2023-02', stats: { '2026-07': [23, 13.0], '2026-08': [22, 32.0], '2026-09': [24, 16.0], '2026-10': [24, 34.0], '2026-11': [23, 9.5], '2026-12': [20, 15.5] } },
  이도건: { first: '2026-11', stats: { '2026-11': [12, 55.0], '2026-12': [17, 62.0] } },
  정건영: { first: '2026-12', stats: { '2026-12': [3, 3.0] } },
};

const pad = n => String(n).padStart(2, '0');
function rowsFromStats(member) {
  const rows = [];
  if (!member.stats[member.first]) rows.push({ report_date: `${member.first}-01`, development_amount: 0 });
  for (const [month, [days, dev]] of Object.entries(member.stats)) {
    const per = Math.floor((dev / days) * 100) / 100;
    let rest = dev;
    for (let d = 1; d <= days; d++) {
      const value = d === days ? Math.round(rest * 100) / 100 : Math.min(per, 99);
      rest = Math.round((rest - value) * 100) / 100;
      rows.push({ report_date: `${month}-${pad(d)}`, development_amount: value });
    }
  }
  return rows;
}

const fixture = Object.fromEntries(Object.entries(MEMBERS).map(([name, m]) => [name, rowsFromStats(m)]));

// 1) 2027-01 expected targets (final formula: avg>=60 → 평균 100% 5만 단위 반올림, avg<60 → 직전월+10)
const EXPECTED_2027_01 = {
  박민석: 140,
  김수현: 90,
  이수진: 85,
  김동환: 80,
  정재원: 75,
  박준서: 50,
  김지웅: 50,
  전석재: 30,
  이도건: 40,
  정건영: 30,
};
for (const [name, expected] of Object.entries(EXPECTED_2027_01)) {
  const res = calculateMonthlyTarget(fixture[name], '2027-01');
  assert.equal(res.target, expected, `${name} 2027-01 target`);
  console.log(`✓ 2027-01 ${name}: ${res.target}만원 · ${res.basis}`);
  console.log(`    ${res.detail}`);
}

// 2) New hire 20 → 30 → 40 (1·2·3개월차)
assert.equal(calculateMonthlyTarget(fixture.정건영, '2026-12').target, 20);
assert.equal(calculateMonthlyTarget(fixture.정건영, '2027-01').target, 30);
assert.equal(calculateMonthlyTarget(fixture.정건영, '2027-02').target, 40);
assert.equal(calculateMonthlyTarget(fixture.정건영, '2027-01').basis, '목표 30만원 · 신입 2개월차 기준');
assert.equal(calculateMonthlyTarget(fixture.이도건, '2026-11').target, 20);
assert.equal(calculateMonthlyTarget(fixture.이도건, '2026-12').target, 30);
assert.equal(calculateMonthlyTarget(fixture.이도건, '2027-01').target, 40);
assert.equal(calculateMonthlyTarget(fixture.이도건, '2027-01').basis, '목표 40만원 · 신입 3개월차 기준');
assert.equal(
  calculateMonthlyTarget(fixture.정건영, '2027-01').detail,
  '신입 2개월차 고정 목표 (1개월 20 · 2개월 30 · 3개월 40만원)'
);
console.log('✓ 신입 1·2·3개월차: 20 → 30 → 40만원');

// 3) Detail/basis examples from the specification
assert.equal(
  calculateMonthlyTarget(fixture.김동환, '2027-01').detail,
  '직전 6개월 정상월 평균 79.2만원 × 100% → 5만 단위 반올림 = 80만원'
);
assert.equal(
  calculateMonthlyTarget(fixture.박준서, '2027-01').detail,
  '직전 6개월 평균 51.2만원 (<60만) → 직전월(2026-12) 44.0만 + 10만 = 54.0만 → 10만 단위 반올림 = 50만원'
);
assert.equal(calculateMonthlyTarget(fixture.김동환, '2027-01').stageLabel, '평균 60만+ 구간');
assert.equal(calculateMonthlyTarget(fixture.박준서, '2027-01').stageLabel, '평균 60만 미만 구간');
assert.equal(calculateMonthlyTarget(fixture.정건영, '2027-01').stageLabel, '신입 (1~3개월차)');
assert.equal(
  calculateMonthlyTarget(fixture.정재원, '2027-01').basis,
  '목표 75만원 · 직전 4개월 정상월 평균 76.1만원 (5만 단위)'
);
assert.equal(
  calculateMonthlyTarget(fixture.박민석, '2027-01').basis,
  '목표 140만원 · 직전 6개월 정상월 평균 137.7만원 (5만 단위)'
);
console.log('✓ 산출 근거 문구/구간 배지 예시 일치');

// 3-1) 5만원 단위 반올림 경계: 84.5 → 85, 81.5 → 80, 86 → 85
{
  const makeRows = (avg) => {
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const month = `2026-${pad(i + 7)}`;
      for (let d = 1; d <= 12; d++) rows.push({ report_date: `${month}-${pad(d)}`, development_amount: d === 1 ? avg : 0 });
    }
    return rows;
  };
  for (const [avg, expected] of [[84.5, 85], [81.5, 80], [86, 85]]) {
    const res = calculateMonthlyTarget(makeRows(avg), '2027-01');
    assert.ok(Math.abs(res.average - avg) < 1e-9, `avg ${avg} got ${res.average}`);
    assert.equal(res.target, expected, `5만 단위 반올림 ${avg} → ${expected}`);
    assert.match(res.basis, /\(5만 단위\)/);
    assert.match(res.detail, /5만 단위 반올림/);
  }
  console.log('✓ 5만원 단위 반올림 경계: 84.5→85 · 81.5→80 · 86→85');
}

// 4) Outlier (>=100), normal-month filter (<10 days), fallback, prev-month-0 safety
{
  const rows = [];
  // 7+ months member: normal months have 12 workdays each; one outlier row in 2026-12 excluded.
  for (const [i, dev] of [70, 70, 70, 70, 70].entries()) {
    const month = `2026-${pad(i + 7)}`; // 2026-07..11
    for (let d = 1; d <= 12; d++) rows.push({ report_date: `${month}-${pad(d)}`, development_amount: d === 1 ? dev : 0 });
  }
  for (let d = 1; d <= 12; d++) rows.push({ report_date: `2026-12-${pad(d)}`, development_amount: d === 1 ? 20 : 0 });
  rows.push({ report_date: '2026-12-13', development_amount: 250 }); // outlier excluded
  rows.push({ report_date: '2026-01-05', development_amount: 0 }); // first month anchor (>=7 months)
  const res = calculateMonthlyTarget(rows, '2027-01');
  assert.ok(Math.abs(res.average - 370 / 6) < 1e-9); // (70*5 + 20) / 6, outlier excluded
  assert.equal(res.target, 60); // round(61.67/10)*10 = 60
  console.log('✓ 이상치(>=100) 제외 평균 계산');
}
{
  // avg < 60 and previous month has no record → latest earlier active month
  const rows = [{ report_date: '2026-03-01', development_amount: 0 }];
  for (let d = 1; d <= 12; d++) rows.push({ report_date: `2026-10-${pad(d)}`, development_amount: d === 1 ? 35 : 0 });
  for (let d = 1; d <= 12; d++) rows.push({ report_date: `2026-11-${pad(d)}`, development_amount: 0 });
  // 2026-12 has no rows
  const res = calculateMonthlyTarget(rows, '2027-01');
  assert.equal(res.prevMonthDev, 35);
  assert.equal(res.target, 50); // round((35+10)/10)*10 = 50
  assert.match(res.basis, /평균 60만 미만 \(최근 활동월 35\.0만 \+ 10만\)/);
  console.log('✓ 직전월 기록 0 → 최근 활동월 폴백');
}
{
  // no prior records → floor 10
  const rows = [{ report_date: '2026-01-01', development_amount: 0 }, { report_date: '2027-01-05', development_amount: 0 }];
  // monthIndex for 2027-01 is 13 (>=4), prior 6 months 2026-07..12 empty → floor 10
  const res = calculateMonthlyTarget(rows, '2027-01');
  assert.equal(res.target, 10);
  assert.equal(res.prevMonthDev, 0);
  console.log('✓ 직전 기록 없음 → 최소 10만원 바닥');
}

// 5) Calendar-month actual (1일~말일, no 25-day cutoff, no new cycle)
{
  const allRows = fixture.김동환;
  const monthRows = allRows.filter(r => r.report_date.startsWith('2026-12'));
  const eff = getEffectiveMonthlyProgress(monthRows, '2026-12', allRows);
  assert.equal(eff.target, 80);
  assert.ok(Math.abs(eff.actual - 79.5) < 0.001, `actual ${eff.actual}`);
  assert.equal(eff.ratePercent, 99);
  assert.equal(eff.hasPostCutoffRows, false);
  assert.equal(eff.newCycleActual, null);
  assert.equal(eff.targetBasis, calculateMonthlyTarget(allRows, '2026-12').basis);
  console.log(`✓ 2026-12 김동환 1일~말일 실측 ${eff.actual} / ${eff.target}만원 · ${eff.ratePercent}%`);
}
{
  // day 26~30 rows are included in the monthly actual; outlier >=100 excluded
  const rows = [
    { report_date: '2026-12-05', development_amount: 10 },
    { report_date: '2026-12-24', development_amount: 20 },
    { report_date: '2026-12-26', development_amount: 15 },
    { report_date: '2026-12-30', development_amount: 30 },
    { report_date: '2026-12-31', development_amount: 150 }, // outlier
  ];
  const eff = getEffectiveMonthlyProgress(rows, '2026-12', rows);
  assert.equal(eff.actual, 75);
  assert.equal(eff.target, 20); // 2026-12 is 1개월차 (first month = 2026-12)
  assert.equal(eff.ratePercent, 375);
  console.log('✓ 26일~말일 기록 포함 + 이상치 제외 (actual 75)');
}

console.log('\nALL MONTHLY TESTS PASSED');
