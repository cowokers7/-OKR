// Unit tests for src/lib/diamonds.ts (diamond earnings + local store adapter) — v60
// Run: node scripts/test-diamonds.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-diamonds-test-'));
const outFile = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const D = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

// 1) catalog v76: 배경 9(무료 기본 1 + 유료 8) · 날씨효과 8 · 탭이펙트 8 · 명패 9(무료 기본 1 + 유료 8) · 말풍선 9(무료 기본 1 + 유료 8) = 43종 · 6탭
assert.equal(D.DIAMOND_ITEMS.length, 43);
const bySlot = D.DIAMOND_ITEMS.reduce((m, it) => { m[it.slot] = (m[it.slot] || 0) + 1; return m; }, {});
assert.deepEqual(bySlot, { bg: 9, ambient: 8, tap_fx: 8, nameplate: 9, bubble: 9 });
assert.equal(bySlot.aura, undefined, 'v60: 오라 카탈로그 제외');
assert.equal(bySlot.companion, undefined, 'v60: 동반자 카탈로그 제외');
assert.equal(bySlot.frame, undefined, 'v57: 프레임 카탈로그 삭제');
assert.equal(bySlot.particle, undefined, 'v58: 파티클 슬롯은 오라로 편입');
for (const fid of ['frame_default', 'frame_neon', 'frame_gold', 'particle_none']) assert.equal(D.DIAMOND_ITEM_MAP[fid], undefined);
assert.deepEqual([...D.DIAMOND_SLOT_ORDER].sort(), ['ambient', 'bg', 'bubble', 'nameplate', 'tap_fx']);
assert.equal(D.DIAMOND_ITEMS.some((it) => it.slot === 'badge'), false);
assert.equal(D.ALL_STORE_ITEMS.length, 143); // 스킨 100 + 꾸미기 43
assert.equal(D.SKIN_STORE_ITEMS.length, 100);
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선']);
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.slot), ['skin', 'bg', 'ambient', 'tap_fx', 'nameplate', 'bubble']);
const price = (id) => D.DIAMOND_ITEM_MAP[id].price;
const rarity = (id) => D.DIAMOND_ITEM_MAP[id].rarity;
const item = (id) => D.DIAMOND_ITEM_MAP[id];
// 배경 가격·등급
assert.equal(price('bg_default'), 0); assert.equal(rarity('bg_default'), 'COMMON');
assert.equal(price('bg_studio_royal'), 300); assert.equal(rarity('bg_studio_royal'), 'COMMON');
assert.equal(price('bg_ivory_lounge'), 350); assert.equal(rarity('bg_ivory_lounge'), 'COMMON');
assert.equal(price('bg_seongsu_cafe'), 650); assert.equal(rarity('bg_seongsu_cafe'), 'RARE');
assert.equal(price('bg_cherry_blossom'), 800); assert.equal(rarity('bg_cherry_blossom'), 'RARE');
assert.equal(price('bg_hangang_sunset'), 1300); assert.equal(rarity('bg_hangang_sunset'), 'EPIC');
assert.equal(price('bg_seoul_rooftop'), 1500); assert.equal(rarity('bg_seoul_rooftop'), 'EPIC');
assert.equal(price('bg_award_stage'), 2400); assert.equal(rarity('bg_award_stage'), 'LEGEND');
assert.equal(price('bg_paris_terrace'), 2800); assert.equal(rarity('bg_paris_terrace'), 'LEGEND');
// 날씨효과
assert.equal(price('amb_soft_dust'), 200); assert.equal(rarity('amb_soft_dust'), 'COMMON');
assert.equal(price('amb_spring_rain'), 300); assert.equal(rarity('amb_spring_rain'), 'COMMON');
assert.equal(price('amb_cherry_petals'), 550); assert.equal(rarity('amb_cherry_petals'), 'RARE');
assert.equal(price('amb_summer_sunbeam'), 650); assert.equal(rarity('amb_summer_sunbeam'), 'RARE');
assert.equal(price('amb_autumn_leaves'), 1050); assert.equal(rarity('amb_autumn_leaves'), 'EPIC');
assert.equal(price('amb_first_snow'), 1200); assert.equal(rarity('amb_first_snow'), 'EPIC');
assert.equal(price('amb_winter_snowfall'), 2000); assert.equal(rarity('amb_winter_snowfall'), 'LEGEND');
assert.equal(price('amb_gold_confetti'), 2400); assert.equal(rarity('amb_gold_confetti'), 'LEGEND');
// 탭이펙트
assert.equal(price('tap_fx_white_pop'), 150); assert.equal(rarity('tap_fx_white_pop'), 'COMMON');
assert.equal(price('tap_fx_soft_ring'), 200); assert.equal(rarity('tap_fx_soft_ring'), 'COMMON');
assert.equal(price('tap_fx_blossom_pinch'), 400); assert.equal(rarity('tap_fx_blossom_pinch'), 'RARE');
assert.equal(price('tap_fx_soft_spark'), 500); assert.equal(rarity('tap_fx_soft_spark'), 'RARE');
assert.equal(price('tap_fx_gold_confetti'), 900); assert.equal(rarity('tap_fx_gold_confetti'), 'EPIC');
assert.equal(price('tap_fx_camera_flash'), 1100); assert.equal(rarity('tap_fx_camera_flash'), 'EPIC');
assert.equal(price('tap_fx_champagne_bubble'), 1700); assert.equal(rarity('tap_fx_champagne_bubble'), 'LEGEND');
assert.equal(price('tap_fx_gold_foil'), 2100); assert.equal(rarity('tap_fx_gold_foil'), 'LEGEND');
// 명패 9종 (v74) — 무료 기본 1 + 등급별 2종
assert.equal(price('np_white_acrylic'), 0); assert.equal(rarity('np_white_acrylic'), 'COMMON');
assert.equal(price('np_matte_gray'), 200); assert.equal(rarity('np_matte_gray'), 'COMMON');
assert.equal(price('np_clean_sand'), 200); assert.equal(rarity('np_clean_sand'), 'COMMON');
assert.equal(price('np_navy_metallic'), 500); assert.equal(rarity('np_navy_metallic'), 'RARE');
assert.equal(price('np_silver_hairline'), 500); assert.equal(rarity('np_silver_hairline'), 'RARE');
assert.equal(price('np_brushed_gold'), 1000); assert.equal(rarity('np_brushed_gold'), 'EPIC');
assert.equal(price('np_champion_blue_edge'), 1000); assert.equal(rarity('np_champion_blue_edge'), 'EPIC');
assert.equal(price('np_black_gold_ltd'), 2000); assert.equal(rarity('np_black_gold_ltd'), 'LEGEND');
assert.equal(price('np_full_gold_crown'), 2000); assert.equal(rarity('np_full_gold_crown'), 'LEGEND');
// 말풍선 9종 (v76) — 무료 기본 1 + 등급별 2종
assert.equal(price('bubble_white_classic'), 0); assert.equal(rarity('bubble_white_classic'), 'COMMON');
assert.equal(price('bubble_soft_cream'), 200); assert.equal(rarity('bubble_soft_cream'), 'COMMON');
assert.equal(price('bubble_cool_mist'), 200); assert.equal(rarity('bubble_cool_mist'), 'COMMON');
assert.equal(price('bubble_navy_slate'), 500); assert.equal(rarity('bubble_navy_slate'), 'RARE');
assert.equal(price('bubble_champion_sky'), 500); assert.equal(rarity('bubble_champion_sky'), 'RARE');
assert.equal(price('bubble_champagne_ivory'), 1000); assert.equal(rarity('bubble_champagne_ivory'), 'EPIC');
assert.equal(price('bubble_dark_charcoal'), 1000); assert.equal(rarity('bubble_dark_charcoal'), 'EPIC');
assert.equal(price('bubble_black_gold'), 2000); assert.equal(rarity('bubble_black_gold'), 'LEGEND');
assert.equal(price('bubble_full_gold'), 2000); assert.equal(rarity('bubble_full_gold'), 'LEGEND');
// 등급별 2종씩 정확히
for (const [slot, free] of [['bg', 1], ['ambient', 0], ['tap_fx', 0], ['nameplate', 1], ['bubble', 1]]) {
  const list = D.DIAMOND_ITEMS.filter((it) => it.slot === slot && it.price > 0);
  for (const rar of ['COMMON', 'RARE', 'EPIC', 'LEGEND']) {
    assert.equal(list.filter((it) => it.rarity === rar).length, 2, slot + ' ' + rar + ' 정확히 2종');
  }
  assert.equal(D.DIAMOND_ITEMS.filter((it) => it.slot === slot && it.price === 0).length, free);
}
// 배경 이미지 경로 = /bg/{id}.webp (9장 전부 존재·9:16 WebP)
for (const it of D.DIAMOND_ITEMS.filter((x) => x.slot === 'bg')) {
  assert.equal(it.image, '/bg/' + it.id + '.webp', '배경 이미지 경로 ' + it.id);
}
for (const id of ['bg_default','bg_studio_royal','bg_ivory_lounge','bg_seongsu_cafe','bg_cherry_blossom','bg_hangang_sunset','bg_seoul_rooftop','bg_award_stage','bg_paris_terrace']) {
  assert.ok(D.DIAMOND_ITEM_MAP[id], '활성 배경 존재 ' + id);
}
for (const it of D.DIAMOND_ITEMS) assert.ok(['COMMON','RARE','EPIC','LEGEND'].includes(it.rarity), it.id + ' rarity');
assert.equal(D.DIAMOND_DEFAULTS.bg, 'bg_default');
assert.equal(D.DIAMOND_DEFAULTS.nameplate, 'np_white_acrylic');
assert.equal(D.DIAMOND_DEFAULTS.bubble, 'bubble_white_classic');
assert.equal(D.equippedDiamondsOf(D.emptyDiamondStore(), 'u1').bubble.id, 'bubble_white_classic', 'v76: 기본 말풍선 = 클래식 화이트');
assert.equal(D.DIAMOND_DEFAULTS.tap_fx, ''); assert.equal(D.DIAMOND_DEFAULTS.ambient, '');
assert.equal(price(D.DIAMOND_DEFAULTS.bg), 0);
// 레거시(오라·동반자·구 배경·구 탭이펙트)는 활성 맵에 없고 보존 목록에만 있다
assert.equal(D.DIAMOND_ITEM_MAP['aura_gold'], undefined);
assert.equal(D.DIAMOND_ITEM_MAP['companion_star'], undefined);
assert.equal(D.DIAMOND_ITEM_MAP['bg_space_station'], undefined);
assert.equal(D.DIAMOND_ITEM_MAP['tap_fx_galaxy_crown_nova'], undefined);
assert.equal(D.STORE_ITEM_MAP['aura_gold'].price, 500, '레거시 가격 보존(사용액 계산용)');
assert.equal(D.STORE_ITEM_MAP['companion_star'].price, 150);
assert.equal(D.STORE_ITEM_MAP['bg_space_station'].price, 2500);
assert.equal(D.STORE_ITEM_MAP['tap_fx_galaxy_crown_nova'].price, 2500);
assert.equal(D.isActiveDiamondItem('amb_first_snow'), true);
assert.equal(D.isActiveDiamondItem('aura_gold'), false);
// 구 2D 스티커 배지 3종은 카탈로그·맵에서 완전히 제거됨
for (const legacy of [['badge','bolt'].join('_'), ['badge','wings'].join('_'), ['badge','crown'].join('_')]) {
  assert.equal(D.DIAMOND_ITEM_MAP[legacy], undefined);
  assert.equal(D.STORE_ITEM_MAP[legacy], undefined);
}
for (const legacyId of ['bg_cyan', 'bg_gold', 'bg_purple', 'bg_navy']) assert.equal(D.DIAMOND_ITEM_MAP[legacyId], undefined);

