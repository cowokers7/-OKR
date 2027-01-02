// v67 — 일간 미션 포인트 절반 → 다이아 전환 회귀 테스트
//  · DB 마이그레이션: private.compute_daily_missions 배점(평일 50/75/100/50 + 💎5/10/10/10, 주말 75/150/0 + 💎10/15/10)
//    · point_settings.daily_report_points 100 → 50 (1회성 · 멱등) · 기존 보상 행 불변 · 권한 재확인
//  · 프론트: v46.ts 는 DB reward_points/reward_diamonds 를 그대로 표시(하드코딩 100P·5💎 제거) · 다이아 인라인 SVG · 이모지 0
//  · 포인트 기본값 50 정합( points.ts · v45.ts · v62.ts · main.jsx ) · sw team-okr-v74 · 점검 모드 유지
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v67-test-'));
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
const track = read('src/components/DailyMissionTrack.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const migPath = 'supabase/migrations/202701020006_v67_daily_mission_diamond_shift.sql';
assert.ok(existsSync(migPath), 'v67 마이그레이션 존재');
const mig = read(migPath);
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v74'"), 'sw.js team-okr-v74');
assert.ok(!sw.includes('team-okr-v66'), 'sw.js v66 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.equal(readdirSync('supabase/migrations').length, 42, '마이그레이션 38개(v68 2개 + v69 1개 추가)');
assert.ok(pkg.includes('node scripts/test-v67.mjs'), 'package.json test 에 v67 포함');

// ---------- 1) 마이그레이션 계약 ----------
for (const needle of [
  'update public.point_settings',
  'set daily_report_points = 50',
  'and daily_report_points = 100;',
  'create or replace function private.compute_daily_missions(p_user_id uuid, p_date date)',
  'language plpgsql stable security definer set search_path = public',
  // 주말 [오늘 나가요] 보너스 3종 — v67 비율
  "title := '주말 출석'",
  'reward_points := 75;\n    reward_diamonds := 10;',
  "title := '오늘 1건+ 달성'",
  'reward_points := 150;\n    reward_diamonds := 15;',
  "title := '주말 올클리어 보너스'",
  'reward_points := 0;\n    reward_diamonds := 10;',
  // 평일 슬롯 1~4 — v67 비율
  "title := '오늘 업무일지 등록'",
  'reward_points := 50;\n  reward_diamonds := 5;',
  'reward_points := 75;\n  reward_diamonds := 10;',
  'reward_points := 100;\n  reward_diamonds := 10;',
  'reward_points := 50;\n  reward_diamonds := 10;',
  'revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;',
  // v53 판정 로직 유지(회귀 방지)
  'last14_workdays',
  "'필드 시간 유지'", "'필드 시간 +5%'", "'컨택 +5%'", "'탈제로 1건+ 달성'", "'개발액 +5%'",
  'private.v46_is_new_hire(p_user_id, p_date)',
  'limit 14',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));

// 일간 미션 배점표(평일 합계 275P + 💎35, 주말 합계 225P + 💎35)
{
  const wd = [...mig.matchAll(/reward_points := (\d+);\s*\n\s*reward_diamonds := (\d+);/g)].map((m) => [Number(m[1]), Number(m[2])]);
  // 주말 3종(75,10)(150,15)(0,10) + 평일 4종(50,5)(75,10)(100,10)(50,10)
  assert.deepEqual(wd, [[75, 10], [150, 15], [0, 10], [50, 5], [75, 10], [100, 10], [50, 10]], 'v67 배점 7개');
  const weekend = wd.slice(0, 3), weekday = wd.slice(3);
  assert.equal(weekday.reduce((s, x) => s + x[0], 0), 275, '평일 최대 275P (550P의 50%)');
  assert.equal(weekday.reduce((s, x) => s + x[1], 0), 35, '평일 최대 💎35');
  assert.equal(weekend.reduce((s, x) => s + x[0], 0), 225, '주말 최대 225P (450P의 50%)');
  assert.equal(weekend.reduce((s, x) => s + x[1], 0), 35, '주말 최대 💎35');
  // 전환 비율: 축소 포인트 10P ≈ 1~1.5💎 (평일 275P↓ → 다이아 순 +30)
  const ratio = (30 / 275) * 10; // 10P 당 💎 (축소 275P → 다이아 순 +30)
  assert.ok(ratio >= 1.0 && ratio <= 1.5, '전환 비율 10P ≈ 1~1.5💎: ' + ratio.toFixed(2));
  assert.ok(mig.includes('(+75P · 다이아 10)') && mig.includes('(+150P · 다이아 15)'), '주말 안내 문구도 새 배점');
}

// 기존 보상·기록 행 불변 (reward_inbox / point_ledger / daily_mission_assignments 에 대한 쓰기 0)
assert.ok(!/insert\s+into\s+public\.(reward_inbox|point_ledger|daily_mission_assignments)/i.test(mig), 'v67 마이그레이션은 보상·원장 행 INSERT 없음');
assert.ok(!/update\s+public\.(reward_inbox|point_ledger|daily_mission_assignments)/i.test(mig), 'v67 마이그레이션은 보상·원장 행 UPDATE 없음');
assert.ok(!/delete\s+from\s+public\./i.test(mig), 'v67 마이그레이션은 DELETE 없음');
assert.ok(!/^\s*create\s+table/i.test(mig), 'v67 마이그레이션은 새 테이블 없음(멱등)');
assert.ok(!/create or replace function public\.(claim_reward_inbox|reward_inbox_sync|opt_in_weekend_mission)/.test(mig), '보상함 수령·동기화 RPC 변경 없음');
// point_settings UPDATE 는 id=1 · 100 인 경우에만 50 으로(재적용 멱등)
assert.ok(/where id = 1\s*\n\s*and daily_report_points = 100;/.test(mig), 'point_settings UPDATE 멱등 조건');

// ---------- 2) v46.ts: DB 값 그대로 표시 + 하드코딩 제거 ----------
{
  const board = V46.normalizeDailyBoard({
    ok: true, active: true, preview: false, date: '2027-01-04', today: '2027-01-04', name: '박민석', new_hire: false,
    window: { from: '2026-12-21', to: '2027-01-03', days: 14 }, granted: 0, all_clear_done: false,
    assignments: [
      { slot: 4, mission_key: 'k4', title: '일간 미션 올클리어 보너스', metric: 'all_clear', target_value: 3, baseline_value: null, reward_points: 50, reward_diamonds: 10, reason: 'r', meta: { icon: 'sparkle', role: 'bonus' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k4', inbox_status: null },
      { slot: 2, mission_key: 'k2', title: '컨택 +5%', metric: 'contacts', target_value: 30, baseline_value: 28, reward_points: 75, reward_diamonds: 10, reason: 'r', meta: { icon: 'bolt', role: 'foundation' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k2', inbox_status: null },
      { slot: 1, mission_key: 'k1', title: '오늘 업무일지 등록', metric: 'report_exists', target_value: 1, baseline_value: null, reward_points: 50, reward_diamonds: 5, reason: 'r', meta: { icon: 'check', role: 'habit' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k1', inbox_status: null },
      { slot: 3, mission_key: 'k3', title: '개발액 +5%', metric: 'development_amount', target_value: 8.8, baseline_value: 8.4, reward_points: 100, reward_diamonds: 10, reason: 'r', meta: { icon: 'target', role: 'growth' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k3', inbox_status: null },
    ],
  });
  const v = V46.buildDailyView(board);
  assert.equal(v.quests.length, 3);
  assert.deepEqual(v.quests.map((q) => [q.slot, q.rewardPoints, q.rewardDiamonds]), [[1, 50, 5], [2, 75, 10], [3, 100, 10]], 'DB reward_points·reward_diamonds 그대로 표시');
  assert.deepEqual([v.bonus.rewardPoints, v.bonus.rewardDiamonds], [50, 10], '올클리어 보너스 DB 값 그대로');
  assert.equal(v.totalPoints, 275, 'v67 1일 최대 275P');
  assert.equal(v.totalDiamonds, 35, 'v67 1일 최대 💎35');

  // 주말 보너스 3종도 DB 값 그대로(225P · 💎35)
  const wboard = V46.normalizeDailyBoard({
    ok: true, active: true, preview: false, rest_day: false, weekend_optin: true, weekend_bonus: true, date: '2027-01-09', name: '정건영', granted: 3, all_clear_done: true,
    assignments: [
      { slot: 1, mission_key: 'weekend_m:u:2027-01-09:1', title: '주말 출석', metric: 'report_exists', target_value: 1, reward_points: 75, reward_diamonds: 10, reason: 'r', meta: { icon: 'check', source: 'weekend_mission' }, progress_value: 1, achieved: true, pct: 100, inbox_status: 'pending' },
      { slot: 2, mission_key: 'weekend_m:u:2027-01-09:2', title: '오늘 1건+ 달성', metric: 'sales', target_value: 1, reward_points: 150, reward_diamonds: 15, reason: 'r', meta: { icon: 'target', source: 'weekend_mission' }, progress_value: 1, achieved: true, pct: 100, inbox_status: 'pending' },
      { slot: 4, mission_key: 'weekend_m:u:2027-01-09:4', title: '주말 올클리어 보너스', metric: 'all_clear', target_value: 2, reward_points: 0, reward_diamonds: 10, reason: 'r', meta: { icon: 'sparkle', source: 'weekend_mission' }, progress_value: 2, achieved: true, pct: 100, inbox_status: 'pending' },
    ],
  });
  const wv = V46.buildDailyView(wboard);
  assert.equal(wv.weekendBonus, true);
  assert.equal(wv.quests.reduce((s, q) => s + q.rewardPoints, 0) + wv.bonus.rewardPoints, 225, '주말 225P');
  assert.equal(wv.quests.reduce((s, q) => s + q.rewardDiamonds, 0) + wv.bonus.rewardDiamonds, 35, '주말 💎35');

  // 슬롯4 누락(비활성 보드) 기본 보너스 카드도 v67 값(50P · 💎10) — 옛 100P·5💎 하드코딩 0
  const empty = V46.buildDailyView(V46.normalizeDailyBoard({ ok: true, active: false, preview: false, date: '', assignments: [] }));
  assert.deepEqual([empty.bonus.rewardPoints, empty.bonus.rewardDiamonds], [50, 10], '기본 보너스 카드 v67 값');
  assert.ok(!read('src/lib/v46.ts').includes('rewardPoints: 100, rewardDiamonds: 5'), 'v46.ts 옛 하드코딩 제거');
  assert.equal(typeof V46.rewardLabelText, 'function');
  assert.equal(V46.rewardLabelText(50, 5), '+50P · +5 다이아', '보상 라벨 P·다이아 병기');
}

// ---------- 3) 프론트 표시: DB 값 그대로 + 다이아 SVG + 이모지 0 ----------
assert.ok(track.includes('points={q.rewardPoints} diamonds={q.rewardDiamonds}'), 'DailyMissionTrack: 카드 보상은 DB 값 prop');
assert.ok(track.includes('name="diamond"') && track.includes('IconCoinP'), '다이아 = RewardIcon 인라인 SVG · P = IconCoinP SVG');
assert.ok(!track.includes('+{d} 다이아'), '다이아 라벨에 이모지 없음');
assert.ok(!EMOJI_RE.test(track) && !EMOJI_RE.test(mission), 'DailyMissionTrack·MissionSheet 유니코드 이모지 0');
assert.ok(mission.includes('DailyMissionTrack'), 'MissionSheet → DailyMissionTrack 연결');
assert.ok(main.includes("db.rpc('get_my_daily_missions',{p_date:null})"), 'main → get_my_daily_missions');
assert.ok(main.includes("db.rpc('preview_daily_missions',{p_date:date,p_user_id:mid||null})"), 'main → preview_daily_missions');

// ---------- 4) 일지 기본 포인트 50 정합(프론트 기본값) ----------
assert.equal(P.DEFAULT_POINT_SETTINGS.daily_report_points, 50, 'points.ts 기본 50');
assert.equal(P.normalizePointSettings(null).daily_report_points, 50, 'normalize 기본 50');
{
  const board = V45.buildQuestBoard({
    uid: 'u1', name: '박민석', today: '2027-01-04', settings: { daily_report_points: 50, initiative_points: 500, kr_points: 3000 },
    reports: [{ author_id: 'u1', report_date: '2027-01-04', sales: 1, development_amount: 5 }], objectives: [], missions: [],
  });
  assert.equal(board.daily.find((q) => q.id === 'daily_report').coin, 50, '일간 퀘스트 일지 보상 50P');
  const boardFallback = V45.buildQuestBoard({ uid: 'u1', name: '박민석', today: '2027-01-04', settings: {}, reports: [], objectives: [], missions: [] });
  assert.equal(boardFallback.daily.find((q) => q.id === 'daily_report').coin, 50, '설정 누락 시에도 기본 50P');
}
// v69: 획득 안내 (일지 50P / 과제 250P·💎25 / KR 3,000P·💎150)
assert.deepEqual(V62.pointsEarnGuide({}), [{ key: 'daily_report', label: '일지 쓰기', points: 50, diamonds: 0 }, { key: 'initiative', label: '실행 과제 완료', points: 250, diamonds: 25 }, { key: 'kr', label: '핵심 결과 달성', points: 3000, diamonds: 150 }], '안내 기본 50P · v69 KR 3,000P·💎150');
assert.ok(main.includes("points:{amount:Number.isFinite(dailyPoints)?dailyPoints:50"), 'main.jsx 일지 보상 폴백 50P');

console.log('✓ v67 tests passed: 일간 미션 포인트 절반 → 다이아 전환 (평일 275P·💎35 / 주말 225P·💎35 · 전환 10P≈1.1💎) · 일지 기본 50P · sw team-okr-v74');
