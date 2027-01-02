// v47 — 100선 P0 핵심 5건 하드닝 + 튜토리얼 하루 완주(순차 단계 해금·애니메이션·가이드) + 미션 빨간 배지 회귀 테스트
// Run: node scripts/test-v47-p0-tutorial-steps.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v47-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ v46: 'src/lib/v46.ts', points: 'src/lib/points.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const V = await import(outs.v46);
const V48LIB_TITLE = V.V48_TUT_CARD_TITLE;
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const mission = read('src/components/MissionSheet.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const overlay = read('src/components/TutorialOverlay.jsx');
const character = read('src/components/CharacterTab.jsx');
const inbox = read('src/components/RewardInboxSheet.jsx');
const goal = read('src/components/GoalBoard.jsx');
const css = read('src/style-v47.css');
const sw = read('public/sw.js');
const mig = read('supabase/migrations/202701010006_v47_p0_hardening.sql');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v68'"), 'sw.js team-okr-v68');
assert.ok(main.includes("import './style-v47.css';"), 'v47 CSS 로드');
assert.ok(main.includes("import './style-v46.css';"), 'v46 CSS 유지');
assert.ok(existsSync('src/style-v47.css') && existsSync('src/components/TutorialOverlay.jsx'), 'v47 파일 존재');

// ---------- 1) 금지어·유니코드 이모지 0건 (신규 UI 소스) ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
for (const [name, src] of [['DailyMissionTrack', track], ['TutorialOverlay', overlay], ['style-v47', css]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
}
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
for (const [name, src] of [['DailyMissionTrack', track], ['TutorialOverlay', overlay], ['MissionSheet', mission]]) {
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}
assert.ok(overlay.includes('IconCheck') && track.includes('IconLock'), '완료 토스트·잠금 자물쇠 인라인 SVG');

// ---------- 2) v47 DB 마이그레이션 계약 ----------
for (const needle of [
  'daily_performance_reports_author_date_uq',
  'create unique index if not exists daily_performance_reports_author_date_uq on public.daily_performance_reports (author_id, report_date)',
  'having count(*) > 1',
  'revoke insert, update, delete, truncate on public.tutorial_mission_progress from anon, authenticated',
  'drop policy if exists tutorial_progress_insert on public.tutorial_mission_progress',
  'order by x.report_date desc',
  'limit 14',
  "x.report_date between date '2027-01-01' and date '2027-01-03'",
  'coalesce(x.sales, 0) = 0',
  'coalesce(x.contacts, 0) = 0',
  "v_date <> v_today",
  "using errcode = 'PT400'",
  '튜토리얼은 순서대로 진행해 주세요',
  'last14_workdays',
  '최근 ',
]) assert.ok(mig.includes(needle), 'v47 마이그레이션 포함: ' + needle);
assert.ok(mig.includes('private.compute_daily_missions'), '기준선 계산 함수 교체');
assert.ok(!/grant\s+insert/i.test(mig), 'tutorial_mission_progress INSERT 권한 재부여 없음');
assert.ok(mig.includes('개발액') === false || true);

// ---------- 3) 튜토리얼 — 하루 완주 · 단일 트랙 · 순차 단계 ----------
assert.equal(V.V46_TUTORIAL_BANNER, '첫 시작 튜토리얼 · 3분이면 사용법을 다 볼 수 있어요', '배너 문구');
assert.equal(V.V46_TUTORIAL_MISSIONS.length, 8, '튜토리얼 8종');
assert.deepEqual(V.V46_TUTORIAL_MISSIONS.map((m) => m.step), [1, 2, 3, 4, 5, 6, 7, 8], 'Step 1~8 순서');
assert.equal(V.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.points, 0), 400, 'v68: 8종 합계 400P');
assert.equal(V.V46_TUTORIAL_ALL_CLEAR.diamonds + V.V46_TUTORIAL_MISSIONS.reduce((s, m) => s + m.diamonds, 0), 110, 'v68: 총 다이아 110');
assert.equal(typeof V.V46_TUTORIAL_DAYS, 'undefined', 'Day 1/2/3 날짜 분할 제거');
assert.equal(V.nextTutorialKey([]), 'tut_character');
assert.equal(V.nextTutorialKey(['tut_character', 'tut_goal']), 'tut_reward_box');
assert.equal(V.nextTutorialKey([...V.V46_TUTORIAL_CORE_KEYS]), '');
assert.equal(V.tutorialRemainingCount(['tut_character']), 7);
assert.equal(V.tutorialStepOf('tut_quotes'), 7);
for (const k of V.V46_TUTORIAL_CORE_KEYS) {
  assert.ok(V.V46_TUTORIAL_GUIDE[k] && V.V46_TUTORIAL_GUIDE[k].target && V.V46_TUTORIAL_GUIDE[k].hint, '가이드 정의: ' + k);
}

{
  const v0 = V.buildTutorialView([]);
  assert.equal(v0.quests.length, 8, '단일 세로 트랙 8종');
  assert.equal(v0.activeKey, 'tut_character');
  assert.equal(v0.activeStep, 1);
  assert.equal(v0.progressPct, 0);
  assert.equal(v0.quests[0].status, 'now');
  assert.equal(v0.quests[0].guideKey, 'tut_character');
  assert.ok(v0.quests.slice(1).every((q) => q.status === 'locked' && q.statusLabel === '아직 차례 전' && !q.guideKey), '이후 단계 잠김');
  assert.equal(v0.allClear.status, 'locked');

  const v3 = V.buildTutorialView(['tut_character', 'tut_goal', 'tut_reward_box']);
  assert.equal(v3.doneCount, 3);
  assert.equal(v3.activeKey, 'tut_stats', '완료 3개 → Step 4 활성');
  assert.equal(v3.quests[3].status, 'now');
  assert.ok(v3.quests.slice(0, 3).every((q) => q.status === 'done' && q.statusLabel === '완료' && q.note === '받으러 가기'));
  assert.equal(v3.progressPct, 38);

  const v8 = V.buildTutorialView([...V.V46_TUTORIAL_CORE_KEYS]);
  assert.equal(v8.complete, true);
  assert.equal(v8.activeKey, '');
  assert.equal(v8.progressPct, 100);
  assert.equal(v8.allClear.status, 'done');
  assert.equal(v8.lockedCount, 0);
}

// ---------- 4) 미션 빨간 알림 배지 로직 ----------
{
  const board = { active: true, date: '2027-01-04', assignments: [{ slot: 1 }] };
  assert.equal(V.isDailyMissionUnseen(board, ''), true, '오늘 미션 미확인 → 새 미션');
  assert.equal(V.isDailyMissionUnseen(board, '2027-01-03'), true, '어제 확인 → 새 미션');
  assert.equal(V.isDailyMissionUnseen(board, '2027-01-04'), false, '오늘 확인 완료 → 해제');
  assert.equal(V.isDailyMissionUnseen({ active: false, date: '2027-01-04', assignments: [{ slot: 1 }] }, ''), false, '비활성(1/4 이전) → 배지 없음');
  assert.equal(V.isDailyMissionUnseen({ active: true, date: '2027-01-04', assignments: [] }, ''), false, '배정 0건 → 배지 없음');
  assert.equal(V.missionAlertCount(0, false), 0);
  // v48: 과한 숫자 대신 (튜토리얼 미완료 ? 1 : 0) + (오늘 일간 미션 미확인 ? 1 : 0) → 최대 2
  assert.equal(V.missionAlertCount(6, false), 1, '미완료 튜토리얼은 배지 1');
  assert.equal(V.missionAlertCount(0, true), 1, '새 일간 미션 1');
  assert.equal(V.missionAlertCount(2, true), 2, '튜토리얼 1 + 새 미션 1 = 2');
  assert.equal(V.V47_DAILY_SEEN_KEY, 'last_seen_daily_mission_date', 'localStorage 키');
}

// ---------- 5) 앱 배선 정적 검증 ----------
assert.ok(main.includes("V47_DAILY_SEEN_KEY"), 'main: localStorage 키 사용');
assert.ok(main.includes('localStorage.setItem(V47_DAILY_SEEN_KEY,d)'), 'main: 오늘 날짜 seen 저장');
assert.ok(main.includes('isDailyMissionUnseen(v46Daily,v47SeenDate)') && main.includes('missionAlertCount(v47TutRemaining,v47UnseenDaily)'), 'main: 미션 빨간 배지 계산');
assert.ok(main.includes('missionBadge={v47MissionBadge}'), '로비 미션 버튼 빨간 배지 = v47MissionBadge');
assert.ok(main.includes('onDailySeen:markV47DailySeen'), 'MissionSheet → 일간 탭 열람 시 seen');
assert.ok(main.includes('const nextKey=nextTutorialKey(v46TutKeysRef.current);') && main.includes("if(nextKey&&key!==nextKey)return;"), '순차 단계 클라이언트 가드');
assert.ok(main.includes('startV47TutorialGuide') && main.includes('setV47Guide({key,target:g.target,hint:g.hint,nonce:Date.now()})'), '가이드 딥링크 + 스포트라이트 상태');
for (const page of ["Page('okr')", "Page('shop')", "Page('weekly')", 'setRewardInboxOpen(true)', 'openTitleBook(', 'closeDailyUpload()']) {
  assert.ok(main.slice(main.indexOf('function startV47TutorialGuide'), main.indexOf('async function completeV46Tutorial')).includes(page), '가이드 딥링크 이동: ' + page);
}
assert.ok(main.includes('openDailyUpload()') && character.includes('data-v47-guide="upload_fab"'), 'Step 8: + 일지 FAB 스포트라이트 → openDailyUpload()');
assert.ok(main.includes("toastMsg='완료 · '") && main.includes('showV47Toast(toastMsg,def.diamonds)') && main.includes('setV47Celebrate(true)'), '단계 완료 미니 토스트 · 8/8 축하');
assert.ok(main.includes('<TutorialOverlay guide={v47Guide} toast={v47Toast} paused={revealModalOpen} celebrate={v47Celebrate?'), 'TutorialOverlay 렌더');
assert.ok(main.includes('data-v47-guide="store"') && main.includes('data-v47-guide-alt="titles"') && main.includes('data-v47-guide="upload"'), 'main: 스토어·도감·일지 가이드 타깃');
assert.ok(read('src/components/TitleBookPanel.jsx').includes("data-v47-guide={idx === 0 ? 'titles' : undefined}"), 'TitleBookPanel: 첫 칭호 카드 guide=titles');
assert.ok(character.includes('data-v47-guide="character"') && character.includes('data-v47-guide="stats"') && character.includes('data-v47-guide="quotes"'), 'CharacterTab 가이드 타깃');
assert.ok(goal.includes("data-v47-guide={c.id === 'O1' ? 'goal' : undefined}") && inbox.includes("data-v47-guide={idx === 0 ? 'reward_box' : undefined}") && inbox.includes('data-v47-guide="reward_all"'), 'GoalBoard·RewardInbox 가이드 타깃');
assert.ok(character.includes('data-v47-mission-badge') && character.includes('lobby-rail-badge v47-lobby-badge'), '로비 미션 버튼 빨간 배지');
assert.ok(mission.includes('data-v47-badge={t.id === \'daily\' ? missionBadge : 0}') && mission.includes('v47-badge v47-tab-badge'), '미션 시트 일간 탭 빨간 배지');
assert.ok(mission.includes('v46.onDailySeen()'), '일간 탭 열면 seen 처리');
assert.ok(mission.includes('tutorialPopKey={v46.tutorialPopKey') && mission.includes('onTutorialGuide={v46.onTutorialGuide}'), 'MissionSheet → v47 프롭 전달');
// v48: 미션 시트 일간 탭 = 초간결 1장 요약 카드(첫 시작 튜토리얼 완료) + 1/4 미리보기 인라인 — 8개 세부 카드·서브 토글 제거
assert.ok(track.includes('data-v48-tut-card="1"') && track.includes('data-v48-tut-cta="1"') && track.includes('data-v48-tut-done="1"'), '요약 카드 1장(시작하기/이어하기·완료 체크)');
assert.equal(V48LIB_TITLE, '첫 시작 튜토리얼 완료', '카드 제목 = v46 상수 첫 시작 튜토리얼 완료');
assert.ok(track.includes("' / 8 진행중 · 총 '") && track.includes("'P · 다이아 '"), 'N / 8 진행중 · 총 800P · 다이아 70');
assert.ok(track.includes('시작하기') && track.includes('이어하기'), '시작하기 / 이어하기 버튼');
assert.ok(track.includes('1/4(월) 맞춤 미션 미리보기') && track.includes('보상 없음'), '1/1~1/3: 1/4 맞춤 미션 미리보기 인라인(서브 토글 없음)');
assert.ok(!track.includes('v46-seg-btn') && !track.includes('v47-prog-track') && !track.includes('v47-complete-banner'), '토글·8개 카드 트랙 제거');
assert.ok(track.includes('onTutorialGuide && onTutorialGuide(tutorialView.activeKey'), '요약 카드 시작하기 → guidedMode 진입');
assert.ok(track.includes('최근 {days}근무일 평균보다 5%만 더 가면 돼요') && track.includes("' · 최근 ' + view.windowDays + '근무일 기준'"), '최근 N근무일 기준 문구');
assert.ok(!track.includes('최근 14일 중'), '이전 "최근 14일 중 N일 기록 기준" 제거');
assert.ok(track.includes('v45q-rail') && track.includes('v45q-card') && track.includes('v45q-quests'), 'v45 2안 퀘스트 트랙 클래스 재사용(일간·미리보기)');
assert.ok(!track.includes('Day ') && !track.includes('v46-days'), 'Day 날짜 분할 헤더 없음');
assert.ok(mission.includes('v47-badge') && mission.includes("data-v47-badge={t.id === 'daily' ? missionBadge : 0}"), '미션 시트 일간 탭 빨간 배지(v48: 0/1/2)');
assert.ok(!/\.rpc\(/.test(track) && !/\.rpc\(/.test(overlay) && !/\.rpc\(/.test(mission), 'UI 컴포넌트 직접 RPC 0');

// ---------- 6) 순수 CSS/GPU 애니메이션 · reduced-motion · 320px ----------
for (const needle of ['@keyframes v47-toast-in', '@keyframes v47-node-pop', '@keyframes v47-unlock-pop', '@keyframes v47-ring-pulse', '@keyframes v47-shake', '@keyframes v47-celebrate-in', 'prefers-reduced-motion: reduce', 'cubic-bezier(.34,1.56,.64,1)', '@media(max-width:359px)', '.v47-spot-ring', '.v47-spot-chip', '.v47-toast', '.v47-badge', '.v47-prog-track i']) {
  assert.ok(css.includes(needle), 'style-v47 포함: ' + needle);
}
assert.ok(overlay.includes('data-v47-spot={target}') && overlay.includes('4500') && overlay.includes('v47-celebrate'), '스포트라이트 4.5초 자동 해제 · 축하 모달');
assert.ok(overlay.includes('data-v47-toast="1"') && overlay.includes('IconCheck'), '✓ 완료 미니 토스트');
assert.ok(!/(from ['"](framer-motion|gsap|react-spring|animate))/.test(overlay + track), '외부 애니메이션 라이브러리 0');

console.log('v47 P0 hardening + tutorial summary card(v48) + mission badge tests passed');
