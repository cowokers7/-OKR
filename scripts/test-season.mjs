// Unit tests for src/lib/season.ts + avatars unlock levels + season diamond rewards
// Run: node scripts/test-season.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-season-test-'));
const entries = { season: 'src/lib/season.ts', avatars: 'src/lib/avatars.ts', diamonds: 'src/lib/diamonds.ts' };
const outs = {};
for (const [name, entry] of Object.entries(entries)) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const S = await import(outs.season);
const A = await import(outs.avatars);
const D = await import(outs.diamonds);
rmSync(outDir, { recursive: true, force: true });

const kst = (s) => new Date(s); // ISO with +09:00 offset
const row = (date, extra = {}) => ({ author_id: 'u1', report_date: date, sales: 0, development_amount: 0, contacts: 0, closes: 0, ...extra });

// ---------- 1) 시즌 기준: 2027-01-01 00:00 KST부터 분기별 ----------
assert.equal(S.SEASON_EPOCH, '2027-01-01');
assert.equal(S.SEASON_STEP_XP, 175);
assert.equal(S.SEASON_MAX_LEVEL, 100);
// 2026-12-31 23:59:59 KST → 아직 시즌 전(다가오는 2027 Q1)
let s = S.getCurrentSeason(kst('2026-12-31T23:59:59+09:00'));
assert.equal(s.seasonKey, '2027-Q1');
assert.equal(s.seasonLabel, '2027 Q1');
assert.equal(s.shortLabel, 'Q1');
assert.equal(s.beforeSeason, true);
// 2027-01-01 00:00:00 KST → Q1 시작
s = S.getCurrentSeason(kst('2027-01-01T00:00:00+09:00'));
assert.equal(s.seasonKey, '2027-Q1');
assert.equal(s.beforeSeason, false);
assert.deepEqual(s.months, ['2027-01', '2027-02', '2027-03']);
// UTC 경계: 2026-12-31T15:00:00Z = 2027-01-01 00:00 KST
assert.equal(S.getCurrentSeason(new Date('2026-12-31T14:59:59Z')).beforeSeason, true);
assert.equal(S.getCurrentSeason(new Date('2026-12-31T15:00:00Z')).beforeSeason, false);
// 분기 자동 전환
assert.equal(S.getCurrentSeason(kst('2027-03-31T23:59:59+09:00')).seasonKey, '2027-Q1');
assert.equal(S.getCurrentSeason(kst('2027-04-01T00:00:00+09:00')).seasonKey, '2027-Q2');
assert.equal(S.getCurrentSeason(kst('2027-07-15T12:00:00+09:00')).seasonKey, '2027-Q3');
assert.equal(S.getCurrentSeason(kst('2027-10-15T12:00:00+09:00')).seasonKey, '2027-Q4');
assert.equal(S.getCurrentSeason(kst('2028-02-01T12:00:00+09:00')).seasonKey, '2028-Q1');

// ---------- 2) 2026-12-31 이전 기록 미소급 (소급 해금 없음) ----------
const preRows = [
  row('2026-12-30', { sales: 12, development_amount: 40, contacts: 200, closes: 30 }),
  row('2026-12-31', { sales: 9, development_amount: 55, contacts: 150, closes: 20 }),
];
for (const now of [kst('2026-12-31T12:00:00+09:00'), kst('2027-01-01T00:00:00+09:00'), kst('2027-02-10T09:00:00+09:00')]) {
  const st = S.computeMemberSeasonStats(preRows, 'u1', now);
  assert.equal(st.xp, 0, '2026년 기록은 XP 0');
  assert.equal(st.level, 1);
  assert.equal(st.currentInLevel, 0);
  assert.equal(st.progressPct, 0);
  assert.equal(st.maxLevelEver, 1);
  assert.equal(st.stepXp, 175);
}

