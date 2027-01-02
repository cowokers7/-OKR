// Unit tests for titles.ts (노제로 위크 현재 연속·추천 필터 · 이달의 에이스 전역 1명) + homeFeed.ts (전역 리더보드 게이팅)
// Run: node scripts/test-titles-feed.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-titles-feed-test-'));
async function bundle(name, entry) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  return pathToFileURL(outFile).href;
}
const T = await import(await bundle('titles', 'src/lib/titles.ts'));
const F = await import(await bundle('homeFeed', 'src/lib/homeFeed.ts'));
rmSync(outDir, { recursive: true, force: true });

const day = (d, extra = {}) => ({ author_id: 'u1', report_date: `2026-12-${String(d).padStart(2, '0')}`, sales: 0, development_amount: 0, contacts: 0, closes: 0, field_hours: 0, location: '', ...extra });
const member = (id, name = id) => ({ id, full_name: name, created_at: '2025-01-01' });
const titlesOf = (rows, nowIso = '2026-12-31T09:00:00+09:00', month = '2026-12', members = [member('u1')]) =>
  T.calculateFieldTitles(members[0], [], rows, members, [], rows, [], new Date(nowIso), month, null);

// ---------- 1) 노제로 위크: 현재 진행 중 연속 일수(currentStreak) 사용, 최고 기록은 해금 판정에만 ----------
{
  // 3일 연속(27·28·29) → 30일 제로 → 12/31 시점: 현재 연속 0, 최고 3
  const rows = [day(27, { sales: 1 }), day(28, { sales: 1 }), day(29, { sales: 1 }), day(30, { sales: 0 })];
  const titles = titlesOf(rows, '2026-12-31T09:00:00+09:00');
  const nz = titles.find(t => t.id === 'no_zero_week');
  assert.equal(nz.unlocked, false, '노제로 위크 미해금');
  assert.equal(nz.streak, 0, '현재 연속 일수 0');
  assert.equal(nz.needDays, 5, '5일 필요');
  assert.equal(nz.progress, 0, '진행률 0% (최고 기록 3을 쓰지 않는다)');
  assert.equal(nz.hint, '연속 세일즈 0/5출근일');

  // 홈 '다음 칭호': 12/31에는 남은 일수 1일 < 필요 5일 → 노제로 위크 제외
  const next = T.pickNextTitle(titles, '2026-12', new Date('2026-12-31T09:00:00+09:00'));
  assert.ok(!next || next.id !== 'no_zero_week', '12/31에 노제로 위크는 추천되지 않는다');
  assert.equal(T.isStreakTitleAchievableInMonth(nz, '2026-12', new Date('2026-12-31T09:00:00+09:00')), false);
  // 12/27에는 남은 일수 5일 ≥ 필요 5일 → 추천 가능
  assert.equal(T.isStreakTitleAchievableInMonth({ ...nz, streak: 0, needDays: 5 }, '2026-12', new Date('2026-12-27T09:00:00+09:00')), true);
  assert.equal(T.isStreakTitleAchievableInMonth({ ...nz, streak: 0, needDays: 5 }, '2026-12', new Date('2026-12-28T09:00:00+09:00')), false);
  // 12/28에 2일 연속 → 남은 4일 ≥ 필요 3일 → 추천 가능
  const nz2 = titlesOf([day(26, { sales: 0 }), day(27, { sales: 1 }), day(28, { sales: 1 })], '2026-12-28T09:00:00+09:00').find(t => t.id === 'no_zero_week');
  assert.equal(nz2.streak, 2);
  assert.equal(nz2.needDays, 3);
  assert.equal(T.isStreakTitleAchievableInMonth(nz2, '2026-12', new Date('2026-12-28T09:00:00+09:00')), true);
  assert.equal(T.isStreakTitleAchievableInMonth(nz2, '2026-12', new Date('2026-12-29T09:00:00+09:00')), true); // 남은 3일(29·30·31) ≥ 필요 3일
  assert.equal(T.isStreakTitleAchievableInMonth(nz2, '2026-12', new Date('2026-12-30T09:00:00+09:00')), false); // 남은 2일 < 필요 3일
}

// 2) 이미 5일 연속 달성했던 기록은 제로가 와도 해금 유지
{
  const rows = [day(10, { sales: 1 }), day(11, { sales: 1 }), day(12, { sales: 1 }), day(13, { sales: 1 }), day(14, { sales: 1 }), day(15, { sales: 0 })];
  const nz = titlesOf(rows, '2026-12-31T09:00:00+09:00').find(t => t.id === 'no_zero_week');
  assert.equal(nz.unlocked, true, '5일 달성 이력 → 해금 유지');
  assert.equal(nz.progress, 100);
  assert.equal(nz.needDays, 0);
}

