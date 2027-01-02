// v46 1/1~1/3 앱 튜토리얼 미션 + 1/4~ 개인 맞춤 +5% 자동 일간 미션 회귀 테스트
// Run: node scripts/test-v46-daily-missions.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v46-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ v46: 'src/lib/v46.ts', points: 'src/lib/points.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const V = await import(outs.v46);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const mission = read('src/components/MissionSheet.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const character = read('src/components/CharacterTab.jsx');
const css = read('src/style-v46.css');
const sw = read('public/sw.js');
const mig = read('supabase/migrations/202701010005_v46_tutorial_and_dynamic_daily_missions.sql');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js team-okr-v78');
assert.ok(main.includes("import './style-v46.css';"), 'v46 CSS 로드');
assert.ok(existsSync('src/style-v46.css') && existsSync('src/components/DailyMissionTrack.jsx') && existsSync('src/lib/v46.ts'), 'v46 파일 존재');

// ---------- 1) 금지어 0건 · 유니코드 이모지 0건 (신규 UI 소스) ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const [name, src] of [['DailyMissionTrack', track], ['v46lib', read('src/lib/v46.ts')], ['style-v46', css]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  assert.ok(!src.includes('보이스'), `${name} 보이스 목표/팀 0건`);
}
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
for (const [name, src] of [['DailyMissionTrack', track], ['MissionSheet', mission]]) {
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}
assert.ok(track.includes("import RewardIcon from './RewardIcon'") && track.includes("name=\"diamond\""), '다이아 배지 = RewardIcon 인라인 SVG');
assert.ok(track.includes('IconCoinP'), 'P 코인 배지 = V45Icons 인라인 SVG');

// ---------- 2) DB 마이그레이션 계약 ----------
for (const needle of [
  'create table if not exists public.tutorial_mission_progress',
  'create table if not exists public.daily_mission_assignments',
  'create or replace function public.complete_tutorial_mission',
  'create or replace function public.claim_tutorial_mission',
  'create or replace function public.get_my_daily_missions',
  'create or replace function public.evaluate_daily_missions',
  'create or replace function public.preview_daily_missions',
  'create or replace function private.ensure_daily_missions',
  'create or replace function private.compute_daily_missions',
  "date '2027-01-04'",
  "development_amount, 0) < 100",
  "'tutorial:' || p_uid::text || ':' || p_key",
  "'daily_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':'",
  "least(7.5", "least(50", "<= 3",
]) assert.ok(mig.includes(needle), '마이그레이션 포함: ' + needle);
assert.ok(mig.includes('enable row level security'), 'RLS 켜짐');
assert.ok(mig.includes('revoke update, delete on public.tutorial_mission_progress'), '튜토리얼 완료기록 수정·삭제 금지');
assert.ok(!/grant\s+(insert|update|delete|all)\s+on\s+public\.daily_mission_assignments\s+to\s+authenticated/i.test(mig), '일간 배정 테이블은 SELECT만 부여');
assert.ok(mig.includes('raise exception \'이미 받은 포인트입니다.\' using errcode = \'PT409\';'), 'claim_daily_point 이중 지급 차단');

// ---------- 3) 튜토리얼 정의 ----------
assert.equal(V.V46_TUTORIAL_MISSIONS.length, 8, '튜토리얼 8종');
assert.deepEqual(V.V46_TUTORIAL_MISSIONS.map((m) => m.key), [
  'tut_character', 'tut_goal', 'tut_reward_box', 'tut_stats', 'tut_store', 'tut_titles', 'tut_quotes', 'tut_upload',
]);
assert.equal(V.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.points, 0), 400, 'v68: 8종 합계 +400P');
assert.equal(V.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.diamonds, 0), 60, 'v68: 단계별 다이아 합 60 (3단계 25 포함)');
assert.equal(V.V46_TUTORIAL_ALL_CLEAR.diamonds, 50, '올클리어 +50다이아');
assert.equal(V.V46_TUTORIAL_TOTAL.points, 400, 'v68: 총 400P');
assert.equal(V.V46_TUTORIAL_TOTAL.diamonds, 110, 'v68: 총 💎110');
assert.equal(V.V46_TUTORIAL_MISSIONS.filter((m) => m.day === 1).length, 3, 'Day1 3종');
assert.equal(V.V46_TUTORIAL_MISSIONS.filter((m) => m.day === 2).length, 3, 'Day2 3종');
assert.equal(V.V46_TUTORIAL_MISSIONS.filter((m) => m.day === 3).length, 2, 'Day3 2종');
assert.equal(V.tutorialEventKey('u1', 'tut_goal'), 'tutorial:u1:tut_goal');
assert.equal(V.dailyMissionEventKey('u1', '2027-01-04', 2), 'daily_m:u1:2027-01-04:2');

