// v75 — 로비 팀 이름 명패 꾹 눌러서(long-press) 드래그 위치 변경 + DB 저장 + 공개 로비 반영
//      + 명패 레이어를 배경 라이브 효과·날씨효과(안개광·서리 비네트·입자) 위로 (z12)
//      + 보관함 라벨 정비 ('캐릭터에서 확인' → '보관함에서 확인')
//  · DB 202701020014: user_cosmetic_store.nameplate_x/y + CHECK(0~100·쌍) · private.cosmetic_state_json(nameplateX/Y)
//    · public.set_nameplate_pos(p_x, p_y) RPC(둘 다 NULL 리셋·서버 클램프·PT422) · get_branch_public_roster nameplate {id,text,x,y}
//    · private.v46_tutorial_spec 표시 문구 '로비에서' 정비
//  · sw team-okr-v78 · 점검 모드 ON 유지 · 불변 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v75-test-'));
const outFile = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020014_v75_nameplate_position.sql');
const charTab = read('src/components/CharacterTab.jsx');
const closet = read('src/components/CharacterClosetSheet.jsx');
const css = read('src/style-v75.css');
const css74 = read('src/style-v74.css');
const cosmeticLib = read('src/lib/cosmetics.ts');
const v46 = read('src/lib/v46.ts');
const v74test = read('scripts/test-v74.mjs');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js team-okr-v78');
assert.ok(!sw.includes('team-okr-v74'), 'sw.js v74 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v75.mjs'), 'package.json test 에 v75 포함');
assert.equal(readdirSync('supabase/migrations').length, 45, '마이그레이션 43개 (v75 1개 추가)');
assert.ok(main.includes("import './style-v75.css';"), 'main.jsx: style-v75.css import');
assert.ok(existsSync('src/style-v75.css') && existsSync('scripts/test-v75.mjs'), 'v75 CSS·테스트 존재');
assert.ok(v74test.includes("CACHE_NAME = 'team-okr-v78'"), '기존 테스트 sw 버전 동기화');

