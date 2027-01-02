// Unit tests for characterQuotes.ts — 10종 성격별 1줄 말풍선 + v49 시간대(6구간)·요일·재방문 첫인사 + 실데이터 넛지 순환 + 타인 화면 안전성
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
const SENSITIVE_ACTION = new Set(['missions', 'rewards', 'upload', 'okr']);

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

// 2) 금지어 0건 — 기본 대사 · 시간대 인사 · 요일/재방문 인사 · 모든 실데이터 대사 변형까지 전수
const allTexts = [];
for (const id of IDS) allTexts.push(...Q.CHARACTER_DEFAULT_QUOTES[id]);
for (const b of Object.keys(Q.TIME_GREETINGS)) allTexts.push(...Q.TIME_GREETINGS[b]);
allTexts.push(Q.RETURNING_GREETING, ...Object.values(Q.WEEKDAY_GREETINGS));
for (const id of IDS) {
  for (const item of Q.buildQuoteCandidates({
    avatarId: id, isSelf: true, now: kst('2026-12-31T19:30:00+09:00'),
    missionBadge: 7, rewardInboxBadge: 2, hasTodayReport: false, yesterdaySales: 5, monthlyRatePercent: 87,
    memberName: '박동혁', returningDays: 5,
  })) allTexts.push(item.text);
}
for (const text of allTexts) {
  for (const w of FORBIDDEN) {
    assert.ok(!text.includes(w), '금지어 "' + w + '" 0건이어야 함: ' + text);
  }
}

// 3) 타인 화면(!isSelf): 어떤 실데이터를 넣어도 성격별 일반 인사만 — 넛지/금액/건수/액션 0건
for (const id of IDS) {
  for (const now of ['2026-12-31T06:30:00+09:00', '2026-12-31T08:30:00+09:00', '2026-12-31T12:30:00+09:00', '2026-12-31T15:30:00+09:00', '2026-12-31T21:30:00+09:00', '2026-12-31T23:30:00+09:00']) {
    const cands = Q.buildQuoteCandidates({
      avatarId: id, isSelf: false, now: kst(now),
      missionBadge: 9, hasTodayReport: false, yesterdaySales: 8, monthlyRatePercent: 95, returningDays: 9,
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

// 4) v49 첫 말풍선은 항상 인사(시간대·요일·재방문) — 데이터 넛지는 탭 후 2번째부터
const baseSelf = { avatarId: 'lion', isSelf: true, hasTodayReport: true, yesterdaySales: 0, monthlyRatePercent: null };
{
  // 목요일 10시(아침 08–11) · 이름 없음 → 시간대 인사가 0번
  const c = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 3, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 85 });
  assert.equal(c[0].id, 'greet-time-morning');
  assert.equal(c[0].source, 'greeting');
  assert.equal(c[0].text, '좋은 아침이에요. 오늘도 가볍게 시작해요.');
  // 2번째부터 데이터: 미션 → (10시) 어제 세일즈 → 월간 목표 → 일지
  assert.equal(c[1].id, 'data-mission');
  assert.equal(c[1].text, '확인할 미션이 3개 있어요.');
  assert.equal(c[1].action, 'missions');
  assert.equal(c[2].id, 'data-sales');
  assert.equal(c[2].text, '어제 4건 세일즈 — 4공. 오늘도 이 페이스로 가요.');
  assert.equal(c[2].action, null);
  assert.equal(c[3].id, 'data-monthly');
  assert.equal(c[3].text, '월간 목표 85%예요. 남은 기간 동안 조금씩 채워요.');
  assert.equal(c[3].action, 'okr');
  assert.equal(c[4].id, 'data-journal');
  assert.equal(c[4].text, '틈날 때 오늘 일지 남겨 둬요.');
  assert.equal(c[4].action, 'upload');
  assert.ok(c.slice(5).every((x) => x.source === 'greeting'));
}
{
  // 17시 이후: 일지 미작성이 미션 다음 우선
  const c = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T17:00:00+09:00'), missionBadge: 1, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 90 });
  assert.equal(c[0].id, 'greet-time-afternoon');
  assert.equal(c[1].id, 'data-mission');
  assert.equal(c[2].id, 'data-journal');
  assert.equal(c[2].text, '오늘 일지 남기고 하루 마무리해요.');
  assert.equal(c[2].action, 'upload');
  assert.equal(c[3].id, 'data-sales');
  assert.equal(c[4].id, 'data-monthly');
  assert.equal(c[4].text, '월간 목표 90%, 거의 다 왔어요.');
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

// 4-a) v50: 미션 배지 = '확인할 미션'(미션으로 이동) · 보상함 배지 = '받을 보상'(보상함으로 분리 연결)
{
  const c = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 2, rewardInboxBadge: 4 });
  assert.equal(c[0].source, 'greeting');
  assert.equal(c[1].id, 'data-mission');
  assert.equal(c[1].text, '확인할 미션이 2개 있어요.');
  assert.equal(c[1].action, 'missions');
  assert.ok(!c[1].text.includes('보상'), '미션 배지를 받을 보상으로 안내 0건');
  assert.equal(c[2].id, 'data-reward');
  assert.equal(c[2].text, '받을 보상이 4개 있어요.');
  assert.equal(c[2].action, 'rewards');
  // 보상함 배지 0이면 '받을 보상' 대사 없음
  const noReward = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 2, rewardInboxBadge: 0 });
  assert.ok(!noReward.some((x) => x.id === 'data-reward'));
  assert.ok(!noReward.some((x) => /받을 보상/.test(x.text)), '보상함 배지 0 이면 받을 보상 대사 0건');
  // 미션 배지 0이면 미션 대사 없음 · 보상만 있으면 첫 데이터 대사가 보상함
  const noMission = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 0, rewardInboxBadge: 4 });
  assert.ok(!noMission.some((x) => x.id === 'data-mission'));
  assert.equal(noMission[1].id, 'data-reward');
  assert.equal(noMission[1].action, 'rewards');
  // 타인 화면(!isSelf)에는 보상함 대사도 0건
  const other = Q.buildQuoteCandidates({ avatarId: 'lion', isSelf: false, now: kst('2026-12-31T10:00:00+09:00'), missionBadge: 2, rewardInboxBadge: 4 });
  assert.ok(!other.some((x) => x.id === 'data-reward' || x.id === 'data-mission'));
}