// ---------- 4) 기간 판정 ----------
// v77: 튜토리얼 날짜 마감(1/1~1/3) 제거 — 계정당 1회 상시 오픈 (2027-06-15 합류 신입도 동일)
assert.equal(V.isV46TutorialOpen('2027-01-01'), true);
assert.equal(V.isV46TutorialWindow('2027-01-01'), true);
assert.equal(V.isV46TutorialWindow('2027-01-03'), true);
assert.equal(V.isV46TutorialWindow('2027-01-04'), true, 'v77: 1/4 이후에도 튜토리얼 상시 오픈');
assert.equal(V.isV46TutorialWindow('2026-12-31'), true);
assert.equal(V.isV46TutorialWindow('2027-06-15'), true, 'v77: 미래 합류 신입도 상시 오픈');
assert.equal(V.isV46DailyActive('2027-01-03'), false);
assert.equal(V.isV46DailyActive('2027-01-04'), true);
assert.equal(V.parseV46PreviewDate('?preview_date=2027-01-04'), '2027-01-04');
assert.equal(V.parseV46PreviewDate('?preview_date=2027-01-03'), '', '1/4 이전 미리보기 날짜 무시');
assert.equal(V.parseV46PreviewDate(''), '');
assert.equal(V.v46DateLabel('2027-01-04'), '1/4 (월)');
assert.equal(V.isMissingV46Error({ code: 'PGRST202' }), true);
assert.equal(V.isMissingV46Error({ message: 'Could not find the function public.get_my_daily_missions' }), true);
assert.equal(V.isMissingV46Error({ code: '23505', message: 'duplicate key' }), false);

// ---------- 5) 튜토리얼 카드 뷰 (v47: 단일 세로 트랙 · 순차 단계 해금) ----------
{
  const v0 = V.buildTutorialView([]);
  assert.equal(v0.quests.length, 8, '퀘스트 8종 단일 트랙');
  assert.equal(v0.doneCount, 0);
  assert.equal(v0.complete, false);
  assert.equal(v0.totalPoints, 400);
  assert.equal(v0.totalDiamonds, 110);
  assert.equal(v0.activeKey, 'tut_character', 'Step 1 활성');
  assert.equal(v0.activeStep, 1);
  assert.equal(v0.progressPct, 0);
  assert.equal(v0.quests[0].status, 'now');
  assert.ok(v0.quests.slice(1).every((q) => q.status === 'locked' && q.statusLabel === '아직 차례 전' && q.locked && q.hint === V.V46_TUTORIAL_LOCKED_HINT), 'Step 2~8 잠김');
  assert.equal(v0.allClear.status, 'locked', '8/8 전 올클리어 잠김');
  assert.equal(v0.allClear.rewardDiamonds, 50);
  assert.equal(v0.lockedCount, 7);
  assert.equal(v0.quests[0].guideKey, 'tut_character', '활성 카드만 가이드 키');

  const eight = [...V.V46_TUTORIAL_CORE_KEYS];
  const v1 = V.buildTutorialView(eight.slice(0, 7));
  assert.equal(v1.doneCount, 7);
  assert.equal(v1.complete, false);
  assert.equal(v1.activeKey, 'tut_upload', 'Step 8 활성');
  assert.equal(v1.quests[7].status, 'now');
  assert.equal(v1.allClear.status, 'locked', '7개면 올클리어 아직');
  assert.equal(v1.progressPct, 88);

  const v2 = V.buildTutorialView(eight, { tut_all_clear: 'pending', tut_character: 'pending', tut_reward_box: 'claimed' });
  assert.equal(v2.doneCount, 8);
  assert.equal(v2.complete, true);
  assert.equal(v2.progressPct, 100);
  assert.equal(v2.allClear.status, 'done');
  assert.equal(v2.allClear.inboxStatus, 'pending');
  assert.equal(v2.allClear.note, '받으러 가기');
  assert.equal(v2.allClear.pct, 100);
  const rb = v2.quests.find((q) => q.key === 'tut_reward_box');
  assert.equal(rb.status, 'done');
  assert.equal(rb.inboxStatus, 'claimed');
  assert.equal(rb.note, '받았어요', '이미 수령한 보상은 받았어요 표시');
  assert.equal(rb.rewardPoints, 50); // v68: 100P → 50P
  assert.equal(rb.rewardDiamonds, 25); // v68: 기존 20 + 전환 5 = 25
  const nc = v2.quests.find((q) => q.key === 'tut_character');
  assert.equal(nc.inboxStatus, 'pending');
  assert.equal(nc.note, '받으러 가기');
  assert.equal(v2.activeKey, '');
}

