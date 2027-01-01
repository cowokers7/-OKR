// v58 다이아 스토어 코스메틱 60종 회귀 테스트
//  ① 카탈로그 60종 — 탭 이펙트 20 · 미니 동반자 20 · 발밑 오라 20 (각 COMMON 6 · RARE 6 · EPIC 5 · LEGEND 3)
//  ② 가격 구간 · 등급 차이 · 기존 오라/파티클 ID 보존
//  ③ JS 카탈로그 ↔ SQL 마이그레이션 1:1 일치 · RPC 새 슬롯 지원
//  ④ 신규 슬롯(tap_fx · companion) 구매 → 장착 → 해제 흐름
//  ⑤ UI 와이어링 · CSS · 금지어/유니코드 이모지 0건 · sw team-okr-v59
// Run: node scripts/test-v58-cosmetics.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const sw = read('public/sw.js');
const css58 = read('src/style-v58.css');
const artSrc = read('src/lib/cosmeticsArt.ts');
const tapSrc = read('src/components/TapFxOverlay.jsx');
const compSrc = read('src/components/CompanionLayer.jsx');
const auraSrc = read('src/components/AuraLayer.jsx');
const storeSrc = read('src/components/DiamondStorePanel.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const profileModal = read('src/components/MemberProfileModal.jsx');
const sql = read('supabase/migrations/202701010010_v58_cosmetics_60.sql');
const pkg = JSON.parse(read('package.json'));

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v59'"), 'sw.js team-okr-v59');
assert.ok(main.includes("import './style-v58.css';") && existsSync('src/style-v58.css'), 'v58 CSS 로드');
assert.ok(existsSync('supabase/migrations/202701010010_v58_cosmetics_60.sql'), 'v58 DB 마이그레이션 존재');
assert.ok(pkg.scripts.test.includes('test-v58-cosmetics.mjs'), 'npm test 에 v58 테스트 포함');
assert.ok(pkg.scripts.test.includes('test-v57-retention.mjs'), 'npm test 에 v57 테스트 유지');

// ---------- 1) 금지어 · 신규 UI 유니코드 이모지 0건 ----------
for (const [name, src] of [['style-v58', css58], ['cosmeticsArt', artSrc], ['TapFxOverlay', tapSrc], ['CompanionLayer', compSrc], ['AuraLayer', auraSrc], ['sql', sql]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}

// ---------- 2) 카탈로그 · 아트 ----------
const outDir = mkdtempSync(join(tmpdir(), 'okr-v58-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ diamonds: 'src/lib/diamonds.ts', art: 'src/lib/cosmeticsArt.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const D = await import(outs.diamonds);
const A = await import(outs.art);
rmSync(outDir, { recursive: true, force: true });

const CATS = ['aura', 'companion', 'tap_fx'];
const bySlot = {};
for (const it of D.DIAMOND_ITEMS) bySlot[it.slot] = (bySlot[it.slot] || 0) + 1;
assert.deepEqual(bySlot, { bg: 10, aura: 20, companion: 20, tap_fx: 20 }, '꾸미기 70종 · 세 카테고리 각 20종');
assert.equal(D.DIAMOND_ITEMS.length, 70);
assert.equal(D.ALL_STORE_ITEMS.length, 170, '스토어 전체 170종 (스킨 100 + 꾸미기 70)');
assert.equal(new Set(D.DIAMOND_ITEMS.map((it) => it.id)).size, 70, 'id 중복 0');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.slot), ['skin', 'bg', 'aura', 'companion', 'tap_fx'], '스토어 5탭 순서');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '오라', '동반자', '탭이펙트']);
assert.deepEqual([...D.DIAMOND_SLOT_ORDER].sort(), ['aura', 'bg', 'companion', 'tap_fx']);
assert.equal(D.DIAMOND_SLOT_ORDER.includes('particle'), false, '파티클 슬롯 제거');
assert.equal(D.DIAMOND_SLOT_ORDER.includes('frame'), false, '프레임 슬롯 제거');
assert.equal(D.DIAMOND_DEFAULTS.tap_fx, '');
assert.equal(D.DIAMOND_DEFAULTS.companion, '');
assert.equal(D.DIAMOND_DEFAULTS.aura, 'aura_default');
assert.equal(D.DIAMOND_DEFAULTS.bg, 'bg_navy');

