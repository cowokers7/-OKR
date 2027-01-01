// v59 3D 픽사급 동반자 유영 · 시네마틱 VFX 60종 · 구매 직후 "지금 바로 장착할까요?" 모달 — 회귀 테스트
//  ① 불변 조건 (점검 ON · sw team-okr-v59 · style-v59 · DB 무변경)
//  ② 3D 동반자 에셋 20종 (256×256 WebP · /companions/{id}.webp 1:1) · VFX 스프라이트 5종 (/vfx/*.webp)
//  ③ 카탈로그: companion image 경로 · AURA_FX 20종 · hue 유틸
//  ④ 2D SVG 클립아트 전면 폐기 (CompanionLayer · AuraLayer · TapFxOverlay)
//  ⑤ 궤도 유영 CSS (cpFly* · z-index 교차 · reduced-motion) · 시네마틱 VFX CSS (screen · /vfx)
//  ⑥ 구매 직후 장착 모달 (BuyEquipModal · DiamondStorePanel · main handleSkipEquip) · 구매/나중에/바로 장착 로직
//  ⑦ 금지어 · 신규 UI 유니코드 이모지 0건
// Run: node scripts/test-v59-cinematics.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const root = process.cwd();
const main = read('src/main.jsx');
const sw = read('public/sw.js');
const css59 = read('src/style-v59.css');
const artSrc = read('src/lib/cosmeticsArt.ts');
const compSrc = read('src/components/CompanionLayer.jsx');
const auraSrc = read('src/components/AuraLayer.jsx');
const tapSrc = read('src/components/TapFxOverlay.jsx');
const modalSrc = read('src/components/BuyEquipModal.jsx');
const storeSrc = read('src/components/DiamondStorePanel.jsx');
const pkg = JSON.parse(read('package.json'));

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- ① 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v59'"), 'sw.js team-okr-v59');
assert.ok(!sw.includes("team-okr-v58"), 'sw.js 구 캐시 이름 잔존 0');
assert.ok(main.includes("import './style-v59.css';") && existsSync('src/style-v59.css'), 'v59 CSS 로드');
assert.ok(pkg.scripts.test.includes('test-v59-cinematics.mjs'), 'npm test 에 v59 테스트 포함');
assert.ok(pkg.scripts.test.includes('test-v58-cosmetics.mjs'), 'npm test 에 v58 테스트 유지');
// 신규 WebP 는 install 사전 캐시(precache)에 넣지 않는다 (런타임 lazy 캐시)
assert.ok(!sw.includes("'/companions/") && !sw.includes("'/vfx/"), 'sw.js: companions·vfx 는 사전 캐시 제외');
// DB: v58 마이그레이션이 마지막이며 v59 DB 변경 0 (cosmetic_items 60종 ID 그대로)
const migrations = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
assert.ok(migrations.includes('202701010010_v58_cosmetics_60.sql'), 'v58 DB 마이그레이션 존재');
assert.ok(!migrations.some((f) => /v59/.test(f)), 'v59 DB 마이그레이션 없음(DB 쓰기 0)');

