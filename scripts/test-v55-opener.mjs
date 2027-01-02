// v55 — 4종 시간대별 브롤 에너지 오프너 + 실시간 골드 로딩 바 + 하단 시간대 멘트 + 안드로이드 상단/하단 바 최적화
// Run: node scripts/test-v55-opener.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const css55 = read('src/style-v55.css');
const css53 = read('src/style-v53.css');
const lib55 = read('src/lib/openerV55.ts');
const sw = read('public/sw.js');
const manifest = JSON.parse(read('public/manifest.webmanifest'));
const indexHtml = read('index.html');
const pkg = JSON.parse(read('package.json'));

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// ---------- 0) sw 캐시 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v68'") && !sw.includes('team-okr-v54'), 'sw.js CACHE_NAME = team-okr-v68');
for (const v of ['morning', 'day', 'evening', 'night']) {
  assert.ok(sw.includes("'/opener/" + v + ".webp'"), 'sw CORE_ASSETS 오프너 포함: ' + v);
}
assert.ok(sw.includes("'/icon-192.png?v=6'") && sw.includes("'/icon-512.png?v=6'") && sw.includes("'/apple-touch-icon.png?v=6'"), 'v54 포우 아이콘 프리캐시 유지');

// ---------- 1) 4종 WebP 경량 최적화 ----------
function webpInfo(path) {
  const b = readFileSync(path);
  assert.equal(b.subarray(0, 4).toString(), 'RIFF', path + ' RIFF');
  assert.equal(b.subarray(8, 12).toString(), 'WEBP', path + ' WEBP');
  const chunk = b.subarray(12, 16).toString();
  let w = 0, h = 0;
  if (chunk === 'VP8 ') {
    w = (b[26] | (b[27] << 8)) & 0x3fff;
    h = (b[28] | (b[29] << 8)) & 0x3fff;
  } else if (chunk === 'VP8X') {
    w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
    h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
  } else if (chunk === 'VP8L') {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    w = (bits & 0x3fff) + 1; h = ((bits >> 14) & 0x3fff) + 1;
  }
  return { w, h, bytes: b.length, chunk };
}
const hashes = new Set();
let totalBytes = 0;
for (const v of ['morning', 'day', 'evening', 'night']) {
  const f = 'public/opener/' + v + '.webp';
  assert.ok(existsSync(f), 'v55 오프너 WebP 존재: ' + f);
  const info = webpInfo(f);
  assert.equal(info.w, 810, f + ' 너비 810');
  assert.equal(info.h, 1440, f + ' 높이 1440(9:16 세로 모바일)');
  assert.ok(info.bytes >= 30000 && info.bytes <= 200000, f + ' 경량 용량(30~200KB): ' + info.bytes);
  totalBytes += info.bytes;
  hashes.add(sha(f));
}
assert.equal(hashes.size, 4, '4종 오프너 서로 다른 이미지');
assert.ok(totalBytes <= 600 * 1024, '4종 합계 600KB 이하(precache 부담 최소): ' + totalBytes);
for (const stale of ['public/opener/morning.png', 'public/opener/day.png', 'public/opener/evening.png', 'public/opener/night.png']) {
  assert.ok(!existsSync(stale), 'PNG 원본 중복 없음: ' + stale);
}

// ---------- 2) getOpenerVariant · 단계별 진행률 순수 함수 ----------
const outDir = mkdtempSync(join(tmpdir(), 'okr-v55-test-'));
await build({ entryPoints: ['src/lib/openerV55.ts'], bundle: true, format: 'esm', platform: 'node', outfile: join(outDir, 'opener.mjs') });
const O = await import(pathToFileURL(join(outDir, 'opener.mjs')).href);
rmSync(outDir, { recursive: true, force: true });

