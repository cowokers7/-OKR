// 100벌 트렌디 3D 스킨 카탈로그 · 에셋 · 해금/장착 · 금지어 · 2D 스티커 배지 0건 검증
// Run: node scripts/test-skins-catalog.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');

const outDir = mkdtempSync(join(tmpdir(), 'okr-skins-test-'));
const skinsOut = join(outDir, 'skins.mjs');
const diamondsOut = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/skins.ts'], bundle: true, format: 'esm', platform: 'node', outfile: skinsOut });
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: diamondsOut });
const S = await import(pathToFileURL(skinsOut).href);
const D = await import(pathToFileURL(diamondsOut).href);
rmSync(outDir, { recursive: true, force: true });

/** WebP(RIFF) 헤더에서 width/height/alpha 파싱 */
function parseWebp(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  let off = 12;
  let dims = null;
  let alphaChunk = false;
  let vp8xAlpha = false;
  while (off + 8 <= buf.length) {
    const fourcc = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const data = off + 8;
    if (data + size > buf.length) break;
    if (fourcc === 'VP8X') {
      vp8xAlpha = (buf[data] & 0x10) !== 0;
      dims = { width: 1 + buf.readUIntLE(data + 4, 3), height: 1 + buf.readUIntLE(data + 7, 3) };
    } else if (fourcc === 'VP8L') {
      const bits = buf.readUInt32LE(data + 1);
      dims = { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff), alpha: ((bits >>> 28) & 1) === 1 };
    } else if (fourcc === 'VP8 ') {
      dims = { width: buf.readUInt16LE(data + 6) & 0x3fff, height: buf.readUInt16LE(data + 8) & 0x3fff };
    } else if (fourcc === 'ALPH') {
      alphaChunk = true;
    }
    off = data + size + (size & 1);
  }
  assert.ok(dims, 'VP8 청크 없음');
  return { ...dims, hasAlpha: Boolean(dims.alpha || vp8xAlpha || alphaChunk) };
}

// 1) 종 10종 × 10벌 = 100개 · ID 고유 · 해금 레벨 = 캐릭터 unlockLevel
const SPECIES = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'cheetah', 'owl', 'eagle', 'tiger', 'lion'];
const EXPECT_UNLOCK = { shiba: 1, panda: 1, fox: 10, wolf: 20, bear: 30, cheetah: 45, owl: 60, eagle: 75, tiger: 88, lion: 100 };
assert.equal(S.SKIN_SPECIES.length, 10);
assert.deepEqual(S.SKIN_SPECIES.map((s) => s.id), SPECIES);
for (const sp of S.SKIN_SPECIES) assert.equal(sp.unlockLevel, EXPECT_UNLOCK[sp.id], sp.id + ' unlockLevel');
// v29: 10종 공식 이름
assert.deepEqual(S.SKIN_SPECIES.map((s) => s.name), ['마루', '포우', '루비', '카이', '브루', '젯', '노아', '아크', '타이', '레오'], 'v29 캐릭터 공식 이름');
assert.equal(S.SKIN_ITEM_MAP['skin_fox_01'].label, '루비 · 도쿄 유틸리티');
assert.equal(S.SKIN_ITEM_MAP['skin_lion_01'].label.startsWith('레오 · '), true);

assert.equal(S.SKINS.length, 100, '스킨 100벌');
assert.equal(new Set(S.SKINS.map((s) => s.id)).size, 100, 'ID 100개 고유');
const bySpecies = S.SKINS.reduce((m, s) => { m[s.species] = (m[s.species] || 0) + 1; return m; }, {});
assert.deepEqual(bySpecies, Object.fromEntries(SPECIES.map((id) => [id, 10])), '종당 정확히 10벌');
assert.equal(Object.keys(S.SKIN_ITEM_MAP).length, 100);