// ---------- ② 3D 동반자 에셋 20종 · VFX 스프라이트 5종 ----------
function webpSize(path) {
  const b = readFileSync(path);
  assert.equal(b.toString('ascii', 0, 4), 'RIFF', 'RIFF ' + path);
  assert.equal(b.toString('ascii', 8, 12), 'WEBP', 'WEBP ' + path);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), bytes: b.length };
  }
  if (chunk === 'VP8 ') {
    return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, bytes: b.length };
  }
  const m = b.slice(0, 200).toString('latin1').match(/VP8L/);
  assert.ok(m, 'webp 손상 ' + path);
  return { w: 0, h: 0, bytes: b.length };
}
const COMP_IDS = [
  'companion_star', 'companion_paper_plane', 'companion_cloud', 'companion_heart', 'companion_coffee_cup', 'companion_clover',
  'companion_moon_lantern', 'companion_blue_cube', 'companion_mini_balloon', 'companion_gem_shard', 'companion_butterfly', 'companion_note',
  'companion_holo_drone', 'companion_gold_compass', 'companion_ember_wisp', 'companion_aurora_orb', 'companion_crystal_feather',
  'companion_champion_crown', 'companion_galaxy_saturn', 'companion_sun_phoenix',
];
let compBytes = 0;
for (const id of COMP_IDS) {
  const p = join('public/companions', id + '.webp');
  assert.ok(existsSync(p), '3D 동반자 WebP 존재 ' + p);
  const sz = webpSize(p);
  assert.equal(sz.w, 256, id + ' 256px');
  assert.equal(sz.h, 256, id + ' 256px');
  assert.ok(sz.bytes >= 4000 && sz.bytes <= 60000, id + ' 용량 ' + sz.bytes);
  compBytes += sz.bytes;
}
assert.equal(readdirSync('public/companions').filter((f) => f.endsWith('.webp')).length, 20, 'companions WebP 정확히 20장');
assert.ok(compBytes <= 600 * 1024, '동반자 20장 합 ' + Math.round(compBytes / 1024) + 'KB ≤ 600KB');
const VFX = ['vfx_aura_ring', 'vfx_aura_pillar', 'vfx_spark_burst', 'vfx_star_bokeh', 'vfx_petal_ice'];
let vfxBytes = 0;
for (const v of VFX) {
  const p = join('public/vfx', v + '.webp');
  assert.ok(existsSync(p), 'VFX 스프라이트 존재 ' + p);
  const b = readFileSync(p);
  assert.ok(b.length > 8000 && b.length < 200000, v + ' 용량 ' + b.length);
  const chunk = b.toString('ascii', 12, 16);
  assert.ok(chunk === 'VP8X' || chunk === 'VP8 ' || chunk === 'VP8L', v + ' WebP 포맷');
  if (chunk === 'VP8X') assert.ok((b[20] & 0x10) !== 0, v + ' 알파 채널 포함(VP8X alpha flag)');
  vfxBytes += b.length;
}
assert.ok(vfxBytes <= 600 * 1024, 'VFX 5장 합 ' + Math.round(vfxBytes / 1024) + 'KB ≤ 600KB');
assert.ok(compBytes + vfxBytes <= 1100 * 1024, '신규 에셋 총량 ' + Math.round((compBytes + vfxBytes) / 1024) + 'KB');

// ---------- ③ 카탈로그 · 아트 데이터 ----------
const outDir = mkdtempSync(join(tmpdir(), 'okr-v59-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ diamonds: 'src/lib/diamonds.ts', art: 'src/lib/cosmeticsArt.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const D = await import(outs.diamonds);
const A = await import(outs.art);
rmSync(outDir, { recursive: true, force: true });

const compItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'companion');
assert.equal(compItems.length, 20, '동반자 20종');
assert.deepEqual(compItems.map((it) => it.id).sort(), [...COMP_IDS].sort(), '동반자 20종 ID 1:1');
for (const it of compItems) assert.equal(it.image, '/companions/' + it.id + '.webp', '3D 동반자 이미지 경로 ' + it.id);
const auraItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'aura');
const tapItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'tap_fx');
assert.equal(auraItems.length, 20, '오라 20종');
assert.equal(tapItems.length, 20, '탭이펙트 20종');
assert.equal(Object.keys(A.AURA_FX).length, 20, 'AURA_FX 20종');
for (const it of auraItems) {
  const fx = A.AURA_FX[it.art];
  assert.ok(fx, 'AURA_FX ' + it.art);
  assert.ok(['none', 'bokeh', 'burst', 'petal'].includes(fx.accent), 'AURA_FX accent ' + it.art);
  assert.ok(fx.spin >= 8 && fx.spin <= 40, 'AURA_FX spin ' + it.art);
}
assert.ok(auraItems.filter((it) => A.AURA_FX[it.art].accent !== 'none').length >= 15, '보조 텍스처를 쓰는 오라 15종 이상');
// hue 유틸 — 팔레트 색 → 텍스처 기본 색조 회전
assert.ok(Math.abs(A.rgbHue('255,0,0') - 0) < 1, 'rgbHue 빨강 0°');
assert.ok(Math.abs(A.rgbHue('0,255,0') - 120) < 1, 'rgbHue 초록 120°');
assert.ok(Math.abs(A.rgbHue('0,0,255') - 240) < 1, 'rgbHue 파랑 240°');
assert.ok(A.hexHue('#FFD700') >= 40 && A.hexHue('#FFD700') <= 55, 'hexHue 골드');
assert.equal(Math.abs(A.hueDelta(10, 190)), 180, 'hueDelta 경계 ±180');
assert.equal(A.hueDelta(350, 10), -20, 'hueDelta 최단 경로 -20');
for (const it of auraItems) {
  const h = A.rgbHue(A.AURA_ART[it.art].a1);
  assert.ok(h >= 0 && h < 360, '오라 팔레트 hue ' + it.art);
}

