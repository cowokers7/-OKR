// Unit tests for characterQuotes.ts — 10종 성격별 1줄 말풍선 + 실데이터 연동 + 타인 화면 안전성
// Run: node scripts/test-character-quotes.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-quotes-test-'));
const outFile = join(outDir, 'characterQuotes.mjs');
await build({ entryPoints: ['src/lib/characterQuotes.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const Q = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const IDS = ['shiba', 'lion', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah'];
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
// 타인 화면(!isSelf)에서 절대 나오면 안 되는 넛지·금액·건수·액션 표현
const OTHERS_BANNED = [/보상/, /일지/, /XP/, /월간 목표/, /쌓였/, /받아요/, /\d/, /%/];
const SENSITIVE_ACTION = new Set(['missions', 'upload', 'okr']);

const kst = (iso) => new Date(iso);

// 1) 10종 전원 기본 대사 4~5개 이상 + 모두 비어있지 않은 1줄
for (const id of IDS) {
  const list = Q.CHARACTER_DEFAULT_QUOTES[id];
  assert.ok(Array.isArray(list), id + ' 기본 대사 배열');
  assert.ok(list.length >= 4, id + ' 기본 대사 4개 이상 (got ' + list.length + ')');
  for (const line of list) {
    assert.equal(typeof line, 'string');
    assert.ok(line.trim().length >= 4 && !line.includes('\n'), id + ' 1줄 대사: ' + line);
  }
}
assert.equal(Object.keys(Q.CHARACTER_DEFAULT_QUOTES).length, 10, '정확히 10종');
// v29: 기본 대사의 캐릭터 지칭도 공식 이름 사용
assert.ok(Q.CHARACTER_DEFAULT_QUOTES.shiba.some((l) => l.includes('마루가 먼저 뛰어갈게요')));
assert.ok(Q.CHARACTER_DEFAULT_QUOTES.tiger.some((l) => l.includes('타이 기운')));

// 2) 금지어 0건 — 기본 대사 · 시간대 인사 · 모든 실데이터 대사 변형까지 전수
const allTexts = [];
for (const id of IDS) allTexts.push(...Q.CHARACTER_DEFAULT_QUOTES[id]);
for (const b of Object.keys(Q.TIME_GREETINGS)) allTexts.push(...Q.TIME_GREETINGS[b]);
for (const id of IDS) {
  for (const item of Q.buildQuoteCandidates({
    avatarId: id, isSelf: true, now: kst('2026-12-31T19:30:00+09:00'),
    missionBadge: 7, hasTodayReport: false, yesterdaySales: 5, monthlyRatePercent: 87,
  })) allTexts.push(item.text);
}
for (const text of allTexts) {
  for (const w of FORBIDDEN) {
    assert.ok(!text.includes(w), '금지어 "' + w + '" 0건이어야 함: ' + text);
  }
}

// 3) 타인 화면(!isSelf): 어떤 실데이터를 넣어도 성격별 일반 인사만 — 넛지/금액/건수/액션 0건
for (const id of IDS) {
  for (const now of ['2026-12-31T08:30:00+09:00', '2026-12-31T12:30:00+09:00', '2026-12-31T15:30:00+09:00', '2026-12-31T21:30:00+09:00']) {
    const cands = Q.buildQuoteCandidates({
      avatarId: id, isSelf: false, now: kst(now),
      missionBadge: 9, hasTodayReport: false, yesterdaySales: 8, monthlyRatePercent: 95,
    });
    assert.deepEqual(cands.map((c) => c.text), Q.CHARACTER_DEFAULT_QUOTES[id], id + ' 타인 화면은 기본 인사만');
    for (const c of cands) {
      assert.equal(c.action, null, id + ' 타인 화면 action 금지');
      assert.equal(c.source, 'greeting');
      assert.ok(!SENSITIVE_ACTION.has(c.action));
      for (const re of OTHERS_BANNED) assert.ok(!re.test(c.text), id + ' 타인 화면 금지 표현 ' + re + ' : ' + c.text);
    }
    // 탭 순환 10번 모두 안전
    let prev = '';
    for (let i = 0; i < 12; i++) {
      const q = Q.pickCharacterQuote({ avatarId: id, isSelf: false, now: kst(now), missionBadge: 9, hasTodayReport: false, yesterdaySales: 8, monthlyRatePercent: 95, previousId: prev });
      assert.equal(q.action, null);
      assert.ok(!SENSITIVE_ACTION.has(q.action));
      for (const re of OTHERS_BANNED) assert.ok(!re.test(q.text), id + ' 타인 순환 금지 표현: ' + q.text);
      prev = q.id;
    }
  }
}

// 4) 실데이터 우선순위 (본인)
const baseSelf = { avatarId: 'lion', isSelf: true, hasTodayReport: true, yesterdaySales: 0, monthlyRatePercent: null };
{
  // 미션 보상 최우선 + action missions
  const c = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 3, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 85 });
  assert.equal(c[0].id, 'data-mission');
  assert.equal(c[0].text, '받을 보상 3개 준비됐어요! 눌러서 챙겨요');
  assert.equal(c[0].action, 'missions');
  // 10시(17시 전): 어제 세일즈 → 월간 목표 → 일지 순
  assert.equal(c[1].id, 'data-sales');
  assert.equal(c[1].text, '어제 4건 달성! 꾸준함이 평균을 이겨요, 오늘도 가요!');
  assert.equal(c[1].action, null);
  assert.equal(c[2].id, 'data-monthly');
  assert.equal(c[2].text, '월간 목표 85%! 한 끗 남았어요, 오늘도 가요!');
  assert.equal(c[2].action, 'okr');
  assert.equal(c[3].id, 'data-journal');
  assert.equal(c[3].action, 'upload');
  assert.ok(c.slice(4).every((x) => x.source === 'greeting'));
}
{
  // 17시 이후: 일지 미작성이 미션 다음 우선
  const c = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T17:00:00+09:00'), missionBadge: 1, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 85 });
  assert.equal(c[0].id, 'data-mission');
  assert.equal(c[1].id, 'data-journal');
  assert.equal(c[1].action, 'upload');
  assert.equal(c[2].id, 'data-sales');
  assert.equal(c[3].id, 'data-monthly');
  // 오늘 일지 작성 완료면 일지 대사 없음
  const done = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T18:30:00+09:00'), missionBadge: 0, hasTodayReport: true, yesterdaySales: 0, monthlyRatePercent: 100 });
  assert.ok(done.every((x) => x.source === 'greeting'), '데이터 조건 없음 → 인사만');
  // 월간 목표 100%면 대사 없음, 79%면 없음
  for (const pct of [79, 100]) {
    const c2 = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), monthlyRatePercent: pct });
    assert.ok(!c2.some((x) => x.id === 'data-monthly'), pct + '% 월간 대사 없음');
  }
  // 어제 2건이면 세일즈 대사 없음
  const c3 = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), yesterdaySales: 2 });
  assert.ok(!c3.some((x) => x.id === 'data-sales'));
}

