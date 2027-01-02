// v76 — ① 말풍선 디자인 9종(무료 기본 1 = 클래식 화이트 = 현행 그대로 + 유료 8종 · slot 'bubble')
//          ② 하위 팀원 1/4(월) 맞춤 미션 미리보기 권한 오픈 (관리자 전원 · 팀장·리더 본인+하위 팀 재귀 · 일반 본인)
//          ③ 보관함 7탭 · 다이아 스토어 6탭 부드러운 횡스크롤 탭
//          ④ 구매 확인/장착 모달(.dc-preview) 배경·캐릭터 미리보기 레이어 버그 수정
//  · DB 202701020015: cosmetic_items.bubble 9종 · user_cosmetic_store 무변경 · buy/equip/migrate 슬롯 확장
//    · get_branch_public_roster bubble text · preview_daily_missions 권한 확장 · get_daily_mission_preview_members RPC
//  · sw team-okr-v77 · 점검 모드 ON 유지 · 불변 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v76-test-'));
const outFile = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020015_v76_bubbles_mission_preview.sql');
const charTab = read('src/components/CharacterTab.jsx');
const closet = read('src/components/CharacterClosetSheet.jsx');
const store = read('src/components/DiamondStorePanel.jsx');
const bubble = read('src/components/Bubble.jsx');
const daily = read('src/components/DailyMissionTrack.jsx');
const css = read('src/style-v76.css');
const css3 = read('src/style-v3.css');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v77'"), 'sw.js team-okr-v77');
assert.ok(!sw.includes('team-okr-v76'), 'sw.js v76 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v76.mjs'), 'package.json test 에 v76 포함');
assert.equal(readdirSync('supabase/migrations').length, 44, '마이그레이션 44개 (v76 1개 추가)');
assert.ok(main.includes("import './style-v76.css';"), 'main.jsx: style-v76.css import');
assert.ok(existsSync('src/components/Bubble.jsx') && existsSync('src/style-v76.css') && existsSync('scripts/test-v76.mjs'), 'v76 신규 파일 존재');

// ---------- 1) 마이그레이션 — 말풍선 9종 · 슬롯 확장 · 공개 로스터 bubble · 미리보기 권한 ----------
for (const needle of [
  "check (slot = any (array['skin','bg','aura','frame','particle','tap_fx','companion','ambient','nameplate','bubble']::text[]))",
  "('bubble_white_classic','bubble',null,0,0,'클래식 화이트','COMMON',true)",
  "('bubble_soft_cream','bubble',null,200,0,'소프트 크림 페이퍼','COMMON',true)",
  "('bubble_cool_mist','bubble',null,200,0,'쿨 미스트 그레이','COMMON',true)",
  "('bubble_navy_slate','bubble',null,500,0,'네이비 슬레이트','RARE',true)",
  "('bubble_champion_sky','bubble',null,500,0,'챔피언 스카이','RARE',true)",
  "('bubble_champagne_ivory','bubble',null,1000,0,'샴페인 아이보리 골드','EPIC',true)",
  "('bubble_dark_charcoal','bubble',null,1000,0,'다크 차콜 헤어라인','EPIC',true)",
  "('bubble_black_gold','bubble',null,2000,0,'블랙×골드 리미티드','LEGEND',true)",
  "('bubble_full_gold','bubble',null,2000,0,'풀 골드 크라운 버블','LEGEND',true)",
  "where e.key in ('bg', 'skin', 'ambient', 'tap_fx', 'nameplate', 'bubble');",
  "if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx', 'nameplate', 'bubble') then",
  "jsonb_build_object('bg', 'bg_default', 'nameplate', 'np_white_acrylic', 'bubble', 'bubble_white_classic')",
  'returns table(user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb, ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[], season_level integer, season_xp integer, top_stat text, report_month text, nameplate jsonb, bubble text)',
  "select s.equipped ->> 'bubble' into v_b_id from public.user_cosmetic_store s where s.user_id = rec.id;",
  "v_b_id := 'bubble_white_classic';",
  'bubble := v_b_id;',
  "if v_target <> v_uid and not public.is_admin() then",
  "and p.team_id = any(private.manageable_team_ids())",
  "raise exception '본인과 하위 팀원의 일간 미션만 미리볼 수 있습니다.';",
  'create function public.get_daily_mission_preview_members()',
  'returns table(user_id uuid, full_name text, team_id uuid, team_name text, is_self boolean)',
  "where p.status = 'approved' and p.team_id is not null and p.id <> v_uid",
  "where p.status = 'approved' and (p.id = v_uid or p.team_id = any(v_scope))",
  'order by (p.id = v_uid) desc, t.name nulls last, p.full_name nulls last, p.id;',
  'revoke all on function public.get_daily_mission_preview_members() from public, anon;',
  'grant execute on function public.get_daily_mission_preview_members() to authenticated;',
  'revoke all on function public.preview_daily_missions(date, uuid) from public, anon;',
  'grant execute on function public.preview_daily_missions(date, uuid) to authenticated;',
  'revoke all on function public.get_branch_public_roster() from public, anon;',
  'grant execute on function public.get_branch_public_roster() to authenticated;',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));