assert.deepEqual(O.OPENER_VARIANTS, ['morning', 'day', 'evening', 'night'], 'OPENER_VARIANTS 4종');
for (const [h, want] of [[0, 'night'], [5, 'night'], [6, 'morning'], [10, 'morning'], [11, 'day'], [16, 'day'], [17, 'evening'], [20, 'evening'], [21, 'night'], [23, 'night']]) {
  assert.equal(O.getOpenerVariant(new Date(Date.UTC(2027, 0, 1, (h + 15) % 24, 0, 0))), want, 'KST ' + h + '시 → ' + want);
}
assert.equal(O.getOpenerVariant(new Date('2027-01-01T00:00:00Z')), 'morning', 'UTC 00:00 = KST 09:00 → morning');
assert.equal(O.getOpenerVariant(new Date('2027-01-01T03:00:00Z')), 'day', 'UTC 03:00 = KST 12:00 → day');
assert.equal(O.getOpenerVariant(new Date('2027-01-01T09:00:00Z')), 'evening', 'UTC 09:00 = KST 18:00 → evening');
assert.equal(O.getOpenerVariant(new Date('2027-01-01T13:00:00Z')), 'night', 'UTC 13:00 = KST 22:00 → night');
for (const v of ['morning', 'day', 'evening', 'night']) {
  assert.equal(O.getOpenerVariant(new Date('2027-01-01T13:00:00Z'), '?x=1&opener=' + v), v, '?opener=' + v + ' 쿼리 우선');
  assert.equal(O.OPENER_ASSET[v], '/opener/' + v + '.webp', '에셋 경로 ' + v);
  assert.ok(/^#[0-9a-f]{6}$/i.test(O.OPENER_THEME_COLOR[v]), 'theme-color hex ' + v);
}
assert.equal(O.getOpenerVariant(new Date('2027-01-01T13:00:00Z'), '?opener=nope'), 'night', '잘못된 쿼리 값은 시간대로 폴백');
assert.equal(O.LOBBY_THEME_COLOR, '#133382', '오프너 종료 후 로비 테마색 #133382 복원');

// 진행률 목표: 이미지 → 인증 → 프로필 → 데이터 순 단조 증가
const pBoot = O.openerProgressTarget({ imgLoaded: false });
const pImg = O.openerProgressTarget({ imgLoaded: true, authChecked: false });
const pAuth = O.openerProgressTarget({ imgLoaded: true, authChecked: true, hasSession: true, hasProfile: false });
const pProf = O.openerProgressTarget({ imgLoaded: true, authChecked: true, hasSession: true, hasProfile: true, dataSettled: false });
const pDone = O.openerProgressTarget({ imgLoaded: true, authChecked: true, hasSession: true, hasProfile: true, dataSettled: true });
assert.ok(pBoot < pImg && pImg < pAuth && pAuth < pProf && pProf < pDone && pDone === 100, '준비 단계 단조 증가 → 100');
assert.equal(O.openerProgressTarget({ imgLoaded: true, authChecked: true, hasSession: false }), 100, '비로그인은 인증 확인 즉시 완료 목표');
let p = 0; let guard = 0;
while (p < 100 && guard < 500) { p = O.stepOpenerProgress(p, 100); guard += 1; }
assert.ok(p === 100 && guard < 200, 'stepOpenerProgress ease-out 수렴');
assert.equal(O.stepOpenerProgress(40, 30), 40, '목표보다 크면 역행하지 않음');

// ---------- 3) 오프너 JSX + 실시간 게이지 + 멘트 ----------
const openerStart = main.indexOf('if(showOpener)return');
assert.ok(openerStart > -1, '오프너 return 존재');
const openerBlock = main.slice(openerStart, openerStart + 1100);
assert.ok(openerBlock.includes("app-opener v55-opener") && openerBlock.includes('data-opener-variant={openerVariant}'), '오프너 루트에 variant 데이터 속성');
assert.ok(openerBlock.includes('OPENER_ASSET[openerVariant]') && openerBlock.includes('className="v55-bg"'), '시간대 WebP 이미지 렌더');
assert.ok(openerBlock.includes('className="v55-gauge"') && openerBlock.includes('className="v55-gauge-fill"') && openerBlock.includes('role="progressbar"'), '실시간 골드 게이지 1개(progressbar)');
assert.equal((openerBlock.match(/v55-gauge-fill/g) || []).length, 1, '게이지 필 1개(이중 바 0)');
assert.ok(openerBlock.includes('className="opener-greeting"') && openerBlock.includes("timeGreetingOf(new Date(),profile?.full_name||'')"), '로딩 바 아래 시간대별 한국어 인사(timeGreetingOf)');
assert.ok(openerBlock.includes('data-opener-greeting="1"'), 'greeting 식별자 유지');
assert.ok(!openerBlock.includes('<svg') && !openerBlock.includes('opener-brand'), 'v52 텍스트 워드마크/장식 제거(이미지에 이미 그려짐)');

assert.ok(main.includes("import './style-v55.css';"), 'style-v55.css import');
assert.ok(main.indexOf("import './style-v55.css';") > main.indexOf("import './style-v53.css';"), 'style-v55 가 v53 뒤');
assert.ok(main.includes('getOpenerVariant(new Date(),typeof window!==\'undefined\'?window.location.search:\'\')'), '접속 시각(KST) + ?opener 쿼리로 variant 선택');
assert.ok(main.includes('openerProgressTarget(openerFlagsRef.current)') && main.includes('stepOpenerProgress(p,target)'), '실제 초기화 단계 → 진행률 반영');
assert.ok(main.includes('setOpenerAuthChecked(true)') && main.includes('setOpenerImgLoaded(true)'), '이미지 로드·인증 확인 실측 신호');
assert.ok(main.includes('const MIN_MS=1650,MAX_MS=3000;'), '최소 표시 1.65초 · 최대 3초 상한');
assert.ok(main.includes('const ramp=Math.max(4,Math.min(100,103*(1-Math.pow(1-Math.min(1,elapsed/(MIN_MS*.9)),2))))'), '시간 기반 ease-out 램프(실제 준비가 빨라도 0→100 부드럽게)');
assert.ok(main.includes('setOpenerLeaving(true)') && main.includes("' is-leaving'"), '부드러운 페이드아웃 후 로비 진입');
assert.ok(!main.includes('window.setTimeout(()=>setShowOpener(false),1500)'), 'v54 고정 1.5초 타이머 제거');
assert.ok(main.includes("meta[name=\"theme-color\"]") && main.includes('openerThemeColorOf(openerVariant)') && main.includes('LOBBY_THEME_COLOR'), '오프너 시간대 theme-color 동적 적용·로비 #133382 복원');

// ---------- 4) CSS: 게이지 실측 정렬 · 골드 필 · 멘트 가독성 · 320px ----------
assert.ok(css55.includes('left:19.577%') && css55.includes('top:83.036%') && css55.includes('width:60.714%') && css55.includes('height:2.381%'), '게이지 = 이미지 정적 바 실측 영역(19.577%/83.036%/60.714%/2.381%) 정확히 덮음');
assert.ok(css55.includes('.app-opener .v55-gauge-fill{') && css55.includes('transition:width .5s cubic-bezier(.22,.9,.28,1)'), '골드 게이지 ease-out 필');
assert.ok(css55.includes('@keyframes v55Shimmer') && css55.includes('animation:v55Shimmer 1.15s'), 'shimmer 광택');
assert.ok(css55.includes('.app-opener .v55-gauge{') && css55.includes('background:var(--v55-track'), '트랙 배경 4종 변수(정적 바 완전히 덮음)');
for (const [v, c] of [['morning', '#a9cbd9'], ['day', '#233c67'], ['evening', '#5e2f38'], ['night', '#242238']]) {
  assert.ok(css55.includes('data-opener-variant="' + v + '"] .v55-gauge{--v55-track:' + c), '시간대 트랙색 ' + v + ' ' + c);
}
assert.ok(css55.includes('top:calc(85.417% + 9px)'), '인사멘트 = 로딩 바 바로 아래(85.417% = 83.036+2.381)');
assert.ok(css55.includes('data-opener-variant="morning"] .opener-greeting{color:#0f2a5e'), '아침 하늘빛 배경 → 딥 네이비 #0f2a5e');
assert.ok(css55.includes('.opener-greeting{') && css55.includes('color:#ffffff') && css55.includes('text-shadow:0 1px 3px rgba(2,8,23,.72)'), '낮/저녁/밤 → 선명한 흰색 + 소프트 섀도우');
assert.ok(css55.includes('@media(max-width:359px)') && css55.includes('font-size:12.5px'), '320px 멘트 축소 대응');
assert.ok(css55.includes('opacity:0;pointer-events:none') && css55.includes('transition:opacity .38s ease'), '오프너 페이드아웃');
assert.ok(css55.includes('width:min(100vw,56.25dvh)') && css55.includes('height:min(100dvh,calc(100vw * 1.777778))') && css55.includes('aspect-ratio:9 / 16'), 'v56: 9:16 contain 스테이지(긴 화면 양옆 잘림 0 · 390×844·320×568 겹침 0)');

// 하단 시스템 바 투명 오버레이(엣지-투-엔드)
assert.ok(css55.includes('html{height:100dvh;min-height:100dvh') && css55.includes('body,#root{height:100dvh;min-height:100dvh}'), '루트 100dvh 풀블리드');
assert.ok(css55.includes("body::before{content:'';position:fixed;inset:0;z-index:-1"), '배경 레이어 fixed inset:0 풀블리드');
assert.ok(css55.includes('.content.is-lobby,.content.page-weekly.is-lobby{position:fixed!important;inset:0!important;height:100dvh!important;padding-bottom:0!important}'), '로비 배경 풀블리드(하단 바가 밀어내지 않음)');
assert.ok(css55.includes('.char-bottombar.lobby-bottom{padding-bottom:0!important}'), '하단 도크 컨테이너 padding-bottom 제거(배경은 끝까지)');
assert.ok(css55.includes('.char-bottombar.lobby-bottom>*:last-child{margin-bottom:calc(8px + env(safe-area-inset-bottom,0px))}'), 'safe-area 여백은 안쪽 하단 버튼 내용에만');
assert.ok(css55.includes('height:100vh;height:100dvh'), '오프너 100dvh');
assert.ok(!EMOJI_RE.test(css55) && !EMOJI_RE.test(lib55), 'style-v55·openerV55 신규 UI 유니코드 이모지 0건');

// ---------- 5) 안드로이드 상단 바·하단 바 최적화 ----------
assert.equal(manifest.display, 'fullscreen', 'manifest display fullscreen');
assert.deepEqual(manifest.display_override, ['fullscreen', 'standalone'], 'manifest display_override [fullscreen, standalone]');
assert.equal(manifest.theme_color, '#133382', 'manifest theme_color 유지 #133382');
assert.equal(manifest.background_color, '#133382', 'manifest background_color 유지 #133382');
assert.equal((manifest.icons || []).length, 4, 'v54 포우 아이콘 4종 유지');
assert.ok(indexHtml.includes('maximum-scale=1.0') && indexHtml.includes('user-scalable=no') && indexHtml.includes('viewport-fit=cover'), 'viewport cover + 확대 잠금');
assert.ok(indexHtml.includes('name="theme-color" content="#133382"'), 'index theme-color 유지');
assert.ok(indexHtml.includes('name="mobile-web-app-capable" content="yes"') && indexHtml.includes('name="apple-mobile-web-app-capable" content="yes"'), 'mobile-web-app-capable');
assert.ok(indexHtml.includes('name="apple-mobile-web-app-status-bar-style" content="black-translucent"'), 'apple status bar black-translucent');

// ---------- 6) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.equal(readdirSync('supabase/migrations').length, 37, '마이그레이션 37개(v68 전 보상 다이아 전환 + 월간 칭호 1/4 집계·baseline 정리)');
assert.ok(main.includes('fetchPendingRewardInbox') && main.includes('migrateMyCosmetics') && main.includes('buildRewardCandidates'), 'v53 보상함·꾸미기 DB 이관 유지');
assert.ok(css53.includes('.v53-weekend-optin{') && read('src/components/DailyMissionTrack.jsx').includes('v53-weekend-optin'), 'v53 주말 [오늘 나가요] 유지');
assert.ok(main.includes('opener-brand') === false, 'v52 텍스트 워드마크 클래스 제거됨');
for (const w of BANNED) {
  assert.ok(!css55.includes(w), 'style-v55 금지어 0건: ' + w);
  assert.ok(!lib55.includes(w), 'openerV55 금지어 0건: ' + w);
  assert.ok(!openerBlock.includes(w), 'v55 오프너 블록 금지어 0건: ' + w);
}

// ---------- 7) npm test 포함 ----------
assert.ok(pkg.scripts.test.includes('scripts/test-v55-opener.mjs'), 'package.json npm test 에 test-v55-opener 포함');

console.log('✓ v55 tests passed: 4종 시간대 오프너 WebP(810×1440·' + Math.round(totalBytes / 1024) + 'KB) · 실시간 골드 게이지 · 하단 인사멘트 · 상단바/하단바 엣지-투-엣지 · sw team-okr-v68 · DB 0건');
