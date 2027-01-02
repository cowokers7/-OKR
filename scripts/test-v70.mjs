// v70 — 링커스 현장 용어 반영 (빅 데이 → 공 스매셔 · 2건=벨링어 / 3건=공 스매셔 / 4건=4공 / 5건=혼 / 6건+=N혼)
//  · DB 무변경(쓰기 SQL 0건) · 점검 모드 ON 유지 · sw team-okr-v71
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v70-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ homeFeed: 'src/lib/homeFeed.ts', v45: 'src/lib/v45.ts', characterQuotes: 'src/lib/characterQuotes.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const F = await import(outs.homeFeed);
const V45 = await import(outs.v45);
const Q = await import(outs.characterQuotes);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const v45 = read('src/lib/v45.ts');
const feed = read('src/lib/homeFeed.ts');
const quotes = read('src/lib/characterQuotes.ts');
const drw = read('src/components/DailyRewardModal.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v71'"), 'sw.js team-okr-v71');
assert.ok(!sw.includes('team-okr-v69'), 'sw.js v69 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v70.mjs'), 'package.json test 에 v70 포함');
assert.equal(readdirSync('supabase/migrations').length, 39, '마이그레이션 38개 (v70 DB 변경 0건)');

// ---------- 1) salesCountLabel 매핑 ----------
assert.equal(V45.salesCountLabel(0), '', '0건 → 빈 라벨');
assert.equal(V45.salesCountLabel(1), '', '1건 → 빈 라벨');
assert.equal(V45.salesCountLabel(2), '벨링어', '2건 = 벨링어');
assert.equal(V45.salesCountLabel(3), '공 스매셔', '3건 = 공 스매셔');
assert.equal(V45.salesCountLabel(4), '4공', '4건 = 4공');
assert.equal(V45.salesCountLabel(5), '혼', '5건 = 혼');
assert.equal(V45.salesCountLabel(6), '6혼', '6건 = 6혼');
assert.equal(V45.salesCountLabel(7), '7혼', '7건 = 7혼');
assert.equal(V45.salesCountLabel(10), '10혼', '10건 = 10혼');
assert.equal(V45.salesCountLabel(null), '', 'null → 빈 라벨');
assert.ok(v45.includes('export function salesCountLabel'), 'v45 공용 헬퍼 export');

// ---------- 2) 주간·월간 퀘스트 용어 ----------
const uid = 'u1';
const objectives = [{
  id: 'o1', title: '매출 체급 올리기', period: '2027-Q1', objective_status: 'active',
  key_results: [{ id: 'k1', title: '월 누적 개발 900만원', owner_id: null, is_shared: true, target_value: 900, unit: '만원' }],
}];
const monthlyReports = [{ author_id: uid, report_date: '2027-01-05', sales: 3, development_amount: 10 }];
const board = V45.buildQuestBoard({ uid, name: '박동혁', today: '2027-01-20', reports: monthlyReports, objectives, settings: {}, missions: [] });
const weeklyBig = board.weekly.find((q) => q.id === 'weekly_bigday');
const monthlyBig = board.monthly.find((q) => q.id === 'monthly_bigday');
assert.equal(weeklyBig.title, '이번 주 공 스매셔 도전', '주간 퀘스트 = 이번 주 공 스매셔 도전');
assert.equal(weeklyBig.hint, '하루 3건+', '주간 힌트 = 하루 3건+');
assert.equal(monthlyBig.title, '공 스매셔(하루 3건+) 3회', '월간 퀘스트 = 공 스매셔(하루 3건+) 3회');