const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!/update\s+public\./.test(migCode), '기존 행 UPDATE 0건');
for (const t of ['reward_inbox', 'point_ledger', 'daily_performance_reports', 'shop_orders', 'title_earn_history', 'baseline_unlocked_titles', 'point_balances']) {
  assert.ok(!migCode.includes('alter table public.' + t) && !migCode.includes('insert into public.' + t) && !migCode.includes('update public.' + t), '불변 테이블 무변경: ' + t);
}
assert.equal((migCode.match(/insert into public\.cosmetic_items/g) || []).length, 1, '말풍선 카탈로그 upsert 1회');
assert.ok(mig.includes('revoke all on function public.equip_cosmetic_item(text, boolean) from public, anon;') && mig.includes('grant execute on function public.equip_cosmetic_item(text, boolean) to authenticated;'), 'equip 권한 유지');
assert.ok(mig.includes('revoke all on function public.buy_cosmetic_item(text, integer) from public, anon;') && mig.includes('grant execute on function public.buy_cosmetic_item(text, integer) to authenticated;'), 'buy 권한 유지');
assert.ok(mig.includes('revoke all on function public.migrate_cosmetics(text[], jsonb, jsonb) from public, anon;') && mig.includes('grant execute on function public.migrate_cosmetics(text[], jsonb, jsonb) to authenticated;'), 'migrate 권한 유지');