// 2) earnings: 출근 50/일 · 컨택 10명당 10 · 클로즈 5/건 · 칭호 등급별 100/250/500/1000
const e = D.calcDiamondEarnings({
  reportDays: 10, contacts: 27, closes: 4,
  titles: [{ rarity: 'NORMAL' }, { rarity: 'RARE' }, { rarity: 'EPIC' }, { rarity: 'LEGEND' }, { rarity: 'RARE', unlocked: false }],
});
assert.equal(e.dayDiamonds, 500);
assert.equal(e.contactDiamonds, 20);
assert.equal(e.closeDiamonds, 20);
assert.equal(e.titleCount, 4);
assert.equal(e.titleDiamonds, 1850);
assert.equal(e.total, 500 + 20 + 20 + 1850);
assert.equal(D.calcDiamondEarnings({}).total, 0);

// 3) purchase → owned + auto equip · balance deduct · insufficient guard
let st = D.emptyDiamondStore();
let r = D.purchaseDiamondItem(st, 'u1', 'bg_paris_terrace', 3000);
assert.equal(r.ok, true); assert.equal(r.balance, 200);
st = r.state;
assert.equal(D.isDiamondOwned(st, 'u1', 'bg_paris_terrace'), true);
assert.equal(D.equippedDiamondsOf(st, 'u1').bg.id, 'bg_paris_terrace');
assert.equal(D.diamondSpentOf(st, 'u1'), 2800);
assert.equal(D.diamondBalanceOf(st, 'u1', 3000), 200);
// 레거시/비활성 아이템은 구매·장착 불가
for (const fid of ['aura_gold', 'companion_star', 'bg_space_station', 'tap_fx_galaxy_crown_nova', 'frame_gold']) {
  assert.equal(D.purchaseDiamondItem(st, 'u1', fid, 99999).ok, false, '비활성 구매 차단 ' + fid);
}
assert.equal(D.grantOwnedItem(D.emptyDiamondStore(), 'u1', 'aura_emerald').changed, false, '레거시 보상 지급 무시');
// v23 보상함: 무료 획득 아이템(freeItemIds)은 사용 차감에서 제외 · grantOwnedItem 으로 보유 추가
let gr = D.grantOwnedItem(D.emptyDiamondStore(), 'u1', 'amb_gold_confetti');
assert.equal(gr.ok, true); assert.equal(gr.changed, true);
assert.equal(D.isDiamondOwned(gr.state, 'u1', 'amb_gold_confetti'), true);
assert.equal(D.diamondSpentOf(gr.state, 'u1'), 2400);
assert.equal(D.diamondSpentOf(gr.state, 'u1', ['amb_gold_confetti']), 0);
assert.equal(D.diamondBalanceOf(gr.state, 'u1', 3000), 600);
assert.equal(D.grantOwnedItem(gr.state, 'u1', 'amb_gold_confetti').changed, false);
// already owned
assert.equal(D.purchaseDiamondItem(st, 'u1', 'bg_paris_terrace', 3000).ok, false);
// insufficient (bg_hangang_sunset 1300 > 200)
const poor = D.purchaseDiamondItem(st, 'u1', 'bg_hangang_sunset', 3000);
assert.equal(poor.ok, false);
// free default bg is owned by default
assert.equal(D.isDiamondOwned(st, 'u1', 'bg_default'), true);
assert.equal(D.isDiamondOwned(st, 'u1', 'bg_seoul_rooftop'), false);