// ---------- 3) 2027-01-01 Q1 Lv.1 공평 출발 · shape ----------
const empty = S.computeMemberSeasonStats([], 'u1', kst('2027-01-01T00:00:00+09:00'));
assert.equal(empty.seasonLabel, '2027 Q1');
assert.equal(empty.shortLabel, 'Q1');
assert.equal(empty.xp, 0);
assert.equal(empty.level, 1);
assert.equal(empty.currentInLevel, 0);
assert.equal(empty.stepXp, 175);
assert.equal(empty.progressPct, 0);
assert.equal(empty.maxLevelEver, 1);
// 다른 사람 기록은 내 시즌에 미포함
const other = S.computeMemberSeasonStats([{ ...row('2027-01-05', { sales: 20, development_amount: 30 }), author_id: 'u2' }], 'u1', kst('2027-01-06T09:00:00+09:00'));
assert.equal(other.xp, 0);
// Q1 첫 출근 1일(2027-01-01): +100 XP → Lv.1 · 100/175 · 57%
const day1 = S.computeMemberSeasonStats([row('2027-01-01')], 'u1', kst('2027-01-01T18:00:00+09:00'));
assert.equal(day1.xp, 100);
assert.equal(day1.level, 1);
assert.equal(day1.currentInLevel, 100);
assert.equal(day1.progressPct, Math.floor(100 / 175 * 100));
assert.equal(day1.maxLevelEver, 1);

// ---------- 4) XP 적립 공식: 출근 100/일 · 세일즈 30/건 · 개발 10/만원(반올림) · 컨택/클로즈 제외 ----------
const mixRows = [
  row('2027-01-02', { sales: 2, development_amount: 0.5, contacts: 999, closes: 99 }),
  row('2027-01-02', { sales: 1, development_amount: 0, contacts: 500, closes: 50 }), // 같은 날 → 출근 1일
  row('2027-01-03', { sales: 0, development_amount: 0.75, contacts: 100, closes: 10 }),
  row('2027-01-04', { sales: 0, development_amount: 0.25 }), // 개발 0.25+0.5+0.75=1.5만원 → 15 XP
];
const b = S.computeSeasonXp(mixRows);
assert.equal(b.attendanceDays, 3);
assert.equal(b.attendanceXp, 300);
assert.equal(b.sales, 3);
assert.equal(b.salesXp, 90);
assert.equal(b.development, 1.5);
assert.equal(b.developmentXp, 15);
assert.equal(b.xp, 300 + 90 + 15);
const mix = S.computeMemberSeasonStats(mixRows, 'u1', kst('2027-01-05T09:00:00+09:00'));
assert.equal(mix.xp, 405);
assert.equal(mix.level, 1 + Math.floor(405 / 175)); // 3
assert.equal(mix.currentInLevel, 405 % 175);
assert.equal(mix.progressPct, Math.floor((405 % 175) / 175 * 100));
// 소수점 반올림: 1.25만원 → 12.5 → 13 XP
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: 1.25 })]).developmentXp, 13);
// 음수/비정상 값은 무시
assert.equal(S.computeSeasonXp([row('2027-01-02', { sales: -5, development_amount: 'abc' })]).xp, 100);
// 컨택·클로즈가 아무리 많아도 XP 변화 0
const noContact = S.computeSeasonXp([row('2027-01-02', { contacts: 100000, closes: 50000 })]);
assert.equal(noContact.xp, 100);

// ---------- 5) 175 XP 경계값 ----------
assert.deepEqual(
  [S.levelFromXp(0).level, S.levelFromXp(0).currentInLevel, S.levelFromXp(0).progressPct],
  [1, 0, 0]
);
assert.deepEqual(
  [S.levelFromXp(174).level, S.levelFromXp(174).currentInLevel, S.levelFromXp(174).progressPct],
  [1, 174, Math.floor(174 / 175 * 100)]
);
assert.deepEqual(
  [S.levelFromXp(175).level, S.levelFromXp(175).currentInLevel, S.levelFromXp(175).progressPct],
  [2, 0, 0]
);
assert.equal(S.levelFromXp(349).level, 2);
assert.equal(S.levelFromXp(349).currentInLevel, 174);
assert.equal(S.levelFromXp(350).level, 3);
assert.equal(S.levelFromXp(-50).level, 1);
assert.equal(S.levelFromXp(175).xpToNext, 175);

