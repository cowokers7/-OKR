// v56 — 오프너 긴 화면(20:9 · 19.5:9 · 21:9 · 22:9) 양옆 잘림 0 수정
//   루트(100vw×100dvh) = 시간대별 상·하단 그라데이션 + 은은한 블러 배경 풀블리드
//   앞면 아트 스테이지 = 9:16 contain 중앙 정렬(width:min(100vw,56.25dvh))
// Run: node scripts/test-v56-opener-fit.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const css = read('src/style-v55.css');
const sw = read('public/sw.js');
const pkg = JSON.parse(read('package.json'));

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
const VARIANTS = {
  morning: ['#b8d6e2', '#96c7df'],
  day: ['#1f57a3', '#0f4091'],
  evening: ['#363c63', '#3a2942'],
  night: ['#2a2940', '#111531'],
};

// ---------- 0) sw 캐시 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v68'") && !sw.includes('team-okr-v55'), 'sw.js CACHE_NAME = team-okr-v68');
for (const v of Object.keys(VARIANTS)) assert.ok(sw.includes("'/opener/" + v + ".webp'"), 'sw 프리캐시 오프너 유지: ' + v);

// ---------- 1) 루트: 시간대별 상·하단 그라데이션 + 블러 배경 풀블리드 ----------
const rootRule = (css.match(/\.app-opener\.v55-opener\{[^}]+\}/) || [''])[0];
assert.ok(rootRule.includes('position:fixed;inset:0;width:100vw') && rootRule.includes('height:100dvh'), '루트 100vw×100dvh 풀블리드');
assert.ok(rootRule.includes('background-image:linear-gradient(180deg,var(--v55-top) 0%,var(--v55-bottom) 100%)'), '루트 = 시간대 상·하단 그라데이션');
assert.ok(!rootRule.includes('background:#0b1738'), '루트 고정 검은남색 배경 제거(검은 띠 0)');
assert.ok(css.includes('--v55-band:max(0px,calc(50dvh - 88.8889vw))'), '아트 바깥 띠 높이(--v55-band) 계산 = (100dvh - 177.78vw)/2');
for (const [v, [top, bottom]] of Object.entries(VARIANTS)) {
  const rule = (css.match(new RegExp('\\.app-opener\\.v55-opener\\[data-opener-variant="' + v + '"\\]\\{[^}]+\\}')) || [''])[0];
  assert.ok(rule.includes("--v55-art:url('/opener/" + v + ".webp')"), v + ' 블러 배경 아트 변수');
  assert.ok(rule.includes('--v55-top:' + top) && rule.includes('--v55-bottom:' + bottom), v + ' 상·하단 그라데이션 색 ' + top + ' / ' + bottom);
}

// ---------- 2) 블러 배경 레이어 + 최외곽 상·하단 그라데이션 레이어 ----------
const before = (css.match(/\.app-opener\.v55-opener::before\{[^}]+\}/) || [''])[0];
assert.ok(before.includes("content:''") && before.includes('background-image:var(--v55-art)') && before.includes('background-size:100% 100%'), '::before = 아트와 같은 좌표의 그림 블러 배경');
assert.ok(before.includes('width:min(100vw,56.25dvh)') && before.includes('height:min(100dvh,calc(100vw * 1.777778))'), '::before = 스테이지와 같은 9:16 박스(블러가 상·하단 띠로 번짐)');
assert.ok(before.includes('filter:blur(26px)') && before.includes('z-index:0'), '::before = 은은한 블러 · 배경 레이어');
const after = (css.match(/\.app-opener\.v55-opener::after\{[^}]+\}/) || [''])[0];
assert.ok(after.includes('linear-gradient(180deg,var(--v55-top) 0%,var(--v55-top0) calc(var(--v55-band) + 1px))'), '::after 상단 최외곽 그라데이션(띠 높이까지만)');
assert.ok(after.includes('linear-gradient(0deg,var(--v55-bottom) 0%,var(--v55-bottom0) calc(var(--v55-band) + 1px))'), '::after 하단 최외곽 그라데이션');