// 4) toggle: equip → 장착 중 다시 누르면 기본 복귀
r = D.purchaseDiamondItem(st, 'u1', 'amb_soft_dust', 5000);
assert.equal(r.ok, true); st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').ambient.id, 'amb_soft_dust');
r = D.toggleDiamondItem(st, 'u1', 'amb_soft_dust');
assert.equal(r.ok, true); assert.equal(r.reverted, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').ambient, null, 'v60: ambient 기본 없음 → 해제 시 빈 슬롯');
r = D.toggleDiamondItem(st, 'u1', 'amb_soft_dust');
assert.equal(r.equipped, true); assert.equal(r.changed, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').ambient.id, 'amb_soft_dust');
// 배경 토글 → 기본 배경(bg_default) 복귀
r = D.toggleDiamondItem(st, 'u1', 'bg_paris_terrace');
assert.equal(r.ok, true); assert.equal(r.reverted, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').bg.id, 'bg_default');
// free default toggle is a no-op
r = D.toggleDiamondItem(st, 'u1', 'bg_default');
assert.equal(r.ok, true); assert.equal(r.changed, false);
// not owned cannot equip
assert.equal(D.toggleDiamondItem(st, 'u1', 'bg_seoul_rooftop').ok, false);
// other user isolated
assert.equal(D.diamondSpentOf(st, 'u2'), 0);
assert.equal(D.equippedDiamondsOf(st, 'u2').bg.id, 'bg_default');
assert.equal(D.equippedDiamondsOf(st, 'u2').ambient, null);
assert.equal(D.equippedDiamondsOf(st, 'u1').aura, undefined, 'v60: 오라 슬롯 반환 안 함');
assert.equal(D.equippedDiamondsOf(st, 'u1').companion, undefined, 'v60: 동반자 슬롯 반환 안 함');

// 5) compact number formatting for the 390px header
assert.equal(D.compactNumber(100000000), '1억');
assert.equal(D.compactNumber(12340), '1.2만');
assert.equal(D.compactNumber(950), '950');
assert.equal(D.formatDiamonds(12340), '12,340');

// 6) 개인 적립: 2027-01-01(이전 0💎) · 본인(userId) 실적만 · 타인 격리 · 기존 칭호 0💎 · 시즌 레벨 보상
const pRows = [
  // 2026년 기록 — 소급 0💎
  { author_id: 'u1', report_date: '2026-12-30', contacts: 90, closes: 9 },
  { author_id: 'u1', report_date: '2026-12-31', contacts: 80, closes: 8 },
  // 2027-01-01 이후 본인 기록
  { author_id: 'u1', report_date: '2027-01-02', contacts: 25, closes: 2 },
  { author_id: 'u1', report_date: '2027-01-02', contacts: 5, closes: 1 }, // 같은 날 → 출근 1일
  { author_id: 'u1', report_date: '2027-01-03', contacts: 10, closes: 0 },
  // 타인 기록 — 내 적립에 절대 미포함
  { author_id: 'u2', report_date: '2027-01-02', contacts: 500, closes: 50 },
  { author_id: 'u2', report_date: '2027-01-03', contacts: 500, closes: 50 },
];
const pTitles = [
  { rarity: 'LEGEND', unlocked: true, unlockedDate: '2026-12-20' }, // 기존 칭호 → 0💎
  { rarity: 'EPIC', unlocked: true, unlockedDate: '2027-01-03' },   // 신규 해금 → +500💎
  { rarity: 'RARE', unlocked: true, month: '2026-12' },             // 2026-12 월간 → 0💎
  { rarity: 'RARE', unlocked: true, month: '2027-01' },             // 2027-01 월간 → +250💎
  { rarity: 'NORMAL', unlocked: false, unlockedDate: '2027-01-03' }, // 미해금
  { rarity: 'NORMAL', unlocked: true },                              // 날짜 불명 → 제외
];
const personal = D.calcPersonalDiamondEarnings({ userId: 'u1', reports: pRows, titles: pTitles, seasonLevel: 1 });
assert.equal(personal.reportDays, 2); // 2027-01-02, 2027-01-03 (2026년 기록 제외)
assert.equal(personal.dayDiamonds, 100);
assert.equal(personal.contacts, 40); // 25+5+10 (타인 1000명 미포함)
assert.equal(personal.contactDiamonds, 40); // 10명당 10💎 → 4회
assert.equal(personal.closes, 3);
assert.equal(personal.closeDiamonds, 15);
assert.equal(personal.titleCount, 2);
assert.equal(personal.titleDiamonds, 500 + 250);
assert.equal(personal.seasonDiamonds, 0);
assert.equal(personal.total, 100 + 40 + 15 + 750);

// 2026-12-31 이전 실적만 있는 일반 팀원 → 0💎 출발
const onlyPre = D.calcPersonalDiamondEarnings({
  userId: 'u1',
  reports: pRows.filter(r => r.report_date < '2027-01-01'),
  titles: pTitles.filter(t => (t.unlockedDate || (t.month ? t.month + '-01' : '')) < '2027-01-01'),
});
assert.equal(onlyPre.reportDays, 0);
assert.equal(onlyPre.contacts, 0);
assert.equal(onlyPre.closes, 0);
assert.equal(onlyPre.titleCount, 0);
assert.equal(onlyPre.total, 0);

// 개인별 격리: 같은 rows라도 u2는 u2 기록만
const personalU2 = D.calcPersonalDiamondEarnings({ userId: 'u2', reports: pRows, titles: [] });
assert.equal(personalU2.reportDays, 2);
assert.equal(personalU2.contacts, 1000);
assert.equal(personalU2.contactDiamonds, 1000); // 1000/10*10
assert.equal(personalU2.closes, 100);
assert.equal(personalU2.closeDiamonds, 500);
assert.equal(personalU2.total, 100 + 1000 + 500);

// 시즌 레벨 보상 포함 (Lv.100 = +3,400💎)
const personalMax = D.calcPersonalDiamondEarnings({ userId: 'u1', reports: pRows, titles: pTitles, seasonLevel: 100 });
assert.equal(personalMax.seasonDiamonds, 3400);
assert.equal(personalMax.total, personal.total + 3400);
assert.equal(personalMax.seasonLevel, 100);

// 관리자(테스트 계정) 기존 지점 합산 잔액 유지: calcDiamondEarnings는 기존과 동일하게 전체 합산을 계산한다
const branch = D.calcDiamondEarnings({ reportDays: 300, contacts: 12000, closes: 900, titles: [{ rarity: 'LEGEND' }, { rarity: 'EPIC' }, { rarity: 'RARE' }, { rarity: 'NORMAL' }] });
assert.equal(branch.dayDiamonds, 300 * 50);
assert.equal(branch.contactDiamonds, 12000);
assert.equal(branch.closeDiamonds, 900 * 5);
assert.equal(branch.titleDiamonds, 1000 + 500 + 250 + 100);
assert.equal(branch.seasonDiamonds, 0); // seasonLevel 미지정 → 기존 합산 그대로
assert.equal(branch.total, 15000 + 12000 + 4500 + 1850);
// seasonLevel=1 (2026-12-31 현재 최고 레벨) → 보너스 0, 잔액 불변
assert.equal(D.calcDiamondEarnings({ reportDays: 300, contacts: 12000, closes: 900, titles: [{ rarity: 'LEGEND' }, { rarity: 'EPIC' }, { rarity: 'RARE' }, { rarity: 'NORMAL' }], seasonLevel: 1 }).total, branch.total);

// 7) 슬롯당 정확히 1개 장착 — 같은 슬롯 연속 구매·장착 시 중복 장착 0
const slotsOf = (store, uid) => store.users[uid].equipped;
let q = D.emptyDiamondStore();
const seqBuy = ['bg_studio_royal', 'bg_seongsu_cafe', 'bg_seoul_rooftop', 'amb_soft_dust', 'amb_cherry_petals', 'amb_autumn_leaves', 'tap_fx_white_pop', 'tap_fx_soft_spark', 'tap_fx_gold_foil'];
for (const id of seqBuy) {
  const res = D.buyDiamondItem(q, 'u9', id, 100000);
  assert.equal(res.ok, true, id);
  q = res.state;
  const eq = slotsOf(q, 'u9');
  for (const [slot, val] of Object.entries(eq)) {
    assert.equal(typeof val, 'string', slot + ' must be single string');
    assert.equal(D.DIAMOND_ITEM_MAP[val].slot, slot, val + ' belongs to ' + slot);
  }
  assert.ok(Object.keys(eq).length <= D.DIAMOND_SLOT_ORDER.length);
}
const eqAfter = slotsOf(q, 'u9');
assert.equal(eqAfter.bg, 'bg_seoul_rooftop');
assert.equal(eqAfter.ambient, 'amb_autumn_leaves');
assert.equal(eqAfter.tap_fx, 'tap_fx_gold_foil');
assert.equal(eqAfter.aura, undefined);
assert.equal(eqAfter.companion, undefined);
assert.equal(eqAfter.frame, undefined);
assert.equal(Object.keys(eqAfter).length, 3);
const eqItems = D.equippedDiamondsOf(q, 'u9');
for (const slot of D.DIAMOND_SLOT_ORDER) assert.equal(eqItems[slot].slot, slot);
assert.equal(eqItems.bg.id, 'bg_seoul_rooftop');
assert.equal(eqItems.ambient.id, 'amb_autumn_leaves');
assert.equal(eqItems.tap_fx.id, 'tap_fx_gold_foil');
// 같은 슬롯 다른 아이템으로 equip 교체 → 슬롯당 1개 유지
let eqRes = D.equipDiamondItem(q, 'u9', 'bg_studio_royal');
assert.equal(eqRes.ok, true); q = eqRes.state;
assert.equal(slotsOf(q, 'u9').bg, 'bg_studio_royal');
assert.equal(Object.keys(slotsOf(q, 'u9')).length, 3);
eqRes = D.equipDiamondItem(q, 'u9', 'amb_first_snow');
assert.equal(eqRes.ok, false, '미보유 ambient 장착 불가');
q = D.buyDiamondItem(q, 'u9', 'amb_first_snow', 100000).state;
eqRes = D.equipDiamondItem(q, 'u9', 'amb_cherry_petals');
assert.equal(eqRes.ok, true); q = eqRes.state;
assert.equal(slotsOf(q, 'u9').ambient, 'amb_cherry_petals');
assert.equal(Object.keys(slotsOf(q, 'u9')).length, 3);
assert.equal(D.equipDiamondItem(q, 'u9', 'aura_gold').ok, false, 'v60: 오라 장착 불가');
// 기본 배경 장착 허용
assert.equal(D.equipDiamondItem(q, 'u9', 'bg_default').ok, true);
assert.equal(Object.keys(slotsOf(D.equipDiamondItem(q, 'u9', 'bg_default').state, 'u9')).length, 3);
// 다른 사용자 격리
assert.equal(D.equipDiamondItem(q, 'u1', 'bg_studio_royal').ok, false);

// 오염된 저장 상태(배열·별칭 키 theme/weather·레거시 aura/companion/bg) 정규화 → 슬롯당 1개
const legacyBadgeIds = [['badge','crown'].join('_'), ['badge','bolt'].join('_'), ['badge','wings'].join('_')];
const dirty = {
  version: 1,
  users: {
    u9: {
      owned: ['bg_cyan', 'bg_studio_royal', 'aura_gold', 'companion_star', 'frame_gold', 'particle_gold', ...legacyBadgeIds, 'amb_first_snow', 'bg_studio_royal'],
      equipped: {
        theme: 'bg_seongsu_cafe',
        bg: ['bg_seoul_rooftop', 'bg_studio_royal'],
        weather: ['amb_soft_dust', 'amb_first_snow'],
        ambient: 'amb_first_snow',
        aura: 'aura_gold',
        companion: 'companion_star',
        frame: 'frame_gold',
        tap_fx: 'tap_fx_solar_comet', // 비활성 → 제거
        effect: ['particle_gold', 'aura_gold'],
        badge: [legacyBadgeIds[0]],
        unknown: 'whatever',
      },
    },
  },
};
const cleaned = D.normalizeDiamondStore(dirty);
const ceq = slotsOf(cleaned, 'u9');
assert.equal(ceq.bg, 'bg_studio_royal'); // 본키 bg 우선 · 배열의 마지막 유효값
assert.equal(ceq.ambient, 'amb_first_snow'); // 본키 weather 별칭에서도 유효값
assert.equal(ceq.aura, undefined); // v60: 오라 비활성 → 장착값 제거
assert.equal(ceq.companion, undefined); // v60: 동반자 비활성 → 제거
assert.equal(ceq.frame, undefined);
assert.equal(ceq.tap_fx, undefined); // 비활성 구 탭이펙트 → 제거
assert.equal(ceq.badge, undefined);
assert.equal(Object.keys(ceq).length, 2);
// 보유 목록: 활성·레거시 모두 STORE_ITEM_MAP 에 있으면 보존(사용액 계산), 없는 id·배지·구 ID 제거 + 중복 제거
assert.equal(cleaned.users.u9.owned.some((id) => legacyBadgeIds.includes(id)), false);
assert.equal(cleaned.users.u9.owned.includes('aura_gold'), true, 'v60: 레거시 보유는 사용액 계산용 보존');
assert.equal(cleaned.users.u9.owned.includes('companion_star'), true);
assert.equal(cleaned.users.u9.owned.includes('frame_gold'), false, 'v57: 프레임은 카탈로그에 없어 보유 목록에서 제거');
assert.equal(cleaned.users.u9.owned.includes('bg_cyan'), false);
assert.equal(new Set(cleaned.users.u9.owned).size, cleaned.users.u9.owned.length);
// 정규화 함수는 배열/별칭을 그대로 1개로 접는다 (비활성 bg_navy·bg_rainy_city 제외)
assert.deepEqual(D.normalizeEquipped({ bg: ['bg_navy', 'bg_cherry_blossom', 'bg_studio_royal'], theme: 'bg_cyan', weather: ['amb_spring_rain', 'amb_none'] }), { bg: 'bg_studio_royal', ambient: 'amb_spring_rain' });

// 8) 구 버전 localStorage 상태(bg_navy·오라·동반자·구 탭이펙트) 안전 처리 — 에러 없이 기본 배경으로 대체
const legacyStore = { version: 1, users: { u1: { owned: ['bg_cyan', 'aura_gold', 'companion_star', legacyBadgeIds[0]], equipped: { bg: 'bg_space_station', aura: 'aura_gold', companion: 'companion_star', tap_fx: 'tap_fx_solar_comet', badge: legacyBadgeIds[0] } } } };
const legacyCleaned = D.normalizeDiamondStore(legacyStore);
assert.equal(legacyCleaned.users.u1.equipped.bg, undefined);
assert.equal(legacyCleaned.users.u1.equipped.aura, undefined);
assert.equal(legacyCleaned.users.u1.equipped.companion, undefined);
assert.equal(legacyCleaned.users.u1.equipped.tap_fx, undefined);
assert.equal(legacyCleaned.users.u1.equipped.badge, undefined);
assert.deepEqual(legacyCleaned.users.u1.owned.sort(), ['aura_gold', 'companion_star']);
const legacyEq = D.equippedDiamondsOf(legacyCleaned, 'u1');
assert.equal(legacyEq.bg.id, 'bg_default'); // 기본 배경으로 안전 대체
assert.equal(legacyEq.ambient, null);
assert.equal(legacyEq.skin, null);
assert.equal(D.equippedDiamondsOf({ version: 1, users: {} }, 'u1').bg.id, 'bg_default');
assert.deepEqual(D.normalizeEquipped({ bg: 'bg_cyan', theme: 'bg_navy', aura: 'bg_purple' }), {});
assert.equal(D.equipDiamondItem(legacyCleaned, 'u1', 'bg_cyan').ok, false);
assert.equal(D.purchaseDiamondItem(legacyCleaned, 'u1', 'bg_purple', 99999).ok, false);
// 레거시 보유는 사용 다이아 합계에 그대로 반영 (DB spent 와 동일)
assert.equal(D.diamondSpentOf(legacyCleaned, 'u1'), 650, '레거시 aura_gold 500 + companion_star 150 = 사용액 보존');

console.log('diamonds tests passed: 8 groups (v76)');
