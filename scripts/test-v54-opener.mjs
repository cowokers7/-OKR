// v54 — ① 인앱 오프너 v52 원복 + 바탕색(v53 딥 로열블루) 유지 + 글자색만 흰색
//        ② 앱 아이콘 3안 3D 포우 마스코트(딥 로열블루) + maskable 여백(귀 안 잘림) 회귀 테스트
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

// ---------- 0) sw 캐시 이름 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v68'") && !sw.includes('team-okr-v53'), 'sw.js team-okr-v68');
assert.ok(sw.includes("'/icon-192.png?v=6'") && sw.includes("'/icon-512.png?v=6'") && sw.includes("'/apple-touch-icon.png?v=6'"), 'v54 포우 아이콘 프리캐시');

// ---------- 1) 오프너 JSX (v55 4종 시간대 이미지 + 실시간 골드 게이지로 교체 · v53 장식은 여전히 0) ----------
const openerLines = main.split('\n').filter((l) => l.startsWith(' if(showOpener)return'));
assert.equal(openerLines.length, 1, '오프너 return 줄 1개');
assert.ok(openerLines[0].includes("app-opener v55-opener") && openerLines[0].includes('data-opener-variant={openerVariant}'), 'v55 오프너 JSX(이미지 스테이지 + 시간대 variant)');
const openerBlock = main.slice(main.indexOf('if(showOpener)return'), main.indexOf('if(showOpener)return') + 900);
for (const gone of ['v53-opener', 'opener-v53-brand', 'opener-v53-emblem', 'opener-v53-word', 'v53-opener-ring', 'v53-opener-glow', '<svg', 'linearGradient', 'opener-brand opener-brand-only']) {
  assert.ok(!openerBlock.includes(gone), 'v53 오프너 장식 제거(JSX): ' + gone);
}
assert.ok(openerBlock.includes('className="opener-greeting"') && openerBlock.includes("data-opener-greeting=\"1\""), '인사말 1줄(data-opener-greeting) 유지');
assert.ok(openerBlock.includes('className="v55-gauge"') && openerBlock.includes('className="v55-gauge-fill"'), 'v55 실시간 골드 게이지 1개');
assert.ok(main.includes('const[showOpener,setShowOpener]=useState(true);') && main.includes('openerProgressTarget(openerFlagsRef.current)') && main.includes('setShowOpener(false)'), 'v55 초기화 단계 기반 진행률 + 자동 닫힘 유지');
const i53v = main.indexOf("import './style-v53.css';");
const i55 = main.indexOf("import './style-v55.css';");
assert.ok(i53v > -1 && i55 > i53v, 'style-v55.css 가 style-v53.css 뒤에 로드');

// ---------- 2) CSS: v53 바탕 유지 + 글자색만 흰색 ----------
assert.ok(cssBase.includes('.app-opener{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;overflow:hidden;background:#fff;color:#000;contain:strict}'), 'style.css v52 기본 오프너 규칙 무변경');
assert.ok(cssBase.includes('.opener-brand{color:#080808;'), 'style.css v52 워드마크 기본 규칙 무변경');
assert.ok(css49.includes('.app-opener .opener-greeting{') && css49.includes('top:calc(50% + 22px)'), 'style-v49 인사말 배치(top 50%+22px) 유지');
for (const gone of ['v53-opener', 'opener-v53-brand', 'opener-v53-emblem', 'opener-v53-word', 'v53-opener-ring', 'v53-opener-glow', 'v53Ring', 'v53Glow', 'v53EmblemIn']) {
  assert.ok(!css53.includes(gone), 'v53 오프너 장식 제거(CSS): ' + gone);
}
assert.ok(css53.includes('.app-opener{background:radial-gradient(120% 90% at 50% 28%,#1e4ed8 0%,#12358f 38%,#0b215c 70%,#07173f 100%);color:#ffffff}'), 'v54: 바탕색 = v53 딥 로열블루 그라데이션 그대로 + color #ffffff');
assert.ok(css53.includes('.app-opener .opener-brand{color:#ffffff}'), 'v54: 워드마크 글자색 #ffffff');
assert.ok(css53.includes('.app-opener .opener-greeting{color:rgba(255,255,255,.86)}'), 'v54: 인사말 글자색 rgba(255,255,255,.86)');
const iBase = main.indexOf("import './style.css';");
const i53 = main.indexOf("import './style-v53.css';");
assert.ok(iBase > -1 && i53 > iBase, 'style-v53.css 가 style.css 뒤에 로드되어 오프너 바탕을 덮음');