// ---------- 3) 앞면 아트 스테이지: 9:16 contain 중앙 정렬 ----------
const stage = (css.match(/\.app-opener \.v55-stage\{[^}]+\}/) || [''])[0];
assert.ok(stage.includes('aspect-ratio:9 / 16'), '스테이지 aspect-ratio 9/16');
assert.ok(stage.includes('width:min(100vw,56.25dvh)') && stage.includes('width:min(100vw,56.25vh)'), '스테이지 width:min(100vw,56.25dvh) (+vh 폴백)');
assert.ok(stage.includes('height:min(100dvh,calc(100vw * 1.777778))') && stage.includes('height:min(100vh,calc(100vw * 1.777778))'), '스테이지 height:min(100dvh,177.78vw) (+vh 폴백)');
assert.ok(stage.includes('max-height:100dvh') && stage.includes('max-width:100vw'), '스테이지 최대 100dvh 제한');
assert.ok(stage.includes('left:50%;top:50%;transform:translate(-50%,-50%)') && stage.includes('z-index:1'), '스테이지 중앙 정렬 · 배경 위');
assert.ok(stage.includes('overflow:hidden'), '스테이지 넘침 숨김');
assert.ok(!css.includes('width:max(100vw,calc(100vh * .5625))') && !css.includes('height:max(100vh,calc(100vw * 1.777778))'), 'v55 cover 스테이지 제거(양옆 잘림 원인)');
const bg = (css.match(/\.app-opener \.v55-bg\{[^}]+\}/) || [''])[0];
assert.ok(bg.includes('object-fit:contain') && !bg.includes('object-fit:cover'), '.v55-bg object-fit:contain(잘림 0)');
assert.ok(bg.includes('width:100%;height:100%'), '.v55-bg = 스테이지 100%×100%');

// 게이지 · 멘트는 스테이지 기준 % 좌표 유지 → 이미지·게이지 정렬 오차 0
assert.ok(css.includes('.app-opener .v55-gauge{position:absolute;left:19.577%;top:83.036%;width:60.714%;height:2.381%'), '게이지 = 스테이지 기준 실측 % 유지');
assert.ok(css.includes('top:calc(85.417% + 9px)'), '멘트 = 게이지 바로 아래(스테이지 기준 %)');
assert.ok(css.includes('max-width:calc(100% - 16px)') && css.includes('max-width:calc(100% - 12px)'), '멘트 최대 폭 = 스테이지 폭 기준(양옆 잘림 0)');
assert.ok(css.includes('--v55-sh:min(100dvh,calc(100vw * 1.777778))'), '게이지 테두리 두께 기준 = 스테이지 높이');
assert.ok(!EMOJI_RE.test(css), '비ASCII 이모지 0건 유지');
assert.ok(bg.includes('mask-image:linear-gradient(180deg,rgba(0,0,0,0) 0%,#000 3.4%,#000 96.6%,rgba(0,0,0,0) 100%)'), '.v55-bg 상·하단 3.4% 페더 마스크(배경과 맞물리는 이음새)');

// ---------- 4) JSX ----------
assert.ok(main.includes('className="v55-stage v55-opener-stage"'), '스테이지 클래스 v55-opener-stage 병기');
assert.ok(main.includes('className="v55-bg"') && main.includes('OPENER_ASSET[openerVariant]'), '시간대 WebP 이미지 렌더 유지');
const openerStart = main.indexOf('if(showOpener)return');
const openerBlock = main.slice(openerStart, openerStart + 1100);
assert.equal((openerBlock.match(/v55-gauge-fill/g) || []).length, 1, '게이지 필 1개(이중 바 0) 유지');
assert.ok(openerBlock.includes('className="opener-greeting"'), '하단 시간대 멘트 유지');

// ---------- 5) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.equal(readdirSync('supabase/migrations').length, 37, '마이그레이션 37개(v68 전 보상 다이아 전환 + 월간 칭호 1/4 집계·baseline 정리)');
for (const w of BANNED) assert.ok(!css.includes(w), 'style-v55 금지어 0건: ' + w);
assert.ok(pkg.scripts.test.includes('scripts/test-v56-opener-fit.mjs'), 'package.json npm test 에 test-v56-opener-fit 포함');
assert.ok(main.indexOf("import './style-v55.css';") > main.indexOf("import './style-v53.css';"), 'style-v55 로드 순서 유지');

console.log('✓ v56 tests passed: 오프너 긴 화면(20:9·22:9) 양옆 잘림 0 — 9:16 contain 스테이지 · 시간대별 상·하단 그라데이션 + 블러 풀블리드 배경 · 게이지/멘트 정렬 유지 · sw team-okr-v68');