// 3) 이달의 에이스: 전역 리더보드 기준 '전체 실적 1위' 단 1명 (세일즈→개발액→필드시간)
{
  const members = [member('m1', '박민석'), member('m2', '김동환'), member('m3', '이수진')];
  const mk = (uid, date, sales, dev) => ({ author_id: uid, report_date: date, sales, development_amount: dev, contacts: 100, closes: 20, field_hours: 5, location: 'A' });
  const reports = [
    mk('m1', '2026-12-30', 10, 20), mk('m1', '2026-12-29', 5, 10),
    mk('m2', '2026-12-30', 8, 80), mk('m3', '2026-12-30', 3, 50),
  ];
  const leaderboard = [
    { user_id: 'm1', ym: '2026-12', sales: 15, development_amount: 30, field_hours: 10, report_days: 2 },
    { user_id: 'm2', ym: '2026-12', sales: 8, development_amount: 80, field_hours: 8, report_days: 1 },
    { user_id: 'm3', ym: '2026-12', sales: 3, development_amount: 50, field_hours: 6, report_days: 1 },
  ];
  // v52: 순위형 월간 칭호(ace·field_king)는 그 달이 마감된 뒤에만 확정된다 — 2026-12를 이제 막 지난 2027-01-02 시점으로 계산
  const now = new Date('2027-01-02T09:00:00+09:00');
  const t = Object.fromEntries(members.map(m => [m.id, T.calculateFieldTitles(m, [], reports, members, [], reports, [], now, '2026-12', leaderboard)]));
  const aceWinners = members.filter(m => t[m.id].find(x => x.id === 'ace').unlocked).map(m => m.id);
  assert.deepEqual(aceWinners, ['m1'], '이달의 에이스는 전역 1위 1명만');
  // 개발액 1위(m2)라도 세일즈 1위가 아니면 에이스 미해금
  assert.equal(t.m2.find(x => x.id === 'ace').unlocked, false);
  assert.equal(t.m2.find(x => x.id === 'ace').hint, '현재 2위 · 1위 필요');

  // 홈 피드: titleLeaderboard 게이팅 — 잘못된 ace/field_king이 남아 있는 titlesByMember여도 전역 기준으로 1명만
  const tit = (id, name, rarity, tier) => ({ id, name, emoji: '🔥', icon: '🔥', rarity, tier, unlocked: true, progress: 100, hint: '획득 완료' });
  const titlesByMember = {
    m1: [tit('ace', '이달의 에이스', 'LEGEND', 'legend'), tit('field_king', '필드의 왕', 'NORMAL', 'normal')],
    m2: [tit('ace', '이달의 에이스', 'LEGEND', 'legend'), tit('field_king', '필드의 왕', 'NORMAL', 'normal'), tit('rising_curve', '상승 커브', 'EPIC', 'epic')],
    m3: [tit('field_king', '필드의 왕', 'NORMAL', 'normal'), tit('first_step', '첫 발걸음', 'NORMAL', 'normal')],
  };
  const feed = F.buildHomeFeed({ members, reports, titlesByMember, orders: [], avatarIdOf: () => 'shiba', titleLeaderboard: leaderboard, now, limit: 10 });
  const aceItems = feed.filter(it => it.text.includes('이달의 에이스'));
  assert.equal(aceItems.length, 1, '피드에 이달의 에이스는 1건만');
  assert.equal(aceItems[0].userId, 'm1', '전역 1위(m1)만');
  assert.equal(aceItems[0].name, '박민석');
  // field_king: 필드시간 전역 상위 2명 = m1(10h)·m2(8h) → m3(6h)은 제외되어 다음 대표 칭호(first_step)로 대체
  assert.ok(!feed.some(it => it.userId === 'm3' && it.text.includes('필드의 왕')), '필드의 왕은 전역 필드시간 상위 2명만');
  assert.ok(feed.some(it => it.userId === 'm3' && it.text.includes('첫 발걸음')), 'm3는 다음 대표 칭호로 표시');
  // m2는 ace/field_king 모두 전역 기준 탈락 → 다음 대표 칭호 상승 커브
  assert.ok(feed.some(it => it.userId === 'm2' && it.text.includes('상승 커브')), 'm2는 상승 커브로 대체');
  // 리더보드가 없으면 게이팅을 하지 않는다(기존 동작 유지)
  const feedNoLb = F.buildHomeFeed({ members, reports, titlesByMember, orders: [], avatarIdOf: () => 'shiba', now, limit: 10 });
  assert.equal(feedNoLb.filter(it => it.text.includes('이달의 에이스')).length, 2);
}

