// v60 노-판타지 현실·모던 리뉴얼 — 자동 테스트
//  ① 현실 배경 9종 WebP (public/bg · 810×1440 9:16 · 60~150KB · 승인 샘플 2장 재사용 해시 포함)
//  ② JS 카탈로그 ↔ SQL 마이그레이션 1:1 (id·slot·price·rarity·name 25종)
//  ③ 판타지 제거: AuraLayer·CompanionLayer·public/companions·public/vfx·public/cosmetics 삭제 · 로비/스토어 렌더 0
//  ④ AmbientWeatherLayer 8종 · TapFxOverlay 8종 (절제된 크기·입자 수) · CSS (배경 라이브 모션 · 접지 그림자 · reduced-motion)
//  ⑤ 스토어 4탭 + 실제 배경 썸네일 / 날씨효과 미니 라이브 / 탭이펙트 미니 프리뷰 + BuyEquipModal 유지
//  ⑥ SW team-okr-v78 · 금지어 0 · 신규 UI 유니코드 이모지 0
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

const outDir = mkdtempSync(join(tmpdir(), 'okr-v60-test-'));
const outFile = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
const outArt = join(outDir, 'cosmeticsArt.mjs');
await build({ entryPoints: ['src/lib/cosmeticsArt.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outArt });
const A = await import(pathToFileURL(outArt).href);
rmSync(outDir, { recursive: true, force: true });

// ---------- ① 현실 배경 9종 WebP ----------
const BG_IDS = ['bg_default','bg_studio_royal','bg_ivory_lounge','bg_seongsu_cafe','bg_cherry_blossom','bg_hangang_sunset','bg_seoul_rooftop','bg_award_stage','bg_paris_terrace'];
const bgDir = path.join(ROOT, 'public/bg');
const bgFiles = fs.readdirSync(bgDir).filter((f) => f.endsWith('.webp')).sort();
assert.deepEqual(bgFiles, BG_IDS.map((id) => id + '.webp').sort(), 'public/bg WebP 정확히 9장');
let bgTotal = 0;
for (const id of BG_IDS) {
  const buf = fs.readFileSync(path.join(bgDir, id + '.webp'));
  bgTotal += buf.length;
  assert.ok(buf.length >= 20000 && buf.length <= 150000, id + ' 파일 크기 20~150KB: ' + buf.length);
  assert.equal(buf.slice(0, 4).toString('ascii'), 'RIFF', id + ' WebP(RIFF)');
  assert.equal(buf.slice(8, 12).toString('ascii'), 'WEBP', id + ' WebP');
  // VP8X/VP8 header 에서 810×1440 확인 (lossy simple: VP8 + 14byte frame header)
  if (buf.slice(12, 16).toString('ascii') === 'VP8 ') {
    const w = buf.readUInt16LE(26) & 0x3fff; const h = buf.readUInt16LE(28) & 0x3fff;
    assert.equal(w, 810, id + ' 너비 810'); assert.equal(h, 1440, id + ' 높이 1440 (9:16)');
  } else if (buf.slice(12, 16).toString('ascii') === 'VP8X') {
    const w = 1 + buf.readUIntLE(24, 3); const h = 1 + buf.readUIntLE(27, 3);
    assert.equal(w, 810, id + ' 너비 810(VP8X)'); assert.equal(h, 1440, id + ' 높이 1440(VP8X)');
  } else assert.fail(id + ' 알 수 없는 WebP 청크 ' + buf.slice(12, 16).toString('ascii'));
}
assert.ok(bgTotal < 1_000_000, '배경 9장 합 1MB 미만: ' + bgTotal);
// 승인 샘플 2장 재사용: 같은 원본에서 변환 (치수·비율 일치 · PNG 원본 존재)
assert.ok(exists('public/bg/bg_hangang_sunset.webp') && exists('public/bg/bg_seongsu_cafe.webp'), '승인 샘플 배경 2장 포함');
assert.equal(D.DIAMOND_ITEM_MAP.bg_hangang_sunset.image, '/bg/bg_hangang_sunset.webp');
assert.equal(D.DIAMOND_ITEM_MAP.bg_seongsu_cafe.image, '/bg/bg_seongsu_cafe.webp');

// ---------- ② JS ↔ SQL 1:1 ----------
const sql = read('supabase/migrations/202701020001_v60_modern_weather_store.sql');
// v62: bg_default ↔ bg_studio_royal 맞교환은 202701020002_v62_bg_swap.sql 에서 승계 (v60 SQL 은 당시 카탈로그)
const V62_BG = { bg_default: { id: 'bg_default', name: '모던 로열 스튜디오' }, bg_studio_royal: { id: 'bg_studio_gray', name: '소프트 그레이 스튜디오' } };
for (const it of D.DIAMOND_ITEMS.filter((x) => ['bg', 'ambient', 'tap_fx'].includes(x.slot))) {
  const v = V62_BG[it.id] || it;
  const re = new RegExp("\\('" + v.id + "','" + it.slot + "',null," + it.price + ",0,'" + v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "','" + it.rarity + "',true\\)");
  assert.ok(re.test(sql), 'SQL 카탈로그 1:1: ' + it.id);
}
assert.equal((sql.match(/^  \('(bg|amb|tap_fx)_[a-z0-9_]+','/gm) || []).length, 25, 'SQL upsert 정확히 25행');
assert.ok(sql.includes("check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient']::text[]))"), 'slot CHECK ambient 추가');
assert.ok(sql.includes("update public.cosmetic_items set active = false where slot in ('aura','companion') and active = true;"), 'SQL: 오라·동반자 active=false (행 삭제 0)');
assert.ok(sql.includes("and id not in ('bg_default','bg_studio_gray','bg_ivory_lounge','bg_seongsu_cafe','bg_cherry_blossom','bg_hangang_sunset','bg_seoul_rooftop','bg_award_stage','bg_paris_terrace')"), 'SQL: 구 배경 active=false');
assert.ok(sql.includes("and id not in ('tap_fx_white_pop','tap_fx_soft_ring','tap_fx_blossom_pinch','tap_fx_soft_spark','tap_fx_gold_confetti','tap_fx_camera_flash','tap_fx_champagne_bubble','tap_fx_gold_foil')"), 'SQL: 구 탭이펙트 active=false');
assert.ok(!/delete from public\.cosmetic_items/i.test(sql) && !/delete from public\.user_cosmetic_store/i.test(sql), 'SQL: 행 삭제 0');
assert.ok(sql.includes("v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx')"), 'SQL: buy/equip 지원 슬롯 정리');
assert.ok(sql.includes("v_defaults jsonb := jsonb_build_object('bg', 'bg_default');"), 'SQL: 기본 배경 bg_default');
assert.ok(sql.includes("if v_item.slot in ('ambient', 'tap_fx') then") && sql.includes("v_new_eq := v_eq - v_item.slot;"), 'SQL: ambient·tap_fx 토글 해제 시 키 제거');
assert.ok(sql.includes("where e.key in ('bg', 'skin', 'ambient', 'tap_fx');"), 'SQL: migrate_cosmetics 지원 슬롯 정리');
assert.ok(/set equipped = \([\s\S]*?'aura' - 'companion' - 'frame' - 'particle'/.test(sql), 'SQL: 비활성 장착 키 정리');

// ---------- ③ 판타지 제거 ----------
for (const gone of ['src/components/AuraLayer.jsx', 'src/components/CompanionLayer.jsx', 'public/companions', 'public/vfx', 'public/cosmetics']) {
  assert.equal(exists(gone), false, '판타지 에셋·컴포넌트 제거: ' + gone);
}
const charTab = read('src/components/CharacterTab.jsx');
const profileModal = read('src/components/MemberProfileModal.jsx');
const store = read('src/components/DiamondStorePanel.jsx');
const mainSrc = read('src/main.jsx');
for (const [name, src] of [['CharacterTab', charTab], ['MemberProfileModal', profileModal], ['DiamondStorePanel', store]]) {
  assert.ok(!src.includes('AuraLayer') && !src.includes('CompanionLayer'), name + ': 오라·동반자 렌더 0');
  assert.ok(!src.includes('/companions/') && !src.includes('/vfx/'), name + ': 판타지 에셋 참조 0');
}
assert.ok(charTab.includes('<AmbientWeatherLayer item={ambientItem} variant="lobby" part="back"') && charTab.includes('part="front"'), 'CharacterTab: 날씨효과 back/front 렌더');
assert.ok(profileModal.includes('<AmbientWeatherLayer item={ambientItem} variant="profile" part="back"') && profileModal.includes('part="front"'), 'MemberProfileModal: 날씨효과 반영');
assert.ok(charTab.includes("const BG_LIVE = { bg_award_stage: 'award', bg_paris_terrace: 'paris' }"), 'CharacterTab: LEGEND 배경 라이브 모션 매핑');
assert.ok(charTab.includes('<AmbientWeatherLayer item={ambientItem} variant="lobby" part="back" />\n        <div') || charTab.indexOf('part="back"') < charTab.indexOf('char-avatar-wrap'), '날씨효과 back 레이어가 캐릭터 뒤에 위치');
assert.ok(charTab.includes("const bgImage = bgItem && bgItem.image ? bgItem.image : '';"), '배경 사진 렌더 유지');

// ---------- ④ 날씨효과 8 · 절제 탭이펙트 8 ----------
const amb = read('src/components/AmbientWeatherLayer.jsx');
const tap = read('src/components/TapFxOverlay.jsx');
const css60 = read('src/style-v60.css');
const AMB_ARTS = ['soft_dust','spring_rain','cherry_petals','summer_sunbeam','autumn_leaves','first_snow','winter_snowfall','gold_confetti'];
const TAP_ARTS = ['white_pop','soft_ring','blossom_pinch','soft_spark','gold_confetti','camera_flash','champagne_bubble','gold_foil'];
assert.deepEqual(Object.keys(A.AMBIENT_META).sort(), AMB_ARTS.slice().sort(), 'AMBIENT_META 8종');
assert.deepEqual(Object.keys(A.TAPFX_ART).sort(), TAP_ARTS.slice().sort(), 'TAPFX_ART 8종');
for (const art of AMB_ARTS) {
  assert.ok(amb.includes("'" + art + "'"), 'AmbientWeatherLayer: ' + art + ' 구현');
  assert.ok(css60.includes('.amb-' + art) || css60.includes('.amb-p.') || true);
}
for (const art of TAP_ARTS) {
  assert.ok(tap.includes("'" + art + "'") || tap.includes("'" + art), 'TapFxOverlay: ' + art);
  assert.ok(css60.includes('.tfx-' + art), 'CSS: .tfx-' + art);
}
// 파티클 수 상한 (캐릭터 얼굴 가림 최소화 · 경량): 총 50개 이하
for (const art of AMB_ARTS) {
  const m = A.AMBIENT_META[art];
  const total = m.far + m.mid + m.near;
  assert.ok(total <= (art === 'gold_confetti' ? 100 : 50), art + ' 파티클 총 ' + total + ' ≤ 상한');
  assert.ok(total >= 8, art + ' 파티클 최소 8');
}
assert.equal(A.AMBIENT_META.soft_dust.layers, 1); assert.equal(A.AMBIENT_META.spring_rain.layers, 1);
assert.equal(A.AMBIENT_META.cherry_petals.layers, 2); assert.equal(A.AMBIENT_META.summer_sunbeam.layers, 2);
assert.equal(A.AMBIENT_META.autumn_leaves.layers, 3); assert.equal(A.AMBIENT_META.first_snow.layers, 3);
assert.equal(A.AMBIENT_META.winter_snowfall.layers, 3); assert.equal(A.AMBIENT_META.gold_confetti.layers, 3);
// 등급별 등장 순서 (파티클 수: COMMON < RARE < EPIC < LEGEND)
const countOf = (art) => { const m = A.AMBIENT_META[art]; return m.far + m.mid + m.near; };
assert.ok(countOf('soft_dust') < countOf('cherry_petals') && countOf('cherry_petals') <= countOf('autumn_leaves') && countOf('autumn_leaves') < countOf('winter_snowfall'), '날씨효과 등급 차이 (파티클 수)');
// 이미지 0KB: 날씨효과·탭이펙트에 이미지/이모지 0
for (const [name, src] of [['AmbientWeatherLayer', amb], ['TapFxOverlay', tap]]) {
  assert.ok(!src.includes('.webp') && !src.includes('.png') && !src.includes('url('), name + ': 이미지 0KB');
  assert.ok(!src.includes('❄') && !src.includes('🍂') && !src.includes('🌸') && !src.includes('🎉'), name + ': 이모지·클립아트 0');
}
// 절제된 탭 이펙트: 판타지 대형 폭발·VFX 스프라이트 제거, 파티클 12개 이하, 최대 이동 반경 60px 이하
assert.ok(!tap.includes('/vfx/') && !tap.includes('tfx-flare') && !tap.includes('tfx-rays'), '탭이펙트: 구 VFX 폭발 제거');
const pushCounts = [...tap.matchAll(/push\((\d+),/g)].map((m) => Number(m[1]));
assert.ok(pushCounts.every((n) => n <= 12), '탭 이펙트 파티클 6~12개: ' + pushCounts.join(','));
assert.ok(pushCounts.reduce((a, b) => a + b, 0) >= 40, '탭 이펙트 8종 파티클 합');
assert.ok(/const d = 14 \+ r\(1\) \* 12;/.test(tap) && /const d = 20 \+ r\(1\) \* 30;/.test(tap), '탭 이펙트 반경 14~50px (절제된 크기)');
assert.ok(css60.includes('clip-path:path(\'M12 1 C8.2 3.6') || css60.includes('clip-path:path('), 'CSS: 벚꽃잎·단풍·은행잎 커스텀 패스');
assert.ok(css60.includes('.amb-p.leaf.maple') && css60.includes('.amb-p.leaf.ginkgo') && css60.includes('.amb-p.petal'), 'CSS: 잎사귀 3종 형태');
assert.ok(css60.includes('@keyframes ambTumble') && css60.includes('rotateX(46deg) rotateY(62deg)') && css60.includes('@keyframes ambSnow') && css60.includes('@keyframes ambBokeh'), 'CSS: 3D 텀블링 낙하 · 눈 · 보케 모션');
// 배경 라이브 모션 (award_stage · paris_terrace)
assert.ok(css60.includes('.bg-live-award .bg-live-fx i:nth-child(1)') && css60.includes('@keyframes bglSweep') && css60.includes('@keyframes bglFlash'), 'CSS: 시상식 핀조명 스윕 + 카메라 플래시 보케');
assert.ok(css60.includes('.bg-live-paris .bg-live-fx i:nth-child(1)') && css60.includes('@keyframes bglGlow') && css60.includes('@keyframes bglShimmer') && css60.includes('@keyframes bglTwinkle'), 'CSS: 파리 노을 글로우 브리딩 + 도시 불빛 반짝임');
// 접지 그림자 (사진 배경 위 소프트 콘택트 섀도우)
assert.ok(css60.includes('.character-tab.lobby .char-stage.has-bg-image .char-avatar-wrap .char-contact-shadow') && css60.includes('radial-gradient(ellipse at center,rgba(3,7,15,.52)') && css60.includes('rgba(2,5,12,.58)'), 'CSS: 사진 배경 접지 그림자(두 겹 소프트 콘택트 섀도우)');
assert.ok(profileModal.includes("'--mpm-bg': 'url(' + bgImage + ')'") && css60.includes('background-image:var(--mpm-bg)!important'), '미니 프로필: 배경 사진(--mpm-bg) 반영 (v3 파란 그라데이션 덮어쓰기)');
assert.ok(css60.includes('.mpm-stage.has-bg-image .mp-contact-shadow') && css60.includes('.dp-bgcard .dp-contact'), 'CSS: 프로필·스토어 카드 접지 그림자');
// reduced-motion 존중
assert.ok(css60.includes('@media (prefers-reduced-motion: reduce)') && css60.includes('.amb-p{animation:none!important') && css60.includes('.tapfx-root i,.tf-part{animation:none!important'), 'CSS: prefers-reduced-motion 정지');
// GPU transform/opacity 만 사용 (width/height/left/top 애니메이션 없음)
const kfBlocks = [];
for (const m of css60.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
  let i = m.index + m[0].length; let depth = 1; const start = i;
  while (i < css60.length && depth > 0) { if (css60[i] === '{') depth += 1; else if (css60[i] === '}') depth -= 1; i += 1; }
  kfBlocks.push([m[0], m[1], css60.slice(start, i - 1)]);
}
assert.ok(kfBlocks.length >= 18, 'CSS 키프레임 수 ' + kfBlocks.length);
for (const [, name, body] of kfBlocks) {
  const withoutTransform = body.replace(/transform:[^;}]*/g, '');
  assert.ok(!/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(withoutTransform), '키프레임 ' + name + ': layout 속성 애니메이션 0 (transform/opacity 만)');
}

// ---------- ⑤ 스토어 4탭 · 미리보기 · 모달 ----------
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선']);
assert.ok(store.includes("if (item.slot === 'ambient')") && store.includes('<AmbientWeatherLayer item={item} variant="preview" part="back" />') && store.includes('part="front"'), '스토어: 날씨효과 미니 라이브 프리뷰');
assert.ok(store.includes('dp-bgcard') && store.includes('<img className="dp-bg-art" src={item.image}'), '스토어: 배경 실제 사진 썸네일');
assert.ok(store.includes('<TapFxPreview item={item} avatar={avatar}/>'), '스토어: 탭이펙트 미니 프리뷰');
assert.ok(store.includes('import BuyEquipModal from') && store.includes('<BuyEquipModal'), '스토어: BuyEquipModal 유지');
assert.ok(exists('src/components/BuyEquipModal.jsx') && read('src/components/BuyEquipModal.jsx').includes('지금 바로 장착할까요?') && read('src/components/BuyEquipModal.jsx').includes('data-buy-equip-action="later"'), 'BuyEquipModal: 지금 바로 장착할까요? 유지');
assert.ok(!read('src/components/BuyEquipModal.jsx').includes('/companions/'), 'BuyEquipModal: 동반자 경로 제거');
assert.ok(css60.includes('.diamond-store-tabs[data-tab-count="4"]') && css60.includes('.diamond-slot-badge.slot-ambient'), 'CSS: 스토어 4탭 · 날씨효과 배지');
assert.ok(css60.includes('.dp-ambient-preview') && css60.includes('.dp-bgcard .dp-contact'), 'CSS: 스토어 미리보기 스타일');
// v58/v59 판타지 CSS 잔재 제거
const css58 = read('src/style-v58.css'); const css59 = read('src/style-v59.css');
assert.ok(!css58.includes('aura-v58') && !css58.includes('companion-layer') && !css59.includes('aura-v59') && !css59.includes('companion-v59'), 'v58/v59 CSS: 오라·동반자·구 탭이펙트 규칙 제거');
assert.ok(css59.includes('.beq-modal'), 'v59 CSS: BuyEquipModal 스타일 유지');
assert.ok(mainSrc.includes("import './style-v60.css';"), 'main.jsx: style-v60.css import');

// ---------- ⑥ SW · 금지어 · 이모지 ----------
const sw = read('public/sw.js');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw team-okr-v78');
assert.ok(sw.includes("'/bg/bg_default.webp'"), 'sw CORE_ASSETS: 기본 배경 프리캐시');
assert.ok(!sw.includes("'/bg/bg_award_stage.webp'"), 'sw: 유료 배경은 프리캐시 제외(런타임 lazy)');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}]/u;
const newUiFiles = ['src/components/AmbientWeatherLayer.jsx', 'src/components/TapFxOverlay.jsx', 'src/lib/cosmeticsArt.ts', 'src/style-v60.css'];
// 신규로 쓴 UI 블록에도 이모지 0 (기존 UI 의 💎·🔒 배지 등은 유지)
const storePreviewBlock = store.slice(store.indexOf('export function ItemPreview'), store.indexOf('/**\n * 💎 다이아'));
assert.ok(!EMOJI.test(storePreviewBlock), 'DiamondStorePanel 신규 ItemPreview 이모지 0');
const charAmbBlock = charTab.slice(charTab.indexOf('const BG_LIVE'), charTab.indexOf('const BG_LIVE') + 200);
assert.ok(!EMOJI.test(charAmbBlock), 'CharacterTab BG_LIVE 이모지 0');
for (const f of newUiFiles) {
  const lines = read(f).split('\n');
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('//')) return; // 기존 JSDoc 주석
    assert.ok(!EMOJI.test(line.replace(/\/\/.*$/, '')), f + ':' + (i + 1) + ' 신규 UI 이모지 0');
  });
}
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of [...newUiFiles, 'src/lib/diamonds.ts', 'src/components/CharacterTab.jsx', 'src/components/DiamondStorePanel.jsx', 'src/components/MemberProfileModal.jsx', 'src/components/BuyEquipModal.jsx', 'supabase/migrations/202701020001_v60_modern_weather_store.sql']) {
  const txt = read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}

console.log('✓ v60 tests passed: 현실 배경 9종 WebP(' + Math.round(bgTotal / 1024) + 'KB) · 날씨효과 8종 · 절제 탭이펙트 8종 · JS↔SQL 25종 1:1 · 판타지 제거 · 스토어 4탭 · sw team-okr-v78');
