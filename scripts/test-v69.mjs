// v69 — 연 400만 예산 재설계 (주간·월간 마일스톤 ×2.5 · KR ×2.0 · 칭호 75종 ×1.35) 회귀 테스트
//  · DB 마이그레이션(202701020009_v69_budget_4m_redesign.sql):
//      주간 65/125/190/375 (풀 755P·💎45) · 월간 190/315/440/625/500 (풀 2,070P·💎140)
//      KR 3,000P·💎150 · 칭호 75종 549,375P (×1.35 · 5P 단위) · 💎40,690 유지 · 반복 25% 하한 170P
//      point_settings kr 3,000 · 제목 등급 기본값 340/1,015/2,700/6,750
//      일간 미션·튜토리얼·실행 과제·오버레벨·다이아 스토어는 현행 유지
//  · sw team-okr-v76 · 점검 모드 ON · 기존 보상 행 불변(소급 0원)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v69-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ points: 'src/lib/points.ts', v45: 'src/lib/v45.ts', v62: 'src/lib/v62.ts', v46: 'src/lib/v46.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const P = await import(outs.points);
const V45 = await import(outs.v45);
const V62 = await import(outs.v62);
const V46 = await import(outs.v46);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const adminPanel = read('src/components/AdminPointsPanel.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const migPath = 'supabase/migrations/202701020009_v69_budget_4m_redesign.sql';
assert.ok(existsSync(migPath), 'v69 마이그레이션 존재');
const mig = read(migPath);

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v76'"), 'sw.js team-okr-v76');
assert.ok(!sw.includes('team-okr-v68'), 'sw.js v68 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.equal(readdirSync('supabase/migrations').length, 43, '마이그레이션 38개');
assert.ok(pkg.includes('node scripts/test-v69.mjs'), 'package.json test 에 v69 포함');

// ---------- 1) 마이그레이션 계약 ----------
for (const needle of [
  'select * from (values (25, 65, 5), (50, 125, 5), (75, 190, 10), (100, 375, 25)) as t(tier, pts, dia)',
  'select * from (values (25, 190, 10), (50, 315, 15), (75, 440, 20), (100, 625, 45), (120, 500, 50)) as t(tier, pts, dia)',
  "update public.point_settings set kr_points = 3000            where id = 1 and kr_points = 1500;",
  "update public.point_settings set title_normal_points = 340   where id = 1 and title_normal_points = 250;",
  "update public.point_settings set title_rare_points = 1015    where id = 1 and title_rare_points = 750;",
  "update public.point_settings set title_epic_points = 2700    where id = 1 and title_epic_points = 2000;",
  "update public.point_settings set title_legend_points = 6750  where id = 1 and title_legend_points = 5000;",
  'update public.point_title_rewards t',
  'and t.reward_points is distinct from m.pts;',
  "when 'LEGEND' then 6750 when 'EPIC' then 2700 when 'RARE' then 1015 else 340 end",
  'greatest(170, round(coalesce(p_base, 0) * 0.25 / 5.0)::int * 5)',
  'v_delta := coalesce(v_kr.reward_points, v_settings.kr_points, 3000);',
  "v_kr_diamonds constant integer := 150;",
  "(select s.kr_points from public.point_settings s where s.id = 1), 3000)",
  "v_pts := coalesce((select s.kr_points from public.point_settings s where s.id = 1), 3000);",
  'create or replace function public.evaluate_goal_milestones',
  'create or replace function public.point_title_amount',
  'create or replace function public.point_title_repeat_amount',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 90));

// 2027-01 월간 칭호 1/4 집계 · 평생 baseline 가드는 008 이후 실 DB 정의 그대로 유지
for (const guard of [
  "if v_period_key = '2027-01' and public.point_kst_today() < date '2027-01-04' then",
  "and exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = v_tid) then",
]) assert.ok(mig.includes(guard), 'v68+ 008 가드 유지: ' + guard.slice(0, 70));

// 칭호 75종 배점표 — v69: round(v68 × 1.35 / 5) × 5 · 다이아 배정표(v68 그대로)와 합계 검증
{
  const v68mig = read('supabase/migrations/202701020007_v68_all_rewards_diamond_split.sql');
  const rows68 = [...v68mig.matchAll(/^\s*\('([a-z0-9_]+)', (\d+), (\d+)\)[,]?\s*$/gm)].map((m) => [m[1], Number(m[2]), Number(m[3])]);
  assert.equal(rows68.length, 75, 'v68 칭호 75종');
  const v69 = [...mig.matchAll(/^\s*\('([a-z0-9_]+)', (\d+)\)[,]?\s*$/gm)].map((m) => [m[1], Number(m[2])]);
  assert.equal(v69.length, 75, 'v69 칭호 75종 매핑');
  const map = Object.fromEntries(v69);
  const expect = Object.fromEntries(rows68.map(([id, p]) => [id, Math.round((p * 1.35) / 5) * 5]));
  for (const id of Object.keys(expect)) {
    assert.equal(map[id], expect[id], id + ' v69 = v68 × 1.35 (5P 단위)');
    assert.equal(P.TITLE_REWARD_MAP[id], map[id], id + ' 프론트 TITLE_REWARD_MAP = DB');
    assert.equal(P.TITLE_DIAMOND_MAP[id], rows68.find((r) => r[0] === id)[2], id + ' 다이아 배정표 v68 유지');
  }
  assert.equal(v69.reduce((s, r) => s + r[1], 0), 549375, '칭호 75종 합 549,375P (×1.35)');
  assert.equal(Object.values(P.TITLE_DIAMOND_MAP).reduce((s, v) => s + v, 0), 40690, '다이아 배정표 합 40,690 유지');
  for (const [id, p] of v69) assert.ok(p % 5 === 0, id + ' 포인트 5P 단위');
}

// 기존 보상·기록 행 불변 — point_settings·point_title_rewards 만 UPDATE, DELETE 0, 원장/보상함/이력/일지/주문/잔액 쓰기 0
{
  const head = mig.slice(0, mig.indexOf('create or replace function'));
  assert.ok(/update public\.point_settings set/.test(head) && /update public\.point_title_rewards t/.test(head), '최상위 UPDATE 는 point_settings · point_title_rewards');
  assert.ok(!/(update|insert\s+into|delete\s+from)\s+public\.(reward_inbox|point_ledger|title_earn_history|baseline_unlocked_titles|daily_performance_reports|shop_orders|point_balances|overlevel_bonus_claims|daily_mission_assignments)/i.test(head), '최상위 문장은 기존 보상·기록 행 쓰기 0');
  assert.ok(!/insert\s+into\s+public\.(point_ledger|title_earn_history|baseline_unlocked_titles|daily_performance_reports|shop_orders|point_balances|overlevel_bonus_claims)/i.test(head), '최상위 INSERT 는 없음');
  assert.ok(!/update\s+public\.(point_ledger|title_earn_history|baseline_unlocked_titles|daily_performance_reports|shop_orders|point_balances)/i.test(mig), '기존 보상·기록 테이블 UPDATE 없음');
  assert.ok(!/update\s+public\.reward_inbox[\s\S]{0,400}points\s*=/.test(mig), 'reward_inbox 행 points/diamonds 변경 없음');
  assert.ok(!/delete\s+from\s+public\./i.test(mig), 'v69 마이그레이션은 DELETE 없음');
  assert.ok(!/set[^;]*reward_diamonds\s*=/.test(mig), 'reward_diamonds 는 UPDATE 하지 않는다');
  // 유지 항목(일간 미션·튜토리얼·오버레벨·실행 과제) 함수는 재정의하지 않는다
  for (const fn of ['compute_daily_missions', 'v46_tutorial_spec', 'claim_overlevel_bonus', 'claim_task_point', 'claim_daily_point', 'claim_title_point', 'claim_reward_inbox']) {
    assert.ok(!new RegExp('create or replace function (public|private)\\.' + fn, 'i').test(mig), fn + ' 유지(재정의 없음)');
  }
  // KR · 과제 다이아 금액은 그대로
  assert.ok(mig.includes('v_kr_diamonds constant integer := 150;') && mig.includes('v_task_diamonds constant integer := 25;'), 'KR 💎150 · 과제 💎25 유지');
  assert.ok(!mig.includes("v_delta := coalesce(v_kr.reward_points, v_settings.kr_points, 1500)"), 'claim_kr_point 폴백 1,500 제거');
  assert.ok(!/values \(25, 25, 5\)/.test(mig) && !/values \(25, 75, 10\)/.test(mig), '마일스톤 옛 배점 0');
}

// ---------- 2) points.ts — v69 배점 · 반복 하한 ----------
assert.deepEqual(P.DEFAULT_POINT_SETTINGS, {
  daily_report_points: 50, initiative_points: 250, kr_points: 3000,
  title_normal_points: 340, title_rare_points: 1015, title_epic_points: 2700, title_legend_points: 6750,
}, 'points.ts 기본 단가 v69');
assert.equal(P.KR_REWARD_DIAMONDS, 150, 'KR 다이아 150 유지');
assert.equal(P.INITIATIVE_REWARD_DIAMONDS, 25, '실행 과제 다이아 25 유지');
assert.equal(P.getTitleRewardPoints('sales_1000', 'LEGEND'), 101250, 'sales_1000 101,250P');
assert.equal(P.getTitleRewardDiamonds('sales_1000', 'LEGEND'), 7500, 'sales_1000 💎7,500 유지');
assert.equal(P.getTitleRewardPoints('closing_master', 'NORMAL'), 135, 'closing_master 135P');
assert.equal(P.getTitleRewardPoints('perfect_attendance', 'RARE'), 1215, 'perfect_attendance 1,215P');
assert.equal(P.getTitleRewardPoints('unknown_title', 'NORMAL'), 340, '등급 폴백 ×1.35 (NORMAL 340P)');
assert.equal(P.getTitleRewardPoints('unknown_title', 'LEGEND'), 6750, '등급 폴백 ×1.35 (LEGEND 6,750P)');
// 반복 월간 칭호 v69 — 25% (5P 단위 반올림) · 하한 170P · 기본값 상한
assert.equal(P.titleRepeatPoints(675), 170, '675 → 170 (하한 170P)');
assert.equal(P.titleRepeatPoints(810), 205, '810 → 205 (25%)');
assert.equal(P.titleRepeatPoints(1015), 255, '1015 → 255 (25%)');
assert.equal(P.titleRepeatPoints(1350), 340, '1350 → 340 (25%)');
assert.equal(P.titleRepeatPoints(6750), 1690, '6750 → 1,690 (25%)');
assert.equal(P.titleRepeatPoints(101250), 25315, '101250 → 25,315 (25%)');
assert.equal(P.titleRepeatPoints(135), 135, '135 → 135 (기본값 상한)');
assert.equal(P.titleAwardPoints(1015, true), 255, '반복 1,015 → 255');
assert.equal(P.titleAwardPoints(1015, false), 1015, '최초 1,015 → 100%');
// 반복 다이아 규칙은 v68 그대로
assert.equal(P.titleRepeatDiamonds(150), 40, '💎150 반복 → 40 (5💎 단위)');
assert.equal(P.titleAwardDiamonds(250, false), 250, '최초 다이아 100% 유지');

// ---------- 3) v45.ts — 마일스톤 스펙(JS ↔ SQL 1:1) · 퀘스트 보드 ----------
assert.deepEqual(V45.WEEKLY_MILESTONE_SPEC, [
  { tier: 25, points: 65, diamonds: 5 }, { tier: 50, points: 125, diamonds: 5 },
  { tier: 75, points: 190, diamonds: 10 }, { tier: 100, points: 375, diamonds: 25 },
], '주간 마일스톤 스펙 v69');
assert.deepEqual(V45.MONTHLY_MILESTONE_SPEC, [
  { tier: 25, points: 190, diamonds: 10 }, { tier: 50, points: 315, diamonds: 15 }, { tier: 75, points: 440, diamonds: 20 },
  { tier: 100, points: 625, diamonds: 45 }, { tier: 120, points: 500, diamonds: 50 },
], '월간 마일스톤 스펙 v69');
assert.equal(V45.WEEKLY_MILESTONE_SPEC.reduce((s, t) => s + t.points, 0), 755, '주간 풀클리어 755P (×2.52)');
assert.equal(V45.WEEKLY_MILESTONE_SPEC.reduce((s, t) => s + t.diamonds, 0), 45, '주간 풀클리어 💎45 유지');
assert.equal(V45.MONTHLY_MILESTONE_SPEC.reduce((s, t) => s + t.points, 0), 2070, '월간 풀클리어 2,070P (×2.51)');
assert.equal(V45.MONTHLY_MILESTONE_SPEC.reduce((s, t) => s + t.diamonds, 0), 140, '월간 풀클리어 💎140 유지');

{
  const UID = 'u-lee';
  const objectives = [{ id: 'o1', key_results: [
    { id: 'c1', title: '월 누적 원금 개발 900만 원', target_value: 900, unit: '만원', is_shared: true, owner_id: 'admin' },
    { id: 'p1', title: '[이도건] 월 개발 85만원', target_value: 85, unit: '만원', is_shared: false, owner_id: UID, current_value: 0, auto: true, auto_pending: true, auto_metric: 'dev_sum', initiatives: [
      { id: 'i1', title: '매일 오프닝 멘트 점검', status: 'planned', assigned_to: UID, due_date: null, reward_points: null },
    ] },
  ] }];
  const b = V45.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-04', reports: [], objectives, branchSummary: { eligible_count: 10, months: [], days: [] }, settings: {}, missions: [] });
  assert.equal(b.daily[0].coin, 50, '일지 기본 50P 유지');
  const task = b.weekly.find((q) => q.id === 'task:i1');
  assert.equal(task.coin, 250, '실행 과제 기본 250P 유지');
  assert.equal(task.coinDiamonds, 25, '실행 과제 💎25 유지');
  const kr = b.monthly.find((q) => q.id === 'monthly_kr');
  assert.equal(kr.coin, 3000, 'KR 기본 3,000P (v69)');
  assert.equal(kr.coinDiamonds, 150, 'KR 💎150 유지');
  const local = V45.buildLocalGoalMilestones(b);
  assert.deepEqual(local.weekly.tiers.map((t) => [t.points, t.diamonds]), [[65, 5], [125, 5], [190, 10], [375, 25]], '로컬 폴백 주간 배점 v69');
  assert.deepEqual(local.monthly.tiers.map((t) => [t.points, t.diamonds]), [[190, 10], [315, 15], [440, 20], [625, 45], [500, 50]], '로컬 폴백 월간 배점 v69');
}

// ---------- 4) v62.ts — 획득 안내 · 월간 보상 미리보기 ----------
assert.deepEqual(V62.pointsEarnGuide({}), [
  { key: 'daily_report', label: '일지 쓰기', points: 50, diamonds: 0 },
  { key: 'initiative', label: '실행 과제 완료', points: 250, diamonds: 25 },
  { key: 'kr', label: '핵심 결과 달성', points: 3000, diamonds: 150 },
], '안내 기본 50P / 250P·💎25 / 3,000P·💎150');
{
  const rw = V62.monthlyRewardPreview({}, {});
  assert.equal(rw.points, 2025, 'monthly_finisher 2,025P');
  assert.equal(rw.diamonds, 650, 'EPIC 등급 다이아 500 + 전환 150 = 650💎 유지');
  assert.equal(rw.over.points, 3040, 'overachiever 3,040P');
  assert.equal(rw.over.diamonds, 1225, 'LEGEND 등급 다이아 1,000 + 전환 225 = 1,225💎 유지');
}

// ---------- 5) 유지 항목 (일간 미션 v67 · 튜토리얼 v68) ----------
assert.equal(V46.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.points, 0), 400, '튜토리얼 400P 유지');
assert.equal(V46.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.diamonds, 0) + V46.V46_TUTORIAL_ALL_CLEAR.diamonds, 110, '튜토리얼 💎110 유지');
assert.deepEqual(V46.V46_TUTORIAL_TOTAL, { points: 400, diamonds: 110 }, '튜토리얼 총계 유지');

// ---------- 6) 화면 폴백 · 점검 모드 ----------
assert.ok(main.includes('||3000'), 'main.jsx KR 미리보기 폴백 3,000P');
assert.ok(adminPanel.includes('settings?.kr_points ?? 3000') && adminPanel.includes('initiative_points ?? 250'), 'AdminPointsPanel 폴백 3,000 / 250');
assert.ok(adminPanel.includes('settings?.kr_points ?? 3000') && !adminPanel.includes('kr_points ?? 1500'), 'AdminPointsPanel 1,500 잔존 0');
assert.ok(!main.includes('||1500,claimable'), 'main.jsx KR 1,500 폴백 제거');

console.log('✓ v69 tests passed: 연 400만 예산 재설계 — 주간 755P·💎45(65/125/190/375) · 월간 2,070P·💎140(190/315/440/625/500) · KR 3,000P·💎150 · 칭호 75종 549,375P·💎40,690(×1.35) · 반복 하한 170P · sw team-okr-v76');