// ---------- 6) 보상함 매핑 ----------
{
  const rows = [
    { user_id: 'u1', event_key: 'tutorial:u1:tut_goal', status: 'pending' },
    { user_id: 'u1', event_key: 'tutorial:u1:tut_titles', status: 'claimed' },
    { user_id: 'u1', event_key: 'daily_m:u1:2027-01-04:1', status: 'pending' },
    { user_id: 'u1', event_key: 'daily_m:u1:2027-01-04:2', status: 'pending' },
    { user_id: 'u2', event_key: 'tutorial:u2:tut_goal', status: 'pending' },
  ];
  const map = V.tutorialInboxStatusMap(rows, 'u1');
  assert.deepEqual(map, { tut_goal: 'pending', tut_titles: 'claimed' }, '타인 보상함 행 무시');
  const paid = V.dailyPaidDates(rows, 'u1');
  assert.equal(paid.has('2027-01-04'), true);
  assert.equal(paid.size, 1, '슬롯1(:1)만 날짜 커버로 집계');
}

// ---------- 7) 개인 맞춤 일간 미션 보드 ----------
const sampleBoard = {
  ok: true, active: true, preview: true, date: '2027-01-04', today: '2027-01-01', name: '박민석', new_hire: false,
  window: { from: '2026-12-21', to: '2027-01-03', days: 5 }, granted: 0, all_clear_done: false,
  assignments: [
    { slot: 1, mission_key: 'daily_m:u:2027-01-04:1', title: '오늘 업무일지 등록', metric: 'report_exists', target_value: 1, baseline_value: null, reward_points: 50, reward_diamonds: 5, reason: '업무일지 1건을 등록하면 자동 달성', meta: { icon: 'check', role: 'habit' }, progress_value: 0, achieved: false, pct: 0, event_key: 'daily_m:u:2027-01-04:1', inbox_status: null },
    { slot: 4, mission_key: 'daily_m:u:2027-01-04:4', title: '일간 미션 올클리어 보너스', metric: 'all_clear', target_value: 3, baseline_value: null, reward_points: 50, reward_diamonds: 10, reason: '오늘 미션 3종을 모두 달성하면 자동 적립', meta: { icon: 'sparkle', role: 'bonus' }, progress_value: 0, achieved: false, pct: 0, event_key: 'daily_m:u:2027-01-04:4', inbox_status: null },
    { slot: 3, mission_key: 'daily_m:u:2027-01-04:3', title: '개발액 +5%', metric: 'development_amount', target_value: 8.8, baseline_value: 8.4, reward_points: 100, reward_diamonds: 10, reason: '최근 14일 평균 8.4만 → 오늘 8.8만 (+5%)', meta: { icon: 'target', role: 'growth' }, progress_value: 0, achieved: false, pct: 0, event_key: 'daily_m:u:2027-01-04:3', inbox_status: null },
    { slot: 2, mission_key: 'daily_m:u:2027-01-04:2', title: '컨택 +5%', metric: 'contacts', target_value: 30, baseline_value: 28, reward_points: 75, reward_diamonds: 10, reason: '최근 14일 평균 28.0명 → 오늘 30명 (+5% · 상한 50명)', meta: { icon: 'bolt', role: 'foundation' }, progress_value: 0, achieved: false, pct: 0, event_key: 'daily_m:u:2027-01-04:2', inbox_status: null },
  ],
};
{
  const b = V.normalizeDailyBoard([sampleBoard]); // PostgREST array 응답도 정규화
  assert.deepEqual(b.assignments.map((a) => a.slot), [1, 2, 3, 4], '슬롯 순 정렬');
  assert.equal(b.preview, true);
  assert.equal(b.name, '박민석');
  assert.equal(b.window.days, 5);
  const v = V.buildDailyView(b);
  assert.equal(v.quests.length, 3, '개인 맞춤 3종');
  assert.equal(v.total, 3);
  assert.equal(v.doneCount, 0);
  assert.equal(v.totalPoints, 275, 'v67: 50+75+100+50 = 275P');
  assert.equal(v.totalDiamonds, 35, 'v67: 💎5+10+10+10 = 35다이아');
  assert.equal(v.bonus.slot, 4);
  assert.equal(v.bonus.bonus, true);
  const [q1, q2, q3] = v.quests;
  assert.equal(q1.title, '오늘 업무일지 등록');
  assert.equal(q1.valueMain, '0건');
  assert.equal(q1.valueRest, ' / 1건');
  assert.equal(q2.title, '컨택 +5%');
  assert.equal(q2.valueMain, '0명');
  assert.equal(q2.valueRest, ' / 30명');
  assert.ok(q2.hint.includes('최근 14일 평균 28.0명'), '친절한 한 줄 이유 표기');
  assert.equal(q3.valueMain, '0만원');
  assert.equal(q3.valueRest, ' / 8.8만원');
  assert.equal(v.bonus.valueMain, '0 / 3개');
  assert.equal(v.bonus.rewardDiamonds, 10);
}

