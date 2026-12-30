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

// 1) catalog: 16 items · 5 slots · price table
assert.equal(D.DIAMOND_ITEMS.length, 16);
const bySlot = D.DIAMOND_ITEMS.reduce((m, it) => { m[it.slot] = (m[it.slot] || 0) + 1; return m; }, {});
assert.deepEqual(bySlot, { bg: 4, aura: 3, frame: 3, particle: 3, badge: 3 });
const price = (id) => D.DIAMOND_ITEM_MAP[id].price;
assert.equal(price('bg_navy'), 0); assert.equal(price('bg_cyan'), 300); assert.equal(price('bg_gold'), 600); assert.equal(price('bg_purple'), 1000);
assert.equal(price('aura_gold'), 500); assert.equal(price('aura_emerald'), 800);
assert.equal(price('frame_neon'), 400); assert.equal(price('frame_gold'), 1200);
assert.equal(price('particle_gold'), 450); assert.equal(price('particle_ember'), 900);
assert.equal(price('badge_crown'), 700); assert.equal(price('badge_bolt'), 350);
for (const slot of D.DIAMOND_SLOT_ORDER) assert.equal(price(D.DIAMOND_DEFAULTS[slot]), 0);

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
let r = D.purchaseDiamondItem(st, 'u1', 'frame_neon', 1000);
assert.equal(r.ok, true); assert.equal(r.balance, 600);
st = r.state;
assert.equal(D.isDiamondOwned(st, 'u1', 'frame_neon'), true);
assert.equal(D.equippedDiamondsOf(st, 'u1').frame.id, 'frame_neon');
assert.equal(D.diamondSpentOf(st, 'u1'), 400);
assert.equal(D.diamondBalanceOf(st, 'u1', 1000), 600);

// already owned
assert.equal(D.purchaseDiamondItem(st, 'u1', 'frame_neon', 1000).ok, false);
// insufficient (gold frame 1200 > 600)
const poor = D.purchaseDiamondItem(st, 'u1', 'frame_gold', 1000);
assert.equal(poor.ok, false);
// free items are owned by default
assert.equal(D.isDiamondOwned(st, 'u1', 'bg_navy'), true);
assert.equal(D.isDiamondOwned(st, 'u1', 'badge_crown'), false);

// 4) toggle: equip → 장착 중 다시 누르면 기본 복귀
r = D.toggleDiamondItem(st, 'u1', 'frame_neon');
assert.equal(r.ok, true); assert.equal(r.reverted, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').frame.id, 'frame_default');

r = D.toggleDiamondItem(st, 'u1', 'frame_neon');
assert.equal(r.equipped, true); assert.equal(r.changed, true);
st = r.state;
assert.equal(D.equippedDiamondsOf(st, 'u1').frame.id, 'frame_neon');

// free default toggle is a no-op
r = D.toggleDiamondItem(st, 'u1', 'bg_navy');
assert.equal(r.ok, true); assert.equal(r.changed, false);
// not owned cannot equip
assert.equal(D.toggleDiamondItem(st, 'u1', 'badge_crown').ok, false);
// other user isolated
assert.equal(D.diamondSpentOf(st, 'u2'), 0);
assert.equal(D.equippedDiamondsOf(st, 'u2').frame.id, 'frame_default');

// 5) compact number formatting for the 390px header
assert.equal(D.compactNumber(100000000), '1억');
assert.equal(D.compactNumber(12340), '1.2만');
assert.equal(D.compactNumber(950), '950');
assert.equal(D.formatDiamonds(12340), '12,340');

console.log('diamonds tests passed: 5 groups');