// ---------- ④ 2D SVG 클립아트 전면 폐기 ----------
for (const [name, src] of [['CompanionLayer', compSrc], ['AuraLayer', auraSrc], ['TapFxOverlay', tapSrc]]) {
  assert.ok(!src.includes('<svg') && !src.includes('viewBox'), name + ': 2D SVG 클립아트 0');
}
assert.ok(!compSrc.includes('MOTIFS') && !compSrc.includes('cp-sats') && !compSrc.includes('cp-art'), 'CompanionLayer: 구 SVG 모티프·위성 잔존 0');
assert.ok(compSrc.includes("<img className=\"cp-img\"") && compSrc.includes('/companions/') && compSrc.includes('decoding="async"'), 'CompanionLayer: 3D 누끼 <img> 렌더');
assert.ok(compSrc.includes('cp-halo') && compSrc.includes('cp-trail') && compSrc.includes('cp-spark'), 'CompanionLayer: LEGEND 헤일로·트레일·스파크 / EPIC 트레일');
assert.ok(compSrc.includes("variant = 'lobby'") && compSrc.includes("variant-' + variant") && compSrc.includes('is-preview'), 'CompanionLayer: lobby·profile·preview 변형');
assert.ok(auraSrc.includes('AURA_FX') && auraSrc.includes('rgbHue') && auraSrc.includes('hueDelta'), 'AuraLayer: 오라 색상환 hue 회전 사용');
assert.ok(auraSrc.includes('av-ring') && auraSrc.includes('av-pillar') && auraSrc.includes('av-bokeh') && auraSrc.includes('av-burst') && auraSrc.includes('av-accent'), 'AuraLayer: VFX 레이어 5종');
assert.ok(tapSrc.includes('tfx-flare') && tapSrc.includes('tfx-ring') && tapSrc.includes('tfx-bokeh') && tapSrc.includes('tfx-petal') && tapSrc.includes('tfx-rays') && tapSrc.includes('tfx-embers'), 'TapFxOverlay: 시네마틱 VFX 레이어');
assert.ok(!tapSrc.includes('Glyph') && !tapSrc.includes('clip-path') && !tapSrc.includes('tf-glyph') && !tapSrc.includes('tf-orbit'), 'TapFxOverlay: 구 SVG 문양·궤도 잔존 0');
assert.ok(tapSrc.includes('x={burst.x} y={burst.y}') || (tapSrc.includes('x = 0, y = 0') && tapSrc.includes("left: x + 'px'")), 'TapFxOverlay: 실제 탭 좌표 위치');
assert.ok(tapSrc.includes("rar === 'LEGEND'") && tapSrc.includes('tfx-rays'), 'TapFxOverlay: LEGEND 광선');
assert.ok(tapSrc.includes('setTimeout') && tapSrc.includes('1080'), 'TapFxOverlay: 약 1초 뒤 자동 소멸');

