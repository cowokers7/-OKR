// v50 — 웰컴 카드 재노출(sessionStorage 세션 숨김 · 0/8 이면 새 탭/재접속마다 첫 로그인처럼 노출)
//      + 코치마크 폴리시(Step 7 말풍선 multi = 우하단 모서리 가장자리·반투명 ≤0.58 / Step 8 하단 타깃 = 화살표 위쪽)
// Run: node scripts/test-v50-welcome-coachmark.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const overlay = read('src/components/TutorialOverlay.jsx');
const css49 = read('src/style-v49.css');
const v46 = read('src/lib/v46.ts');
const sw = read('public/sw.js');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v56'"), 'sw.js team-okr-v56');
assert.ok(main.includes("import './style-v49.css';") && existsSync('src/style-v49.css'), 'v49 CSS 로드 유지');
assert.ok(!existsSync('supabase/migrations/202701010008_v50.sql'), 'v50 DB 마이그레이션 0건');
assert.ok(v46.includes("export const V48_WELCOME_DISMISS_KEY = 'champions-tut-welcome-dismissed';"), '웰컴 숨김 키 그대로');

// ---------- 1) 금지어·유니코드 이모지 0건 (v50 변경 UI) ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const [name, src] of [['TutorialOverlay', overlay], ['style-v49', css49]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
}
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
assert.ok(!EMOJI_RE.test(overlay) && !EMOJI_RE.test(css49), '신규 UI 유니코드 이모지 0건');

// ---------- 2) 웰컴 카드: localStorage 영구 숨김 → sessionStorage 세션 숨김 ----------
assert.ok(main.includes("sessionStorage.getItem(V48_WELCOME_DISMISS_KEY)==='1'"), '웰컴 숨김 읽기 = sessionStorage');
assert.ok(main.includes("sessionStorage.setItem(V48_WELCOME_DISMISS_KEY,'1')"), "웰컴 '나중에' 저장 = sessionStorage");
assert.ok(!main.includes('localStorage.getItem(V48_WELCOME_DISMISS_KEY') && !main.includes('localStorage.setItem(V48_WELCOME_DISMISS_KEY'), '웰컴 숨김에 localStorage 영구 저장 0건');
assert.ok(main.includes('const v48WelcomeOpen=!!(') && main.includes('v46TutLoaded') && main.includes('!v48WelcomeDismissed') && main.includes('v48DoneCount===0'), '웰컴 노출 조건: 0/8 · 세션 미숨김 그대로');
assert.ok(main.includes("const [v48WelcomeDismissed,setV48WelcomeDismissed]=useState(()=>{try{return sessionStorage.getItem(V48_WELCOME_DISMISS_KEY)==='1'}catch{return false}});"), '초기 상태는 세션 저장값만 확인');

// ---------- 3) Step 7 말풍선(multi): 우하단 모서리 가장자리 + 반투명(≤0.58) ----------
assert.ok(overlay.includes("smallTap = gesture === 'multi' || ((gesture === 'tap' || gesture === 'multi') && (hole.w < 120 || hole.h < 48));"), 'multi 는 크기와 무관하게 모서리 배치');
assert.ok(overlay.includes("gestPt = smallTap ? { cx: Math.round(hole.right - 4), cy: Math.round(hole.bottom - 4) } : ptr;"), '우하단 모서리 가장자리 좌표(right-4, bottom-4)');
assert.ok(css49.includes('.v48-gest.is-corner .v48-tap-dot{width:18px!important;height:18px!important;left:-9px!important;top:-9px!important;opacity:.58!important}'), '모서리 탭 점 반투명 0.58');
assert.ok(css49.includes('.v48-gest.is-multi.is-corner .v48-tap-dot{opacity:.55!important}'), 'Step 7 말풍선 탭 점 반투명 0.55(≤0.58)');
assert.ok(css49.includes('.v48-gest.is-multi.is-corner .v48-ripple{'), 'Step 7 리플도 옅게');