const priceRange = D.RARITY_PRICE_RANGE;
assert.deepEqual(priceRange.COMMON, [150, 250]);
assert.deepEqual(priceRange.RARE, [400, 600]);
assert.deepEqual(priceRange.EPIC, [900, 1300]);
assert.deepEqual(priceRange.LEGEND, [1800, 2500]);

const DEFAULTS_FREE = new Set(['aura_default', 'bg_navy']);
const LEGACY_PRICE = { aura_emerald: 800 };

for (const cat of CATS) {
  const list = D.DIAMOND_ITEMS.filter((it) => it.slot === cat);
  assert.equal(list.length, 20, cat + ' 20종');
  const cnt = {};
  for (const it of list) cnt[it.rarity] = (cnt[it.rarity] || 0) + 1;
  assert.deepEqual(cnt, { COMMON: 6, RARE: 6, EPIC: 5, LEGEND: 3 }, cat + ' 등급 비율 C6·R6·E5·L3');
  const arts = new Set(list.map((it) => it.art));
  assert.equal(arts.size, 20, cat + ' 아트 키 20종 모두 다름');
  for (const it of list) {
    assert.ok(it.art && it.name && it.desc, cat + ' 필수 필드 ' + it.id);
    assert.ok(!BANNED.some((w) => it.name.includes(w) || it.desc.includes(w)), cat + ' 금지어 0 ' + it.id);
    assert.ok(!EMOJI_RE.test(it.name + it.desc), cat + ' 이모지 0 ' + it.id);
    if (DEFAULTS_FREE.has(it.id)) { assert.equal(it.price, 0, it.id + ' 무료 기본'); continue; }
    if (LEGACY_PRICE[it.id] != null) { assert.equal(it.price, LEGACY_PRICE[it.id], it.id + ' 기존 가격 보존'); continue; }
    const [lo, hi] = priceRange[it.rarity];
    assert.ok(it.price >= lo && it.price <= hi, `${it.id} 가격 ${it.price} ∈ ${lo}~${hi}`);
  }
}
// 기존 오라 ID 보존 (기존 구매자 영향 0)
assert.equal(D.DIAMOND_ITEM_MAP.aura_default.price, 0);
assert.equal(D.DIAMOND_ITEM_MAP.aura_default.rarity, 'COMMON');
assert.equal(D.DIAMOND_ITEM_MAP.aura_gold.price, 500);
assert.equal(D.DIAMOND_ITEM_MAP.aura_gold.rarity, 'RARE');
assert.equal(D.DIAMOND_ITEM_MAP.aura_emerald.price, 800);
assert.equal(D.DIAMOND_ITEM_MAP.aura_emerald.rarity, 'EPIC');
// 기존 파티클 골드·엠버 → 오라 편입 (같은 ID · 같은 가격 · 같은 등급)
assert.equal(D.DIAMOND_ITEM_MAP.particle_gold.slot, 'aura');
assert.equal(D.DIAMOND_ITEM_MAP.particle_gold.price, 450);
assert.equal(D.DIAMOND_ITEM_MAP.particle_gold.rarity, 'RARE');
assert.equal(D.DIAMOND_ITEM_MAP.particle_ember.slot, 'aura');
assert.equal(D.DIAMOND_ITEM_MAP.particle_ember.price, 900);
assert.equal(D.DIAMOND_ITEM_MAP.particle_ember.rarity, 'EPIC');
assert.equal(D.DIAMOND_ITEM_MAP.particle_none, undefined, 'particle_none 카탈로그 제외');