// 달성 상태(보상함 대기/수령 완료/legacy 지급) + 신입 건수 미션
const doneBoard = {
  ok: true, active: true, preview: false, date: '2027-01-04', today: '2027-01-04', name: '이도건', new_hire: true,
  window: { from: '2026-12-21', to: '2027-01-03', days: 5 }, granted: 4, all_clear_done: true,
  assignments: [
    { slot: 1, mission_key: 'daily_m:e:2027-01-04:1', title: '오늘 업무일지 등록', metric: 'report_exists', target_value: 1, baseline_value: null, reward_points: 50, reward_diamonds: 5, reason: '업무일지 1건을 등록하면 자동 달성', meta: { icon: 'check' }, progress_value: 1, achieved: true, pct: 100, event_key: 'daily_m:e:2027-01-04:1', inbox_status: 'pending' },
    { slot: 2, mission_key: 'daily_m:e:2027-01-04:2', title: '컨택 +5%', metric: 'contacts', target_value: 30, baseline_value: 28.2, reward_points: 75, reward_diamonds: 10, reason: '최근 14일 평균 28.2명 → 오늘 30명 (+5% · 상한 50명)', meta: { icon: 'bolt' }, progress_value: 35, achieved: true, pct: 100, event_key: 'daily_m:e:2027-01-04:2', inbox_status: 'claimed' },
    { slot: 3, mission_key: 'daily_m:e:2027-01-04:3', title: '오늘 1건+ 유지', metric: 'sales', target_value: 1, baseline_value: 2, reward_points: 100, reward_diamonds: 10, reason: '신입 · 평균 2.0건 페이스 → 오늘 1건+ 유지', meta: { icon: 'target' }, progress_value: 2, achieved: true, pct: 100, event_key: 'daily_m:e:2027-01-04:3', inbox_status: 'pending' },
    { slot: 4, mission_key: 'daily_m:e:2027-01-04:4', title: '일간 미션 올클리어 보너스', metric: 'all_clear', target_value: 3, baseline_value: null, reward_points: 50, reward_diamonds: 10, reason: '오늘 미션 3종을 모두 달성하면 자동 적립', meta: { icon: 'sparkle' }, progress_value: 3, achieved: true, pct: 100, event_key: 'daily_m:e:2027-01-04:4', inbox_status: 'pending' },
  ],
};
{
  const v = V.buildDailyView(V.normalizeDailyBoard(doneBoard));
  assert.equal(v.doneCount, 3);
  assert.equal(v.allClearDone, true);
  const [q1, q2, q3] = v.quests;
  assert.equal(q1.status, 'done');
  assert.equal(q1.inboxStatus, 'pending');
  assert.equal(q1.note, '받으러 가기');
  assert.equal(q1.valueMain, '1건');
  assert.ok(q1.valueEm.includes('100%'));
  assert.equal(q2.inboxStatus, 'claimed');
  assert.equal(q2.note, '받았어요');
  assert.equal(q2.valueMain, '35명');
  assert.equal(q3.title, '오늘 1건+ 유지');
  assert.equal(q3.valueMain, '2건');
  assert.equal(v.bonus.status, 'done');
  assert.equal(v.bonus.inboxStatus, 'pending');
  assert.equal(v.bonus.valueMain, '3 / 3개');

  // legacy claim_daily_point 로 먼저 지급된 경우 → 슬롯1 보상함 행 없음(inbox_status null)
  const legacy = JSON.parse(JSON.stringify(doneBoard));
  legacy.assignments[0].inbox_status = null;
  legacy.granted = 3;
  const lv = V.buildDailyView(V.normalizeDailyBoard(legacy));
  assert.equal(lv.quests[0].inboxStatus, '');
  assert.equal(lv.quests[0].note, '오늘 일지 보상 받았어요');

  // 슬롯4 누락(비활성 보드) → 기본 보너스 카드로 안전 표시
  const vEmpty = V.buildDailyView(V.normalizeDailyBoard({ ok: true, active: false, preview: false, date: '', assignments: [] }));
  assert.equal(vEmpty.active, false);
  assert.equal(vEmpty.quests.length, 0);
  assert.equal(vEmpty.bonus.slot, 4);
}

