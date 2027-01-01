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
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v50'"), 'sw.js team-okr-v50');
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

console.log('v50 welcome re-show(sessionStorage) + Step7/8 coachmark polish tests passed');