// 아트 팔레트 · 탭이펙트 정의가 카탈로그 60종을 빠짐없이 덮는다
const auraItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'aura');
const tapItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'tap_fx');
const compItems = D.DIAMOND_ITEMS.filter((it) => it.slot === 'companion');
for (const it of auraItems) assert.ok(A.AURA_ART[it.art], 'AURA_ART ' + it.art);
for (const it of tapItems) {
  const t = A.TAPFX_ART[it.art];
  assert.ok(t, 'TAPFX_ART ' + it.art);
  assert.ok(/^#[0-9A-Fa-f]{6}$/.test(t.c1) && /^#[0-9A-Fa-f]{6}$/.test(t.c2) && /^#[0-9A-Fa-f]{6}$/.test(t.c3), 'TAPFX 3색 ' + it.art);
  if (it.rarity === 'EPIC' || it.rarity === 'LEGEND') assert.ok(t.glyph, 'EPIC/Legend 중심 문양 ' + it.art);
}
for (const it of compItems) {
  // v59: 2D SVG 모티프 폐기 → 3D 누끼 WebP 1:1 매칭
  assert.equal(it.image, '/companions/' + it.id + '.webp', 'companion 3D 에셋 경로 ' + it.id);
  assert.ok(existsSync('public/companions/' + it.id + '.webp'), 'companion 3D WebP 존재 ' + it.id);
}

// 가격 차이 — LEGEND 평균이 COMMON 평균보다 5배 이상 (등급 차이 확연)
const avg = (rar) => D.DIAMOND_ITEMS.filter((it) => CATS.includes(it.slot) && it.rarity === rar && it.price > 0).reduce((s, it) => s + it.price, 0)
  / D.DIAMOND_ITEMS.filter((it) => CATS.includes(it.slot) && it.rarity === rar && it.price > 0).length;
assert.ok(avg('LEGEND') > avg('COMMON') * 5, 'LEGEND·COMMON 가격 차 5배 이상');
assert.ok(avg('EPIC') > avg('RARE') * 1.5, 'EPIC·RARE 가격 차');
assert.ok(avg('RARE') > avg('COMMON') * 1.5, 'RARE·COMMON 가격 차');

// ---------- 3) JS ↔ SQL 1:1 일치 ----------
const sqlRows = [...sql.matchAll(/^\s*\('([a-z0-9_]+)','(aura|companion|tap_fx)',null,(\d+),0,'([^']+)','(COMMON|RARE|EPIC|LEGEND)',true\)/gm)]
  .map((m) => ({ id: m[1], slot: m[2], price: Number(m[3]), name: m[4], rarity: m[5] }));
const jsRows = D.DIAMOND_ITEMS.filter((it) => CATS.includes(it.slot)).map((it) => ({ id: it.id, slot: it.slot, price: it.price, name: it.name, rarity: it.rarity }));
assert.equal(sqlRows.length, 60, 'SQL 코스메틱 60행');
assert.equal(new Set(sqlRows.map((r) => r.id)).size, 60, 'SQL id 중복 0');
for (const r of jsRows) {
  const s = sqlRows.find((x) => x.id === r.id);
  assert.ok(s, 'SQL 누락 ' + r.id);
  assert.deepEqual(s, r, 'JS·SQL 일치 ' + r.id);
}
// DB 마이그레이션 구조
assert.ok(sql.includes("alter table public.cosmetic_items drop constraint if exists cosmetic_items_slot_check;"), 'SQL: slot CHECK 재정의');
assert.ok(sql.includes("'tap_fx','companion'"), 'SQL: CHECK 에 tap_fx · companion 추가');
assert.ok(sql.includes("update public.cosmetic_items set slot = 'aura' where id in ('particle_gold','particle_ember')"), 'SQL: 파티클 골드·엠버 오라 편입');
assert.ok(sql.includes("update public.cosmetic_items set active = false where id = 'particle_none'"), 'SQL: particle_none 비활성');
assert.ok(sql.includes("on conflict (id) do update"), 'SQL: 멱등 upsert');
assert.ok(!/delete from/i.test(sql), 'SQL: 삭제 0건');
assert.ok(!/insert into public\.point_ledger/i.test(sql), 'SQL: point_ledger 무변경');
assert.ok(!/update public\.daily_performance_reports/i.test(sql), 'SQL: 업무일지 무변경');
assert.ok(sql.includes("if v_item.slot not in ('skin', 'bg', 'aura', 'tap_fx', 'companion') then"), 'SQL: 지원 슬롯 가드');
assert.ok(sql.includes("if v_item.slot in ('tap_fx', 'companion') then") && sql.includes('v_new_eq := v_eq - v_item.slot;'), 'SQL: tap_fx·companion 해제 시 equipped 키 제거');
assert.ok(sql.includes("where e.key in ('bg', 'aura', 'frame', 'particle', 'skin', 'tap_fx', 'companion')"), 'SQL: migrate_cosmetics 새 슬롯 허용');
assert.ok(sql.includes('create or replace function public.buy_cosmetic_item') && sql.includes('create or replace function public.equip_cosmetic_item'), 'SQL: 구매·장착 RPC 갱신');
assert.ok(sql.includes('revoke all on function public.get_my_cosmetics() from public, anon;') && sql.includes('grant execute on function public.get_my_cosmetics() to authenticated;'), 'SQL: get_my_cosmetics 권한');
assert.ok(!/grant .* to anon/i.test(sql), 'anon 권한 부여 0');

// ---------- 4) 신규 슬롯 구매 → 장착 → 해제 ----------
let st = D.emptyDiamondStore();
let r = D.purchaseDiamondItem(st, 'u1', 'companion_galaxy_saturn', 5000);
assert.equal(r.ok, true); assert.equal(r.balance, 2800); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_galaxy_saturn');
assert.equal(D.equippedDiamondsOf(st, 'u1').tap_fx, null, '기본 탭 이펙트 없음');
r = D.toggleDiamondItem(st, 'u1', 'companion_galaxy_saturn');
assert.equal(r.ok, true); assert.equal(r.reverted, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').companion, null, '해제 시 동반자 없음');
assert.equal(D.DIAMOND_ITEM_MAP[D.DIAMOND_DEFAULTS.companion] || null, null);
r = D.toggleDiamondItem(st, 'u1', 'companion_galaxy_saturn');
assert.equal(r.equipped, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_galaxy_saturn');

r = D.purchaseDiamondItem(st, 'u1', 'tap_fx_galaxy_crown_nova', 6000);
assert.equal(r.ok, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').tap_fx.id, 'tap_fx_galaxy_crown_nova');
// 같은 슬롯 교체 장착 → 슬롯당 1개
r = D.purchaseDiamondItem(st, 'u1', 'tap_fx_white_spark', 6000);
assert.equal(r.ok, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').tap_fx.id, 'tap_fx_white_spark');
assert.equal(D.equippedDiamondsOf(st, 'u1').companion.id, 'companion_galaxy_saturn', '다른 슬롯 유지');
// 오라 교체(파티클 엠버 → 오라 LEGEND)
r = D.purchaseDiamondItem(st, 'u1', 'aura_celestial', 12000);
assert.equal(r.ok, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').aura.id, 'aura_celestial');
assert.equal(D.equippedDiamondsOf(st, 'u1').aura.rarity, 'LEGEND');
// 잔액 부족 가드
assert.equal(D.purchaseDiamondItem(st, 'u1', 'aura_champion', 0).ok, false);
// 레거시 저장값(particle 슬롯 키) 안전 무시
const legacy = D.normalizeDiamondStore({ version: 1, users: { u1: { owned: ['particle_ember'], equipped: { particle: 'particle_ember', companion: 'companion_star' } } } });
assert.equal(legacy.users.u1.equipped.particle, undefined, '구 particle 장착 키 무시');
assert.equal(legacy.users.u1.equipped.companion, 'companion_star');
assert.equal(legacy.users.u1.owned.includes('particle_ember'), true, 'particle_ember 보유는 유지(오라 ID)');

// ---------- 5) UI · CSS 와이어링 ----------
assert.ok(charTab.includes("import AuraLayer from './AuraLayer';") && charTab.includes("import CompanionLayer from './CompanionLayer';") && charTab.includes("import TapFxOverlay from './TapFxOverlay';"), 'CharacterTab: 새 레이어 3종 import');
assert.ok(charTab.includes('<AuraLayer item={auraItem} className="char-aura" />'), 'CharacterTab: 장착 오라 렌더');
assert.ok(charTab.includes('<CompanionLayer item={companionItem} variant="lobby" />'), 'CharacterTab: 장착 동반자 렌더');
assert.ok(charTab.includes('<TapFxOverlay burst={tapFx}'), 'CharacterTab: 탭 이펙트 오버레이');
assert.ok(charTab.includes('tapPointRef.current = { x: e.clientX, y: e.clientY }'), 'CharacterTab: 실제 탭 좌표(clientX·clientY) 기록');
assert.ok(charTab.includes('setTapFx({ key: tapFxSeqRef.current, x: tapPointRef.current.x, y: tapPointRef.current.y, item: tapFxItem })'), 'CharacterTab: 탭 좌표에서 버스트 발동');
assert.ok(!charTab.includes('char-particles') && !charTab.includes('aura-\' + focusEquipped'), 'CharacterTab: 구 파티클/오라 클래스 제거');
assert.ok(profileModal.includes('<AuraLayer item={equipped?.aura || null} className="mpm-aura" />') && profileModal.includes('<CompanionLayer item={equipped?.companion || null} variant="profile" />') && profileModal.includes('<TapFxOverlay burst={tapFx}'), 'MemberProfileModal: 오라·동반자·탭이펙트 반영');
assert.ok(profileModal.includes('onClick={fireTapFx}'), 'MemberProfileModal: 프로필 캐릭터 탭 시 탭 이펙트');
assert.ok(storeSrc.includes('DIAMOND_STORE_TABS.map') && storeSrc.includes('TapFxPreview') && storeSrc.includes("item.slot === 'companion' && <CompanionLayer") && storeSrc.includes("item.slot === 'aura' && <AuraLayer"), 'DiamondStorePanel: 5탭 + 카드 실시간 프리뷰');
assert.ok(storeSrc.includes('data-tab-count={DIAMOND_STORE_TABS.length}'), 'DiamondStorePanel: 탭 수 데이터 속성');
assert.ok(tapSrc.includes('x={burst.x} y={burst.y}'), 'TapFxOverlay: 탭 좌표 위치 사용');
const css59 = read('src/style-v59.css');
assert.ok(tapSrc.includes('TIER_CONFIG') && tapSrc.includes('LEGEND') && tapSrc.includes('tfx-ring') && tapSrc.includes('tfx-bokeh') && css59.includes("url('/vfx/vfx_spark_burst.webp')"), 'TapFxOverlay: v59 시네마틱 VFX 텍스처 등급 차이');
assert.ok(compSrc.includes("tier-' + tier") && compSrc.includes('cp-halo') && compSrc.includes('cp-spark') && compSrc.includes('/companions/'), 'CompanionLayer: v59 3D 동반자(헤일로·스파크)');
assert.ok(auraSrc.includes('av-ring') && auraSrc.includes('av-pillar') && auraSrc.includes('av-bokeh') && css59.includes("url('/vfx/vfx_aura_ring.webp')"), 'AuraLayer: v59 VFX 스프라이트 오라');
assert.ok(css58.includes('.diamond-store-tabs') && css58.includes('overflow-x:auto'), 'CSS: 5탭 가로 스크롤 칩');
assert.ok(css58.includes('@keyframes tfFly') && css58.includes('@keyframes cpFig8') && css58.includes('@keyframes auSpin') && css58.includes('@keyframes auPulseRing'), 'CSS: 탭이펙트·동반자 8자·오라 회전/펄스');
assert.ok(css58.includes('prefers-reduced-motion: reduce'), 'CSS: 모션 최소화 대응');
assert.ok(!css58.includes('url('), 'CSS: 외부 이미지 0KB');
assert.ok(main.includes('equipped={equippedDiamondsOf(diamondStore,selectedGrowthMemberId,avatarIdOf(selectedGrowthMemberId))}'), 'main: CharacterTab equipped 전달');
assert.ok(main.includes('equipped={equippedDiamondsOf(diamondStore,profileModalUserId,profileModalMemberOf(profileModalUserId)?.avatarId)}'), 'main: MemberProfileModal equipped 전달');

console.log('✓ v58 cosmetics tests passed: 코스메틱 60종(오라 20 · 동반자 20 · 탭이펙트 20) · C6/R6/E5/L3 · JS↔SQL 1:1 · 신규 슬롯 구매/장착/해제 · sw team-okr-v59');