// ---------- 4) Step 8 하단 타깃: 화살표를 아래(is-arrow-below) 대신 위쪽에 ----------
assert.ok(overlay.includes('bottomZone = hole.bottom > vh - 120;'), '하단 타깃 판별(bottom > vh-120)');
assert.ok(overlay.includes("if (bottomZone) {\n      arrowCls = ''; arrowTop = -68;"), '하단 타깃 화살표 위쪽 배치');
assert.ok(overlay.includes('if (gp.cx + 14 > vw - 3) arrowLeft -= (gp.cx + 14) - (vw - 3);') && overlay.includes('if (gp.cx - 14 < 3) arrowLeft += 3 - (gp.cx - 14);'), '모서리 점 화살표 좌우 화면 안 클램프');
assert.ok(overlay.includes('if (ax1 < barBox.right && barBox.left < ax2 && ay1 < barBox.bottom && barBox.top < ay2) arrowTop = Math.round(barBox.bottom + 10 - gp.cy);'), '미니 바 위 레이어와 화살표 겹침 회피(애니메이션 여유 10px)');
assert.ok(overlay.includes('if (gp.cy + arrowTop + 35 > vh - 3) arrowTop = Math.round(vh - 3 - 35 - gp.cy);'), '화살표 화면 아래 잘림 0 클램프');
assert.ok(overlay.includes("style={{ top: arrowTop + 'px', left: arrowLeft + 'px' }}"), '화살표 top·left 인라인 스타일');
assert.ok(overlay.indexOf('if (bottomZone) {') < overlay.indexOf("else if (tipAbove || barBlock || topZone) { arrowCls = ' is-arrow-below'; arrowTop = 20; }"), '하단 분기가 is-arrow-below 보다 먼저');
assert.ok(overlay.includes('let bottomZone = false;'), 'bottomZone 선언');

// ---------- 5) 로비 말풍선: 미션 배지(확인할 미션) ↔ 보상함 배지(받을 보상) 분리 ----------
const quotes = read('src/lib/characterQuotes.ts');
const character = read('src/components/CharacterTab.jsx');
assert.ok(quotes.includes("export type QuoteAction = 'missions' | 'rewards' | 'upload' | 'okr' | null;"), 'QuoteAction rewards 추가');
assert.ok(quotes.includes("text: '확인할 미션이 ' + missionBadge + '개 있어요.'") && quotes.includes("action: 'missions',"), '미션 배지 = 확인할 미션 안내');
assert.ok(!quotes.includes("text: '받을 보상이 ' + missionBadge"), '미션 배지를 받을 보상으로 안내하던 문구 0건');
assert.ok(quotes.includes("id: 'data-reward'") && quotes.includes("text: '받을 보상이 ' + rewardInboxBadge + '개 있어요.'") && quotes.includes("action: 'rewards',"), '보상함 배지 = 받을 보상 말풍선 분리');
assert.ok(quotes.includes('rewardInboxBadge?: number;'), 'QuoteInput rewardInboxBadge');
assert.ok(character.includes('rewardInboxBadge: Number(rewardInboxBadge) || 0,') && character.includes('mp.ratePercent, missionBadge, rewardInboxBadge, hasTodayReport'), 'CharacterTab 보상함 배지 전달');
assert.ok(character.includes("else if (action === 'rewards') onOpenRewardInbox && onOpenRewardInbox();") && character.includes('quote, onOpenMissions, onOpenRewardInbox, onOpenUpload, onOpenOkr'), "'받을 보상' 말풍선 클릭 → 보상함 이동");
const quotesSafe = quotes.replace(/export const FORBIDDEN_WORDS = \[[^\]]*\];/, '');
for (const w of BANNED) assert.ok(!quotesSafe.includes(w), 'characterQuotes 금지어 0건: ' + w);

