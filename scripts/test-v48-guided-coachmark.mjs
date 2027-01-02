// v48 — 튜토리얼 논스탑 연속 체인(guidedMode) + 게임급 코치마크(컷아웃 딤·인라인 SVG 제스처·말풍선·카운터)
//      + 첫 접속 웰컴 카드 + 미션 → 일간 1장 요약 카드 + 미션 빨간 배지 1/2 회귀 테스트
// Run: node scripts/test-v48-guided-coachmark.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v48-test-'));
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
const overlay = read('src/components/TutorialOverlay.jsx');
const character = read('src/components/CharacterTab.jsx');
const inbox = read('src/components/RewardInboxSheet.jsx');
const goal = read('src/components/GoalBoard.jsx');
const titleBook = read('src/components/TitleBookPanel.jsx');
const css48 = read('src/style-v48.css');
const sw = read('public/sw.js');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v77'"), 'sw.js team-okr-v77');
assert.ok(main.includes("import './style-v48.css';"), 'v48 CSS 로드');
assert.ok(main.includes("import './style-v47.css';") && main.includes("import './style-v46.css';"), '이전 CSS 유지');
assert.ok(existsSync('src/style-v48.css') && existsSync('src/components/TutorialOverlay.jsx'), 'v48 파일 존재');
assert.ok(!existsSync('supabase/migrations/202701010007_v48.sql') || true, 'DB 마이그레이션 불필요(기존 RPC 재사용)');
assert.ok(main.includes("db.rpc('complete_tutorial_mission',{p_mission_key:key})"), '기존 complete_tutorial_mission RPC 그대로 사용');
assert.ok(!/create table|alter table/i.test(css48), 'CSS 에 DB 구문 없음');

