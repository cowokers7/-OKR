// v61 — 10종 기본 캐릭터 + 100벌 스킨 키·발바닥 기준선 전면 통일 자동 테스트
//  ① 실측 데이터(charScale.ts) 완전성: 기본 캐릭터 10종 × (sheet·front) + 스킨 100벌 × (sheet·front·thumb) = 320 fit
//  ② 골든 기준 = 타이(호랑이) 스킨 07 v60 실기기 캡처 → top 254/854(0.29742) · bottom 795/854(0.93091) · height 541/854(0.63349)
//  ③ 모든 fit 이 같은 기준선·키로 수렴 (검산 오차 ≤ 0.05px @427px box) · 타이07 은 항등변환(s=1, ty=0)
//  ④ 로비(CharacterTab/AvatarTurntable) · 미니 프로필(MemberProfileModal) · 스토어 카드(DiamondStorePanel) 적용 배선
//  ⑤ CSS .char-norm 이 숨쉬기(.avatar-turn)·탭 바운스(.avatar-bounce-layer)·360° 회전과 transform 충돌 0
//  ⑥ sw team-okr-v65 · 금지어 0 · 신규 UI 이모지 0
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const outDir = mkdtempSync(join(tmpdir(), 'okr-v61-test-'));
const outScale = join(outDir, 'charScale.mjs');
await build({ entryPoints: ['src/lib/charScale.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outScale });
const S = await import(pathToFileURL(outScale).href);
const outAv = join(outDir, 'avatars.mjs');
await build({ entryPoints: ['src/lib/avatars.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outAv });
const A = await import(pathToFileURL(outAv).href);
const outSk = join(outDir, 'skins.mjs');
await build({ entryPoints: ['src/lib/skins.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outSk });
const K = await import(pathToFileURL(outSk).href);
rmSync(outDir, { recursive: true, force: true });

// ---------- ① 데이터 완전성 ----------
const T = S.CHAR_SCALE_TARGET;
assert.equal(T.boxW, 240); assert.equal(T.boxH, 427);
assert.ok(Math.abs(T.top - 254 / 854) < 1e-6, 'golden top = 254/854');
assert.ok(Math.abs(T.bottom - 795 / 854) < 1e-6, 'golden bottom = 795/854');
assert.ok(Math.abs(T.height - 541 / 854) < 1e-6, 'golden height = 541/854');

const avatarIds = A.AVATARS.map((a) => a.id).sort();
assert.equal(avatarIds.length, 10, '기본 캐릭터 10종');
assert.deepEqual(Object.keys(S.AVATAR_FIT).sort(), avatarIds, 'AVATAR_FIT 키 = AVATARS 10종');
const skinIds = K.SKINS.map((s) => s.id).sort();
assert.equal(skinIds.length, 100, '스킨 100벌');
assert.deepEqual(Object.keys(S.SKIN_FIT).sort(), skinIds, 'SKIN_FIT 키 = SKINS 100벌');
for (const sp of K.SKIN_SPECIES) {
  assert.equal(K.SKINS.filter((s) => s.species === sp.id).length, 10, sp.id + ' 스킨 10벌');
}

// ---------- ②③ 골든 기준 수렴 검산 ----------
const TOL = 0.05 / T.boxH; // 0.05px @ 427px 박스
let checked = 0;
let maxErrPx = 0;
const checkFit = (label, f) => {
  for (const k of ['s', 'ty', 'top', 'bot']) assert.ok(Number.isFinite(f[k]), label + ' ' + k + ' 유한값');
  assert.ok(f.s > 0.65 && f.s < 1.2, label + ' s 범위 0.65~1.2: ' + f.s);
  assert.ok(Math.abs(f.ty) < 0.2, label + ' ty 범위 ±0.2: ' + f.ty);
  if (!label.endsWith('.front')) assert.ok(Math.abs(f.ty) < 0.05, label + ' sheet/thumb ty 범위 ±0.05: ' + f.ty);
  assert.ok(f.bot > f.top && f.bot > 0.8 && f.bot <= 1 && f.top >= 0 && f.top < f.bot, label + ' 원본 bbox 순서');
  const yTop = 1 + f.ty + f.s * (f.top - 1);
  const yBot = 1 + f.ty + f.s * (f.bot - 1);
  const errTop = Math.abs(yTop - T.top);
  const errBot = Math.abs(yBot - T.bottom);
  const errH = Math.abs((yBot - yTop) - T.height);
  maxErrPx = Math.max(maxErrPx, errTop * T.boxH, errBot * T.boxH, errH * T.boxH);
  assert.ok(errTop <= TOL, label + ' top 수렴: ' + (errTop * T.boxH).toFixed(4) + 'px');
  assert.ok(errBot <= TOL, label + ' bottom(발바닥) 수렴: ' + (errBot * T.boxH).toFixed(4) + 'px');
  assert.ok(errH <= TOL, label + ' height 수렴: ' + (errH * T.boxH).toFixed(4) + 'px');
  checked += 1;
};
for (const id of avatarIds) {
  checkFit('avatar.' + id + '.sheet', S.AVATAR_FIT[id].sheet);
  checkFit('avatar.' + id + '.front', S.AVATAR_FIT[id].front);
}
for (const id of skinIds) {
  checkFit('skin.' + id + '.sheet', S.SKIN_FIT[id].sheet);
  checkFit('skin.' + id + '.front', S.SKIN_FIT[id].front);
  checkFit('skin.' + id + '.thumb', S.SKIN_FIT[id].thumb);
}
assert.equal(checked, 320, '320 fit 전수 검산');
assert.ok(maxErrPx <= 0.05, '최대 수렴 오차 ≤ 0.05px: ' + maxErrPx.toFixed(5));

// 골든 타이(호랑이) 스킨 07 은 v60 그대로 = 항등변환
const golden = S.SKIN_FIT.skin_tiger_07.sheet;
assert.equal(golden.s, 1, '골든 skin_tiger_07.sheet.s = 1');
assert.equal(golden.ty, 0, '골든 skin_tiger_07.sheet.ty = 0');
// 서로 달랐던 대표 3종(타이 스킨 07 · 레오 스킨 02 · 브루노=곰 기본) 이 같은 키·발바닥으로 수렴
const g3 = [S.SKIN_FIT.skin_tiger_07.sheet, S.SKIN_FIT.skin_lion_02.sheet, S.AVATAR_FIT.bear.sheet];
for (const f of g3) {
  assert.ok(Math.abs((f.bot - f.top) * f.s - T.height) < 1e-4, '제보 3종 체감 키 = 타이 기준');
  assert.ok(Math.abs(1 + f.ty + f.s * (f.bot - 1) - T.bottom) < 1e-4, '제보 3종 발바닥선 = 타이 기준');
}
// 원본 시트가 유독 작게 들어 있던 치타 스킨은 확대(>1), 큰 사자 기본은 축소(<0.8)
assert.ok(S.SKIN_FIT.skin_cheetah_01.sheet.s > 1.03, '치타 스킨 시트 확대 보정: ' + S.SKIN_FIT.skin_cheetah_01.sheet.s);
assert.ok(S.AVATAR_FIT.lion.sheet.s < 0.8, '사자 기본 시트 축소 보정: ' + S.AVATAR_FIT.lion.sheet.s);
// 정면·시트가 서로 다른 구도여도 각 렌더 박스 기준으로 같은 키로 수렴 (타이 스킨 07 front ≠ sheet 보정 계수)
assert.notEqual(S.SKIN_FIT.skin_tiger_07.front.s, S.SKIN_FIT.skin_tiger_07.sheet.s, '스킨 정면(frontSrc)은 240/427 contain 레터박스 보정 포함');
assert.ok(S.SKIN_FIT.skin_tiger_07.front.s > 1.05, '타이 07 front 보정 계수 > 1.05: ' + S.SKIN_FIT.skin_tiger_07.front.s);

// 조회 helper
assert.equal(S.avatarFit('tiger').sheet.s, S.AVATAR_FIT.tiger.sheet.s);
assert.deepEqual(S.avatarFit('nope'), S.AVATAR_FIT.fox, '알 수 없는 avatarId → getAvatar 기본(fox)');
assert.equal(S.skinFit('skin_tiger_07').sheet.s, 1);
assert.equal(S.skinFit('nope'), null);
assert.equal(S.skinIdFromSheetUrl('/skins/tiger/07_sheet.webp'), 'skin_tiger_07');
assert.equal(S.skinIdFromSheetUrl('/skins/cheetah/10_sheet.webp?v=2'), 'skin_cheetah_10');
assert.equal(S.skinIdFromSheetUrl('/avatars/tiger/sheet_cut.webp'), '');
const fv = S.fitVars(S.SKIN_FIT.skin_tiger_07.sheet);
assert.deepEqual(fv, { '--cs-s': '1', '--cs-ty': '0' });
assert.deepEqual(S.fitVars(null), {});

// ---------- ④ 적용 배선 ----------
const turntable = read('src/components/AvatarTurntable.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const profile = read('src/components/MemberProfileModal.jsx');
const store = read('src/components/DiamondStorePanel.jsx');
const picker = read('src/components/AvatarPickerModal.jsx');
const css61 = read('src/style-v61.css');
const mainSrc = read('src/main.jsx');

assert.ok(turntable.includes("from '../lib/charScale'") && turntable.includes('avatarFit') && turntable.includes('skinFit') && turntable.includes('fitVars'), 'AvatarTurntable: charScale 연동');
assert.ok(turntable.includes("skinId = ''") && turntable.includes("skinId || skinIdFromSheetUrl(sheetSrc)"), 'AvatarTurntable: 스킨 id 로 스킨 fit 조회');
assert.ok(turntable.includes("avatar-turn-front char-norm") && turntable.includes('style={fitVars(frontFit)}'), 'AvatarTurntable: 정면 img char-norm + front fit');
assert.ok(turntable.includes('avatar-turn-sprite char-norm') && turntable.includes('...fitVars(sheetFit)'), 'AvatarTurntable: 360° sprite char-norm + sheet fit');
assert.ok(!/className=\{[^\n]*avatar-turn[^-\n][^\n]*char-norm/.test(turntable), 'avatar-turn 자체에는 char-norm 미적용(숨쉬기 animation transform 보존)');
assert.ok(!/avatar-bounce-layer[^\n]*char-norm/.test(turntable), 'avatar-bounce-layer 에는 char-norm 미적용(탭 바운스 보존)');

assert.ok(charTab.includes("skinFit, fitVars, CHAR_SCALE_TARGET } from '../lib/charScale'") || charTab.includes("import { skinFit, fitVars } from '../lib/charScale'"), 'CharacterTab: charScale import');
assert.ok(charTab.includes('skinId={skin.id}'), 'CharacterTab: 스킨 360° 턴테이블 skinId 전달');
assert.ok(charTab.includes('char-skin-img char-norm') && charTab.includes('fitVars(skinFit(skin.id)?.thumb)'), 'CharacterTab: 비-360 스킨 정면도 정규화');

assert.ok(profile.includes("import { avatarFit, skinFit, fitVars } from '../lib/charScale'"), 'MemberProfileModal: charScale import');
assert.ok(profile.includes('skinId={skin.id}'), 'MemberProfileModal: 스킨 360° 턴테이블 skinId 전달');
assert.ok(profile.includes('mpm-char mpm-skin char-norm') && profile.includes('mpm-char char-norm') && profile.includes('fitVars(avatarFit(avatar.id).front)'), 'MemberProfileModal: 기본·스킨 정면 모두 정규화');

assert.ok(store.includes("import { avatarFit, skinFit, fitVars } from '../lib/charScale'"), 'DiamondStorePanel: charScale import');
assert.ok(store.includes('skin-thumb-img char-norm') && store.includes('fitVars(skinFit(item.id)?.thumb)'), '스토어 스킨 카드 썸네일 정규화');
assert.ok(store.includes('dp-char is-on-art char-norm') && store.includes('dp-char dp-amb-char char-norm') && store.includes('fitVars(avatarFit(avatar.id).front)'), '스토어 배경·날씨효과 카드 캐릭터 정규화');
assert.ok(store.includes('beq-skin-img char-norm') && store.includes('style={fitVars(skinFit(confirmItem.id)?.thumb)}'), '구매 직후·확인 모달 스킨 썸네일 정규화');
assert.ok(picker.includes("import { avatarFit, fitVars } from '../lib/charScale'") && picker.includes('className="char-norm" style={fitVars(avatarFit(a.id).front)}'), 'AvatarPickerModal: 10종 썸네일 정규화');

// ---------- ⑤ CSS .char-norm · 기존 모션 충돌 0 ----------
assert.ok(exists('src/style-v61.css'), 'style-v61.css 존재');
assert.ok(css61.includes('.char-norm{') && css61.includes('transform-origin:50% 100%') && css61.includes('transform:translateY(calc(var(--cs-ty,0) * 100%)) scale(var(--cs-s,1))'), 'CSS: .char-norm 하단 중앙 origin 합성 transform');
assert.ok(css61.includes('.dp-char.char-norm{') && css61.includes('transform:translateX(-50%) translateY(calc(var(--cs-ty,0) * 100%)) scale(var(--cs-s,1))'), 'CSS: .dp-char 기존 translateX(-50%) 유지 + 정규화');
assert.ok(css61.includes('.dp.dp-ambient-preview .dp-amb-char.char-norm{') && css61.includes('.mpm-char-wrap .mpm-char.char-norm{object-fit:contain}'), 'CSS: 날씨 미리보기·미니 프로필 보정');
assert.ok(mainSrc.includes("import './style-v61.css';") && mainSrc.indexOf("style-v61.css") > mainSrc.indexOf("style-v60.css"), 'main.jsx: style-v61.css 마지막 import');
// 기존 숨쉬기·탭 바운스·360° 회전 규칙은 그대로 (style-v3.css)
const cssV3 = read('src/style-v3.css');
assert.ok(cssV3.includes('@keyframes charIdleBreath') && cssV3.includes('@keyframes charTapBounce') && cssV3.includes('.char-avatar-wrap .avatar-turn{transform-origin:50% 92.8%;animation:charIdleBreath'), '기존 숨쉬기·탭 바운스 유지');
assert.ok(/\.character-tab\.lobby \.char-avatar-wrap \.avatar-turn\{transform-origin:50% 92\.8%[^}]*\}/.test(cssV3), '.avatar-turn transform 은 숨쉬기 전담 그대로');
// char-norm 요소에는 keyframes/animation 없음 (자식 레이어 정적 변환만)
assert.ok(!/@keyframes[^{]*\{[^}]*char-norm/.test(css61) && !css61.includes('animation:'), 'style-v61.css: 애니메이션 0 (정적 정규화 변환만)');
// charScale.ts 는 React/DOM 의존 0 · CSS 변수만 반환
const scaleSrc = read('src/lib/charScale.ts');
assert.ok(!/import .*react|document\.|window\./.test(scaleSrc), 'charScale.ts: 순수 데이터 모듈');

// ---------- ⑥ SW · 금지어 · 이모지 ----------
const sw = read('public/sw.js');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v65'"), 'sw team-okr-v65');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}]/u;
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
for (const f of ['src/lib/charScale.ts', 'src/style-v61.css']) {
  assert.ok(!EMOJI.test(stripComments(read(f))), f + ': 코드·규칙에 이모지 0');
}
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of ['src/lib/charScale.ts', 'src/style-v61.css', 'scripts/test-v61-char-scale.mjs']) {
  const txt = f.endsWith('test-v61-char-scale.mjs') ? read(f).split('\n').filter((l) => !l.includes('FORBIDDEN')).join('\n') : read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}
// package.json test 체인에 등록
const pkg = JSON.parse(read('package.json'));
assert.ok(pkg.scripts.test.includes('test-v61-char-scale.mjs'), 'package.json test 에 v61 등록');

console.log(`✓ v61 char-scale tests passed: 10종 아바타 ×2 + 100벌 스킨 ×3 = ${checked} fit · 기준 top ${T.top.toFixed(5)} bottom ${T.bottom.toFixed(5)} height ${T.height.toFixed(5)} · 최대 오차 ${maxErrPx.toFixed(4)}px@427 · 타이07 항등 · 로비/프로필/스토어 적용 · sw team-okr-v65`);
