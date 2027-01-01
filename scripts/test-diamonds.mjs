// Unit tests for src/lib/diamonds.ts (diamond earnings + local store adapter)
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

// 1) catalog: v58 꾸미기 70종 (배경 10 · 오라 20 · 동반자 20 · 탭이펙트 20) · 5탭
assert.equal(D.DIAMOND_ITEMS.length, 70);
const bySlot = D.DIAMOND_ITEMS.reduce((m, it) => { m[it.slot] = (m[it.slot] || 0) + 1; return m; }, {});
assert.deepEqual(bySlot, { bg: 10, aura: 20, companion: 20, tap_fx: 20 });
assert.equal(bySlot.frame, undefined, 'v57: 프레임 카탈로그 삭제');
assert.equal(bySlot.particle, undefined, 'v58: 파티클 슬롯은 오라로 편입');
for (const fid of ['frame_default', 'frame_neon', 'frame_gold', 'particle_none']) assert.equal(D.DIAMOND_ITEM_MAP[fid], undefined);
assert.equal(D.DIAMOND_SLOT_ORDER.includes('frame'), false, 'v57: 장착 슬롯 순서에서 프레임 제외');
assert.equal(D.DIAMOND_SLOT_ORDER.includes('particle'), false, 'v58: 파티클 슬롯 제거');
assert.deepEqual([...D.DIAMOND_SLOT_ORDER].sort(), ['aura', 'bg', 'companion', 'tap_fx']);
assert.equal(D.DIAMOND_ITEMS.some((it) => it.slot === 'badge'), false);
assert.equal(D.ALL_STORE_ITEMS.length, 170); // 스킨 100 + 꾸미기 70
assert.equal(D.SKIN_STORE_ITEMS.length, 100);
assert.equal(D.DIAMOND_SLOT_ORDER.includes('badge'), false);
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '오라', '동반자', '탭이펙트']);
const price = (id) => D.DIAMOND_ITEM_MAP[id].price;
const rarity = (id) => D.DIAMOND_ITEM_MAP[id].rarity;
const item = (id) => D.DIAMOND_ITEM_MAP[id];
assert.equal(price('bg_navy'), 0); assert.equal(rarity('bg_navy'), 'COMMON');
assert.equal(price('bg_sunset_plaza'), 250); assert.equal(rarity('bg_sunset_plaza'), 'COMMON');
assert.equal(price('bg_rainy_city'), 300); assert.equal(rarity('bg_rainy_city'), 'COMMON');
assert.equal(price('bg_night_stadium'), 600); assert.equal(rarity('bg_night_stadium'), 'RARE');
assert.equal(price('bg_cyber_seoul'), 700); assert.equal(rarity('bg_cyber_seoul'), 'RARE');
assert.equal(price('bg_han_fireworks'), 750); assert.equal(rarity('bg_han_fireworks'), 'RARE');
assert.equal(price('bg_ice_temple'), 1200); assert.equal(rarity('bg_ice_temple'), 'EPIC');
assert.equal(price('bg_lava_colosseum'), 1300); assert.equal(rarity('bg_lava_colosseum'), 'EPIC');
assert.equal(price('bg_vip_gold_lounge'), 2200); assert.equal(rarity('bg_vip_gold_lounge'), 'LEGEND');
assert.equal(price('bg_space_station'), 2500); assert.equal(rarity('bg_space_station'), 'LEGEND');
assert.equal(price('aura_gold'), 500); assert.equal(rarity('aura_gold'), 'RARE');
assert.equal(price('aura_emerald'), 800); assert.equal(rarity('aura_emerald'), 'EPIC');
assert.equal(price('particle_gold'), 450); assert.equal(rarity('particle_gold'), 'RARE'); assert.equal(item('particle_gold').slot, 'aura');
assert.equal(price('particle_ember'), 900); assert.equal(rarity('particle_ember'), 'EPIC'); assert.equal(item('particle_ember').slot, 'aura');
// 구 2D 스티커 배지 3종은 카탈로그·맵에서 완전히 제거됨
for (const legacy of [['badge','bolt'].join('_'), ['badge','wings'].join('_'), ['badge','crown'].join('_')]) {
  assert.equal(D.DIAMOND_ITEM_MAP[legacy], undefined);
  assert.equal(D.STORE_ITEM_MAP[legacy], undefined);
}
for (const id of ['bg_sunset_plaza','bg_rainy_city','bg_night_stadium','bg_cyber_seoul','bg_han_fireworks','bg_ice_temple','bg_lava_colosseum','bg_vip_gold_lounge','bg_space_station']) {
  assert.match(item(id).image, /^\/cosmetics\/bg_\w+\.webp$/);
}
for (const it of D.DIAMOND_ITEMS) assert.ok(['COMMON','RARE','EPIC','LEGEND'].includes(it.rarity), it.id + ' rarity');
for (const slot of D.DIAMOND_SLOT_ORDER) { const def = D.DIAMOND_DEFAULTS[slot]; if (def) assert.equal(price(def), 0); }
assert.equal(D.DIAMOND_DEFAULTS.tap_fx, ''); assert.equal(D.DIAMOND_DEFAULTS.companion, '');
// legacy bg ids are no longer in the catalog
assert.equal(D.DIAMOND_ITEM_MAP['bg_cyan'], undefined);
assert.equal(D.DIAMOND_ITEM_MAP['bg_gold'], undefined);
assert.equal(D.DIAMOND_ITEM_MAP['bg_purple'], undefined);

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
let r = D.purchaseDiamondItem(st, 'u1', 'aura_gold', 1000);
assert.equal(r.ok, true); assert.equal(r.balance, 500);
st = r.state;
assert.equal(D.isDiamondOwned(st, 'u1', 'aura_gold'), true);
assert.equal(D.equippedDiamondsOf(st, 'u1').aura.id, 'aura_gold');
assert.equal(D.diamondSpentOf(st, 'u1'), 500);
assert.equal(D.diamondBalanceOf(st, 'u1', 1000), 500);
// v57: 삭제된 프레임 아이템은 구매·보유·장착 불가 (구 저장값은 안전하게 무시)
for (const fid of ['frame_default', 'frame_neon', 'frame_gold']) {
  assert.equal(D.purchaseDiamondItem(st, 'u1', fid, 99999).ok, false, 'frame 구매 차단 ' + fid);
}
assert.equal(D.grantOwnedItem(D.emptyDiamondStore(), 'u1', 'frame_gold').changed, false, 'frame 보상 무시');
// v23 보상함: 무료 획득 아이템(freeItemIds)은 사용 차감에서 제외 · grantOwnedItem 으로 보유 추가
let gr = D.grantOwnedItem(D.emptyDiamondStore(), 'u1', 'aura_emerald');
assert.equal(gr.ok, true); assert.equal(gr.changed, true);
assert.equal(D.isDiamondOwned(gr.state, 'u1', 'aura_emerald'), true);
assert.equal(D.diamondSpentOf(gr.state, 'u1'), 800);
assert.equal(D.diamondSpentOf(gr.state, 'u1', ['aura_emerald']), 0);
assert.equal(D.diamondBalanceOf(gr.state, 'u1', 2000), 1200);
assert.equal(D.grantOwnedItem(gr.state, 'u1', 'aura_emerald').changed, false);

