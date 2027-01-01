// v54 — 인앱 오프너 v52 원복 + 바탕색(v53 딥 로열블루) 유지 + 글자색만 흰색 회귀 테스트
// Run: node scripts/test-v54-opener.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const cssBase = read('src/style.css');
const css49 = read('src/style-v49.css');
const css53 = read('src/style-v53.css');
const sw = read('public/sw.js');
const manifest = JSON.parse(read('public/manifest.webmanifest'));
const indexHtml = read('index.html');
const sql = read('supabase/migrations/202701010008_v53_architecture_and_weekend.sql');

const V52_OPENER_LINE = ' if(showOpener)return <div className="app-opener" aria-label="Champions OKR 시작 화면"><div className="opener-brand opener-brand-only">Champions OKR</div><p className="opener-greeting" data-opener-greeting="1">{timeGreetingOf(new Date(),profile?.full_name||\'\')}</p></div>;';

// ---------- 0) sw 캐시 이름 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v54'") && !sw.includes('team-okr-v53'), 'sw.js team-okr-v54');
assert.ok(sw.includes("'/icon-192.png'") && sw.includes("'/icon-512.png'") && sw.includes("'/apple-touch-icon.png'"), 'v53 새 아이콘 프리캐시 유지');

// ---------- 1) 오프너 JSX = v52 원래 줄 그대로 ----------
const openerLines = main.split('\n').filter((l) => l.startsWith(' if(showOpener)return'));
assert.equal(openerLines.length, 1, '오프너 return 줄 1개');
assert.equal(openerLines[0], V52_OPENER_LINE, '오프너 JSX = v52(c30f4bf) 텍스트 전용 구조 그대로');
const openerBlock = main.slice(main.indexOf('if(showOpener)return'), main.indexOf('if(showOpener)return') + 420);
for (const gone of ['v53-opener', 'opener-v53-brand', 'opener-v53-emblem', 'opener-v53-word', 'v53-opener-ring', 'v53-opener-glow', '<svg', 'linearGradient']) {
  assert.ok(!openerBlock.includes(gone), 'v53 오프너 장식 제거(JSX): ' + gone);
}
assert.ok(openerBlock.includes('className="opener-greeting"') && openerBlock.includes("data-opener-greeting=\"1\""), '인사말 1줄(data-opener-greeting) 유지');
assert.ok(main.includes('const[showOpener,setShowOpener]=useState(true);') && main.includes('window.setTimeout(()=>setShowOpener(false),1500)'), '오프너 1.5초 자동 닫힘 유지');

// ---------- 2) CSS: v52 원래 값(흰 바탕) 확인 + v53 바탕 유지 + 글자색만 흰색 ----------
assert.ok(cssBase.includes('.app-opener{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;overflow:hidden;background:#fff;color:#000;contain:strict}'), 'style.css v52 기본 오프너 규칙 무변경');
assert.ok(cssBase.includes('.opener-brand{color:#080808;'), 'style.css v52 워드마크 기본 규칙 무변경');
assert.ok(css49.includes('.app-opener .opener-greeting{') && css49.includes('top:calc(50% + 22px)'), 'style-v49 인사말 배치(top 50%+22px) 유지');
for (const gone of ['v53-opener', 'opener-v53-brand', 'opener-v53-emblem', 'opener-v53-word', 'v53-opener-ring', 'v53-opener-glow', 'v53Ring', 'v53Glow', 'v53EmblemIn']) {
  assert.ok(!css53.includes(gone), 'v53 오프너 장식 제거(CSS): ' + gone);
}
assert.ok(css53.includes('.app-opener{background:radial-gradient(120% 90% at 50% 28%,#1e4ed8 0%,#12358f 38%,#0b215c 70%,#07173f 100%);color:#ffffff}'), 'v54: 바탕색 = v53 딥 로열블루 그라데이션 그대로 + color #ffffff');
assert.ok(css53.includes('.app-opener .opener-brand{color:#ffffff}'), 'v54: 워드마크 글자색 #ffffff (v49/base 보다 뒤·높은 특이도)');
assert.ok(css53.includes('.app-opener .opener-greeting{color:rgba(255,255,255,.86)}'), 'v54: 인사말 글자색 rgba(255,255,255,.86)');
// 흰 바탕(#fff)으로 되돌아가지 않았는지: style-v53.css 로드가 style.css 뒤(main.jsx import 순서)
const iBase = main.indexOf("import './style.css';");
const i53 = main.indexOf("import './style-v53.css';");
assert.ok(iBase > -1 && i53 > iBase, 'style-v53.css 가 style.css 뒤에 로드되어 오프너 바탕을 덮음');

// ---------- 3) 절대 건드리지 말 것 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 ON 유지');
assert.equal(manifest.background_color, '#0b215c', 'manifest background_color #0b215c 유지');
assert.equal(manifest.theme_color, '#0b215c', 'manifest theme_color #0b215c 유지');
assert.ok(indexHtml.includes('content="#0b215c"'), 'index.html theme-color 유지');
for (const f of ['public/icon-192.png', 'public/icon-512.png', 'public/icon-maskable-192.png', 'public/icon-maskable-512.png', 'public/apple-touch-icon.png', 'public/icon.svg']) {
  assert.ok(existsSync(f), '새 아이콘 유지: ' + f);
}
assert.equal(readdirSync('supabase/migrations').length, 27, 'v54 DB 마이그레이션 0건(27개 유지)');
assert.ok(sql.includes('title_earn_history') && sql.includes('reward_inbox'), 'v53 마이그레이션 유지');
assert.ok(main.includes('fetchPendingRewardInbox') && main.includes('migrateMyCosmetics') && main.includes('buildRewardCandidates'), 'v53 보상함·꾸미기 DB 이관 코드 유지');
assert.ok(read('src/style-v53.css').includes('.v53-weekend-optin{') && read('src/components/DailyMissionTrack.jsx').includes('v53-weekend-optin'), 'v53 주말 [오늘 나가요] 보너스 유지');

// ---------- 4) 금지어 0건 ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
for (const w of BANNED) {
  assert.ok(!css53.includes(w), 'style-v53.css 금지어 0건: ' + w);
  assert.ok(!openerBlock.includes(w), 'v54 오프너 금지어 0건: ' + w);
}

console.log('✓ v54 opener tests passed: 오프너 v52 구조 원복 + v53 딥 로열블루 바탕 유지 + 글자색만 흰색 + sw team-okr-v54');