// ---------- 8) 앱 배선 정적 검증 ----------
assert.ok(main.includes("db.rpc('get_my_daily_missions',{p_date:null})"), 'main → get_my_daily_missions');
assert.ok(main.includes("db.rpc('preview_daily_missions',{p_date:date,p_user_id:mid||null})"), 'main → preview_daily_missions');
assert.ok(main.includes("db.rpc('complete_tutorial_mission',{p_mission_key:key})"), 'main → complete_tutorial_mission');
assert.ok(main.includes("db.from('tutorial_mission_progress').select('mission_key').eq('user_id',v46Uid)"), '본인 완료 기록만 조회');
for (const key of ['tut_character', 'tut_goal', 'tut_reward_box', 'tut_stats', 'tut_store', 'tut_titles', 'tut_quotes', 'tut_upload']) {
  assert.ok(main.includes("'" + key + "'"), '앱 훅 연결: ' + key);
}
assert.ok(main.includes("onTutorialRotate={()=>completeV46Tutorial('tut_character')}") && main.includes("onTutorialStats={()=>completeV46Tutorial('tut_stats')}") && main.includes("onTutorialQuotes={()=>completeV46Tutorial('tut_quotes')}"), 'CharacterTab 튜토리얼 훅 전달');
assert.ok(main.includes('v46={v46Prop}') && main.includes('inboxSummary={{count:rewardInboxTotals.count,points:rewardInboxTotals.points}}'), 'MissionSheet v46 prop 전달');
assert.ok(main.includes('try{refreshV46Daily();}') && main.includes('try{refreshV46Daily();}catch{}'), '업무일지 저장 후 일간 미션 재판정');
assert.ok(main.includes('parseV46PreviewDate') && read('src/lib/v46.ts').includes("'preview_date'"), '?preview_date=2027-01-04 지원');
assert.ok(main.includes('pMissionsAll.filter(v46DailyPaidFilter)'), '일간 미션 슬롯1 적립 날짜는 기존 일지 보상 후보에서 제외(이중 표시 0)');

assert.ok(mission.includes("import DailyMissionTrack from './DailyMissionTrack'"), 'MissionSheet 가 v46 트랙 사용');
assert.ok(mission.includes("tab === 'daily' && v46Ready"), '일간 탭만 v46 트랙으로 전환');
assert.ok(mission.includes('questBoard[tab]') && mission.includes('QuestCard'), '주간/월간은 v45 2안 트랙 유지');
assert.ok(mission.includes('보상함으로'), '보상함 일원화 문구 유지');
assert.ok(!/\.rpc\(|claim_reward_inbox|reward_inbox_sync/.test(mission) && !/\.rpc\(/.test(track), 'MissionSheet·DailyMissionTrack 은 직접 RPC 를 호출하지 않는다');
assert.ok(track.includes('보상함으로') && track.includes('onOpenRewardInbox'), 'v46 카드도 보상함으로 → 연결');
assert.ok(track.includes('미리보기 · 보상 없음'), '미리보기 보상 없음 안내');
assert.ok(track.includes('v46-members') && track.includes('onPreviewMember'), '관리자 팀원 미리보기 칩');
assert.ok(track.includes('v45q-rail') && track.includes('v45q-card'), 'v45 2안 퀘스트 트랙 클래스 재사용');
assert.ok(character.includes('onTutorialRotate') && character.includes('onTutorialStats') && character.includes('onTutorialQuotes'), 'CharacterTab 튜토리얼 props');
assert.ok(character.includes('t.accum += d;') && character.includes('t.accum >= 12'), '캐릭터 회전 누적(반 바퀴) 감지');
assert.ok(character.includes('quoteTapRef.current >= 3'), '말풍선 3번 탭 감지');
assert.ok(css.includes('@media(max-width:359px)') && css.includes('.v46-seg') && css.includes('.v46-day-hd') && css.includes('.v46q-reason'), 'v46 CSS · 320px 대응');

console.log('v46 tutorial + dynamic daily mission tests passed');