// ---------- 4) 타인 소식 금액 마스킹 + 공개 소식(RPC) 병합 ----------
{
  const members = [member('u1', '이도건'), member('u2', '박민석'), member('u3', '김수현')];
  const row = (uid, date, extra = {}) => ({ author_id: uid, report_date: date, sales: 1, development_amount: 5, contacts: 10, closes: 3, field_hours: 6, monthly_actual: 63, monthly_target: 50, ...extra });
  const reports = [row('u1', '2026-12-24'), row('u2', '2026-12-24'), row('u2', '2026-12-20', { sales: 4 })];
  const titlesByMember = {
    u1: [{ id: 'ace', name: '이달의 에이스', emoji: '🔥', icon: '🔥', rarity: 'LEGEND', tier: 'legend', unlocked: true, progress: 100, hint: '획득 완료' }],
    u2: [{ id: 'ace', name: '이달의 에이스', emoji: '🔥', icon: '🔥', rarity: 'LEGEND', tier: 'legend', unlocked: true, progress: 100, hint: '획득 완료' }],
    u3: [{ id: 'first_step', name: '첫 발걸음', emoji: '👟', icon: '👟', rarity: 'NORMAL', tier: 'normal', unlocked: true, progress: 100, hint: '획득 완료' }],
  };
  const now = new Date('2026-12-31T09:00:00+09:00');
  // 비관리자(이도건=u1) 기준: 타인(u2·u3) 항목에는 금액 괄호·원시 건수가 없어야 한다
  const masked = F.buildHomeFeed({ members, reports, titlesByMember, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: false });
  const otherItems = masked.filter(it => it.userId !== 'u1');
  for (const it of otherItems) {
    assert.ok(!/만원/.test(it.text), `타인 소식에 '만원' 금지: ${it.text}`);
    assert.ok(!/63\/50/.test(it.text), `타인 소식에 금액 비율 금지: ${it.text}`);
    assert.ok(!/\d+\s*건 (대박|팔았어요|세일즈했어요)/.test(it.text), `타인 소식에 원시 건수 금지: ${it.text}`);
  }
  assert.ok(otherItems.some(it => it.kind === 'monthly' && it.text === '월간 목표 달성!'), '타인 월간 목표 소식은 금액 없는 문구');
  assert.ok(otherItems.some(it => it.kind === 'bigday' && it.text === '하루 3건+ 공 스매셔 세일즈!'), '타인 하루 공 스매셔 소식은 원시 건수 없음');
  // 본인 항목은 금액 유지
  assert.ok(masked.some(it => it.userId === 'u1' && it.kind === 'monthly' && /만원/.test(it.text)), '본인 월간 목표 소식은 금액 유지');
  // 관리자는 타인 금액 유지
  const adminFeed = F.buildHomeFeed({ members, reports, titlesByMember, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: true });
  assert.ok(adminFeed.some(it => it.userId === 'u2' && it.kind === 'monthly' && /만원/.test(it.text)), '관리자는 타인 금액 유지');
  // 공개 소식 RPC 행 변환 + 병합(중복 제거)
  const rosterById = { u1: { full_name: '이도건', avatar_id: 'shiba' }, u2: { full_name: '박민석', avatar_id: 'panda' }, u3: { full_name: '김수현', avatar_id: 'shiba' } };
  const pubRows = [
    { kind: 'sales_3plus', user_id: 'u2', full_name: '박민석', avatar_id: 'panda', event_date: '2026-12-20', title_name: null, message: '하루 3건 이상 대박!' },
    { kind: 'monthly_goal_hit', user_id: 'u2', full_name: '박민석', avatar_id: 'panda', event_date: '2026-12-24', title_name: null, message: '월간 목표 126% 돌파!' },
    { kind: 'title_unlocked', user_id: 'u3', full_name: '김수현', avatar_id: 'shiba', event_date: '2026-12-24', title_name: '첫 발걸음', message: "'첫 발걸음' 칭호 해금!" },
  ];
  const pubItems = F.publicFeedToHomeItems(pubRows, rosterById, now);
  assert.equal(pubItems.length, 3);
  for (const it of pubItems) assert.ok(!/만원/.test(it.text) && !/63\/50/.test(it.text), '공개 소식에 금액 0건');
  const merged = F.mergeHomeFeeds(masked, pubItems, { viewerId: 'u1', isAdmin: false, limit: 5 });
  assert.ok(merged.length <= 5);
  const dup = merged.filter(it => it.kind === 'monthly' && it.userId === 'u2');
  assert.equal(dup.length, 1, '같은 사람·같은 날 같은 종류 소식은 1건으로 중복 제거');
  for (const it of merged.filter(x => x.userId !== 'u1')) assert.ok(!/만원/.test(it.text), '병합 후에도 타인 소식 금액 0건');
  // publicFeedToHomeItems 단독 병합: 타인 여러 명 표시
  assert.ok(new Set(merged.map(it => it.userId)).size >= 2, '여러 팀원 소식 표시');
}

console.log('titles + homeFeed tests passed: 4 groups');