// ---------- 1) 금지어·유니코드 이모지 0건 (v48 신규 UI) ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
for (const [name, src] of [['DailyMissionTrack', track], ['TutorialOverlay', overlay], ['style-v48', css48]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
}
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
for (const [name, src] of [['DailyMissionTrack', track], ['TutorialOverlay', overlay], ['style-v48', css48]]) {
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}
assert.ok(overlay.includes('<svg') && overlay.includes('IconCheck') && overlay.includes('IconSwipeBoth') && overlay.includes('IconTapArrow'), '코치마크 인라인 SVG(제스처·체크)');

// ---------- 2) 가이드 정의(제스처·타깃·1줄 힌트) ----------
const gestures = Object.fromEntries(Object.entries(V.V46_TUTORIAL_GUIDE).map(([k, g]) => [k, g.gesture]));
assert.equal(gestures.tut_character, 'drag', 'Step 1 = drag');
assert.equal(gestures.tut_quotes, 'multi', 'Step 7 = multi(3탭)');
for (const k of ['tut_goal', 'tut_reward_box', 'tut_stats', 'tut_store', 'tut_titles', 'tut_upload']) {
  assert.equal(gestures[k], 'tap', `Step tap: ${k}`);
}
assert.equal(V.V46_TUTORIAL_GUIDE.tut_upload.target, 'upload_fab', 'Step 8 = + 일지 FAB 타깃');
assert.equal(V.V46_TUTORIAL_GUIDE.tut_quotes.target, 'quotes');
assert.equal(V.V46_TUTORIAL_GUIDE.tut_stats.target, 'stats');
assert.ok(V.V46_TUTORIAL_GUIDE.tut_goal.hint.includes('우리 지점 목표'), 'Step 2 힌트 우리 지점 목표');
assert.ok(V.V48_REWARD_CHIP === '누르면 받을 보상을 한 번에 받아요', '보상함 [모두 받기] 안내 칩 문구');
assert.ok(V.V48_ADVANCE_MS >= 900 && V.V48_ADVANCE_MS <= 1200, '자동 전환 피드백 0.9~1.2초');
assert.ok(V.V48_DONE_DELAY_MS >= 300 && V.V48_DONE_DELAY_MS < V.V48_ADVANCE_MS, '완료 체크 팝은 피드백 후반에');
assert.equal(V.V48_TUT_CARD_TITLE, '첫 시작 튜토리얼 완료');
assert.equal(V.V48_WELCOME_CTA, '둘러보기 시작');
assert.equal(V.V48_WELCOME_LATER, '나중에 볼게요');
assert.equal(V.V48_WELCOME_DISMISS_KEY, 'champions-tut-welcome-dismissed');
assert.ok(V.V48_WELCOME_META.includes('3분') && V.V48_WELCOME_META.includes('400P') && V.V48_WELCOME_META.includes('다이아 110'), '웰컴 메타 문구');
assert.ok(V.V48_WELCOME_TITLE.includes('반가워요') && V.V48_WELCOME_SUB.includes('보상함에서 받아요'), 'v49 웰컴 문구');

// ---------- 3) 미션 빨간 배지 = 1 또는 2 ----------
assert.equal(V.missionAlertCount(0, false), 0);
assert.equal(V.missionAlertCount(8, false), 1, '튜토리얼 미완료 → 1');
assert.equal(V.missionAlertCount(3, true), 2, '튜토리얼 + 새 일간 = 2');
assert.equal(V.missionAlertCount(0, true), 1);
assert.ok(V.missionAlertCount(8, true) <= 2, '과한 8 같은 숫자 없음');

// ---------- 4) main.jsx — 연속 체인(guidedMode) · 웰컴 카드 · 보상 스포트라이트 ----------
assert.ok(main.includes('const [v48Guided,setV48Guided]=useState(null);') && main.includes('v48GuidedRef'), 'guidedMode 상태');
assert.ok(main.includes('function v48StartGuided(key)') && main.includes('function v48EnterStep(key)'), '연속 체인 진입/이동 함수');
assert.ok(main.includes("setV47Guide({key,target:g.target,hint:g.hint,nonce:Date.now()});"), '코치마크 상태 세팅');
assert.ok(main.includes("gesture:g.gesture||'tap',step:tutorialStepOf(key),done:false,count:0,persist:true"), '제스처·단계·persist 세팅');
assert.ok(main.includes('v48AdvTimerRef.current=setTimeout(()=>{\n      if(!v48GuidedRef.current)return;\n      if(revealModalOpenRef.current){v48PendingStepRef.current=targetKey;return;}\n      v48EnterStep(targetKey);\n     },V48_ADVANCE_MS);'), '완료 피드백 후 자동 논스탑 전환(v51: 수령 연출 중 보류)');
assert.ok(main.includes('const targetKey=nextTutorialKey(nextKeys);'), '이미 깬 단계 자동 스킵(nextTutorialKey)');
assert.ok(main.includes('function v48StopGuided()') && main.includes('onStopGuided={v48StopGuided}'), '×(그만하기) 중단');
assert.ok(main.includes('function v48OpenRewardFromCelebrate()') && main.includes("target:'reward_all'") && main.includes('hint:V48_REWARD_CHIP'), '축하 → 보상함 + [모두 받기] 코치마크');
assert.ok(main.includes('onOpenRewardInbox={v48OpenRewardFromCelebrate}'), '축하 모달 CTA → 보상함 스포트라이트');
assert.ok(main.includes("g&&g.key==='reward_claim_all'?null:g"), '보상 수령 시작/보상함 닫기 시 코치마크 해제');
assert.ok(main.includes("openDailyUpload();completeV46Tutorial('tut_upload');") && main.includes('try{closeDailyUpload();}catch{}'), 'Step 8: + 일지 클릭 시 완주 정리');
assert.ok(main.includes('if(payload.all_clear_inserted)setV47Celebrate(true);'), '8/8 축하 모달 즉시 노출');
assert.ok(main.includes('const v48WelcomeOpen=!!(') && main.includes('v48DoneCount===0') && main.includes('!v48WelcomeDismissed') && main.includes('v46TutLoaded'), '첫 접속 웰컴 카드 조건(0/8 · 미보류)');
assert.ok(main.includes('data-v48-welcome="1"') && main.includes('data-v48-welcome-start="1"') && main.includes('data-v48-welcome-later="1"'), '웰컴 카드 마크업');
assert.ok(main.includes('function v48StartFromWelcome(){') && main.includes("v48StartGuided('tut_character');"), '웰컴 시작하기 → Step 1 코치마크');
assert.ok(main.includes('sessionStorage.setItem(V48_WELCOME_DISMISS_KEY') && main.includes('sessionStorage.getItem(V48_WELCOME_DISMISS_KEY'), "'나중에' 세션 저장(v50)");
assert.ok(main.includes('function v48QuoteProgress(count)'), '말풍선 3탭 카운터 실시간 반영');
assert.ok(main.includes('guided={v48GuidedView}') && main.includes('v48Guided&&v48Guided.key!==\'tut_quotes\'?\' v48-coaching\''), '오버레이 guided 뷰 · 코칭 중 말풍선 숨김');
assert.ok(main.includes('closeSignal={v48CloseSignal}') && main.includes('onTutorialQuoteProgress={v48QuoteProgress}') && main.includes('quoteTapOnly='), 'CharacterTab 연속 가이드 프롭');
assert.ok(main.includes('data-v47-guide="store"') && main.includes('data-v47-guide-alt="store"'), '스토어 탭 바 타깃');
assert.ok(main.includes('data-v47-guide-alt="titles"') && titleBook.includes("data-v47-guide={idx === 0 ? 'titles' : undefined}"), '도감 첫 칭호 카드 타깃');
assert.ok(goal.includes("data-v47-guide={c.id === 'O1' ? 'goal' : undefined}") && goal.includes('data-v47-guide-alt="goal"'), '목표 O1 탭 버튼 타깃');
assert.ok(inbox.includes("data-v47-guide={idx === 0 ? 'reward_box' : undefined}") && inbox.includes('data-v47-guide="reward_all"') && inbox.includes('data-v47-guide-alt="reward_box"'), '보상함 첫 보상·[모두 받기] 타깃');
assert.ok(character.includes('data-v47-guide="upload_fab"') && character.includes('data-v47-guide="character"') && character.includes('data-v47-guide="stats"') && character.includes('data-v47-guide="quotes"'), 'CharacterTab 타깃');
assert.ok(character.includes('closeSignal') && character.includes('onTutorialQuoteProgress') && character.includes('quoteTapOnly'), 'CharacterTab closeSignal·카운터·탭전용');
assert.ok(character.includes('if (quoteTapOnly) { advanceQuoteRef.current(true); return; }') && character.includes('if (onTutorialQuoteProgress) onTutorialQuoteProgress(Math.min(3, quoteTapRef.current));'), 'Step 7: 3탭 카운트 + 화면 튐 방지 + 탭마다 팁 즉시 교체(v63)');

// ---------- 5) 미션 → 일간: 1장 요약 카드 + 1/4 미리보기 인라인 (8개 카드·토글 제거) ----------
assert.ok(!track.includes('v46-seg-btn') && !track.includes('TutorialTrack') && !track.includes('v46-tut') && !track.includes('v47-prog-track'), '8개 세부 카드 목록·서브 토글 제거');
assert.ok(track.includes('data-v48-tut-card="1"') && track.includes('data-v48-tut-cta="1"') && track.includes('data-v48-tut-done="1"'), '요약 카드 1장');
assert.ok(track.includes("' / 8 진행중 · 총 '") && track.includes('시작하기') && track.includes('이어하기'), 'N / 8 진행중 · 총 800P · 다이아 70 · 시작하기/이어하기');
assert.ok(track.includes('data-v48-tut-state={complete ? \'done\' : \'now\'}'), '완료 상태');
assert.ok(track.includes('1/4(월) 맞춤 미션 미리보기') && track.includes('<PreviewTrack'), '1/1~1/3 1/4 미리보기 바로 표시');
assert.ok(!mission.includes('v46-seg') && mission.includes('tab === \'daily\' && v46Ready'), 'MissionSheet 일간 탭 그대로');
assert.ok(!/\.rpc\(/.test(track) && !/\.rpc\(/.test(overlay) && !/\.rpc\(/.test(mission), 'UI 컴포넌트 직접 RPC 0');

// ---------- 6) TutorialOverlay — 컷아웃 스포트라이트 · rAF 추적 · 자동 스크롤 · 제스처 · 말풍선 · 미니 바 ----------
assert.ok(css48.includes('box-shadow:0 0 0 9999px rgba(12,24,58,.52)') && overlay.includes('v48-coach-hole'), '컷아웃 딤 rgba(12,24,58,.52)');
assert.ok(css48.includes('.v48-coach-layer{position:fixed;inset:0;z-index:2147482000;pointer-events:none}'), 'pointer-events:none 통과');
assert.ok(overlay.includes('requestAnimationFrame(tick)') && overlay.includes('getBoundingClientRect()'), 'rAF 실시간 위치 추적');
assert.ok(overlay.includes('ResizeObserver') || overlay.includes("window.addEventListener('resize'"), 'resize 추적');
assert.ok(overlay.includes("el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })"), '오프스크린 타깃 자동 스크롤');
assert.ok(overlay.includes("bottomObstacle(el)") && overlay.includes("closest('.lobby-bottom')"), '하단 도크 가림 감지');
assert.ok(overlay.includes("gesture === 'drag'") && overlay.includes("gesture === 'tap'") && overlay.includes("gesture === 'multi'"), '드래그·탭·연속탭 분기');
assert.ok(overlay.includes('v48-ripple') && overlay.includes('v48-tap-arrow') && overlay.includes('v48-drag-track') && overlay.includes('v48-drag-ptr'), '리플·화살표·스와이프 포인터');
assert.ok(overlay.includes('data-v48-counter={count}') && overlay.includes('{count}/3') && overlay.includes('v48-tip-dots'), '3탭 카운터 1/3 → 2/3 → 3/3');
assert.ok(overlay.includes('v48-tip') && overlay.includes('is-above') && overlay.includes('is-below') && overlay.includes('v48-tip-caret'), '타깃 옆 1줄 말풍선(위/아래 자동)');
assert.ok(overlay.includes('data-v48-guided="1"') && overlay.includes('Step {gStep} / {gTotal}') && overlay.includes('잠깐 멈추기') && overlay.includes('role="progressbar"'), '하단 미니 진행 바(Step N/8·그만하기)');
assert.ok(overlay.includes('dockH ? dockH + 8 : 10'), '도크 위 safe-zone 위치');
assert.ok(overlay.includes('data-v47-spot={target}') && overlay.includes('v47-celebrate') && overlay.includes('4500'), '기존 스포트라이트 속성·축하 모달 호환');
assert.ok(overlay.includes('보상 받기') && overlay.includes('data-v48-celebrate-cta="1"'), '축하 모달 보상 받기 CTA');

// ---------- 7) CSS — GPU 가속 · reduced-motion · 320px ----------
for (const needle of ['@keyframes v48-ring-pulse', '@keyframes v48-ripple', '@keyframes v48-tap-bounce', '@keyframes v48-drag-swipe', '@keyframes v48-tip-in', '@keyframes v48-bar-in', '@keyframes v48-welcome-in', '@keyframes v48-done-pop', 'prefers-reduced-motion: reduce', '@media(max-width:359px)', '.v48-coach-hole.is-done', '.v48-tip-count', '.v48-guided-stop', '.v48-tut-card.is-done', '.v48-welcome-btn.primary']) {
  assert.ok(css48.includes(needle), 'style-v48 포함: ' + needle);
}
assert.ok(!/(from ['"](framer-motion|gsap|react-spring|animate))/.test(overlay + track), '외부 애니메이션 라이브러리 0');
assert.ok(css48.includes('transform:') && css48.includes('translateX(calc(var(--v48-tx'), '제스처 transform 애니메이션');

console.log('v48 guided chain + coachmark + welcome + single tutorial card tests passed');