// ---------- 2) JS 카탈로그 ↔ SQL 1:1 (말풍선 9종) ----------
const BUB = D.DIAMOND_ITEMS.filter((it) => it.slot === 'bubble');
assert.equal(BUB.length, 9, '말풍선 9종');
assert.equal(BUB.filter((it) => it.price === 0).length, 1, '무료 기본 1종');
assert.equal(D.DIAMOND_ITEM_MAP.bubble_white_classic.price, 0);
assert.equal(D.DIAMOND_ITEM_MAP.bubble_white_classic.rarity, 'COMMON');
assert.equal(D.DIAMOND_DEFAULTS.bubble, 'bubble_white_classic', '기본 말풍선 = 클래식 화이트');
for (const rar of ['COMMON', 'RARE', 'EPIC', 'LEGEND']) {
  for (const it of BUB.filter((x) => x.rarity === rar && x.price > 0)) {
    const re = new RegExp("\\('" + it.id + "','bubble',null," + it.price + ",0,'" + it.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "','" + it.rarity + "',true\\)");
    assert.ok(re.test(mig), 'SQL 1:1: ' + it.id);
  }
}
assert.equal(BUB.filter((it) => it.price > 0 && it.rarity === 'COMMON').length, 2, 'COMMON 유료 2종');
assert.equal(BUB.filter((it) => it.rarity === 'RARE').length, 2, 'RARE 2종');
assert.equal(BUB.filter((it) => it.rarity === 'EPIC').length, 2, 'EPIC 2종');
assert.equal(BUB.filter((it) => it.rarity === 'LEGEND').length, 2, 'LEGEND 2종');
for (const it of BUB.filter((x) => x.price > 0)) {
  const want = { COMMON: 200, RARE: 500, EPIC: 1000, LEGEND: 2000 }[it.rarity];
  assert.equal(it.price, want, it.rarity + ' ' + want + '💎 ' + it.id);
}
const ART_KEYS = ['white_classic', 'soft_cream', 'cool_mist', 'navy_slate', 'champion_sky', 'champagne_ivory', 'dark_charcoal', 'black_gold_ltd', 'full_gold_crown'];
assert.deepEqual(BUB.map((it) => it.art), ART_KEYS, '말풍선 아트 9종 키');
assert.deepEqual(D.DIAMOND_SLOT_ORDER, ['bg', 'ambient', 'tap_fx', 'nameplate', 'bubble'], '장착 슬롯 순서에 bubble');
assert.equal(D.DIAMOND_SLOT_LABEL.bubble, '말풍선');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선'], '스토어 6탭');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.slot), ['skin', 'bg', 'ambient', 'tap_fx', 'nameplate', 'bubble']);
assert.equal(D.DIAMOND_ITEMS.length, 43, '꾸미기 43종');
assert.equal(D.ALL_STORE_ITEMS.length, 143, '스토어 전체 143종 (스킨 100 + 꾸미기 43)');
assert.equal(typeof D.BUBBLE_SAMPLE_TEXT, 'string');