// ---------- 1) 마이그레이션 — 위치 컬럼·RPC·공개 로스터·표시 문구 ----------
for (const needle of [
  'alter table public.user_cosmetic_store add column if not exists nameplate_x numeric;',
  'alter table public.user_cosmetic_store add column if not exists nameplate_y numeric;',
  'user_cosmetic_store_nameplate_x_check',
  'check (nameplate_x is null or (nameplate_x >= 0 and nameplate_x <= 100));',
  'user_cosmetic_store_nameplate_y_check',
  'check (nameplate_y is null or (nameplate_y >= 0 and nameplate_y <= 100));',
  'user_cosmetic_store_nameplate_xy_pair_check',
  'check ((nameplate_x is null) = (nameplate_y is null));',
  "'nameplateX', v_nx, 'nameplateY', v_ny",
  'create or replace function public.set_nameplate_pos(p_x numeric default null, p_y numeric default null)',
  'security definer',
  'if v_uid is null or not public.is_approved() then',
  '명패 위치는 가로·세로를 함께 보내야 해요.',
  "using errcode = 'PT422'",
  "p_x::text in ('NaN', 'Infinity', '-Infinity')",
  'v_x := round(greatest(0::numeric, least(100::numeric, p_x)), 2);',
  'v_y := round(greatest(0::numeric, least(100::numeric, p_y)), 2);',
  'on conflict (user_id) do update',
  "jsonb_build_object('ok', true, 'nameplateX', v_x, 'nameplateY', v_y)",
  'revoke all on function public.set_nameplate_pos(numeric, numeric) from public, anon;',
  'grant execute on function public.set_nameplate_pos(numeric, numeric) to authenticated;',
  'select s.equipped ->> \'nameplate\', coalesce(s.nameplate_text, \'\'), s.nameplate_x, s.nameplate_y',
  "nameplate := jsonb_build_object('id', v_np_id, 'text', coalesce(v_np_text, ''), 'x', v_np_x, 'y', v_np_y);",
  'v_np_x := round(v_np_x, 2); v_np_y := round(v_np_y, 2);',
  'revoke all on function public.get_branch_public_roster() from public, anon;',
  'grant execute on function public.get_branch_public_roster() to authenticated;',
  'create or replace function private.v46_tutorial_spec(p_key text)',
  "'로비에서 내 캐릭터를 좌우로 돌려 보세요'",
  "'로비에서 스탯을 열어 강점과 보완 팁을 확인해 보세요'",
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!migCode.includes('update public.'), '기존 행 UPDATE 0건');
for (const t of ['reward_inbox', 'point_ledger', 'daily_performance_reports', 'shop_orders', 'title_earn_history', 'baseline_unlocked_titles', 'point_balances', 'cosmetic_items']) {
  assert.ok(!migCode.includes('alter table public.' + t) && !migCode.includes('insert into public.' + t) && !migCode.includes('update public.' + t), '불변 테이블 무변경: ' + t);
}
assert.ok(!mig.includes('캐릭터 화면에서 내 캐릭터') && !mig.includes("'캐릭터 화면에서 스탯"), '튜토리얼 표시 문구 정비');

// ---------- 2) 로컬 로직 — 위치 정규화·낙관적 반영·DB 병합 ----------
assert.deepEqual(D.sanitizeNameplatePos(null, null), { x: null, y: null }, 'null 은 기본 위치');
assert.deepEqual(D.sanitizeNameplatePos(undefined, 30), { x: null, y: null }, '한쪽만 없으면 기본 위치');
assert.deepEqual(D.sanitizeNameplatePos('abc', 30), { x: null, y: null }, '숫자 아니면 기본 위치');
assert.deepEqual(D.sanitizeNameplatePos(150, -20), { x: 100, y: 0 }, '0~100 클램프');
assert.deepEqual(D.sanitizeNameplatePos(33.333, 66.666), { x: 33.33, y: 66.67 }, '소수 둘째 자리');
let st = D.emptyDiamondStore();
assert.equal(D.userDiamondStore(st, 'u1').nameplateX, null, '기본 nameplateX null');
assert.equal(D.userDiamondStore(st, 'u1').nameplateY, null, '기본 nameplateY null');
st = D.withNameplatePos(st, 'u1', 31.5, 17.25);
assert.equal(D.userDiamondStore(st, 'u1').nameplateX, 31.5);
assert.equal(D.userDiamondStore(st, 'u1').nameplateY, 17.25);
// 문구·장착 변경 후에도 위치 보존
st = D.withNameplateText(st, 'u1', '챔피언 지점');
const bought = D.purchaseDiamondItem(st, 'u1', 'np_black_gold_ltd', 5000);
assert.equal(bought.ok, true, '명패 구매');
st = bought.state;
assert.equal(D.userDiamondStore(st, 'u1').nameplateX, 31.5, '다른 변경 후 위치 보존');
// DB 병합 — nameplateX/Y
const merged = D.mergeDbUserCosmetics(st, 'u1', { owned: ['np_black_gold_ltd'], equipped: { nameplate: 'np_black_gold_ltd' }, equippedSkins: {}, nameplateText: '동혁', nameplateX: 42.5, nameplateY: 22.25 });
assert.equal(D.userDiamondStore(merged, 'u1').nameplateX, 42.5, 'DB nameplateX 병합');
assert.equal(D.userDiamondStore(merged, 'u1').nameplateY, 22.25, 'DB nameplateY 병합');
assert.equal(D.userDiamondStore(merged, 'u1').nameplateText, '동혁', 'DB nameplateText 유지');
const mergedSnake = D.mergeDbUserCosmetics(st, 'u1', { owned: [], equipped: {}, equippedSkins: {}, nameplate_x: 12, nameplate_y: 88 });
assert.equal(D.userDiamondStore(mergedSnake, 'u1').nameplateX, 12, 'snake_case nameplate_x 병합');
assert.equal(D.userDiamondStore(mergedSnake, 'u1').nameplateY, 88);
const mergedReset = D.mergeDbUserCosmetics(merged, 'u1', { owned: [], equipped: {}, equippedSkins: {}, nameplateX: null, nameplateY: null });
assert.equal(D.userDiamondStore(mergedReset, 'u1').nameplateX, null, 'DB null 이면 기본 위치 리셋');
st = D.withNameplatePos(st, 'u1', null, null);
assert.equal(D.userDiamondStore(st, 'u1').nameplateX, null, 'withNameplatePos null 리셋');
// localStorage 정규화 라운드트립
const norm = D.normalizeDiamondStore(JSON.parse(JSON.stringify(merged)));
assert.equal(D.userDiamondStore(norm, 'u1').nameplateX, 42.5, '정규화 후 위치 보존');

// ---------- 3) RPC 어댑터 ----------
assert.ok(cosmeticLib.includes('export function setNameplatePosDb') && cosmeticLib.includes("'set_nameplate_pos'") && cosmeticLib.includes('p_x') && cosmeticLib.includes('p_y'), 'cosmetics.ts: setNameplatePosDb');
assert.ok(cosmeticLib.includes('set_nameplate_pos') && cosmeticLib.includes('isMissingCosmeticsError'), 'cosmetics.ts: missing 감지에 set_nameplate_pos 포함');

// ---------- 4) main.jsx — 저장 핸들러·공개 로스터 위치·props ----------
assert.ok(main.includes('withNameplatePos') && main.includes('sanitizeNameplatePos') && main.includes('setNameplatePosDb'), 'main: 위치 헬퍼 import');
assert.ok(main.includes('async function handleSaveNameplatePos(x,y)'), 'main: handleSaveNameplatePos');
assert.ok(main.includes('updateDiamondStore(withNameplatePos(diamondStoreRef.current,uid,clean.x,clean.y));'), 'main: 낙관적 반영');
assert.ok(main.includes('updateDiamondStore(withNameplatePos(diamondStoreRef.current,uid,prev.nameplateX,prev.nameplateY));'), 'main: 실패 시 이전 위치 복귀');
assert.ok(main.includes('const npPosSeqRef=useRef(0);'), 'main: 연속 저장 경합 가드');
assert.ok(main.includes('const pos=sanitizeNameplatePos(pn.x,pn.y);') && main.includes('x:pos.x,y:pos.y};'), 'main: 공개 로스터 nameplate x/y');
assert.ok(main.includes('const nameplatePosFor=id=>{'), 'main: nameplatePosFor');
assert.ok(main.includes('nameplatePos={nameplatePosFor(selectedGrowthMemberId)} onSaveNameplatePos={handleSaveNameplatePos}'), 'main: CharacterTab 위치 props');
assert.ok(main.includes('장착 완료! 보관함에서 확인해 보세요.'), 'main: 장착 완료 안내 → 보관함');
assert.ok(!main.includes('장착 완료! 캐릭터에서 확인해 보세요.'), 'main: 옛 캐릭터에서 확인 문구 제거');
assert.ok(!main.includes('캐릭터에서 확인') && !v46.includes('캐릭터 화면에서'), '옛 캐릭터 화면/확인 문구 제거');

// ---------- 5) CharacterTab — 롱프레스 450ms·10px·pointer capture·클램프·해제·타인 읽기 전용 ----------
for (const needle of [
  'nameplatePos = null, onSaveNameplatePos,',
  'const NP_LONG_PRESS_MS = 450;',
  'const npEditable = !!(isSelf && !publicMode && nameplateItem && typeof onSaveNameplatePos === \'function\');',
  'layer.setPointerCapture(pointerId)',
  'navigator.vibrate(20)',
  '>= 10) { npPressRef.current = null; return; }',
  '>= 10) npStopPress();',
  'onPointerDown={npEditable ? onNpPointerDown : undefined}',
  'onContextMenu={npEditable ? (e) => e.preventDefault() : undefined}',
  'const measureNpSafe = useCallback(() => {',
  'const resolveNpPos = useCallback((px, py) => {',
  'const forb = collectNpObstacles().map((ob) => ({',
  'root.querySelectorAll(\'.lobby-rail .lobby-rail-btn\')',
  'const xPct = Math.round(Math.max(0, Math.min(100, (cur.x / b.W) * 100)) * 100) / 100;',
  'const yPct = Math.round(Math.max(0, Math.min(100, (cur.y / b.H) * 100)) * 100) / 100;',
  'Promise.resolve(onSaveNameplatePos(xPct, yPct)).then((r) => {',
  'const collectNpObstacles = useCallback(() => {',
  'if (npRemeasureRef.current) npRemeasureRef.current();',
  'data-np-safe={npBox ?',
  'data-np-editing={npEditing ? \'1\' : \'0\'}',
  'data-np-pos={npHasCustomPos ? nameplatePos.x + \',\' + nameplatePos.y : \'\'}',
  'className="np-safe-guide"',
  'const npHintPos = (() => {',
  '원하는 곳으로 옮기고 놓아주세요',
  'data-np-hint="1"',
  'transform: \'translate(-50%, -50%)\' + (npEditing ? \' scale(1.06)\' : \'\')',
]) assert.ok(charTab.includes(needle), 'CharacterTab: ' + needle.slice(0, 64));
assert.ok(charTab.includes('<Nameplate item={nameplateItem} text={nameplateText} fallback={nameplateFallback} variant="lobby" />'), '기존 Nameplate 렌더 유지');
assert.ok(!charTab.includes('캐릭터 화면에서만'), '주석 문구 정비');

// ---------- 5b) v75.1 — 드롭(pointerup) 즉시 편집 모드 종료 · 토스트 · 보관함 기본 위치로 ----------
const upBlock = charTab.slice(charTab.indexOf('const onNpPointerUp = (e) => {'), charTab.indexOf('// v75.1: pointercancel'));
assert.ok(upBlock.includes('if (!wasDragging) return;'), 'pointerup: 드래그 아니면 종료');
assert.ok(upBlock.includes('npExitEditing();'), 'pointerup: 즉시 편집 모드 종료');
assert.ok(upBlock.indexOf('npExitEditing();') < upBlock.indexOf('onSaveNameplatePos(xPct, yPct)'), 'pointerup: 편집 종료가 저장보다 먼저(같은 틱)');
assert.ok(upBlock.includes('showNpToast(\'명패 위치를 저장했어요\')'), 'pointerup: 저장 확인 토스트');
assert.ok(upBlock.includes('if (r && r.ok === false) return;'), '저장 실패 시에는 성공 토스트 안 띄움');
assert.ok(!charTab.includes('npFinishEditing'), '바깥 탭 백드롭 종료 핸들러 제거');
assert.ok(!charTab.includes('np-edit-backdrop'), 'CharacterTab: 백드롭 렌더 제거');
assert.ok(!charTab.includes('np-edit-reset') && !charTab.includes('npResetPos'), 'CharacterTab: 안내 알약의 기본 위치로 버튼 제거');
assert.ok(charTab.includes('onLostPointerCapture={npEditable ? onNpPointerCancel : undefined}'), '캡처 상실도 편집 종료');
assert.ok(charTab.includes('if (p.dragging) npExitEditing();'), 'pointercancel 시 편집 종료');
assert.ok(charTab.includes('const [npToast, setNpToast] = useState(\'\');') && charTab.includes('className="np-save-toast" role="status" data-np-toast="1"'), '로비 저장 토스트 렌더');
assert.ok(main.includes('nameplatePos={selectedGrowthMemberId===diamondUid?nameplatePosFor(selectedGrowthMemberId):null} onSaveNameplatePos={handleSaveNameplatePos}'), 'main: 보관함에 위치·되돌리기 핸들러 전달');
for (const needle of [
  'nameplatePos = null, onSaveNameplatePos,',
  'const npHasCustomPos = !!(nameplatePos && nameplatePos.x != null && nameplatePos.y != null);',
  'onSaveNameplatePos(null, null)',
  'data-np-pos-reset="1"',
  "'기본 위치로'}</button>",
  'showFlash(\'명패를 기본 위치로 되돌렸어요\', true);',
]) assert.ok(closet.includes(needle), 'CharacterClosetSheet(v75.1): ' + needle.slice(0, 60));
assert.ok(closet.includes('{npHasCustomPos && (') && closet.indexOf('{npHasCustomPos && (') < closet.indexOf('data-np-pos-reset="1"'), '기본 위치로 줄은 옮긴 위치일 때만');

// ---------- 6) CSS — z-index 상승(배경·날씨 위, 레일·시트 아래) + 이동 모드 스타일 ----------
const zMatch = /\.character-tab\.lobby > \.lobby-nameplate-layer\{z-index:(\d+)\}/.exec(css);
assert.ok(zMatch, 'CSS: 로비 직속 명패 레이어 z-index 규칙');
const npZ = Number(zMatch[1]);
assert.ok(npZ > 9, '명패 z-index(' + npZ + ') > char-stage::after 그라데이션(9)');
assert.ok(npZ > 4, '명패 z-index(' + npZ + ') > 날씨효과 앞 레이어(4)');
assert.ok(npZ > 1, '명패 z-index(' + npZ + ') > BgLiveFx(1)');
assert.ok(npZ > 24, '명패 z-index(' + npZ + ') > 말풍선(24)');
assert.ok(npZ < 75, '명패 z-index(' + npZ + ') < 시트/모달(75+) 보다 아래');
assert.ok(charTab.includes('      </section>\n\n        {/* v74 팀 이름 명패'), '명패 레이어가 .char-stage 밖(로비 직속)으로 이동');
assert.ok(css.includes('.lobby-nameplate-layer.is-np-editable{pointer-events:auto;cursor:grab;touch-action:none;'), 'CSS: 편집 가능 커서·터치 스크롤 차단');
assert.ok(css.includes('.lobby-nameplate-layer.is-np-editing .nameplate{') && css.includes('0 0 0 2.5px #FDE047'), 'CSS: 이동 모드 골드 강조·그림자');
assert.ok(css.includes('.np-safe-guide{') && css.includes('border:1.5px dashed rgba(253,224,71,.92)'), 'CSS: 점선 골드 가이드');
assert.ok(css.includes('.np-edit-hint{') && css.includes('.np-editor-pos-reset{') && css.includes('.np-editor-pos-reset:disabled{') && css.includes('.np-save-toast{'), 'CSS: 안내·저장 토스트·보관함 기본 위치로 버튼');
assert.ok(!css.includes('.np-edit-reset') && !css.includes('.np-edit-backdrop'), 'CSS: v75 고정 알약 버튼·백드롭 제거');
assert.ok(css.includes('.np-edit-hint{') && css.includes('pointer-events:none;') && !css.includes('.np-edit-reset'), 'CSS: 드래그 중 안내는 입력을 가로채지 않는다');
assert.ok(css.includes('.character-tab.lobby.is-np-editing .lobby-quote{visibility:hidden!important'), 'CSS: 이동 중 말풍선 숨김');
assert.ok(css74.includes('.lobby-nameplate-layer{') && css74.includes('z-index:8'), 'v74 기본 레이어 규칙 유지(위에서 z12 로 덮음)');
for (const mm of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
  let i = mm.index + mm[0].length; let depth = 1; const start = i;
  while (i < css.length && depth > 0) { if (css[i] === '{') depth += 1; else if (css[i] === '}') depth -= 1; i += 1; }
  const body = css.slice(start, i - 1).replace(/transform:[^;}]*/g, '');
  assert.ok(!/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(body), '키프레임 ' + mm[1] + ': layout 속성 애니메이션 0');
}

// ---------- 7) 금지어 0 ----------
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of ['src/style-v75.css', 'supabase/migrations/202701020014_v75_nameplate_position.sql']) {
  const txt = read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}

console.log('✓ v75 tests passed: 명패 꾹 눌러서(450ms) 이동 모드·10px 취소·pointer capture·안전 클램프(HUD/도크/레일/말풍선)·놓으면 set_nameplate_pos 저장·실패 복귀·타인 로비 읽기 전용 · 공개 로스터 nameplate{x,y} · 명패 z25(로비 직속 · 배경·날씨·말풍선 위, 시트 아래) · 보관함 라벨 문구 정비 · v75.1 드롭 즉시 편집 종료·저장 토스트·보관함 기본 위치로 · sw team-okr-v78');