// 5) 시간대 구간 (오전 6~11 / 점심 11~14 / 오후 14~18 / 저녁 18~6)
assert.equal(Q.timeBucketOf(kst('2026-12-31T06:00:00+09:00')), 'morning');
assert.equal(Q.timeBucketOf(kst('2026-12-31T10:59:00+09:00')), 'morning');
assert.equal(Q.timeBucketOf(kst('2026-12-31T11:00:00+09:00')), 'lunch');
assert.equal(Q.timeBucketOf(kst('2026-12-31T13:59:00+09:00')), 'lunch');
assert.equal(Q.timeBucketOf(kst('2026-12-31T14:00:00+09:00')), 'afternoon');
assert.equal(Q.timeBucketOf(kst('2026-12-31T17:59:00+09:00')), 'afternoon');
assert.equal(Q.timeBucketOf(kst('2026-12-31T18:00:00+09:00')), 'evening');
assert.equal(Q.timeBucketOf(kst('2026-12-31T05:59:00+09:00')), 'evening');
// UTC 입력이어도 KST 기준으로 계산 (2026-12-31T09:00Z = 18:00 KST → evening)
assert.equal(Q.timeBucketOf(new Date('2026-12-31T09:00:00Z')), 'evening');
assert.equal(Q.kstDateOf(new Date('2026-12-31T15:30:00Z')), '2027-01-01');

// 6) 선택 규칙: 첫 표시는 최우선 데이터 대사, 탭마다 직전 대사 중복 회피, 데이터 없으면 seed 순환
{
  const input = { ...baseSelf, now: kst('2026-12-31T15:30:00+09:00'), missionBadge: 2, hasTodayReport: false, yesterdaySales: 3, monthlyRatePercent: 90 };
  const first = Q.pickCharacterQuote({ ...input, seed: 5 });
  assert.equal(first.id, 'data-mission');
  let prev = first.id;
  const seenIds = new Set([prev]);
  for (let i = 0; i < 20; i++) {
    const q = Q.pickCharacterQuote({ ...input, previousId: prev, seed: 5 });
    assert.notEqual(q.id, prev, '직전 대사 중복 회피');
    prev = q.id;
    seenIds.add(q.id);
  }
  // 데이터 대사 4개 + 기본 5개 + 시간대 인사 3개 = 후보 12개 전부 순환
  assert.equal(seenIds.size, 12, '후보 12개 전부 순환 (got ' + seenIds.size + ')');

  // 데이터 대사 없음 → seed 순환 (매번 같은 대사 아님)
  const greet = { avatarId: 'panda', isSelf: true, now: kst('2026-12-31T15:30:00+09:00'), missionBadge: 0, hasTodayReport: true, yesterdaySales: 0, monthlyRatePercent: null };
  const g0 = Q.pickCharacterQuote({ ...greet, seed: 0 });
  const g1 = Q.pickCharacterQuote({ ...greet, seed: 1 });
  assert.notEqual(g0.id, g1.id, 'seed 에 따라 인사 순환');
  assert.ok(g0.source === 'greeting' && g1.source === 'greeting');

  // 후보에 없는 직전 id → 첫 후보(중복 아님)
  const q = Q.pickCharacterQuote({ ...greet, previousId: 'nope', seed: 0 });
  assert.notEqual(q.id, 'nope');
}

// 7) 알 수 없는 avatarId → shiba 로 폴백 (빈 말풍선 0건)
{
  const q = Q.pickCharacterQuote({ avatarId: 'unknown', isSelf: false, now: kst('2026-12-31T15:30:00+09:00'), seed: 0 });
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.shiba.includes(q.text));
}

console.log('✓ characterQuotes: 10종 × 5대사 · 금지어 0 · 타인 화면 안전 · 실데이터 우선순위/순환 OK');