// 4-b) 요일(월/금/주말) · 재방문(3일+) · 시간대 6구간 인사
{
  // 2026-12-28 월요일 09:00
  const mon = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2026-12-28T09:00:00+09:00') });
  assert.equal(mon[0].id, 'greet-weekday-mon');
  assert.equal(mon[0].text, '월요일이에요. 한 주 천천히 시작해요.');
  // 2027-01-01 금요일 15:00
  const fri = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2027-01-01T15:00:00+09:00') });
  assert.equal(fri[0].id, 'greet-weekday-fri');
  assert.equal(fri[0].text, '금요일이에요. 이번 주 수고 많았어요.');
  // 2027-01-02 토요일 12:00
  const sat = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2027-01-02T12:00:00+09:00') });
  assert.equal(sat[0].id, 'greet-weekday-weekend');
  assert.equal(sat[0].text, '주말이에요. 오늘도 편하게 시작해요.');
  // 3일 이상 미접속 → 재방문 인사가 최우선
  const back = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2027-01-04T09:00:00+09:00'), returningDays: 3 });
  assert.equal(back[0].id, 'greet-return');
  assert.equal(back[0].text, '오랜만이에요. 그동안 잘 지냈어요?');
  assert.ok(back.some((x) => x.id === 'greet-weekday-mon'), '요일 인사는 뒤에 유지');
  // 2일은 재방문 아님
  const notBack = Q.buildQuoteCandidates({ ...baseSelf, now: kst('2027-01-04T09:00:00+09:00'), returningDays: 2 });
  assert.notEqual(notBack[0].id, 'greet-return');
  // 08–11 이름이 있으면 포함
  assert.equal(Q.timeGreetingOf(kst('2027-01-01T09:00:00+09:00'), '박동혁'), '좋은 아침이에요, 박동혁님. 오늘도 가볍게 시작해요.');
  assert.equal(Q.timeGreetingOf(kst('2027-01-01T09:00:00+09:00'), ''), '좋은 아침이에요. 오늘도 가볍게 시작해요.');
}

