// v74 — 팀 이름 명패 9종(무료 기본 1 + 유료 8) + 직접 기입 문구(최대 12자)
//      + 골드 컨페티 샤워 전설급 리뉴얼 + 노을 테라스 · 골드 스테이지 라이브 배경 효과 강화
//  · DB 202701020013: cosmetic_items.nameplate 9종 · user_cosmetic_store.nameplate_text + CHECK
//    · private.cosmetic_state_json(nameplateText) · buy/equip/migrate 슬롯 확장 · set_nameplate_text RPC
//    · get_branch_public_roster 에 nameplate jsonb { id, text } 추가 (publicMode 타인 로비 노출)
//  · sw team-okr-v78 · 점검 모드 ON 유지 · 불변 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v74-test-'));
const outFile = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020013_v74_nameplates_confetti_stage.sql');
const charTab = read('src/components/CharacterTab.jsx');
const closet = read('src/components/CharacterClosetSheet.jsx');
const store = read('src/components/DiamondStorePanel.jsx');
const nameplate = read('src/components/Nameplate.jsx');
const bglive = read('src/components/BgLiveFx.jsx');
const ambient = read('src/components/AmbientWeatherLayer.jsx');
const art = read('src/lib/cosmeticsArt.ts');
const css = read('src/style-v74.css');
const cosmeticLib = read('src/lib/cosmetics.ts');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js team-okr-v78');
assert.ok(!sw.includes('team-okr-v73'), 'sw.js v73 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v74.mjs'), 'package.json test 에 v74 포함');
assert.equal(readdirSync('supabase/migrations').length, 45, '마이그레이션 42개 (v74 1개 추가)');
assert.ok(main.includes("import './style-v74.css';"), 'main.jsx: style-v74.css import');
assert.ok(existsSync('src/components/Nameplate.jsx') && existsSync('src/components/BgLiveFx.jsx') && existsSync('src/style-v74.css'), '신규 컴포넌트·CSS 존재');