// ---------- 6) Lv.100 상한 (MAX) ----------
const maxXp = 99 * 175; // 17,325 XP → Lv.100
assert.equal(maxXp, 17325);
assert.equal(S.levelFromXp(maxXp - 1).level, 99);
assert.equal(S.levelFromXp(maxXp - 1).currentInLevel, 174);
assert.equal(S.levelFromXp(maxXp).level, 100);
assert.equal(S.levelFromXp(maxXp).currentInLevel, 175);
assert.equal(S.levelFromXp(maxXp).progressPct, 100);
assert.equal(S.levelFromXp(maxXp).maxed, true);
assert.equal(S.levelFromXp(maxXp).xpToNext, 0);
const over = S.levelFromXp(999999);
assert.equal(over.level, 100);
assert.equal(over.currentInLevel, 175);
assert.equal(over.progressPct, 100);
// 실제 rows로 Lv.99/Lv.100 경계 확인 — Q1 90일 출근(9000) + 개발 832.4만원(8324) = 17,324 → Lv.99
// v41 #26: 개발액 >= 100 이상치는 0 처리되므로 하루 100만원 미만(9.25만원)으로 분산해 합산한다
const q1Days = [];
for (let i = 0; i < 90; i++) q1Days.push(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
assert.equal(q1Days[0], '2027-01-01');
assert.equal(q1Days[89], '2027-03-31');
const q2Extra = row('2027-04-01', { development_amount: 50 }); // Q2 → Q1 집계 제외
const nearMax = [...q1Days.map((d, i) => row(d, { development_amount: i < 89 ? 9.25 : 9.15 })), q2Extra];
const maxed = S.computeMemberSeasonStats(nearMax, 'u1', kst('2027-03-31T20:00:00+09:00'));
assert.equal(maxed.xp, 17324);
assert.equal(maxed.level, 99);
assert.equal(maxed.currentInLevel, 174);
assert.equal(maxed.progressPct, Math.floor(174 / 175 * 100));
const maxed2 = S.computeMemberSeasonStats([...q1Days.map(d => row(d, { development_amount: 9.25 })), q2Extra], 'u1', kst('2027-03-31T20:00:00+09:00'));
assert.equal(maxed2.xp, 17325);
assert.equal(maxed2.level, 100);
assert.equal(maxed2.currentInLevel, 175);
assert.equal(maxed2.progressPct, 100);
assert.equal(maxed2.maxed, true);
// Q2 시점에는 Q1의 Lv.100이 maxLevelEver로 영구 유지
const maxedNext = S.computeMemberSeasonStats([...q1Days.map(d => row(d, { development_amount: 9.25 }))], 'u1', kst('2027-04-02T09:00:00+09:00'));
assert.equal(maxedNext.level, 1);
assert.equal(maxedNext.xp, 0);
assert.equal(maxedNext.maxLevelEver, 100);

// ---------- 7) maxLevelEver 영구 소장 (2027-01-01 이후 분기 최고 레벨) ----------
const q1Rows = [];
for (let i = 0; i < 20; i++) {
  const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
  q1Rows.push(row(d, { sales: 2, development_amount: 3 })); // 하루 100+60+30 = 190 XP → 20일 3800 XP
}
const q1 = S.computeMemberSeasonStats(q1Rows, 'u1', kst('2027-03-31T20:00:00+09:00'));
assert.equal(q1.xp, 3800);
assert.equal(q1.level, 1 + Math.floor(3800 / 175)); // 22
assert.equal(q1.maxLevelEver, 22);
// Q2 첫날: 분기 리셋 → 현재 Lv.1 XP 0, 그러나 영구 소장 maxLevelEver는 22 유지
const q2 = S.computeMemberSeasonStats(q1Rows, 'u1', kst('2027-04-01T00:00:00+09:00'));
assert.equal(q2.seasonKey, '2027-Q2');
assert.equal(q2.shortLabel, 'Q2');
assert.equal(q2.xp, 0);
assert.equal(q2.level, 1);
assert.equal(q2.maxLevelEver, 22);
// Q2에 조금 더 쌓아도 최고 레벨은 더 높은 쪽
const q2b = S.computeMemberSeasonStats([...q1Rows, row('2027-04-02')], 'u1', kst('2027-04-02T20:00:00+09:00'));
assert.equal(q2b.level, 1);
assert.equal(q2b.maxLevelEver, 22);
// Q2에서 Q1보다 높은 레벨 달성 시 갱신
const q2Big = [];
for (let i = 0; i < 30; i++) {
  const d = new Date(Date.UTC(2027, 3, 1 + i)).toISOString().slice(0, 10);
  q2Big.push(row(d, { sales: 3, development_amount: 5 })); // 하루 100+90+50=240 → 30일 7200 → Lv.42
}
const q2c = S.computeMemberSeasonStats([...q1Rows, ...q2Big], 'u1', kst('2027-05-02T20:00:00+09:00'));
assert.equal(q2c.level, 42);
assert.equal(q2c.maxLevelEver, 42);

// ---------- 8) computeSeasonStatsByMember 맵 ----------
const map = S.computeSeasonStatsByMember([
  row('2027-01-02', { sales: 1 }),
  { ...row('2027-01-02', { sales: 5 }), author_id: 'u2' },
], null, kst('2027-01-03T09:00:00+09:00'));
assert.deepEqual(Object.keys(map).sort(), ['u1', 'u2']);
assert.equal(map.u1.xp, 130);
assert.equal(map.u2.xp, 250);
assert.equal(map.u2.level, 2);

// ---------- 9) 캐릭터 해금 레벨 (10종) + 잠금 판정 + 관리자 미리보기 ----------
const expected = { shiba: 1, panda: 1, fox: 10, wolf: 20, bear: 30, cheetah: 45, owl: 60, eagle: 75, tiger: 88, lion: 100 };
assert.equal(A.AVATARS.length, 10);
for (const a of A.AVATARS) {
  assert.equal(a.unlockLevel, expected[a.id], a.id + ' unlockLevel');
}
// v29: 10종 공식 이름 (id·unlockLevel 은 그대로)
const expectedNames = { shiba: '마루', panda: '포우', fox: '루비', wolf: '카이', bear: '브루', cheetah: '젯', owl: '노아', eagle: '아크', tiger: '타이', lion: '레오' };
for (const a of A.AVATARS) assert.equal(a.name, expectedNames[a.id], a.id + ' 공식 이름');
assert.equal(A.avatarUnlockBadge('shiba'), '기본');
assert.equal(A.avatarUnlockBadge('panda'), '기본');
assert.equal(A.avatarUnlockBadge('fox'), 'Lv.10');
assert.equal(A.avatarUnlockBadge('lion'), 'Lv.100');
// 일반 팀원: maxLevelEver 기준 해금
assert.equal(A.isAvatarSelectable('shiba', 1, false), true);
assert.equal(A.isAvatarSelectable('panda', 1, false), true);
assert.equal(A.isAvatarSelectable('fox', 1, false), false);
assert.equal(A.isAvatarSelectable('fox', 9, false), false);
assert.equal(A.isAvatarSelectable('fox', 10, false), true);
assert.equal(A.isAvatarSelectable('lion', 99, false), false);
assert.equal(A.isAvatarSelectable('lion', 100, false), true);
// 관리자: 10종 모두 선택 가능 (배지 기준은 그대로)
for (const a of A.AVATARS) assert.equal(A.isAvatarSelectable(a, 1, true), true);
// 잠긴 캐릭터 표시는 기본 무료(마루/포우)로 안전 대체, 관리자는 현재 캐릭터 유지
const fb = A.resolveEquippedAvatarId('u1', 'fox', 1, false);
assert.ok(A.FREE_AVATAR_IDS.includes(fb), '잠기면 무료 캐릭터로 대체');
assert.equal(A.resolveEquippedAvatarId('u1', 'fox', 10, false), 'fox');
assert.equal(A.resolveEquippedAvatarId('u1', 'lion', 1, true), 'lion'); // 관리자 유지
assert.equal(A.resolveEquippedAvatarId('u1', 'eagle', 75, false), 'eagle');

// ---------- 10) 시즌 다이아 보상: 5레벨마다 +100💎 · Lv.100 +1,500💎 ----------
assert.equal(D.calcSeasonDiamondReward(1).total, 0);
assert.equal(D.calcSeasonDiamondReward(4).total, 0);
assert.equal(D.calcSeasonDiamondReward(5).total, 100);
assert.equal(D.calcSeasonDiamondReward(9).total, 100);
assert.equal(D.calcSeasonDiamondReward(10).total, 200);
assert.equal(D.calcSeasonDiamondReward(95).total, 1900);
assert.equal(D.calcSeasonDiamondReward(99).total, 1900);
assert.equal(D.calcSeasonDiamondReward(99).maxBonus, 0);
assert.equal(D.calcSeasonDiamondReward(100).total, 1900 + 1500);
assert.equal(D.calcSeasonDiamondReward(100).maxBonus, 1500);
assert.equal(D.calcSeasonDiamondReward(999).total, 3400); // 상한
const withSeason = D.calcDiamondEarnings({ reportDays: 3, contacts: 25, closes: 2, titles: [{ rarity: 'RARE' }], seasonLevel: 100 });
assert.equal(withSeason.dayDiamonds, 150);
assert.equal(withSeason.contactDiamonds, 20);
assert.equal(withSeason.closeDiamonds, 10);
assert.equal(withSeason.titleDiamonds, 250);
assert.equal(withSeason.seasonDiamonds, 3400);
assert.equal(withSeason.total, 150 + 20 + 10 + 250 + 3400);

console.log('season tests passed: 10 groups');
