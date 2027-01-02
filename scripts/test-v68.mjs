// v68 — 전 보상 포인트 50% + 다이아 전환 통일 회귀 테스트
//  · DB 마이그레이션(202701020007_v68_all_rewards_diamond_split.sql):
//      칭호 75종 절반(406,900P) + reward_diamonds(💎40,690 · 10P=1💎) · point_settings 절반
//      주간/월간 마일스톤 · KR 1,500P·💎150 · 과제 250P·💎25 · 튜토리얼 400P·💎110 · v53 반복 하한 125P
//  · 프론트: points.ts · v45.ts · v46.ts · v62.ts · MissionSheet · TitleDetailModal · TutorialOverlay · main.jsx · AdminPointsPanel
//  · sw team-okr-v72 · 점검 모드 유지 · 과거 보상 행 불변(마이그레이션에 UPDATE/DELETE 없음)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v68-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ v46: 'src/lib/v46.ts', points: 'src/lib/points.ts', v45: 'src/lib/v45.ts', v62: 'src/lib/v62.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const V46 = await import(outs.v46);
const P = await import(outs.points);
const V45 = await import(outs.v45);
const V62 = await import(outs.v62);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const mission = read('src/components/MissionSheet.jsx');
const titleDetail = read('src/components/TitleDetailModal.jsx');
const tutorialOverlay = read('src/components/TutorialOverlay.jsx');
const adminPanel = read('src/components/AdminPointsPanel.jsx');
const pointsModal = read('src/components/PointsModal.jsx');
const goalTrack = read('src/components/GoalMilestoneTrack.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const migPath = 'supabase/migrations/202701020007_v68_all_rewards_diamond_split.sql';
assert.ok(existsSync(migPath), 'v68 마이그레이션 존재');
const mig = read(migPath);
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v72'"), 'sw.js team-okr-v72');
assert.ok(!sw.includes('team-okr-v67'), 'sw.js v67 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.equal(readdirSync('supabase/migrations').length, 40, '마이그레이션 38개(v68 2개 + v69 1개 추가)');
assert.ok(pkg.includes('node scripts/test-v68.mjs'), 'package.json test 에 v68 포함');

// ---------- 1) 마이그레이션 계약 ----------
for (const needle of [
  'alter table public.point_title_rewards',
  'add column if not exists reward_diamonds integer not null default 0;',
  'create or replace function public.point_title_amount(p_title_id text)',
  "when 'LEGEND' then 5000 when 'EPIC' then 2000 when 'RARE' then 750 else 250 end",
  'create or replace function public.point_title_repeat_amount(p_base integer)',
  'greatest(125, round(coalesce(p_base, 0) * 0.25)::int)',
  'create or replace function public.point_title_diamond_amount(p_title_id text)',
  'create or replace function public.point_title_diamonds_for(p_title_id text, p_user_id uuid, p_period_key text default',
  'greatest(5, round(v_base * 0.25 / 5.0)::int * 5)',
  'create or replace function public.reward_inbox_sync(p_items jsonb DEFAULT',
  'v_kr_diamonds constant integer := 150;',
  'v_task_diamonds constant integer := 25;',
  "when v_pts > 0 and v_dia > 0 then 'bundle'",
  '(values (25, 25, 5), (50, 50, 5), (75, 75, 10), (100, 150, 25))',
  '(values (25, 75, 10), (50, 125, 15), (75, 175, 20), (100, 250, 45), (120, 200, 50))',
  "('tut_character',   50,  5,",
  "('tut_reward_box',  50, 25,",
  "('tut_all_clear',    0, 50,",
  'update public.point_settings set initiative_points = 250',
  'update public.point_settings set kr_points = 1500',
  'update public.point_settings set title_normal_points = 250',
  'update public.point_settings set title_rare_points = 750',
  'update public.point_settings set title_epic_points = 2000',
  'update public.point_settings set title_legend_points = 5000',
  'v_settings.kr_points, 1500',
  // v67 일간 미션 규칙은 유지(회귀 방지)
  '이 마이그레이션은 건드리지 않는다',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 80));

// ---------- 1-b) 마이그레이션 008 — 평생 칭호 baseline 등록·소급 pending 정리 + 2027-01 월간 칭호 1/4 집계 ----------
const migPath8 = 'supabase/migrations/202701020008_v68_monthly_title_jan4_and_baseline_cleanup.sql';
assert.ok(existsSync(migPath8), 'v68 008 마이그레이션 존재');
const mig8 = read(migPath8);
for (const needle of [
  'insert into public.baseline_unlocked_titles (user_id, title_id, scope, captured_at)',
  'on conflict (user_id, title_id) do nothing',
  "('fd1bdd48-fc0e-4884-82cd-4e2f6696acd5'::uuid, 'hours_1000', 'lifetime', date '2026-12-31')",
  "('b4880c85-45b2-4aa5-aae0-3f9ad6be7382'::uuid, 'veteran', 'lifetime', date '2026-12-31')",
  'delete from public.reward_inbox r',
  "and r.category = 'title'",
  "and r.status = 'pending'",
  'delete from public.title_earn_history h',
  "and h.period_key = 'lifetime'",
  'create or replace function private.branch_member_titles',
  "if v_month = '2027-01' then",
  "v_from := greatest(v_from, date '2027-01-04');",
  "and (v_month <> '2027-01' or r.report_date >= date '2027-01-04')",
  'create or replace function private.v52_branch_report_days',
  'create or replace function public.reward_inbox_sync',
  "if v_period_key = '2027-01' and public.point_kst_today() < date '2027-01-04' then",
  'and exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = v_tid) then',
]) assert.ok(mig8.toLowerCase().includes(needle.toLowerCase()), 'migration 008: ' + needle.slice(0, 80));
// 008 은 지정된 8행(event_key/user_id/id)만 삭제한다 · point_ledger 쓰기 0
assert.equal((mig8.match(/^delete from public\./gm) || []).length, 2, '008 DELETE 는 reward_inbox · title_earn_history 2문장뿐');
assert.ok(!/update\s+public\.point_ledger/i.test(mig8) && !/delete\s+from\s+public\.point_ledger/i.test(mig8), '008: point_ledger 무변경');
assert.ok(!/delete\s+from\s+public\.reward_inbox\s*;/.test(mig8), '008: reward_inbox 전체 삭제 없음');

// 칭호 75종 배점표 — 파싱 검증 (포인트 절반 · 다이아 = 포인트/10 · 최소 10💎 · 합계)
{
  const rows = [...mig.matchAll(/^\s*\('([a-z0-9_]+)', (\d+), (\d+)\)[,]?\s*$/gm)].map((m) => [m[1], Number(m[2]), Number(m[3])]);
  assert.equal(rows.length, 75, '칭호 75종 매핑');
  const pts = rows.reduce((s, r) => s + r[1], 0), dia = rows.reduce((s, r) => s + r[2], 0);
  assert.equal(pts, 406900, '칭호 포인트 합 406,900P (813,800P 의 50%)');
  assert.equal(dia, 40690, '칭호 전환 다이아 합 40,690💎');
  for (const [id, p, d] of rows) {
    assert.ok(p % 50 === 0, id + ' 포인트 50 단위');
    assert.equal(d, p / 10, id + ' 다이아 = 포인트 / 10');
    assert.ok(d >= 10 && d % 5 === 0, id + ' 다이아 최소 10💎 · 5 단위');
    // v69: 프론트 TITLE_REWARD_MAP = v68 값 ×1.35 (5P 단위 반올림) · 다이아 배정표는 v68 그대로
    assert.equal(P.TITLE_REWARD_MAP[id], Math.round((p * 1.35) / 5) * 5, id + ' 프론트 TITLE_REWARD_MAP = v68×1.35');
    assert.equal(P.TITLE_DIAMOND_MAP[id], d, id + ' 프론트 TITLE_DIAMOND_MAP = DB (v69 유지)');
  }
  assert.equal(Object.keys(P.TITLE_REWARD_MAP).length, 75, '프론트 칭호 배점표 75종');
  assert.equal(Object.keys(P.TITLE_DIAMOND_MAP).length, 75, '프론트 다이아 배정표 75종');
}
// 기존 보상·기록 행 불변 — 함수 본문(reward_inbox_sync)을 뺀 마이그레이션 최상위 문장에는 reward_inbox/point_ledger/title_earn_history 쓰기 0
{
  const head = mig.slice(0, mig.indexOf('create or replace function'));
  assert.ok(!/(update|insert\s+into|delete\s+from)\s+public\.(reward_inbox|point_ledger|title_earn_history)/i.test(head), 'v68 마이그레이션 최상위 문장은 기존 보상 행 쓰기 0 (point_settings·point_title_rewards 만 UPDATE)');
  assert.ok(/update public\.point_title_rewards t/.test(head) && /update public\.point_settings set/.test(head), '최상위 UPDATE 는 point_settings · point_title_rewards 뿐');
  assert.ok(!/update\s+public\.(point_ledger|title_earn_history)/i.test(mig), 'point_ledger · title_earn_history UPDATE 없음');
  assert.ok(!/delete\s+from\s+public\./i.test(mig), 'v68 마이그레이션은 DELETE 없음');
  // reward_inbox 를 UPDATE 하는 곳은 reward_inbox_sync 의 원장 대조(2-1) 한 곳뿐 (기존 동작 그대로 · 행 내용 변경 없음)
  const upd = [...mig.matchAll(/update\s+public\.reward_inbox/gi)].length;
  assert.equal(upd, 1, 'reward_inbox UPDATE 는 reward_inbox_sync 원장 대조 1곳뿐');
  const updBlock = mig.slice(mig.indexOf('update public.reward_inbox r'), mig.indexOf('get diagnostics v_reconciled'));
  assert.ok(/reconciled_from_ledger/.test(updBlock) && !/points\s*=|diamonds\s*=/.test(updBlock), '기존 reward_inbox 행의 points/diamonds 는 바꾸지 않는다');
  assert.ok(/on conflict \(user_id, event_key\) do nothing/.test(mig), 'reward_inbox 적립은 ON CONFLICT DO NOTHING (기존 행 불변)');
  assert.ok(/add column if not exists reward_diamonds/.test(mig), 'reward_diamonds 컬럼 멱등 추가');
}

// ---------- 2) points.ts — 절반 배점 · 다이아 전환 헬퍼 ----------
assert.deepEqual(P.DEFAULT_POINT_SETTINGS, {
  daily_report_points: 50, initiative_points: 250, kr_points: 3000,
  title_normal_points: 340, title_rare_points: 1015, title_epic_points: 2700, title_legend_points: 6750,
}, 'points.ts 기본 단가 v69 (KR 3,000 · 칭호 등급 기본값 ×1.35)');
assert.deepEqual(P.normalizePointSettings(null), P.DEFAULT_POINT_SETTINGS, 'normalize 기본값 v69');
assert.equal(P.KR_REWARD_DIAMONDS, 150, 'KR 다이아 150');
assert.equal(P.INITIATIVE_REWARD_DIAMONDS, 25, '실행 과제 다이아 25');
assert.equal(P.getTitleRewardPoints('sales_1000', 'LEGEND'), 101250, 'sales_1000 75,000 → 101,250P (v69 ×1.35)');
assert.equal(P.getTitleRewardDiamonds('sales_1000', 'LEGEND'), 7500, 'sales_1000 💎7,500');
assert.equal(P.getTitleRewardPoints('closing_master', 'NORMAL'), 135, 'closing_master 100 → 135P (v69 ×1.35)');
assert.equal(P.getTitleRewardDiamonds('closing_master', 'NORMAL'), 10, 'closing_master 💎10 (최소 10💎)');
assert.equal(P.getTitleRewardPoints('perfect_attendance', 'RARE'), 1215, 'perfect_attendance 900 → 1,215P (v69 ×1.35)');
assert.equal(P.getTitleRewardDiamonds('perfect_attendance', 'RARE'), 90, 'perfect_attendance 💎90');
// 프론트 배점표와 DB 값이 다르면 DB 우선
assert.equal(P.getTitleRewardPoints('ace', 'LEGEND', P.DEFAULT_POINT_SETTINGS, { ace: 2500 }), 2500, 'DB 우선 포인트');
// v53 반복 월간 칭호 — v69: 25%(5P 반올림) · 하한 170P (125P × 1.35 = 168.75 → 170) · 기본값 상한
assert.equal(P.titleRepeatPoints(675), 170, '675 → 170 (하한 170P)');
assert.equal(P.titleRepeatPoints(810), 205, '810 → 205 (25% 5P 반올림)');
assert.equal(P.titleRepeatPoints(1015), 255, '1015 → 255 (25% 5P 반올림)');
assert.equal(P.titleRepeatPoints(1350), 340, '1350 → 340 (25%)');
assert.equal(P.titleRepeatPoints(200), 170, '200 → 170 (하한 170P)');
assert.equal(P.titleRepeatPoints(135), 135, '135 → 135 (기본값 상한)');
assert.equal(P.titleAwardPoints(900, true), 225, '900 반복 → 225');
assert.equal(P.titleRepeatDiamonds(90), 25, '💎90 반복 → 25 (25% 5단위)');
assert.equal(P.titleRepeatDiamonds(1100), 275, '💎1100 반복 → 275');
assert.equal(P.titleRepeatDiamonds(10), 5, '💎10 반복 → 5 (하한 5💎)');
assert.equal(P.titleAwardDiamonds(1100, false), 1100, '최초 100%');

// ---------- 3) v45.ts — 마일스톤 스펙 · 퀘스트 보드 ----------
assert.deepEqual(V45.WEEKLY_MILESTONE_SPEC, [
  { tier: 25, points: 65, diamonds: 5 }, { tier: 50, points: 125, diamonds: 5 },
  { tier: 75, points: 190, diamonds: 10 }, { tier: 100, points: 375, diamonds: 25 },
], '주간 마일스톤 스펙 v69 · 주당 755P·💎45');
assert.deepEqual(V45.MONTHLY_MILESTONE_SPEC, [
  { tier: 25, points: 190, diamonds: 10 }, { tier: 50, points: 315, diamonds: 15 }, { tier: 75, points: 440, diamonds: 20 },
  { tier: 100, points: 625, diamonds: 45 }, { tier: 120, points: 500, diamonds: 50 },
], '월간 마일스톤 스펙 v69 · 월간 2,070P·💎140');
assert.equal(V45.WEEKLY_MILESTONE_SPEC.reduce((s, t) => s + t.points, 0), 755, '주간 풀클리어 755P');
assert.equal(V45.WEEKLY_MILESTONE_SPEC.reduce((s, t) => s + t.diamonds, 0), 45, '주간 풀클리어 💎45 유지');
assert.equal(V45.MONTHLY_MILESTONE_SPEC.reduce((s, t) => s + t.points, 0), 2070, '월간 풀클리어 2,070P');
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
  assert.equal(b.daily[0].coin, 50, '일지 기본 50P');
  const task = b.weekly.find((q) => q.id === 'task:i1');
  assert.equal(task.coin, 250, '실행 과제 기본 250P (설정 누락 폴백)');
  assert.equal(task.coinDiamonds, 25, '실행 과제 전환 다이아 25');
  const kr = b.monthly.find((q) => q.id === 'monthly_kr');
  assert.equal(kr.coin, 3000, 'KR 기본 3,000P (설정 누락 폴백)');
  assert.equal(kr.coinDiamonds, 150, 'KR 전환 다이아 150');
  const local = V45.buildLocalGoalMilestones(b);
  assert.equal(local.source, 'local');
  assert.deepEqual(local.weekly.tiers.map((t) => [t.points, t.diamonds]), [[65, 5], [125, 5], [190, 10], [375, 25]], '로컬 폴백 주간 배점 v69');
  assert.deepEqual(local.monthly.tiers.map((t) => [t.points, t.diamonds]), [[190, 10], [315, 15], [440, 20], [625, 45], [500, 50]], '로컬 폴백 월간 배점 v69');
}

// ---------- 4) v46.ts — 튜토리얼 400P·💎110 ----------
assert.equal(V46.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.points, 0), 400, '튜토리얼 8단계 합계 400P');
assert.equal(V46.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.diamonds, 0) + V46.V46_TUTORIAL_ALL_CLEAR.diamonds, 110, '튜토리얼 다이아 합계 110');
assert.equal(V46.V46_TUTORIAL_ALL_CLEAR.diamonds, 50, '올클리어 보너스 💎50');
assert.deepEqual(V46.V46_TUTORIAL_MISSIONS.map((m) => [m.points, m.diamonds]), [[50, 5], [50, 5], [50, 25], [50, 5], [50, 5], [50, 5], [50, 5], [50, 5]], '단계별 50P·💎5 (3단계 💎25)');
assert.deepEqual(V46.V46_TUTORIAL_TOTAL, { points: 400, diamonds: 110 }, '튜토리얼 총계 400P·💎110');
assert.ok(V46.V46_TUTORIAL_BANNER_SUB.includes('400P') && V46.V46_TUTORIAL_BANNER_SUB.includes('다이아 110'), '배너 문구 400P·다이아 110');
assert.ok(V46.V48_WELCOME_META.includes('400P') && V46.V48_WELCOME_META.includes('다이아 110'), '웰컴 메타 400P·다이아 110');
assert.ok(V46.V48_WELCOME_SUB.includes('400P') && V46.V48_WELCOME_SUB.includes('다이아 110'), '웰컴 문구 400P·다이아 110');
assert.ok(V46.V53_WEEKEND_OPTIN_HINT.includes('+75P') && V46.V53_WEEKEND_OPTIN_HINT.includes('+150P'), 'v67 주말 보너스 문구 실배점 정합');
assert.ok(V46.V53_WEEKEND_BONUS_SUB.includes('+75P') && V46.V53_WEEKEND_BONUS_SUB.includes('+150P'), 'v67 주말 보너스 서브 문구 실배점 정합');
assert.ok(!V46.V53_WEEKEND_OPTIN_HINT.includes('+300P') && !V46.V53_WEEKEND_BONUS_SUB.includes('+300P'), '옛 +300P 문구 제거');
// 일간 미션 v67 유지 — 슬롯4 기본 카드 50P·💎10 · DB 값 그대로 표시
{
  const board = V46.normalizeDailyBoard({
    ok: true, active: true, preview: false, date: '2027-01-04', today: '2027-01-04', name: '박민석', new_hire: false,
    window: { from: '2026-12-21', to: '2027-01-03', days: 14 }, granted: 0, all_clear_done: false,
    assignments: [
      { slot: 1, mission_key: 'k1', title: '오늘 업무일지 등록', metric: 'report_exists', target_value: 1, baseline_value: null, reward_points: 50, reward_diamonds: 5, reason: 'r', meta: { icon: 'check', role: 'habit' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k1', inbox_status: null },
      { slot: 2, mission_key: 'k2', title: '컨택 +5%', metric: 'contacts', target_value: 30, baseline_value: 28, reward_points: 75, reward_diamonds: 10, reason: 'r', meta: { icon: 'bolt', role: 'foundation' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k2', inbox_status: null },
      { slot: 3, mission_key: 'k3', title: '개발액 +5%', metric: 'development_amount', target_value: 8.8, baseline_value: 8.4, reward_points: 100, reward_diamonds: 10, reason: 'r', meta: { icon: 'target', role: 'growth' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k3', inbox_status: null },
      { slot: 4, mission_key: 'k4', title: '일간 미션 올클리어 보너스', metric: 'all_clear', target_value: 3, baseline_value: null, reward_points: 50, reward_diamonds: 10, reason: 'r', meta: { icon: 'sparkle', role: 'bonus' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k4', inbox_status: null },
    ],
  });
  const v = V46.buildDailyView(board);
  assert.equal(v.totalPoints, 275, 'v67 유지: 평일 최대 275P');
  assert.equal(v.totalDiamonds, 35, 'v67 유지: 평일 최대 💎35');
}

// ---------- 5) v62.ts — 보상 미리보기 · 획득 안내 ----------
assert.deepEqual(V62.pointsEarnGuide({}), [
  { key: 'daily_report', label: '일지 쓰기', points: 50, diamonds: 0 },
  { key: 'initiative', label: '실행 과제 완료', points: 250, diamonds: 25 },
  { key: 'kr', label: '핵심 결과 달성', points: 3000, diamonds: 150 },
], '안내 기본 50P / 250P·💎25 / 3,000P·💎150 (v69)');
{
  const rw = V62.monthlyRewardPreview({}, {});
  assert.equal(rw.points, 2025, 'monthly_finisher 1,500 → 2,025P (v69 ×1.35)');
  assert.equal(rw.diamonds, 650, 'EPIC 등급 다이아 500 + 전환 150 = 650💎 (유지)');
  assert.equal(rw.over.points, 3040, 'overachiever 2,250 → 3,040P (v69 ×1.35 · 5P 반올림)');
  assert.equal(rw.over.diamonds, 1225, 'LEGEND 등급 다이아 1,000 + 전환 225 = 1,225💎 (유지)');
}

// ---------- 5-b) titles.ts — 2027-01 월간 칭호는 1/4부터 집계 (1/1~1/3 보고서 제외 · 2월 이후·다른 달은 1일부터) ----------
{
  const outT = join(tmpdir(), 'okr-v68-titles-' + process.pid + '.mjs');
  await build({ entryPoints: ['src/lib/titles.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outT });
  const T = await import(pathToFileURL(outT).href + '?t=' + Date.now());
  rmSync(outT, { force: true });
  const mk = (date, extra = {}) => ({ author_id: 'u1', report_date: date, sales: 1, development_amount: 5, contacts: 5, closes: 1, field_hours: 4, location: 'A', ...extra });
  const mem = [{ id: 'u1', full_name: 'u1', created_at: '2025-01-01' }];
  const calc = (rows, month) => T.calculateFieldTitles(mem[0], [], rows, mem, [], rows, [], new Date('2027-01-20T09:00:00+09:00'), month, null);
  // 1/1~1/3 보고서만 → 2027-01 월간 칭호 미해금
  const early = [mk('2027-01-02', { sales: 1 })];
  const tEarly = calc(early, '2027-01');
  assert.equal(tEarly.find((t) => t.id === 'rocket_start').unlocked, false, '2027-01: 1/2 보고서는 월간 칭호(로켓 스타트) 집계 제외');
  assert.equal(tEarly.find((t) => t.id === 'weekend_warrior').unlocked, false, '2027-01: 1/2(토) 보고서도 월간 칭호(주말 전사) 제외');
  assert.equal(tEarly.find((t) => t.id === 'first_step').unlocked, true, '평생 칭호(첫 발걸음)는 1/2 보고서도 정상 집계');
  // 1/4 보고서 추가 → 2027-01 월간 칭호 해금
  const with4 = [...early, mk('2027-01-04', { sales: 1 })];
  const t4 = calc(with4, '2027-01');
  assert.equal(t4.find((t) => t.id === 'rocket_start').unlocked, true, '2027-01: 1/4 보고서부터 월간 칭호(로켓 스타트) 정상 집계');
  assert.equal(t4.find((t) => t.id === 'weekend_warrior').unlocked, false, '2027-01: 1/2(토)는 여전히 제외 · 1/4(월) 이후 주말만 인정');
  const tSat = calc([...with4, mk('2027-01-09')], '2027-01');
  assert.equal(tSat.find((t) => t.id === 'weekend_warrior').unlocked, true, '2027-01: 1/9(토) 보고서부터 주말 전사 해금');
  // 2027-02 는 기존대로 1일부터 집계
  const tFeb = calc([mk('2027-02-01')], '2027-02');
  assert.equal(tFeb.find((t) => t.id === 'rocket_start').unlocked, true, '2027-02: 1일 보고서부터 정상 집계');
  // 2026-12 도 기존대로
  const tDec = calc([mk('2026-12-01')], '2026-12');
  assert.equal(tDec.find((t) => t.id === 'rocket_start').unlocked, true, '2026-12: 기존 규칙 유지');
}

// ---------- 6) 화면 표시 — 다이아 인라인 SVG · 이모지 0 · 옛 값 0 ----------
assert.ok(mission.includes('v45q-reward-gem') && mission.includes('function IconGem'), 'MissionSheet: 전환 다이아 인라인 SVG 배지');
assert.ok(mission.includes('q.coinDiamonds'), 'MissionSheet: KR·과제 전환 다이아 표시');
assert.ok(!EMOJI_RE.test(mission), 'MissionSheet 유니코드 이모지 0');
assert.ok(titleDetail.includes('getTitleRewardDiamonds') && titleDetail.includes('title-reward-gem'), 'TitleDetailModal: 칭호 다이아 배지');
assert.ok(!EMOJI_RE.test(titleDetail), 'TitleDetailModal 유니코드 이모지 0');
assert.ok(tutorialOverlay.includes('400P') && tutorialOverlay.includes('다이아 110') && !tutorialOverlay.includes('800P') && !tutorialOverlay.includes('다이아 70'), 'TutorialOverlay 400P·다이아 110');
assert.ok(main.includes('400P') && main.includes('다이아 110') && !main.includes('800P') && !main.includes('다이아 70'), 'main.jsx 웰컴·연출 400P·다이아 110');
assert.ok(main.includes("||3000"), 'main.jsx KR 미리보기 폴백 3,000P (v69)');
assert.ok(adminPanel.includes('settings?.kr_points ?? 3000') && adminPanel.includes('initiative_points ?? 250'), 'AdminPointsPanel 폴백 3,000 / 250');
assert.ok(pointsModal.includes('g.diamonds') && pointsModal.includes('RewardIcon name="diamond"'), 'PointsModal: 획득 안내에 다이아 SVG 병기');
assert.ok(goalTrack.includes('IconGem') && !EMOJI_RE.test(goalTrack), 'GoalMilestoneTrack 다이아 인라인 SVG');
assert.ok(read('src/style-v68.css').includes('.v45q-reward-gem') && main.includes("import './style-v68.css'"), 'style-v68.css 로드');

console.log('✓ v68 tests passed (v69 갱신): v69 칭호 549,375P·💎40,690 · 주간 755P·💎45 · 월간 2,070P·💎140 · KR 3,000P·💎150 · 과제 250P·💎25 · 튜토리얼 400P·💎110 · sw team-okr-v72');