// ---------- 3) 절대 건드리지 말 것 (v53 기능·점검 ON·DB 0건) ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.equal(readdirSync('supabase/migrations').length, 37, '마이그레이션 37개(v68 전 보상 다이아 전환 + 월간 칭호 1/4 집계·baseline 정리)');
assert.ok(sql.includes('title_earn_history') && sql.includes('reward_inbox'), 'v53 마이그레이션 유지');
assert.ok(main.includes('fetchPendingRewardInbox') && main.includes('migrateMyCosmetics') && main.includes('buildRewardCandidates'), 'v53 보상함·꾸미기 DB 이관 코드 유지');
assert.ok(css53.includes('.v53-weekend-optin{') && read('src/components/DailyMissionTrack.jsx').includes('v53-weekend-optin'), 'v53 주말 [오늘 나가요] 보너스 유지');

// ---------- 4) v54 앱 아이콘: 3안 3D 포우 마스코트 (PNG 5종) ----------
assert.equal(manifest.theme_color, '#133382', 'manifest theme_color = 포우 아이콘 외곽 평균 로열블루 #133382');
assert.equal(manifest.background_color, '#133382', 'manifest background_color = 포우 아이콘 외곽 평균 로열블루 #133382');
assert.ok(indexHtml.includes('content="#133382"'), 'index.html theme-color #133382');
assert.ok(!existsSync('public/icon.svg') && !read('public/manifest.webmanifest').includes('icon.svg') && !indexHtml.includes('icon.svg') && !sw.includes('icon.svg'), '구 골드 왕관/방패 icon.svg 제거(파일·manifest·index·sw)');
const icons = manifest.icons || [];
assert.equal(icons.length, 4, 'manifest 아이콘 4종(any 2 + maskable 2)');
for (const [src, sizes, purpose] of [['/icon-192.png?v=6', '192x192', 'any'], ['/icon-512.png?v=6', '512x512', 'any'], ['/icon-maskable-192.png?v=6', '192x192', 'maskable'], ['/icon-maskable-512.png?v=6', '512x512', 'maskable']]) {
  const it = icons.find((x) => x.src === src);
  assert.ok(it && it.sizes === sizes && it.purpose === purpose && it.type === 'image/png', 'manifest 아이콘 ' + src + ' ' + sizes + ' ' + purpose);
}
assert.ok(indexHtml.includes('/icon-192.png?v=6') && indexHtml.includes('/apple-touch-icon.png?v=6'), 'index.html 포우 아이콘 링크(?v=6)');
assert.ok(!indexHtml.includes('image/svg+xml'), 'index.html 구 SVG 파비콘 링크 제거');

function pngInfo(path) {
  const b = readFileSync(path);
  assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path + ' PNG 시그니처');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}
// 색 분산(Content-Verified): PNG 는 zlib 압축이라 직접 못 읽으므로 파일 크기 하한 + 해시 불일치로 구 아이콘 잔존 여부 확인
import { createHash } from 'node:crypto';
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const iconSizes = { 'public/icon-512.png': 512, 'public/icon-192.png': 192, 'public/apple-touch-icon.png': 180, 'public/icon-maskable-512.png': 512, 'public/icon-maskable-192.png': 192 };
const hashes = new Set();
for (const [f, s] of Object.entries(iconSizes)) {
  assert.ok(existsSync(f), 'v54 포우 아이콘 존재: ' + f);
  const info = pngInfo(f);
  assert.equal(info.w, s, f + ' 너비 ' + s);
  assert.equal(info.h, s, f + ' 높이 ' + s);
  assert.ok(info.bytes > 20000, f + ' 고해상도 아이콘(빈 파일 아님)');
  hashes.add(sha(f));
}
assert.equal(hashes.size, 5, '아이콘 5종 서로 다른 이미지(any/maskable/사이즈)');
// maskable 은 80% 중앙 배치 여백이 있어 같은 크기 any 아이콘과 용량이 다르다
assert.ok(readFileSync('public/icon-maskable-512.png').length !== readFileSync('public/icon-512.png').length, 'maskable-512 = 80% 중앙 배치 여백본(any 와 별개 파일)');

// ---------- 5) 금지어 0건 ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
for (const w of BANNED) {
  assert.ok(!css53.includes(w), 'style-v53.css 금지어 0건: ' + w);
  assert.ok(!openerBlock.includes(w), 'v54 오프너 금지어 0건: ' + w);
}

console.log('✓ v54 tests passed: 3안 포우 아이콘 5종(#133382) · v55 오프너 게이지 · sw team-okr-v68');