// already owned
assert.equal(D.purchaseDiamondItem(st, 'u1', 'aura_gold', 1000).ok, false);
// insufficient (aura_emerald 800 > 500)
const poor = D.purchaseDiamondItem(st, 'u1', 'aura_emerald', 1000);
assert.equal(poor.ok, false);
// free items are owned by default
assert.equal(D.isDiamondOwned(st, 'u1', 'bg_navy'), true);
assert.equal(D.isDiamondOwned(st, 'u1', ['bg','space_station'].join('_')), false);

// 4) toggle: equip → 장착 중 다시 누르면 기본 복귀
r = D.toggleDiamondItem(st, 'u1', 'aura_gold');
assert.equal(r.ok, true); assert.equal(r.reverted, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').aura.id, 'aura_default');

r = D.toggleDiamondItem(st, 'u1', 'aura_gold');
assert.equal(r.equipped, true); assert.equal(r.changed, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').aura.id, 'aura_gold');

// free default toggle is a no-op
r = D.toggleDiamondItem(st, 'u1', 'bg_navy');
assert.equal(r.ok, true); assert.equal(r.changed, false);
// not owned cannot equip
assert.equal(D.toggleDiamondItem(st, 'u1', 'bg_space_station').ok, false);
// other user isolated
assert.equal(D.diamondSpentOf(st, 'u2'), 0);
assert.equal(D.equippedDiamondsOf(st, 'u2').aura.id, 'aura_default');
assert.equal(D.equippedDiamondsOf(st, 'u2').frame, undefined, 'v57: 프레임 슬롯 반환 안 함');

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
const seqBuy = ['bg_sunset_plaza', 'bg_rainy_city', 'bg_night_stadium', 'aura_gold', 'aura_emerald', 'particle_gold', 'particle_ember', 'companion_star', 'tap_fx_white_spark'];
for (const id of seqBuy) {
  const res = D.buyDiamondItem(q, 'u9', id, 100000);
  assert.equal(res.ok, true, id);
  q = res.state;
  const eq = slotsOf(q, 'u9');
  // 매 단계마다: 등록된 키는 모두 유효 슬롯, 값은 정확히 1개 문자열, 아이템 슬롯과 일치
  for (const [slot, val] of Object.entries(eq)) {
    assert.equal(typeof val, 'string', slot + ' must be single string');
    assert.equal(D.DIAMOND_ITEM_MAP[val].slot, slot, val + ' belongs to ' + slot);
  }
  assert.ok(Object.keys(eq).length <= D.DIAMOND_SLOT_ORDER.length);
}
const eqAfter = slotsOf(q, 'u9');
assert.equal(eqAfter.bg, 'bg_night_stadium');
assert.equal(eqAfter.aura, 'particle_ember');
assert.equal(eqAfter.frame, undefined);
assert.equal(eqAfter.particle, undefined);
assert.equal(eqAfter.badge, undefined);
assert.equal(eqAfter.companion, 'companion_star');
assert.equal(eqAfter.tap_fx, 'tap_fx_white_spark');
assert.equal(Object.keys(eqAfter).length, 4);
// 각 슬롯당 정확히 1개 아이템만 equippedDiamondsOf에 반환
const eqItems = D.equippedDiamondsOf(q, 'u9');
for (const slot of D.DIAMOND_SLOT_ORDER) assert.equal(eqItems[slot].slot, slot);
assert.equal(eqItems.bg.id, 'bg_night_stadium');
assert.equal(eqItems.companion.id, 'companion_star');
assert.equal(eqItems.tap_fx.id, 'tap_fx_white_spark');

// 같은 슬롯 다른 아이템으로 equip 교체 → 슬롯당 1개 유지
let eqRes = D.equipDiamondItem(q, 'u9', 'bg_sunset_plaza');
assert.equal(eqRes.ok, true);
q = eqRes.state;
assert.equal(slotsOf(q, 'u9').bg, 'bg_sunset_plaza');
assert.equal(Object.keys(slotsOf(q, 'u9')).length, 4);
eqRes = D.equipDiamondItem(q, 'u9', 'aura_gold');
assert.equal(eqRes.ok, true);
q = eqRes.state;
assert.equal(slotsOf(q, 'u9').aura, 'aura_gold');
assert.equal(Object.keys(slotsOf(q, 'u9')).length, 4);
// 미보유 아이템은 장착 불가
assert.equal(D.equipDiamondItem(q, 'u9', 'frame_default').ok, false); // v57: 프레임 삭제
assert.equal(D.equipDiamondItem(q, 'u9', 'bg_navy').ok, true);
assert.equal(Object.keys(slotsOf(D.equipDiamondItem(q, 'u9', 'bg_navy').state, 'u9')).length, 4);
// 보유하지 않은 유료 아이템
assert.equal(D.equipDiamondItem(q, 'u9', 'particle_gold').ok, true); // 이미 보유
assert.equal(D.equipDiamondItem(q, 'u1', 'bg_sunset_plaza').ok, false); // 다른 사용자

// 토글 연속(장착 ↔ 기본)에도 슬롯당 1개 유지
const t1 = D.toggleDiamondItem(q, 'u9', 'bg_navy'); // 장착 중(bg_navy) → 기본으로 되돌림
assert.equal(t1.ok, true);
assert.equal(slotsOf(t1.state, 'u9').bg, 'bg_navy');
const t2 = D.toggleDiamondItem(t1.state, 'u9', 'bg_sunset_plaza'); // 다시 장착
assert.equal(t2.ok, true);
assert.equal(slotsOf(t2.state, 'u9').bg, 'bg_sunset_plaza');
assert.equal(Object.keys(slotsOf(t2.state, 'u9')).length, 4);

// 오염된 저장 상태(배열·별칭 키 theme/effect·다른 슬롯 아이템·중복·구 배지) 정규화 → 슬롯당 1개
const legacyBadgeIds = [['badge','crown'].join('_'), ['badge','bolt'].join('_'), ['badge','wings'].join('_')];
const dirty = {
  version: 1,
  users: {
    u9: {
      owned: ['bg_cyan', 'bg_sunset_plaza', 'aura_gold', 'frame_gold', 'particle_gold', ...legacyBadgeIds, 'bg_sunset_plaza'],
      equipped: {
        theme: 'bg_rainy_city',
        bg: ['bg_rainy_city', 'bg_sunset_plaza'],
        aura: 'aura_gold',
        frame: 'frame_gold', // v57: 프레임 삭제 → 저장값 무시
        effect: ['particle_gold', 'aura_gold'], // 별칭 → 마지막 유효값 particle_gold
        badge: [legacyBadgeIds[0]], // 삭제된 배지 슬롯 → 무시
        crown: legacyBadgeIds[1],
        unknown: 'whatever',
      },
    },
  },
};
const cleaned = D.normalizeDiamondStore(dirty);
const ceq = slotsOf(cleaned, 'u9');
assert.equal(ceq.bg, 'bg_sunset_plaza'); // 본키 bg 우선 · 배열의 마지막 유효값
assert.equal(ceq.aura, 'aura_gold');
assert.equal(ceq.frame, undefined); // 슬롯 불일치 제거
assert.equal(ceq.particle, undefined); // v58: particle 슬롯 · effect 별칭 제거 → 안전하게 무시
assert.equal(ceq.badge, undefined); // 삭제된 2D 배지 슬롯은 완전히 무시
assert.equal(Object.keys(ceq).length, 2);
assert.equal(cleaned.users.u9.owned.some((id) => legacyBadgeIds.includes(id)), false);
assert.equal(cleaned.users.u9.owned.includes('frame_gold'), false, 'v57: 삭제된 프레임 보유 기록도 안전하게 무시');
assert.equal(cleaned.users.u9.owned.includes('aura_gold'), true);
for (const [slot, val] of Object.entries(ceq)) {
  assert.equal(typeof val, 'string');
  assert.equal(D.DIAMOND_ITEM_MAP[val].slot, slot);
}
assert.equal(new Set(cleaned.users.u9.owned).size, cleaned.users.u9.owned.length); // 보유 중복 제거
assert.equal(cleaned.users.u9.owned.includes('bg_cyan'), false); // 구 ID는 안전하게 제거
// 정규화 함수는 배열/별칭을 그대로 1개로 접는다
assert.deepEqual(D.normalizeEquipped({ bg: ['bg_navy', 'bg_rainy_city', 'bg_sunset_plaza'], theme: 'bg_cyan' }), { bg: 'bg_sunset_plaza' });

// 8) 구 버전 localStorage 상태(bg_cyan/bg_gold/bg_purple) 안전 처리 — 에러 없이 기본 배경으로 대체
const legacyStore = { version: 1, users: { u1: { owned: ['bg_cyan', 'bg_gold', 'bg_purple', legacyBadgeIds[0]], equipped: { bg: 'bg_cyan', aura: 'aura_gold', badge: legacyBadgeIds[0] } } } };
const legacyCleaned = D.normalizeDiamondStore(legacyStore);
assert.equal(legacyCleaned.users.u1.equipped.bg, undefined);
assert.equal(legacyCleaned.users.u1.equipped.badge, undefined); // 구 배지 값은 안전하게 무시
assert.deepEqual(legacyCleaned.users.u1.owned.sort(), ['aura_gold']);
const legacyEq = D.equippedDiamondsOf(legacyCleaned, 'u1');
assert.equal(legacyEq.bg.id, 'bg_navy'); // 기본 배경으로 안전 대체
assert.equal(legacyEq.skin, null);
assert.equal(D.equippedDiamondsOf({ version: 1, users: {} }, 'u1').bg.id, 'bg_navy');
assert.deepEqual(D.normalizeEquipped({ bg: 'bg_cyan', theme: 'bg_gold', aura: 'bg_purple' }), {});
// legacy ids passed to purchase/equip → unknown item guard (no throw)
assert.equal(D.equipDiamondItem(legacyCleaned, 'u1', 'bg_cyan').ok, false);
assert.equal(D.purchaseDiamondItem(legacyCleaned, 'u1', 'bg_purple', 99999).ok, false);

console.log('diamonds tests passed: 8 groups');