// ---------- ⑤ 궤도 유영 · 시네마틱 VFX CSS ----------
assert.ok(css59.includes('@keyframes cpFlyCommon{') && css59.includes('@keyframes cpFlyRare{') && css59.includes('@keyframes cpFlyEpic{') && css59.includes('@keyframes cpFlyLegend{'), 'CSS: 등급별 궤도 키프레임 4종');
for (const k of ['cpFlyCommon', 'cpFlyRare', 'cpFlyEpic', 'cpFlyLegend']) {
  const seg = css59.slice(css59.indexOf('@keyframes ' + k + '{'));
  const body = seg.slice(0, seg.indexOf('\n}'));
  assert.ok(body.includes('z-index:var(--cp-z1)') && body.includes('z-index:var(--cp-z2)'), k + ': z-index 앞뒤 교차');
  assert.ok(body.includes('rotate(') && body.includes('scale('), k + ': 틸트·숨쉬기 스케일');
  assert.ok(body.includes('var(--rx)') && body.includes('var(--ry)'), k + ': --rx/--ry 궤도 반경');
}
assert.ok(!css59.includes('left:3.5%') && !css59.includes('bottom:6%'), 'CSS: v58 고정 좌표(left 3.5%·bottom 6%) 폐기');
assert.ok(css59.includes('.companion-layer.companion-v59{') && css59.includes('left:50%;top:50%'), 'CSS: 동반자 궤도 중심 앵커');
assert.ok(css59.includes('.companion-v59.tier-legend') && css59.includes('cpHaloSpin') && css59.includes('cpSparkTwinkle'), 'CSS: LEGEND 회전 골드 헤일로 + 스파크 트윙클');
assert.ok(css59.includes('--k:.55') && css59.includes('--k:.1'), 'CSS: 프로필·스토어 프리뷰 궤도 축소');
assert.ok(css59.includes("url('/vfx/vfx_aura_ring.webp')") && css59.includes("url('/vfx/vfx_aura_pillar.webp')") && css59.includes("url('/vfx/vfx_spark_burst.webp')") && css59.includes("url('/vfx/vfx_star_bokeh.webp')") && css59.includes("url('/vfx/vfx_petal_ice.webp')"), 'CSS: VFX 스프라이트 5종 사용');
assert.ok(css59.includes('mix-blend-mode:screen'), 'CSS: 가산 합성(screen)');
assert.ok(css59.includes('@keyframes avRingSpin') && css59.includes('@keyframes avRingSpinRev') && css59.includes('@keyframes tfxFlare') && css59.includes('@keyframes tfxRing') && css59.includes('@keyframes tfxBokeh'), 'CSS: 오라·탭이펙트 회전/폭발 키프레임');
assert.ok(css59.includes('.aura-v59 .av-ring') && css59.includes('hue-rotate(var(--ah-ring))'), 'CSS: 오라 마법진 색조 회전');
assert.ok(css59.includes('.beq-bg') && css59.includes('.beq-modal') && css59.includes('.beq-btn.primary'), 'CSS: 구매 직후 모달 스타일');
assert.ok(/@media \(prefers-reduced-motion: reduce\)\{[^}]*\.companion-layer\.companion-v59\{/.test(css59.replace(/\n/g, '')), 'CSS: prefers-reduced-motion 동반자 정지');
assert.ok(css59.includes('animation:none!important') && css59.includes('.companion-v59 .cp-halo'), 'CSS: reduced-motion 시 헤일로·오라·탭이펙트 정지');
// companion CSS 는 v58 규칙(같은 선택자)보다 높은/같은 특이도로 덮는다
assert.ok(css59.includes('.dp .companion-layer.companion-v59.is-preview') && css59.includes('.character-tab.lobby .aura-v59.char-aura'), 'CSS: v58 규칙 덮어쓰기 선택자');

// ---------- ⑥ 구매 직후 "지금 바로 장착할까요?" 모달 ----------
assert.ok(modalSrc.includes('createPortal') && modalSrc.includes('role="dialog"') && modalSrc.includes('aria-modal="true"'), 'BuyEquipModal: 접근성 있는 다이얼로그');
assert.ok(modalSrc.includes('지금 바로 장착할까요?') && modalSrc.includes('구매 완료!'), 'BuyEquipModal: 문구');
assert.ok(modalSrc.includes("data-buy-equip-action=\"later\"") && modalSrc.includes('나중에') && modalSrc.includes("data-buy-equip-action=\"equip\"") && modalSrc.includes('바로 장착'), 'BuyEquipModal: [나중에] / [바로 장착]');
assert.ok(modalSrc.includes("e.key === 'Escape'") && modalSrc.includes('onClick={onLater}'), 'BuyEquipModal: ESC·배경 클릭 = 나중에');
assert.ok(!/window\.confirm\s*\(/.test(modalSrc) && !/window\.confirm\s*\(/.test(storeSrc), '모달·스토어: window.confirm 호출 미사용');
assert.ok(storeSrc.includes("import BuyEquipModal from './BuyEquipModal';") && storeSrc.includes('<BuyEquipModal'), 'DiamondStorePanel: BuyEquipModal 사용');
assert.ok(!storeSrc.includes('RewardRevealModal'), 'DiamondStorePanel: 구 구매 풀스크린 연출 제거');
assert.ok(storeSrc.includes('setBuyEquip({ itemId, prevId: prevId || \'\' })'), 'DiamondStorePanel: 구매 직후 장착 모달 상태 저장');
assert.ok(storeSrc.includes('await Promise.resolve(onBuy(itemId))'), 'DiamondStorePanel: 비동기 구매(RPC) 완료 후 모달');
assert.ok(storeSrc.includes('handleBuyEquipLater') && storeSrc.includes('onSkipEquip(be.itemId, be.prevId || \'\')'), 'DiamondStorePanel: 나중에 → onSkipEquip(itemId, prevId)');
assert.ok(storeSrc.includes('handleBuyEquipNow') && storeSrc.includes('onEquip(be.itemId)'), 'DiamondStorePanel: 바로 장착 → 기존 onEquip 핸들러 즉시 호출');
assert.ok(storeSrc.includes('equippedSkinIdFor(state, uid, buyItem.species)') && storeSrc.includes('equipped[buyItem.slot]'), 'DiamondStorePanel: 구매 전 장착 아이템 기억(스킨 포함)');
for (const slot of ['skin', 'bg', 'aura', 'companion', 'tap_fx']) {
  assert.ok(D.DIAMOND_STORE_TABS.some((t) => t.slot === slot), '스토어 탭 존재: ' + slot);
}
// main.jsx: 나중에 되돌리기 핸들러 + 바로 장착 기존 핸들러
assert.ok(main.includes('async function handleSkipEquip(itemId,prevId){'), 'main: handleSkipEquip 정의');
assert.ok(main.includes('onSkipEquip={handleSkipEquip}') && main.includes('onEquip={handleStoreEquip}'), 'main: onSkipEquip·onEquip 연결');
assert.ok(main.includes('equipCosmeticItemDb(db,prev.id,false):await equipCosmeticItemDb(db,itemId,true)'), 'main: 나중에 → 이전 아이템 복귀 또는 방금 산 아이템 토글 해제 RPC');
assert.ok(main.includes('const restorePrev=!!(prev&&prev.price>0&&prev.id!==itemId);'), 'main: 이전 유료 아이템 복귀 조건');
assert.ok(!main.includes('차감 · 캐릭터에 바로 장착했어요'), 'main: 구매 토스트의 "바로 장착했어요" 문구 제거(모달로 안내)');

// 구매 → 나중에(되돌리기) / 바로 장착 로직 시뮬레이션
{
  let st = D.emptyDiamondStore();
  // 이전에 태양 불사조(2500)를 끼고 있던 상태
  let r = D.purchaseDiamondItem(st, 'u1', 'companion_sun_phoenix', 5000);
  assert.equal(r.ok, true); st = r.state;
  assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_sun_phoenix');
  const prevId = 'companion_sun_phoenix';
  // 하트(200) 구매 → 서버/로컬은 우선 장착 상태로 돌아온다
  r = D.purchaseDiamondItem(st, 'u1', 'companion_heart', 5000);
  assert.equal(r.ok, true); st = r.state;
  assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_heart');
  // [나중에] — 이전 유료 아이템이 있으면 그 아이템으로 복귀 (하트는 보유 유지)
  const prev = D.STORE_ITEM_MAP[prevId];
  assert.ok(prev && prev.price > 0, '이전 아이템 유료');
  r = D.equipDiamondItem(st, 'u1', prev.id);
  assert.equal(r.ok, true); st = r.state;
  assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_sun_phoenix', '[나중에] 이전 동반자 복귀');
  assert.equal(st.users.u1.owned.includes('companion_heart'), true, '[나중에] 하트는 보유');
  // 이전 장착이 기본값이던 슬롯: 방금 산 아이템을 toggle 해제
  let st2 = D.emptyDiamondStore();
  r = D.purchaseDiamondItem(st2, 'u1', 'companion_star', 1000);
  st2 = r.state;
  assert.equal(D.equippedDiamondsOf(st2, 'u1').companion.id, 'companion_star');
  r = D.toggleDiamondItem(st2, 'u1', 'companion_star');
  assert.equal(r.ok, true); assert.equal(r.reverted, true); st2 = r.state;
  assert.equal(D.equippedDiamondsOf(st2, 'u1').companion, null, '기본이던 슬롯은 해제(null)');
  assert.equal(st2.users.u1.owned.includes('companion_star'), true, '별은 보유 유지');
  // [바로 장착] — 이미 구매로 장착된 상태에서 equip 핸들러(멱등) 호출
  const r2 = D.equipDiamondItem(st, 'u1', 'companion_heart');
  assert.equal(r2.ok, true); assert.equal(r2.equipped, true);
  assert.equal(D.equippedDiamondsOf(r2.state, 'u1').companion.id, 'companion_heart');
}

// ---------- ⑦ 금지어 · 신규 UI 유니코드 이모지 0건 ----------
for (const [name, src] of [['style-v59', css59], ['cosmeticsArt', artSrc], ['CompanionLayer', compSrc], ['AuraLayer', auraSrc],
  ['TapFxOverlay', tapSrc], ['BuyEquipModal', modalSrc]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}

console.log('✓ v59 cinematics tests passed: 3D 동반자 20종(256px ' + Math.round(compBytes / 1024) + 'KB) · VFX 5종(' + Math.round(vfxBytes / 1024)
  + 'KB) · 궤도 유영(z-index·틸트·reduced-motion) · 시네마틱 오라/탭이펙트 · 구매 직후 장착 모달 · DB 0 · sw team-okr-v59');