// ---------- 3) 말풍선 구매·장착·해제 로컬 로직 ----------
let st = D.emptyDiamondStore();
assert.equal(D.isDiamondOwned(st, 'u1', 'bubble_white_classic'), true, '무료 기본 말풍선은 전원 보유');
assert.equal(D.equippedDiamondsOf(st, 'u1').bubble.id, 'bubble_white_classic', '기본 장착 = 클래식 화이트');
let r = D.purchaseDiamondItem(st, 'u1', 'bubble_black_gold', 5000);
assert.equal(r.ok, true, 'LEGEND 말풍선 구매');
assert.equal(r.balance, 3000);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').bubble.id, 'bubble_black_gold', '구매 즉시 장착');
assert.equal(D.diamondSpentOf(st, 'u1'), 2000);
assert.equal(D.userDiamondStore(st, 'u1').equipped.bubble, 'bubble_black_gold');
r = D.toggleDiamondItem(st, 'u1', 'bubble_black_gold');
assert.equal(r.reverted, true, '유료 말풍선 토글 → 기본 복귀');
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').bubble.id, 'bubble_white_classic', '해제 시 기본 말풍선');
assert.equal(D.toggleDiamondItem(st, 'u1', 'bubble_white_classic').changed, false, '무료 기본 말풍선 토글은 no-op');
assert.equal(D.toggleDiamondItem(st, 'u1', 'bubble_full_gold').ok, false, '미보유 말풍선 장착 불가');
assert.equal(D.purchaseDiamondItem(st, 'u1', 'bubble_full_gold', 100).ok, false, '다이아 부족 차단');
// 다른 슬롯(명패·배경)은 말풍선 구매·장착에 영향 없음 (슬롯당 1개)
r = D.buyDiamondItem(st, 'u1', 'bubble_navy_slate', 5000);
assert.equal(r.ok, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').bubble.id, 'bubble_navy_slate');
assert.equal(D.equippedDiamondsOf(st, 'u1').nameplate.id, 'np_white_acrylic');
assert.equal(D.equippedDiamondsOf(st, 'u1').bg.id, 'bg_default');
// DB 병합 — bubble equipped 포함
const merged = D.mergeDbUserCosmetics(st, 'u1', { owned: ['bubble_black_gold'], equipped: { bubble: 'bubble_black_gold' }, equippedSkins: {} });
assert.equal(D.equippedDiamondsOf(merged, 'u1').bubble.id, 'bubble_black_gold', 'DB equipped.bubble 병합');
// 오염 상태 정규화 — 알 수 없는 bubble id 제거
const dirty = D.normalizeEquipped({ bubble: 'bubble_unknown_thing', nameplate: 'np_white_acrylic' });
assert.equal(dirty.bubble, undefined, '알 수 없는 bubble id 제거');
assert.equal(dirty.nameplate, 'np_white_acrylic');

// ---------- 4) UI — 로비 말풍선 · 미리보기 컴포넌트 ----------
assert.ok(charTab.includes("import { BubbleLobbyFx } from './Bubble'"), 'CharacterTab: BubbleLobbyFx import');
assert.ok(charTab.includes("equipped.bubble && equipped.bubble.slot === 'bubble'"), 'CharacterTab: 장착 말풍선 사용');
assert.ok(charTab.includes("data-bubble-id={bubbleId}") && charTab.includes("data-bubble-art={bubbleArt}") && charTab.includes("data-bubble-rarity={bubbleRarity}"), '로비 말풍선 data-bubble 속성');
assert.ok(charTab.includes('<BubbleLobbyFx item={bubbleItem} />'), 'LEGEND 스파클·크라운 장식');
assert.ok(bubble.includes('export default function Bubble') && bubble.includes('bq-tail') && bubble.includes('bq-text') && bubble.includes('bq-sparkles') && bubble.includes('bq-emblem'), 'Bubble.jsx: 꼬리·텍스트·스파클·엠블럼');
assert.ok(bubble.includes("art === 'full_gold_crown'") && bubble.includes("rarity === 'LEGEND'"), 'LEGEND 장식 조건');
// 클래식 화이트 = 현행 그대로 (v76 CSS 가 white_classic 을 덮지 않는다)
assert.ok(!css.includes('data-bubble-art="white_classic"'), '클래식 화이트는 v76 CSS 오버라이드 없음 (현행 그대로)');
assert.ok(css.includes('.bq{') && css.includes('border-radius:19px') && css.includes('rgba(255,255,255,.92)') && css.includes('#0F172A'), '미리보기 기본 = 클래식 화이트 스타일');
for (const art of ART_KEYS.slice(1)) {
  assert.ok(css.includes('.lobby-quote[data-bubble-art="' + art + '"]') && css.includes('.bq[data-bubble-art="' + art + '"]'), 'CSS 말풍선 아트: ' + art);
  assert.ok(css.includes('.lobby-quote[data-bubble-art="' + art + '"]::after') && css.includes('.bq[data-bubble-art="' + art + '"] .bq-tail'), 'CSS 꼬리 아트: ' + art);
}
assert.ok(css.includes('word-break:keep-all') && css.includes('-webkit-line-clamp:2'), '줄바꿈·고아 방지');
assert.ok(css.includes('@keyframes bqSheenSweep') && css.includes('@keyframes bqTwinkle'), '광택 스윕·스파클 키프레임');
assert.ok(css.includes('.bq-sparkles') && css.includes('.bq-emblem') && css.includes('.bq-sparkles i:nth-child(6)'), '스파클·엠블럼 스타일');
assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion 존중');
assert.ok(css.includes('.dp.dp-bubble-preview') && css.includes('.diamond-slot-badge.slot-bubble'), '스토어 말풍선 카드 미리보기 CSS');
// 스토어·보관함 미리보기 연결
assert.ok(store.includes("import Bubble, { BUBBLE_ART_FALLBACK } from './Bubble'") && store.includes("if (item.slot === 'bubble')") && store.includes('dp-bubble-preview') && store.includes('<Bubble item={item} variant="card"/>'), 'ItemPreview: 말풍선 미리보기');
assert.ok(store.includes('<BuyEquipModal'), '구매 직후 BuyEquipModal 연결 유지');
assert.ok(closet.includes("<ItemPreview item={item} avatar={avatar} nameplateText={npDraft || nameplateText} nameplateFallback={npFallback}/>"), '보관함 말풍선 카드도 ItemPreview(말풍선 미리보기) 사용');

// ---------- 5) 하위 팀원 미리보기 권한 오픈 ----------
assert.ok(daily.includes('{members.length > 1 && !viewingOther && ('), 'DailyMissionTrack: 관리자 전용 게이트 제거 (서버가 범위 내 멤버만 내려줌)');
assert.ok(!daily.includes('{admin && members.length > 1 && !viewingOther'), 'DailyMissionTrack: admin && 조건 제거');
assert.ok(daily.includes('const targetMember = viewingOther ? (dashUserId || \'\') : (previewMemberId || \'\');'), 'DailyMissionTrack: 리더도 선택 팀원 미리보기 대상 사용');
assert.ok(daily.includes("members={previewMembers} memberId={previewMemberId || ''} viewingOther={viewingOther}"), 'PreviewTrack memberId 전달');
assert.ok(!daily.includes('function PreviewTrack({ view, loading, error, date, members, memberId, admin,'), 'PreviewTrack admin prop 제거');
assert.ok(main.includes("db.rpc('get_daily_mission_preview_members')"), 'main: 미리보기 멤버 RPC 호출');
assert.ok(main.includes('async function refreshV46PreviewMembers()') && main.includes('refreshV46PreviewMembers();') && main.includes('setV46PreviewMember(\'\');'), 'main: 로그인 시 미리보기 멤버 목록 갱신');
assert.ok(main.includes('const [v46PreviewMembersDb,setV46PreviewMembersDb]=useState(null);'), 'main: 미리보기 멤버 DB 상태');
assert.ok(main.includes('const v46PreviewMemberId=v46PreviewMembers.length?(v46PreviewMembers.some(m=>m.id===v46PreviewMember)?v46PreviewMember:v46PreviewMembers[0].id):\'\';'), 'main: 미리보기 기본 선택 = 목록 첫 멤버(리더는 본인)');
assert.ok(main.includes('const publicBubbleOf=id=>') && main.includes('const pb=publicBubbleOf(id);if(pb)eq.bubble=pb;'), 'main: 타인 로비 공개 로스터 bubble 반영');
assert.ok(main.includes('const publicBubbleOf=id=>{const row=id?publicRosterById[id]:null;const b=row&&row.bubble;if(typeof b===\'string\'){const it=DIAMOND_ITEM_MAP[b];if(it&&it.slot===\'bubble\')return it;}'), 'main: 공개 로스터 bubble id 검증');

// ---------- 6) 횡스크롤 탭 — 보관함 7탭 · 스토어 6탭 ----------
assert.ok(closet.includes("{ slot: 'bubble', label: '말풍선' }"), '보관함 7탭 말풍선');
assert.ok(closet.includes('closet-segment-7') && closet.includes('aria-label="보관함 7탭: 캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선"'), '보관함 7탭 세그먼트');
assert.ok(closet.includes('scrollIntoView({ behavior: \'smooth\', inline: \'center\', block: \'nearest\' })'), '보관함 탭 클릭 시 가운데 정렬');
assert.ok(closet.includes("it.slot === 'bubble'"), '보관함 보유 합계에 말풍선 포함');
assert.ok(css.includes('.closet-segment.closet-segment-7{') && css.includes('overflow-x:auto') && css.includes('-webkit-overflow-scrolling:touch') && css.includes('scrollbar-width:none'), 'CSS: 보관함 횡스크롤');
assert.ok(css.includes('.diamond-chips.diamond-store-tabs[data-tab-count="6"]{') && css.includes('.diamond-store-tabs[data-tab-count="6"] button{'), 'CSS: 스토어 6탭 횡스크롤');
assert.ok(css.includes('flex:0 0 auto') && css.includes('white-space:nowrap') && css.includes('scroll-snap-align:center'), 'CSS: 탭 넉넉한 폭·줄바꿈 금지');
assert.ok(css.includes('-webkit-mask-image:linear-gradient(90deg,#000 0,#000 calc(100% - 22px),transparent 100%)') && css.includes('-webkit-mask-image:linear-gradient(90deg,#000 0,#000 calc(100% - 24px),transparent 100%)'), 'CSS: 우측 페이드 엣지(다음 탭 인지)');
assert.ok(css.includes('.closet-segment-7::-webkit-scrollbar{display:none;height:0}') && css.includes('.diamond-store-tabs[data-tab-count="6"]::-webkit-scrollbar{display:none;height:0}'), 'CSS: 스크롤바 숨김');
assert.ok(store.includes('scrollIntoView({ behavior: \'smooth\', inline: \'center\', block: \'nearest\' })'), '스토어 탭 클릭 시 가운데 정렬');
assert.ok(store.includes('aria-label="꾸미기 카테고리 (6탭: 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선)"'), '스토어 6탭 aria-label');

// ---------- 7) 구매 확인/장착 모달 미리보기 레이어 버그 수정 ----------
assert.ok(css3.includes('.dc-preview > img{display:block;max-width:100%;max-height:100%;object-fit:contain;width:auto;height:100%}'), 'style-v3: .dc-preview > img 로 직접 자식만 (중첩 .dp 이미지 보호)');
assert.ok(!css3.includes('.dc-preview img{display:block;max-width:100%'), 'style-v3: 기존 .dc-preview img 전체 선택자 제거');
assert.ok(css.includes('.dc-preview .dp img.dp-bg-art,.beq-preview .dp img.dp-bg-art{') && css.includes('position:absolute;inset:0;width:100%;height:100%') && css.includes('object-fit:cover;object-position:50% 60%'), 'CSS: 모달 미리보기 배경 absolute inset:0 100% cover');
assert.ok(css.includes('.dc-preview .dp img.dp-char,.beq-preview .dp img.dp-char{left:50%;transform:translateX(-50%)'), 'CSS: 모달 미리보기 캐릭터 중앙 정렬');
assert.ok(css.includes('.dc-preview .dp,.beq-preview .dp{position:relative;overflow:hidden;height:100%;width:auto;max-width:100%;max-height:100%;aspect-ratio:4/3}'), 'CSS: 모달 미리보기 박스가 미리보기 높이를 100% 채움');
assert.ok(css.includes('.dc-preview .dp img.dp-amb-char') && css.includes('.dc-preview .dp img.dp-tapfx-char'), 'CSS: 날씨효과·탭이펙트 캐릭터 중앙 보호');

// ---------- 8) 금지어 · 키프레임 레이아웃 애니메이션 0 ----------
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of ['src/style-v76.css', 'premigration', 'src/components/Bubble.jsx']) {
  const txt = f === 'premigration' ? mig : read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}
for (const mm of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
  let i = mm.index + mm[0].length; let depth = 1; const start = i;
  while (i < css.length && depth > 0) { if (css[i] === '{') depth += 1; else if (css[i] === '}') depth -= 1; i += 1; }
  const body = css.slice(start, i - 1).replace(/transform:[^;}]*/g, '');
  assert.ok(!/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(body), '키프레임 ' + mm[1] + ': layout 속성 애니메이션 0');
}

console.log('✓ v76 tests passed: 말풍선 9종(무료 1=클래식 화이트 현행 그대로 + 유료 8 · 200/500/1000/2000💎 · EPIC/LG 시머·스파클·크라운) · 공개 로스터 bubble · 하위 팀원 미리보기 권한(관리자·팀장·리더 재귀) · get_daily_mission_preview_members · 보관함 7탭·스토어 6탭 횡스크롤 · dc-preview 배경/캐릭터 레이어 수정 · sw team-okr-v77');