// ---------- 3) 소식 피드 — 본인/타인/공개 RPC ----------
{
  const members = [{ id: 'u1', full_name: '박동혁' }, { id: 'u2', full_name: '박민석' }, { id: 'u3', full_name: '김수현' }, { id: 'u4', full_name: '이도건' }];
  const now = new Date('2027-01-02T10:00:00+09:00');
  const reports = [
    { author_id: 'u1', report_date: '2027-01-01', sales: 3, development_amount: 5 },
    { author_id: 'u2', report_date: '2026-12-30', sales: 4, development_amount: 5 },
    { author_id: 'u3', report_date: '2026-12-29', sales: 5, development_amount: 5 },
    { author_id: 'u4', report_date: '2026-12-28', sales: 7, development_amount: 5 },
  ];
  const mine = F.buildHomeFeed({ members, reports, titlesByMember: {}, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: false });
  const mineBig = mine.filter((it) => it.kind === 'bigday');
  assert.equal(mineBig.find((it) => it.userId === 'u1').text, '하루 3건 세일즈 — 공 스매셔!', '본인 3건 = 공 스매셔');
  assert.equal(mineBig.find((it) => it.userId === 'u2').text, '하루 3건+ 공 스매셔 세일즈!', '타인 4건 = 원시 건수 마스킹');
  const adminFeed = F.buildHomeFeed({ members, reports, titlesByMember: {}, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: true });
  const adminBig = adminFeed.filter((it) => it.kind === 'bigday');
  assert.equal(adminBig.find((it) => it.userId === 'u2').text, '하루 4건 세일즈 — 4공!', '4건 = 4공');
  assert.equal(adminBig.find((it) => it.userId === 'u3').text, '하루 5건 세일즈 — 혼!', '5건 = 혼');
  assert.equal(adminBig.find((it) => it.userId === 'u4').text, '하루 7건 세일즈 — 7혼!', '7건 = 7혼');
  assert.equal(F.PUBLIC_BIGDAY_MASKED_TEXT, '하루 3건+ 공 스매셔 세일즈!', '타인 공개 문구');
  // 공개 RPC 행의 옛 서버 문구('하루 3건 이상 대박!')도 v70 용어로 통일
  const pub = F.publicFeedToHomeItems([
    { kind: 'sales_3plus', user_id: 'u2', full_name: '박민석', avatar_id: 'panda', event_date: '2026-12-30', title_name: null, message: '하루 3건 이상 대박!' },
  ], {}, now);
  assert.equal(pub.length, 1);
  assert.equal(pub[0].kind, 'bigday');
  assert.equal(pub[0].text, '하루 3건+ 공 스매셔 세일즈!', '공개 소식도 공 스매셔 문구');
}

// ---------- 4) 일지 요약(퇴근 보상)·로비 대사·이번 달 최고의 하루 ----------
assert.ok(drw.includes("import { salesCountLabel } from '../lib/v45';"), 'DailyRewardModal: salesCountLabel import');
assert.ok(drw.includes('const cheer = countLabel ? `오늘 하루 ${salesCount}건 — ${countLabel}! ` : \'\';'), 'DailyRewardModal: 하루 N건 별칭 인사');
assert.ok(drw.includes("cheer + '오늘 일지 남겼어요. 수고 많았어요, ' + nameRaw + '님.'"), 'DailyRewardModal: 기존 마감 인사 유지');
assert.ok(drw.includes("cheer + '오늘은 여기까지예요. 일찍 쉬세요.'"), 'DailyRewardModal: 22시 이후 인사 유지');
assert.ok(quotes.includes("'어제 ' + yesterdaySales + '건 세일즈 — ' + salesCountLabel(yesterdaySales) + '. 오늘도 이 페이스로 가요.'"), 'characterQuotes: 어제 세일즈 별칭');
assert.ok(main.includes("salesCountLabel(n(best.sales))?' · '+salesCountLabel(n(best.sales)):''"), 'main: 이번 달 최고의 하루 별칭');
{
  const c = Q.buildQuoteCandidates({ avatarId: 'lion', isSelf: true, now: new Date('2027-01-02T10:00:00+09:00'), missionBadge: 0, hasTodayReport: true, yesterdaySales: 6 });
  const sales = c.find((x) => x.id === 'data-sales');
  assert.ok(sales && sales.text === '어제 6건 세일즈 — 6혼. 오늘도 이 페이스로 가요.', '6건 대사 = 6혼');
  assert.ok(sales.text.length <= 40, '대사 40자 이하');
}

// ---------- 5) 금지 용어 0건 ----------
const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const rel = dir + '/' + name;
    if (rel === 'node_modules' || rel.includes('/skins')) continue;
    const st = statSync(rel);
    if (st.isDirectory()) walk(rel, out);
    else if (/\.(jsx?|tsx?|ts|mjs|css|sql|html|webmanifest)$/.test(name)) out.push(rel);
  }
  return out;
};
const files = [...walk('src'), ...walk('supabase'), ...walk('public'), ...readdirSync('scripts').filter((f) => /\.mjs$/.test(f)).map((f) => 'scripts/' + f)];
for (const f of files) {
  if (f === 'scripts/test-v70.mjs') continue;
  const txt = readFileSync(f, 'utf8');
  assert.equal(/빅\s*데이|빅데이/.test(txt), false, '빅 데이 잔여 0건: ' + f);
}
const distJs = existsSync('dist/assets') ? readdirSync('dist/assets').filter((f) => /\.js$/.test(f)).map((f) => readFileSync('dist/assets/' + f, 'utf8')).join('\n') : '';
if (distJs) assert.equal(/빅\s*데이|빅데이/.test(distJs), false, 'dist 번들 빅 데이 잔여 0건');
assert.ok(quotes.includes('공 스매셔') || feed.includes('공 스매셔'), 'v70 용어 반영 확인');

console.log('✓ v70 tests passed: 링커스 현장 용어(2건=벨링어 · 3건=공 스매셔 · 4건=4공 · 5건=혼 · 6건+=N혼) · 주간/월간 퀘스트 · 소식 피드 · 일지 요약 · 빅 데이 0건 · DB 무변경 · sw team-okr-v71');