// ---------- 6) v50: 튜토리얼 단계는 실제 탭·드래그 시에만 완료(자동으로 훅훅 넘어감 0) · 1.2초 논스탑 전환 유지 ----------
const inboxSheet = read('src/components/RewardInboxSheet.jsx');
const titleBook = read('src/components/TitleBookPanel.jsx');
const goalBoard = read('src/components/GoalBoard.jsx');
const characterTab = read('src/components/CharacterTab.jsx');
assert.ok(!main.includes('v49AutoCompleteGuided') && !main.includes('v49RetryTimerRef') && !main.includes('v49UiRef'), 'v50: 자동 완료 함수·타이머·uiRef 제거');
assert.ok(!main.includes("if(page==='okr')completeV46Tutorial") && !main.includes("else if(page==='shop')completeV46Tutorial"), 'v50: 페이지 열림만으로 자동 완료 0건');
assert.ok(!main.includes('rewardInboxOpen)completeV46Tutorial') && !main.includes('titleBookOpen)completeV46Tutorial') && !main.includes('dailyReportModal)completeV46Tutorial'), 'v50: 시트 열림만으로 자동 완료 0건');
assert.ok(main.includes('v48AdvTimerRef.current=setTimeout(()=>{\n      if(!v48GuidedRef.current)return;\n      if(revealModalOpenRef.current){v48PendingStepRef.current=targetKey;return;}\n      v48EnterStep(targetKey);\n     },V48_ADVANCE_MS);'), '완료 후 1.2초 논스탑 자동 전환 유지(v51: 수령 연출 중 보류)');
assert.ok(main.includes('if(v46TutBusyRef.current){v46TutPendingRef.current=key;return;}') && main.includes('const pend=v46TutPendingRef.current;') && main.includes('setTimeout(()=>{completeV46Tutorial(pend);},30);'), 'busy 대기열 재시도 유지(클릭이 씹히지 않음)');
// 단계별 실제 클릭 훅 8종
assert.ok(main.includes("onTutorialRotate={()=>completeV46Tutorial('tut_character')}") && characterTab.includes('if (onTutorialRotate) onTutorialRotate();'), 'tut_character: 실제 드래그 시');
assert.ok(main.includes("onGoalInteract={()=>completeV46Tutorial('tut_goal')}") && goalBoard.includes("if (c.id === 'O1' && onGoalInteract) onGoalInteract();") && goalBoard.includes('onPick={() => { if (onGoalInteract) onGoalInteract(); }}'), 'tut_goal: O1 탭·O1 카드 실제 클릭 시');
assert.ok(main.includes("onRewardInteract={()=>completeV46Tutorial('tut_reward_box')}") && inboxSheet.includes('onRewardInteract') && inboxSheet.includes('onClick={() => { if (onRewardInteract) onRewardInteract(); }}'), 'tut_reward_box: 보상함 항목·받기·확인 영역 실제 클릭 시');
assert.ok(!inboxSheet.includes('completeV46Tutorial') && inboxSheet.includes('<div className="rib-body" onClick=') && inboxSheet.includes('<footer className="rib-foot" onClick='), 'tut_reward_box: 열림만으로 완료 0(본문·푸터 클릭만)');
assert.ok(main.includes("onTutorialStats={()=>completeV46Tutorial('tut_stats')}") && characterTab.includes('if (isSelf && onTutorialStats) onTutorialStats();'), 'tut_stats: 스탯 버튼 실제 클릭 시');
assert.ok(main.includes("if(v48GuidedRef.current&&v48GuidedRef.current.key==='tut_store')completeV46Tutorial('tut_store');") && main.includes('data-v47-guide-alt="store" onClick='), 'tut_store: 스토어 탭·상품 실제 클릭 시');
assert.ok(main.includes("onTitleInteract={()=>completeV46Tutorial('tut_titles')}") && titleBook.includes('if (onTitleInteract) onTitleInteract();') && titleBook.includes('onClick={() => { setDetailId(t.id); if (onTitleInteract) onTitleInteract(); }}'), 'tut_titles: 칭호 도감 카드 실제 클릭 시');
assert.ok(main.includes("onTutorialQuotes={()=>completeV46Tutorial('tut_quotes')}") && characterTab.includes('if (onTutorialQuotes) onTutorialQuotes();'), 'tut_quotes: 말풍선 3탭 시');
assert.ok(main.includes("openDailyUpload();completeV46Tutorial('tut_upload');") && characterTab.includes('data-v47-guide="upload_fab" onClick={() => onOpenUpload && onOpenUpload()}'), 'tut_upload: + 일지 버튼 실제 클릭 시');

// ---------- 7) 점검 모드 예외: 관리자 + 박동주님(fed717e4-…)만 통과 · 나머지 팀원 차단 ----------
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 UID');
assert.ok(main.includes('if(MAINTENANCE_LOCK_NON_ADMIN&&!admin&&session?.user?.id!==MAINTENANCE_LOCK_UID_ALLOW){'), '점검 통과 = admin 또는 박동주님 UID');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');

console.log('v50 welcome re-show(sessionStorage) + Step7/8 coachmark polish + mission/reward quote split + click-only tutorial + maintenance exception tests passed');