for (const s of S.SKINS) {
  assert.match(s.id, /^skin_(shiba|panda|fox|wolf|bear|cheetah|owl|eagle|tiger|lion)_(0[1-9]|10)$/, s.id);
  assert.equal(s.id, 'skin_' + s.species + '_' + String(s.number).padStart(2, '0'));
  assert.ok(s.name && s.name.length >= 2, s.id + ' 이름');
  assert.equal(s.label, s.speciesName + ' · ' + s.name);
  assert.ok(['COMMON', 'RARE', 'EPIC', 'LEGEND'].includes(s.rarity), s.id + ' rarity');
  assert.equal(s.image, '/skins/' + s.species + '/' + s.code + '.webp');
  assert.equal(s.thumb, '/skins/' + s.species + '/' + s.code + '_thumb.webp');
  assert.equal(s.unlockLevel, EXPECT_UNLOCK[s.species]);
  if (s.rarity === 'COMMON') assert.ok(s.price >= 400 && s.price <= 500, s.id + ' COMMON 가격');
  if (s.rarity === 'RARE') assert.ok(s.price >= 700 && s.price <= 900, s.id + ' RARE 가격');
  if (s.rarity === 'EPIC') assert.ok(s.price >= 1100 && s.price <= 1400, s.id + ' EPIC 가격');
  if (s.rarity === 'LEGEND') assert.ok(s.price >= 1800 && s.price <= 2200, s.id + ' LEGEND 가격');
}
// 등급 분포 — 4등급 모두 존재
const raritySet = new Set(S.SKINS.map((s) => s.rarity));
for (const r of ['COMMON', 'RARE', 'EPIC', 'LEGEND']) assert.ok(raritySet.has(r), r + ' 등급 존재');

// 대표 이름 (계획 목록과 일치)
assert.equal(S.SKIN_ITEM_MAP['skin_shiba_01'].name, '성수 스트릿');
assert.equal(S.SKIN_ITEM_MAP['skin_panda_03'].name, '캠퍼스 바시티');
assert.equal(S.SKIN_ITEM_MAP['skin_fox_02'].name, '블랙 롱 트렌치');
assert.equal(S.SKIN_ITEM_MAP['skin_lion_03'].name, '올블랙 모던 턱시도');
assert.equal(S.SKIN_ITEM_MAP['skin_owl_09'].name, '버건디 벨벳 스모킹');