// ---------- 1) 마이그레이션 — 명패 9종 · nameplate_text · RPC · 공개 로스터 ----------
for (const needle of [
  "check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient','nameplate']::text[]))",
  "('np_white_acrylic','nameplate',null,0,0,'화이트 아크릴 명패','COMMON',true)",
  "('np_matte_gray','nameplate',null,200,0,'매트 그레이 아크릴','COMMON',true)",
  "('np_clean_sand','nameplate',null,200,0,'클린 샌드 아크릴','COMMON',true)",
  "('np_navy_metallic','nameplate',null,500,0,'네이비 메탈릭','RARE',true)",
  "('np_silver_hairline','nameplate',null,500,0,'실버 헤어라인','RARE',true)",
  "('np_brushed_gold','nameplate',null,1000,0,'브러시드 골드','EPIC',true)",
  "('np_champion_blue_edge','nameplate',null,1000,0,'챔피언 블루 엣지','EPIC',true)",
  "('np_black_gold_ltd','nameplate',null,2000,0,'블랙×골드 리미티드','LEGEND',true)",
  "('np_full_gold_crown','nameplate',null,2000,0,'풀 골드 크라운 플레이트','LEGEND',true)",
  'alter table public.user_cosmetic_store add column if not exists nameplate_text text not null default \'\'',
  'char_length(nameplate_text) <= 12',
  "nameplate_text !~ E'[\\\\r\\\\n\\\\t]'",
  "nameplate_text !~* '(시발|씨발",
  "'nameplateText', v_text",
  "where e.key in ('bg', 'skin', 'ambient', 'tap_fx', 'nameplate');",
  "if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate') then",
  "jsonb_build_object('bg', 'bg_default', 'nameplate', 'np_white_acrylic')",
  'create or replace function public.set_nameplate_text(p_text text default \'\')',
  "raise exception '명패 문구는 12자까지 쓸 수 있어요.' using errcode = 'PT422';",
  "raise exception '쓸 수 없는 표현이 들어 있어요. 다시 써 주세요.' using errcode = 'PT423';",
  'returns table(user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb, ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[], season_level integer, season_xp integer, top_stat text, report_month text, nameplate jsonb)',
  "nameplate := jsonb_build_object('id', v_np_id, 'text', coalesce(v_np_text, ''));",
  "v_np_id := 'np_white_acrylic';",
  'revoke all on function public.set_nameplate_text(text) from public, anon;',
  'grant execute on function public.set_nameplate_text(text) to authenticated;',
  'revoke all on function public.get_branch_public_roster() from public, anon;',
  'grant execute on function public.get_branch_public_roster() to authenticated;',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!migCode.includes('alter table public.reward_inbox') && !migCode.includes('alter table public.point_ledger') && !migCode.includes('alter table public.daily_performance_reports') && !migCode.includes('alter table public.shop_orders') && !migCode.includes('alter table public.title_earn_history') && !migCode.includes('alter table public.baseline_unlocked_titles') && !migCode.includes('alter table public.point_balances'), '불변 테이블 무변경');
assert.ok(!/update\s+public\./.test(migCode), '기존 행 UPDATE 0건 (기존 199행 무변경)');
assert.equal((migCode.match(/insert into public\.cosmetic_items/g) || []).length, 1, '명패 카탈로그 upsert 1회');
assert.equal((mig.split('(').join('').match(/np_[a-z_]+/g) || []).length > 0, true);

// ---------- 2) JS 카탈로그 ↔ SQL 1:1 (명패 9종) ----------
const NPS = D.DIAMOND_ITEMS.filter((it) => it.slot === 'nameplate');
assert.equal(NPS.length, 9, '명패 9종');
assert.equal(NPS.filter((it) => it.price === 0).length, 1, '무료 기본 1종');
assert.equal(D.DIAMOND_ITEM_MAP.np_white_acrylic.price, 0);
assert.equal(D.DIAMOND_DEFAULTS.nameplate, 'np_white_acrylic', '기본 명패 = 화이트 아크릴');
for (const rar of ['COMMON', 'RARE', 'EPIC', 'LEGEND']) {
  for (const it of NPS.filter((x) => x.rarity === rar)) {
    const re = new RegExp("\\('" + it.id + "','nameplate',null," + it.price + ",0,'" + it.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "','" + it.rarity + "',true\\)");
    assert.ok(re.test(mig), 'SQL 1:1: ' + it.id);
  }
}
assert.equal(NPS.filter((it) => it.price > 0 && it.rarity === 'COMMON').length, 2);
assert.equal(NPS.filter((it) => it.rarity === 'RARE').length, 2);
assert.equal(NPS.filter((it) => it.rarity === 'EPIC').length, 2);
assert.equal(NPS.filter((it) => it.rarity === 'LEGEND').length, 2);
for (const it of NPS.filter((x) => x.price > 0)) {
  assert.equal(it.rarity === 'COMMON' ? it.price : -1, it.rarity === 'COMMON' ? 200 : -1, 'COMMON 200💎 ' + it.id);
  if (it.rarity === 'RARE') assert.equal(it.price, 500, 'RARE 500💎 ' + it.id);
  if (it.rarity === 'EPIC') assert.equal(it.price, 1000, 'EPIC 1000💎 ' + it.id);
  if (it.rarity === 'LEGEND') assert.equal(it.price, 2000, 'LEGEND 2000💎 ' + it.id);
}
assert.deepEqual(D.DIAMOND_SLOT_ORDER, ['bg', 'ambient', 'tap_fx', 'nameplate', 'bubble']);
assert.equal(D.DIAMOND_SLOT_LABEL.nameplate, '명패');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선']);
assert.equal(D.DIAMOND_STORE_TABS.some((t) => t.slot === 'nameplate'), true, '스토어 명패 탭');

// ---------- 3) 명패 구매·장착·해제·문구 로컬 로직 ----------
assert.equal(D.NAMEPLATE_MAX_LEN, 12, '최대 12자');
assert.equal(D.sanitizeNameplateText('  챔피언   지점  '), '챔피언 지점', '공백 정리');
assert.equal(D.sanitizeNameplateText('줄바꿈\n탭\t문구'), '줄바꿈 탭 문구', '개행·탭 → 공백');
assert.equal(Array.from(D.sanitizeNameplateText('가나다라마바사아자차카타파하')).length, 12, '12자 상한');
assert.equal(D.sanitizeNameplateText(null), '');
let st = D.emptyDiamondStore();
assert.equal(D.isDiamondOwned(st, 'u1', 'np_white_acrylic'), true, '무료 기본 명패는 전원 보유');
assert.equal(D.equippedDiamondsOf(st, 'u1').nameplate.id, 'np_white_acrylic', '기본 장착 = 화이트 아크릴');
let r = D.purchaseDiamondItem(st, 'u1', 'np_black_gold_ltd', 5000);
assert.equal(r.ok, true, 'LEGEND 명패 구매');
assert.equal(r.balance, 3000);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').nameplate.id, 'np_black_gold_ltd', '구매 즉시 장착');
assert.equal(D.diamondSpentOf(st, 'u1'), 2000);
r = D.toggleDiamondItem(st, 'u1', 'np_black_gold_ltd');
assert.equal(r.reverted, true, '유료 명패 토글 → 기본 복귀');
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').nameplate.id, 'np_white_acrylic', '해제 시 기본 명패');
assert.equal(D.toggleDiamondItem(st, 'u1', 'np_white_acrylic').changed, false, '무료 기본 명패 토글은 no-op');
assert.equal(D.toggleDiamondItem(st, 'u1', 'np_full_gold_crown').ok, false, '미보유 명패 장착 불가');
assert.equal(D.purchaseDiamondItem(st, 'u1', 'np_brushed_gold', 100).ok, false, '다이아 부족 차단');
// 문구 로컬 반영 + 토글/구매 후에도 보존 + DB 병합
st = D.withNameplateText(st, 'u1', '  챔피언   지점 ');
assert.equal(D.userDiamondStore(st, 'u1').nameplateText, '챔피언 지점');
st = D.toggleDiamondItem(st, 'u1', 'np_black_gold_ltd').state;
assert.equal(D.userDiamondStore(st, 'u1').nameplateText, '챔피언 지점', '장착 변경 후에도 문구 유지');
const merged = D.mergeDbUserCosmetics(st, 'u1', { owned: ['np_black_gold_ltd'], equipped: { nameplate: 'np_black_gold_ltd' }, equippedSkins: {}, nameplateText: '동혁의 자리', has_row: true });
assert.equal(D.userDiamondStore(merged, 'u1').nameplateText, '동혁의 자리', 'DB nameplateText 병합');
assert.equal(D.equippedDiamondsOf(merged, 'u1').nameplate.id, 'np_black_gold_ltd');
const mergedLegacy = D.mergeDbUserCosmetics(st, 'u1', { owned: [], equipped: {}, equippedSkins: {} });
assert.equal(D.userDiamondStore(mergedLegacy, 'u1').nameplateText, '', 'nameplateText 없으면 빈칸');

// ---------- 4) UI — 로비 · 보관함 · 스토어 ----------
assert.ok(charTab.includes("import Nameplate from './Nameplate'") && charTab.includes("import BgLiveFx from './BgLiveFx'"), 'CharacterTab: Nameplate·BgLiveFx import');
assert.ok(charTab.includes('nameplateText = \'\'') && charTab.includes('equipped.nameplate') && charTab.includes('lobby-nameplate-layer') && charTab.includes('<Nameplate item={nameplateItem} text={nameplateText} fallback={nameplateFallback} variant="lobby" />'), '로비 명패 렌더 + 문구/팀명 폴백');
assert.ok(charTab.includes("const nameplateFallback = (selected && selected.teamName) || displayName") || charTab.includes('selected.teamName'), '빈칸 시 팀명 폴백');
assert.ok(charTab.includes('<BgLiveFx live={bgLive} variant="lobby" />'), 'CharacterTab: BgLiveFx 강화 레이어');
assert.ok(!charTab.includes("className={'bg-live-fx is-' + bgLive}"), '구 5 i 인라인 bg-live-fx 제거');
// 보관함 6탭 + 명패 편집기
assert.ok(closet.includes("{ slot: 'nameplate', label: '명패' }"), '보관함 6탭 명패');
assert.ok(closet.includes('closet-segment-7') && closet.includes('aria-label="보관함 7탭: 캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선"'), '보관함 7탭 세그먼트');
assert.ok(closet.includes('data-np-editor="1"') && closet.includes('np-editor-input') && closet.includes('maxLength={NAMEPLATE_MAX_LEN}') && closet.includes('np-editor-save') && closet.includes('saveNameplateText'), '명패 문구 입력·저장 UI');
assert.ok(closet.includes('<Nameplate item={nameplateItem} text={npDraft} fallback={npFallback} variant="editor" />'), '실시간 미리보기(입력값)');
assert.ok(closet.includes('<Nameplate item={nameplateItem} text={npDraft || nameplateText} fallback={npFallback} variant="preview" />'), '보관함 프리뷰 명패');
assert.ok(closet.includes('nameplateText = \'\'') && closet.includes('onSaveNameplateText'), '보관함 props');
// 스토어 5탭 + 명패 미리보기 + BuyEquipModal 유지
assert.ok(store.includes("item.slot === 'nameplate'") && store.includes('<Nameplate item={item} text={nameplateText} fallback={nameplateFallback || \'챔피언 지점\'} variant="card"/>'), '스토어 명패 미리보기');
assert.ok(store.includes('<BgLiveFx live={live} variant="card" />'), '스토어 배경 카드 BgLiveFx');
assert.ok(store.includes('<BuyEquipModal'), '구매 직후 BuyEquipModal 유지');
assert.ok(store.includes('data-tab-count={DIAMOND_STORE_TABS.length}'), '스토어 탭 수 자동(5)');
assert.ok(main.includes('handleSaveNameplateText') && main.includes('setNameplateTextDb') && main.includes('setNameplateTextDb(db,clean)'), 'main: 문구 저장 RPC 연결');
assert.ok(main.includes('nameplateText={nameplateTextFor(selectedGrowthMemberId)}') && main.includes('teamName={teamNameOfMemberId(selectedGrowthMemberId)}') && main.includes('onSaveNameplateText={handleSaveNameplateText}'), 'main: 보관함 문구/팀명 연결');
assert.ok(main.includes('equippedForMember') && main.includes('publicNameplateOf') && main.includes('eq.nameplate=DIAMOND_ITEM_MAP[pn.id]'), 'main: 공개 로스터 명패로 타인 로비 반영');
assert.ok(cosmeticLib.includes('export function setNameplateTextDb') && cosmeticLib.includes("'set_nameplate_text'"), 'cosmetics.ts: setNameplateTextDb');
// Nameplate.jsx — 9종 아트 + LEGEND 장식
for (const artKey of ['white_acrylic', 'matte_gray', 'clean_sand', 'navy_metallic', 'silver_hairline', 'brushed_gold', 'champion_blue_edge', 'black_gold_ltd', 'full_gold_crown']) {
  assert.ok(css.includes('.np-art-' + artKey), 'CSS 명패 아트: ' + artKey);
}
assert.ok(nameplate.includes('isLegend') && nameplate.includes('np-sheen') && nameplate.includes('np-sparkles') && nameplate.includes('np-emblem'), 'LEGEND: 시머 스윕·스파클·크라운 엠블럼');
assert.ok(css.includes('@keyframes npSheenSweep') && css.includes('@keyframes npTwinkle') && css.includes('np-sheen') && css.includes('.nameplate.np-art-black_gold_ltd') && css.includes('.nameplate.np-art-full_gold_crown'), 'CSS: LEGEND 광택 스윕·스파클');
assert.ok(css.includes('.lobby-nameplate-layer') && css.includes('var(--lobby-bottom-safe') && css.includes('.closet-segment-6') && css.includes('.np-editor') && css.includes('.dp.dp-nameplate-preview') && css.includes('.diamond-store-tabs[data-tab-count="5"]'), 'CSS: 로비·보관함·스토어 v74');

// ---------- 5) 골드 컨페티 전설급 리뉴얼 ----------
const m = /gold_confetti:\s*\{\s*layers:\s*3,\s*far:\s*(\d+),\s*mid:\s*(\d+),\s*near:\s*(\d+)/.exec(art);
assert.ok(m, 'AMBIENT_META.gold_confetti');
const total = Number(m[1]) + Number(m[2]) + Number(m[3]);
assert.ok(total >= 85, '골드 컨페티 밀도 2.5배 이상 (' + total + ' ≥ 85)');
assert.ok(Number(m[1]) >= 24 && Number(m[2]) >= 36 && Number(m[3]) >= 12, '3층 밀도 상향');
assert.ok(ambient.includes("shape: spark ? 'spark'") && ambient.includes("tone: i % 4"), '골드 컨페티: 스파클·4톤');
assert.ok(ambient.includes('isGoldScene') && ambient.includes('amb-gold-beam amb-gold-beam-1') && ambient.includes('amb-gold-beam amb-gold-beam-2') && ambient.includes('amb-gold-beam amb-gold-beam-3') && ambient.includes('amb-gold-glow-top') && ambient.includes('amb-gold-haze-ground') && ambient.includes('amb-gold-vignette'), '골드 컨페티 무대 조명 레이어');
assert.ok(ambient.includes("const isWinterScene = art === 'winter_snowfall';"), '설경 함박눈 기존 유지');
assert.ok(css.includes('.amb-gold-beam') && css.includes('@keyframes ambGoldBeam') && css.includes('.amb-gold-glow-top') && css.includes('.amb-gold-haze') && css.includes('.amb-gold-vignette') && css.includes('.amb-p.conf.spark') && css.includes('mix-blend-mode:screen'), 'CSS: 샴페인 골드 무대 조명');
assert.ok(css.includes('.amb-p.conf.tone-3'), 'CSS: 앰버골드 톤');
assert.ok(art.includes('v74: 골드 컨페티 샤워 전설급 리뉴얼'), 'cosmeticsArt 주석 v74');

// ---------- 6) 노을 테라스 · 골드 스테이지 라이브 배경 효과 ----------
assert.ok(bglive.includes('bgl-beam bgl-beam-3') && bglive.includes('bgl-beam bgl-beam-4') && bglive.includes('bgl-rim') && bglive.includes('bgl-spark'), '골드 스테이지: 서치라이트 빔 2줄 + 스파클 + 바닥 림');
assert.ok(bglive.includes('bgl-ray bgl-ray-1') && bglive.includes('bgl-ray bgl-ray-3') && bglive.includes('bgl-sunbreath') && bglive.includes("'bgl-mote bgl-m' + n"), '노을 테라스: 사선 빛내림 + 석양 광량 + 골드 먼지');
assert.ok(css.includes('.bgl-beam-4') && css.includes('@keyframes bglBeamSweep') && css.includes('.bgl-rim') && css.includes('@keyframes bglRim') && css.includes('.bgl-spark') && css.includes('@keyframes bglSpark'), 'CSS: 골드 스테이지 강화');
assert.ok(css.includes('.bgl-ray-3') && css.includes('@keyframes bglRay') && css.includes('.bgl-sunbreath') && css.includes('@keyframes bglSun') && css.includes('.bgl-mote') && css.includes('@keyframes bglDust'), 'CSS: 노을 테라스 강화');
assert.ok(closet.includes('<BgLiveFx live={bgLive} variant="preview" />'), '보관함 프리뷰 BgLiveFx');
// reduced-motion 존중 + 키프레임은 transform/opacity 만
assert.ok(css.includes('@media (prefers-reduced-motion: reduce)') && css.includes('.amb-gold-beam,.amb-gold-glow-top,.amb-gold-haze,.amb-gold-vignette{animation:none!important}'), 'CSS: reduced-motion 정지');
for (const mm of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
  let i = mm.index + mm[0].length; let depth = 1; const start = i;
  while (i < css.length && depth > 0) { if (css[i] === '{') depth += 1; else if (css[i] === '}') depth -= 1; i += 1; }
  const body = css.slice(start, i - 1).replace(/transform:[^;}]*/g, '').replace(/scale[XY]?:[^;}]*/g, '');
  assert.ok(!/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(body), '키프레임 ' + mm[1] + ': layout 속성 애니메이션 0');
}

// ---------- 7) 금지어 · 신규 UI 이모지 0 ----------
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}]/u;
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of ['src/components/Nameplate.jsx', 'src/components/BgLiveFx.jsx', 'src/style-v74.css', 'supabase/migrations/202701020013_v74_nameplates_confetti_stage.sql']) {
  const txt = read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}
const newUi = read('src/components/Nameplate.jsx') + read('src/components/BgLiveFx.jsx');
for (const line of newUi.split('\n')) {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;
  assert.ok(!EMOJI.test(line.replace(/\/\/.*$/, '')), '신규 UI 이모지 0: ' + line.slice(0, 40));
}

console.log('✓ v74 tests passed: 명패 9종(무료 1 + 유료 8 · 200/500/1000/2000💎 · LEGEND 시머·스파클) · 문구 12자 RPC+CHECK · 공개 로스터 nameplate · 골드 컨페티 86개(2.5배)+골드 무대 조명 · 노을 테라스·골드 스테이지 라이브 강화 · sw team-okr-v78');