// 5) 시간대 6구간 (05–08 / 08–11 / 11–14 / 14–18 / 18–22 / 22–05, KST)
assert.equal(Q.timeBucketOf(kst('2027-01-01T04:59:00+09:00')), 'night');
assert.equal(Q.timeBucketOf(kst('2027-01-01T05:00:00+09:00')), 'early');
assert.equal(Q.timeBucketOf(kst('2027-01-01T07:59:00+09:00')), 'early');
assert.equal(Q.timeBucketOf(kst('2027-01-01T08:00:00+09:00')), 'morning');
assert.equal(Q.timeBucketOf(kst('2027-01-01T10:59:00+09:00')), 'morning');
assert.equal(Q.timeBucketOf(kst('2027-01-01T11:00:00+09:00')), 'lunch');
assert.equal(Q.timeBucketOf(kst('2027-01-01T13:59:00+09:00')), 'lunch');
assert.equal(Q.timeBucketOf(kst('2027-01-01T14:00:00+09:00')), 'afternoon');
assert.equal(Q.timeBucketOf(kst('2027-01-01T17:59:00+09:00')), 'afternoon');
assert.equal(Q.timeBucketOf(kst('2027-01-01T18:00:00+09:00')), 'evening');
assert.equal(Q.timeBucketOf(kst('2027-01-01T21:59:00+09:00')), 'evening');
assert.equal(Q.timeBucketOf(kst('2027-01-01T22:00:00+09:00')), 'night');
assert.equal(Q.timeGreetingOf(kst('2027-01-01T05:30:00+09:00')), '이른 아침이에요. 서두르지 말고 시작해요.');
assert.equal(Q.timeGreetingOf(kst('2027-01-01T12:00:00+09:00')), '점심때예요. 밥 챙겨 먹고 오후도 천천히 가요.');
assert.equal(Q.timeGreetingOf(kst('2027-01-01T15:00:00+09:00')), '오후예요. 남은 하루도 무리하지 말아요.');
assert.equal(Q.timeGreetingOf(kst('2027-01-01T20:00:00+09:00')), '오늘 하루도 수고 많았어요. 이제 좀 쉬어요.');
assert.equal(Q.timeGreetingOf(kst('2027-01-01T23:00:00+09:00')), '늦은 시간이에요. 오늘 일은 여기까지 두고 푹 쉬세요.');
// UTC 입력이어도 KST 기준으로 계산 (2026-12-31T09:00Z = 18:00 KST → evening)
assert.equal(Q.timeBucketOf(new Date('2026-12-31T09:00:00Z')), 'evening');
assert.equal(Q.kstDateOf(new Date('2026-12-31T15:30:00Z')), '2027-01-01');

// 6) 선택 규칙: 첫 표시는 항상 인사, 탭마다 직전 대사 중복 회피하며 2번째부터 데이터 넛지 순환
{
  const input = { ...baseSelf, now: kst('2026-12-31T15:30:00+09:00'), missionBadge: 2, hasTodayReport: false, yesterdaySales: 3, monthlyRatePercent: 90 };
  const first = Q.pickCharacterQuote({ ...input, seed: 5 });
  assert.equal(first.id, 'greet-time-afternoon', '첫 말풍선은 시간대 인사');
  const second = Q.pickCharacterQuote({ ...input, previousId: first.id, seed: 5 });
  assert.equal(second.id, 'data-mission', '탭 후 2번째부터 데이터 넛지');
  let prev = first.id;
  const seenIds = new Set([prev]);
  for (let i = 0; i < 20; i++) {
    const q = Q.pickCharacterQuote({ ...input, previousId: prev, seed: 5 });
    assert.notEqual(q.id, prev, '직전 대사 중복 회피');
    prev = q.id;
    seenIds.add(q.id);
  }
  // 인사 1개 + 데이터 4개 + 기본 5개 = 후보 10개 전부 순환 (목요일이라 요일 인사 없음)
  assert.equal(seenIds.size, 10, '후보 10개 전부 순환 (got ' + seenIds.size + ')');

  // 데이터 대사 없음 → 시간대 인사 뒤 성격별 기본 인사 순환
  const greet = { avatarId: 'panda', isSelf: true, now: kst('2026-12-31T15:30:00+09:00'), missionBadge: 0, hasTodayReport: true, yesterdaySales: 0, monthlyRatePercent: null };
  const g0 = Q.pickCharacterQuote({ ...greet, seed: 0 });
  const g1 = Q.pickCharacterQuote({ ...greet, seed: 1 });
  assert.equal(g0.id, 'greet-time-afternoon', '데이터 없어도 첫 말풍선은 시간대 인사');
  assert.equal(g1.id, 'greet-time-afternoon');
  assert.ok(g0.source === 'greeting' && g1.source === 'greeting');
  const next1 = Q.pickCharacterQuote({ ...greet, previousId: g0.id, seed: 0 });
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.panda.includes(next1.text), '다음은 판다 성격 기본 인사');

  // 후보에 없는 직전 id → 첫 후보(중복 아님)
  const q = Q.pickCharacterQuote({ ...greet, previousId: 'nope', seed: 0 });
  assert.notEqual(q.id, 'nope');
  assert.equal(q.id, 'greet-time-afternoon');
}

// 7) 알 수 없는 avatarId → shiba 로 폴백 (빈 말풍선 0건)
{
  const q = Q.pickCharacterQuote({ avatarId: 'unknown', isSelf: false, now: kst('2026-12-31T15:30:00+09:00'), seed: 0 });
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.shiba.includes(q.text));
}

console.log('✓ characterQuotes v49: 10종 × 5대사 · 금지어 0 · 타인 화면 안전 · 시간대(6구간)/요일/재방문 첫인사 · 탭 후 데이터 넛지 순환 OK');