// 2) 모든 파일 존재 + 규격 (정면 600×800 RGBA · 썸네일 360×480 RGBA)
let totalBytes = 0;
for (const s of S.SKINS) {
  for (const [rel, w, h] of [[s.image, 600, 800], [s.thumb, 360, 480]]) {
    const p = path.join(PUBLIC, rel.replace(/^\//, ''));
    assert.ok(fs.existsSync(p), '파일 없음: ' + rel);
    const buf = fs.readFileSync(p);
    totalBytes += buf.length;
    const d = parseWebp(buf);
    assert.equal(d.width, w, rel + ' width');
    assert.equal(d.height, h, rel + ' height');
    assert.equal(d.hasAlpha, true, rel + ' alpha');
  }
}
assert.ok(totalBytes > 5 * 1024 * 1024 && totalBytes < 9 * 1024 * 1024, '총 용량 6MB대: ' + totalBytes);

// 2-b) v28: 360° 24프레임 스프라이트 시트 — 10종 전체 100벌 hasSheet360=true
const SHEET360 = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah', 'lion'];
assert.deepEqual(S.SHEET360_SPECIES, SHEET360, '360° 시트 변환 완료 종 10종');
const sheetItems = S.SKINS.filter((s) => s.hasSheet360);
assert.equal(sheetItems.length, 100, '360° 시트 스킨 100벌');
assert.deepEqual([...new Set(sheetItems.map((s) => s.species))].sort(), [...SHEET360].sort(), '360° 시트 종 = shiba·panda·fox·wolf·bear·owl·eagle·tiger·cheetah·lion');
let sheetTotalBytes = 0;
for (const s of S.SKINS) {
  const wanted = SHEET360.includes(s.species);
  assert.equal(s.hasSheet360, wanted, s.id + ' hasSheet360');
  if (wanted) {
    assert.equal(s.sheetUrl, '/skins/' + s.species + '/' + s.code + '_sheet.webp', s.id + ' sheetUrl');
    assert.equal(S.skinSheetUrl(s), s.sheetUrl, s.id + ' skinSheetUrl(skin)');
    assert.equal(S.skinSheetUrl(s.id), s.sheetUrl, s.id + ' skinSheetUrl(id)');
    const p = path.join(PUBLIC, s.sheetUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(p), '360° 시트 파일 없음: ' + s.sheetUrl);
    const buf = fs.readFileSync(p);
    sheetTotalBytes += buf.length;
    const d = parseWebp(buf);
    assert.equal(d.width, 2880, s.sheetUrl + ' width');
    assert.equal(d.height, 3416, s.sheetUrl + ' height');
    assert.equal(d.hasAlpha, true, s.sheetUrl + ' alpha');
  }
}
assert.ok(sheetTotalBytes > 64 * 1024 * 1024 && sheetTotalBytes < 70 * 1024 * 1024, '360° 시트 100장 총 용량 ~65MB(v39 알파 복구 후): ' + sheetTotalBytes);
assert.equal(S.skinSheetUrl(null), null);
assert.equal(S.skinSheetUrl('skin_wolf_01'), '/skins/wolf/01_sheet.webp');
assert.equal(S.skinSheetUrl('skin_bear_10'), '/skins/bear/10_sheet.webp');
assert.equal(S.skinSheetUrl('skin_owl_01'), '/skins/owl/01_sheet.webp');
assert.equal(S.skinSheetUrl('skin_eagle_10'), '/skins/eagle/10_sheet.webp');
assert.equal(S.skinSheetUrl('skin_cheetah_01'), '/skins/cheetah/01_sheet.webp');
assert.equal(S.skinSheetUrl('skin_cheetah_10'), '/skins/cheetah/10_sheet.webp');
assert.equal(S.skinSheetUrl('skin_tiger_01'), '/skins/tiger/01_sheet.webp');
assert.equal(S.skinSheetUrl('skin_tiger_10'), '/skins/tiger/10_sheet.webp');
assert.equal(S.skinSheetUrl('skin_lion_01'), '/skins/lion/01_sheet.webp');
assert.equal(S.skinSheetUrl('skin_lion_10'), '/skins/lion/10_sheet.webp');
assert.equal(S.skinSheetUrl('skin_fox_10'), '/skins/fox/10_sheet.webp');

// 2-c) v32: sw.js — 캐시 v32 · 360° 시트는 사전 캐시(precache)에 절대 넣지 않음
const swTxt = fs.readFileSync(path.join(PUBLIC, 'sw.js'), 'utf8');
assert.ok(swTxt.includes("CACHE_NAME = 'team-okr-v77'"), 'sw.js CACHE_NAME team-okr-v77');
const coreLine = (swTxt.match(/const CORE_ASSETS = \[([^\]]*)\]/) || [])[1] || '';
assert.equal(coreLine.includes('_sheet'), false, 'sw.js CORE_ASSETS 에 _sheet 없음');
assert.equal(coreLine.includes('/skins/'), false, 'sw.js CORE_ASSETS 에 /skins/ 없음');
assert.equal(/addAll\([^)]*_sheet/.test(swTxt), false, 'install 단계에서 _sheet 사전 캐시 없음');
assert.ok(/cache\.put\(event\.request/.test(swTxt), '런타임 lazy 캐시(fetch → cache.put) 유지');

// 3) 다이아 스토어 연동 — 스킨 100 + 꾸미기 43 = 143 · 6탭(스킨·배경·날씨효과·탭이펙트·명패·말풍선) · v76
assert.equal(D.SKIN_STORE_ITEMS.length, 100);
assert.equal(D.ALL_STORE_ITEMS.length, 143);
assert.equal(D.STORE_ITEM_MAP['skin_panda_03'].slot, 'skin');
assert.equal(D.STORE_ITEM_MAP['skin_panda_03'].thumb, '/skins/panda/03_thumb.webp');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선']);

// 4) 해금 규칙 — 관리자 포함 모두 maxLevelEver >= unlockLevel (Lv.1: 마루·포우만 해금)
assert.equal(S.isSkinUnlocked('skin_shiba_01', 1), true);
assert.equal(S.isSkinUnlocked('skin_panda_10', 1), true);
assert.equal(S.isSkinUnlocked('skin_fox_01', 1), false);
assert.equal(S.isSkinUnlocked('skin_fox_01', 10), true);
assert.equal(S.isSkinUnlocked('skin_lion_01', 99), false);
assert.equal(S.isSkinUnlocked('skin_lion_01', 100), true);
assert.equal(S.isSpeciesUnlocked('panda', 1), true);
assert.equal(S.isSpeciesUnlocked('eagle', 74), false);
assert.equal(S.isSpeciesUnlocked('eagle', 75), true);

// 5) 스킨 구매·장착·해제 · 종별 코디 기억(equippedSkinsBySpecies)
let st = D.emptyDiamondStore();
// 잠긴 종(루비 Lv.10)은 Lv.1에서 구매 불가
let r = D.purchaseDiamondItem(st, 'u1', 'skin_fox_01', 100000, { maxLevelEver: 1 });
assert.equal(r.ok, false);
assert.match(r.message, /Lv\.10에서 루비 캐릭터가 열려요/);
// 해금된 포우 스킨 구매 → 보유 + 포우에 바로 장착
r = D.purchaseDiamondItem(st, 'u1', 'skin_panda_03', 100000, { maxLevelEver: 1 });
assert.equal(r.ok, true);
st = r.state;
assert.equal(D.isDiamondOwned(st, 'u1', 'skin_panda_03'), true);
assert.equal(D.equippedDiamondsOf(st, 'u1', 'panda').skin.id, 'skin_panda_03');
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').skin, null);
assert.equal(D.equippedSkinIdFor(st, 'u1', 'panda'), 'skin_panda_03');
assert.equal(D.diamondSpentOf(st, 'u1'), 750);
// 마루 스킨도 구매·장착 → 포우 코디는 그대로 기억
r = D.purchaseDiamondItem(st, 'u1', 'skin_shiba_02', 100000, { maxLevelEver: 1 });
assert.equal(r.ok, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1', 'panda').skin.id, 'skin_panda_03');
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').skin.id, 'skin_shiba_02');
assert.equal(st.users.u1.equippedSkinsBySpecies.panda, 'skin_panda_03');
assert.equal(st.users.u1.equippedSkinsBySpecies.shiba, 'skin_shiba_02');
// 포우 스킨 다른 벌로 교체(equip) → 포우만 교체, 마루 유지
r = D.purchaseDiamondItem(st, 'u1', 'skin_panda_05', 100000, { maxLevelEver: 1 });
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1', 'panda').skin.id, 'skin_panda_05');
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').skin.id, 'skin_shiba_02');
r = D.equipDiamondItem(st, 'u1', 'skin_panda_03');
assert.equal(r.ok, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1', 'panda').skin.id, 'skin_panda_03');
// 토글 해제 → 해당 동물만 기본(스킨 없음)으로, 다른 동물 스킨은 유지
r = D.toggleDiamondItem(st, 'u1', 'skin_panda_03');
assert.equal(r.ok, true);
assert.equal(r.reverted, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1', 'panda').skin, null);
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').skin.id, 'skin_shiba_02');
// 잠긴 스킨은 보유해도 Lv.1에서 장착(토글) 불가
const rich = D.purchaseDiamondItem(D.emptyDiamondStore(), 'u2', 'skin_fox_01', 100000, { maxLevelEver: 10 });
assert.equal(rich.ok, true);
assert.equal(D.toggleDiamondItem(rich.state, 'u2', 'skin_fox_01', { maxLevelEver: 1 }).ok, false);
assert.equal(D.equipDiamondItem(rich.state, 'u2', 'skin_fox_01', { maxLevelEver: 10 }).changed, false);
// 스킨 + 일반 슬롯(날씨효과·배경) 동시 장착 — 슬롯 독립
r = D.purchaseDiamondItem(st, 'u1', 'amb_soft_dust', 100000);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').ambient.id, 'amb_soft_dust');
assert.equal(D.equippedDiamondsOf(st, 'u1', 'shiba').skin.id, 'skin_shiba_02');
assert.equal(D.purchaseDiamondItem(st, 'u1', 'frame_gold', 100000).ok, false, 'v57: 프레임 구매 불가');
assert.equal(D.purchaseDiamondItem(st, 'u1', 'aura_gold', 100000).ok, false, 'v60: 오라 판매 종료');
// 정규화: 종별 기억과 equipped.skin 불일치 시 안전 정리 · 구 배지 값 무시
const dirty = {
  version: 1,
  users: {
    u3: {
      owned: ['skin_panda_03', 'skin_fox_01', ['badge', 'crown'].join('_'), 'bg_cyan'],
      equipped: { skin: 'skin_panda_03', badge: ['badge', 'crown'].join('_'), bg: 'bg_cyan' },
      equippedSkinsBySpecies: { panda: 'skin_panda_03', fox: 'skin_panda_03', bear: 'whatever' }, // fox 에 포우 스킨 → 버림
    },
  },
};
const clean = D.normalizeDiamondStore(dirty);
assert.equal(clean.users.u3.equipped.badge, undefined);
assert.equal(clean.users.u3.equipped.bg, undefined);
assert.deepEqual(clean.users.u3.equippedSkinsBySpecies, { panda: 'skin_panda_03' });
assert.equal(D.equippedDiamondsOf(clean, 'u3', 'fox').skin, null);
assert.equal(D.equippedDiamondsOf(clean, 'u3', 'panda').skin.id, 'skin_panda_03');
assert.equal(clean.users.u3.owned.some((id) => id.startsWith('badge_')), false);

// 6) 2D 겹침 스티커 배지 0건 — 소스·에셋·카탈로그
function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}
const legacyBadgeTokens = ['badge' + '_crown', 'badge' + '_wings', 'badge' + '_bolt', 'badge' + '_3d'];
const srcFiles = [...walk(path.join(ROOT, 'src')), path.join(ROOT, 'index.html'), path.join(ROOT, 'public', 'sw.js')];
for (const f of srcFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  for (const tok of legacyBadgeTokens) assert.equal(txt.includes(tok), false, '2D 배지 잔존: ' + f + ' · ' + tok);
}
const cosmeticDir = path.join(PUBLIC, 'cosmetics');
const cosmeticFiles = fs.existsSync(cosmeticDir) ? walk(cosmeticDir).map((p) => path.basename(p)) : [];
for (const name of cosmeticFiles) assert.equal(/^badge/.test(name), false, '배지 에셋 잔존: ' + name);
assert.equal(D.DIAMOND_ITEMS.some((it) => it.slot === 'badge'), false);
assert.equal(D.ALL_STORE_ITEMS.some((it) => it.slot === 'badge'), false);

// 7) 금지어 0건 (v16에서 새로 쓴 파일 포함 전 소스)
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of srcFiles) {
  if (f.endsWith('characterQuotes.ts')) continue; // 금지어 목록 상수 정의 파일
  const txt = fs.readFileSync(f, 'utf8');
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어: ' + w + ' in ' + f);
}

// 8) v40: 관리자(isAdmin) 테스트 전용 스토어 전체 해금 — 일반 팀원 잠금 규칙 불변
const storeSrc = fs.readFileSync(path.join(ROOT, 'src/components/DiamondStorePanel.jsx'), 'utf8');
assert.ok(storeSrc.includes('const effectiveUnlockLevel = isAdmin ? 100 : maxLevelEver;'), 'v40 관리자 effectiveUnlockLevel=100');
assert.ok(storeSrc.includes('isSpeciesUnlocked(sp.id, effectiveUnlockLevel)'), 'v40 동물 필터 칩 = effectiveUnlockLevel');
assert.ok(storeSrc.includes("isSpeciesUnlocked(item.species || '', effectiveUnlockLevel)"), 'v40 스킨 카드 잠금 = effectiveUnlockLevel');
assert.equal(storeSrc.includes('isSpeciesUnlocked(sp.id, maxLevelEver)'), false, '동물 칩에 일반 maxLevelEver 직접 사용 잔존 0');
assert.equal(storeSrc.includes("isSpeciesUnlocked(item.species || '', maxLevelEver)"), false, '스킨 카드에 일반 maxLevelEver 직접 사용 잔존 0');
const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.jsx'), 'utf8');
assert.ok(mainSrc.includes('const viewerUnlockLevel=admin?100:viewerMaxLevel;'), 'v40 main.jsx 관리자 100레벨 검증 통과');
assert.ok(mainSrc.split('{maxLevelEver:viewerUnlockLevel}').length - 1 >= 3, 'v40 구매·장착·토글 3곳 이상 모두 viewerUnlockLevel');
assert.ok(mainSrc.includes('purchaseDiamondItem(base,diamondDuidSafe(),itemId,myDiamondEarned,{maxLevelEver:viewerUnlockLevel})') && mainSrc.includes('equipDiamondItem(base,diamondDuidSafe(),itemId,{maxLevelEver:viewerUnlockLevel})') && mainSrc.includes('toggleDiamondItem(base,diamondDuidSafe(),itemId,{maxLevelEver:viewerUnlockLevel})'), 'v40 구매·장착·토글 원형 그대로');
assert.equal(mainSrc.includes('{maxLevelEver:viewerMaxLevel}'), false, 'v40 일반 maxLevelEver 직접 전달 잔존 0');
// 다이아 스토어 해금 검증: 관리자에게 넘기는 100레벨이면 10종 100별 전부 구매·장착 가능, 1레벨이면 기존처럼 잠금
{
  const adm = D.emptyDiamondStore();
  for (const sp of S.SKIN_SPECIES) {
    assert.equal(S.isSpeciesUnlocked(sp.id, 100), true, 'v40 관리자 해금 ' + sp.id);
    for (const sk of S.SKINS.filter((x) => x.species === sp.id)) {
      assert.equal(S.isSkinUnlocked(sk.id, 100), true, 'v40 관리자 스킨 해금 ' + sk.id);
    }
  }
  const buyLion = D.purchaseDiamondItem(adm, 'adm', 'skin_lion_01', 100000, { maxLevelEver: 100 });
  assert.equal(buyLion.ok, true, 'v40 관리자 100레벨 사자 스킨 구매');
  assert.equal(D.isDiamondOwned(buyLion.state, 'adm', 'skin_lion_01'), true);
  assert.equal(D.toggleDiamondItem(buyLion.state, 'adm', 'skin_lion_01', { maxLevelEver: 100 }).ok, true, 'v40 관리자 100레벨 스킨 토글');
  // 일반 팀원(Lv.1)은 기존과 동일하게 8종 80별 잠금
  const lockedSpecies = S.SKIN_SPECIES.filter((sp) => !S.isSpeciesUnlocked(sp.id, 1));
  assert.equal(lockedSpecies.length, 8, 'v40 일반 Lv.1 잠금 동물 8종 유지');
  const lockedSkins = S.SKINS.filter((sk) => !S.isSkinUnlocked(sk.id, 1));
  assert.equal(lockedSkins.length, 80, 'v40 일반 Lv.1 잠금 스킨 80벌 유지');
  const blocked = D.purchaseDiamondItem(adm, 'u1', 'skin_lion_01', 100000, { maxLevelEver: 1 });
  assert.equal(blocked.ok, false, 'v40 일반 Lv.1 사자 스킨 구매 차단 유지');
  assert.match(blocked.message, /Lv\.100에서 레오 캐릭터가 열려요/);
}

console.log('skins catalog tests passed: 100 skins · 200 webp · 100 sheet360 (10종) · sw v40 · unlock/equip · admin full unlock · 2D badge 0 · forbidden 0');
