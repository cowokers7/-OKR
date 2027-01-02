// v53 — 오픈 전 아키텍처·UX 7대 통합 업그레이드 회귀 테스트
//  B1 보상함 200행 컷 제거(페이지네이션 + 서버 집계 RPC) · B2 꾸미기 DB 이관 RPC ·
//  B4 분기 동적 매칭/end_date 클램프 제거 · #4 title_earn_history + 반복 25% 재계산 ·
//  #5 보상 받기 즉각 연출 · #6 주말 [오늘 나가요] opt-in 보너스 · #7 새 아이콘/오프너
// Run: node scripts/test-v53-upgrade.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const mission = read('src/components/MissionSheet.jsx');
const inboxSheet = read('src/components/RewardInboxSheet.jsx');
const goalBoard = read('src/components/GoalBoard.jsx');
const css53 = read('src/style-v53.css');
const sw = read('public/sw.js');
const manifest = JSON.parse(read('public/manifest.webmanifest'));
const indexHtml = read('index.html');
const v45Src = read('src/lib/v45.ts');
const v46Src = read('src/lib/v46.ts');
const titlesSrc = read('src/lib/titles.ts');
const krAutoSrc = read('src/lib/krAuto.ts');
const rewardInboxSrc = read('src/lib/rewardInbox.ts');
const diamondsSrc = read('src/lib/diamonds.ts');
const cosmeticsSrc = read('src/lib/cosmetics.ts');
const pointsSrc = read('src/lib/points.ts');
const sql = read('supabase/migrations/202701010008_v53_architecture_and_weekend.sql');

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v72'"), 'sw.js team-okr-v72');
assert.ok(main.includes("import './style-v53.css';") && existsSync('src/style-v53.css'), 'v53 CSS 로드');
assert.ok(existsSync('supabase/migrations/202701010008_v53_architecture_and_weekend.sql'), 'v53 DB 마이그레이션 존재');
assert.equal(readdirSync('supabase/migrations').length, 40, '마이그레이션 38개(v68 2개 + v69 예산 재설계 1개)');

// ---------- 1) 금지어 · 신규 UI 유니코드 이모지 0건 ----------
for (const w of BANNED) {
  for (const [name, src] of [['style-v53', css53], ['v45', v45Src], ['v46', v46Src], ['krAuto', krAutoSrc], ['rewardInbox', rewardInboxSrc], ['diamonds', diamondsSrc], ['cosmetics', cosmeticsSrc], ['points', pointsSrc], ['sql', sql]]) {
    assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  }
}
assert.ok(!EMOJI_RE.test(css53), 'style-v53 유니코드 이모지 0건');
const openerStart = main.indexOf('if(showOpener)return');
const openerBlock = main.slice(openerStart, openerStart + 420);
assert.ok(openerBlock.length > 250 && !EMOJI_RE.test(openerBlock), 'v54 오프너(v52 텍스트 구조) UI 이모지 0건');
const restStart = track.indexOf('function RestCard(');
const restBlock = track.slice(restStart, restStart + 1600);
assert.ok(restBlock.length > 400 && !EMOJI_RE.test(restBlock), '주말 [오늘 나가요] RestCard 신규 UI 이모지 0건');
const bonusStart = track.indexOf('const days = view.windowDays || 14;');
const bonusBlock = track.slice(bonusStart, bonusStart + 2200);
assert.ok(bonusBlock.length > 500 && !EMOJI_RE.test(bonusBlock), '주말 보너스 DailyTrack 신규 UI 이모지 0건');

const outDir = mkdtempSync(join(tmpdir(), 'okr-v53-test-'));
async function bundle(name, entry) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  return pathToFileURL(outFile).href;
}
const T = await import(await bundle('titles', 'src/lib/titles.ts'));
const V45 = await import(await bundle('v45', 'src/lib/v45.ts'));
const V46 = await import(await bundle('v46', 'src/lib/v46.ts'));
const KA = await import(await bundle('krAuto', 'src/lib/krAuto.ts'));
const RI = await import(await bundle('rewardInbox', 'src/lib/rewardInbox.ts'));
const P = await import(await bundle('points', 'src/lib/points.ts'));
const D = await import(await bundle('diamonds', 'src/lib/diamonds.ts'));
const C = await import(await bundle('cosmetics', 'src/lib/cosmetics.ts'));
rmSync(outDir, { recursive: true, force: true });

// ---------- 2) B1: 보상함 200행 컷 제거 ----------
assert.ok(!main.includes("db.from('reward_inbox').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(200)"), 'refreshRewardInbox 주 경로 .limit(200) 컷 제거');
assert.ok(main.includes('fetchPendingRewardInbox(db,uid)') && main.indexOf('fetchPendingRewardInbox(db,uid)') < main.indexOf("const{data,error}=await db.from('reward_inbox')"), 'B1: pending 전량 조회가 주 경로(폴백은 요약 RPC 미적용 시에만)');
assert.ok(main.includes('fetchPendingRewardInbox(db,uid)') && main.includes('fetchRecentClaimedRewardInbox(db,uid)') && main.includes('fetchRewardInboxSummary(db)'), 'B1: pending 전량 + claimed 최근 + summary RPC 3갈래 조회');
{
  // Supabase Data API Max rows=200 처럼 페이지당 200행만 주는 가짜 DB
  const rows = Array.from({ length: 457 }, (_, i) => ({ id: 'r' + i, user_id: 'me', event_key: 'e' + i, status: 'pending', created_at: '2027-01-' + String((i % 28) + 1).padStart(2, '0') }));
  const calls = [];
  const fake = {
    from(table) {
      const st = { table, eq: {}, range: [0, 999], orders: [] };
      const q = {
        select() { return q; }, eq(k, v) { st.eq[k] = v; return q; },
        order(k, o) { st.orders.push(k); return q; },
        range(a, b) { st.range = [a, b]; return q; },
        limit(n) { st.range = [0, n - 1]; return q; },
        then(resolve) {
          calls.push({ ...st });
          let out = rows.filter(r => Object.entries(st.eq).every(([k, v]) => r[k] === v));
          out = out.slice(st.range[0], Math.min(st.range[0] + 200, st.range[1] + 1)); // 서버 200행 상한 시뮬레이션
          resolve({ data: out, error: null });
        },
      };
      return q;
    },
  };
  const res = await RI.fetchPendingRewardInbox(fake, 'me', 200);
  assert.equal(res.error, null);
  assert.equal(res.data.length, 457, 'B1: 457건 pending 전량 조회(200행 상한 우회 페이지네이션)');
  assert.equal(new Set(res.data.map(r => r.id)).size, 457, 'B1: 중복 0');
  assert.equal(calls.length, 3, 'B1: 200행 페이지 × 3회');
  const claimed = await RI.fetchRecentClaimedRewardInbox(fake, 'me', 50);
  assert.equal(claimed.data.length, 0);
}
{
  const s = RI.normalizeRewardInboxSummary({ ok: true, pending: { count: 205, points: 2662, diamonds: 0 }, claimed: { count: 305, points: 1300, diamonds: 25 }, tutorial: { tut_character: 'claimed', tut_goal: 'pending' }, daily_paid_dates: ['2027-01-04', 'xx'], claimed_item_ids: ['frame_neon', 'frame_neon'] });
  assert.deepEqual(s.pending, { count: 205, points: 2662, diamonds: 0 }, 'B1: summary pending 정규화');
  assert.deepEqual(s.claimed, { count: 305, points: 1300, diamonds: 25 }, 'B1: summary claimed 정규화');
  assert.deepEqual(s.tutorial, { tut_character: 'claimed', tut_goal: 'pending' }, 'B1: tutorial 상태 맵');
  assert.deepEqual(s.daily_paid_dates, ['2027-01-04'], 'B1: daily_paid_dates 정규화');
  assert.deepEqual(s.claimed_item_ids, ['frame_neon'], 'B1: claimed_item_ids 중복 제거');
  assert.deepEqual(RI.normalizeRewardInboxSummary(null), { pending: { count: 0, points: 0, diamonds: 0 }, claimed: { count: 0, points: 0, diamonds: 0 }, tutorial: {}, daily_paid_dates: [], claimed_item_ids: [] }, 'B1: 빈 응답 안전');
}
assert.ok(main.includes('rewardInboxSummary?Math.max(0,Number(rewardInboxSummary.claimed&&rewardInboxSummary.claimed.diamonds)||0):claimedInboxDiamonds(rewardInbox'), 'B1: 누적 수령 다이아 = 서버 summary 정본');
assert.ok(main.includes('rewardInboxSummary.tutorial') && main.includes('rewardInboxSummary.daily_paid_dates'), 'B1: tutorial·일일 지급일 서버 요약 사용');
assert.ok(main.includes('rewardInboxSummary.claimed_item_ids'), 'B1: 보상함 꾸미기 아이템 서버 요약 사용');
assert.ok(sql.includes('create or replace function public.get_reward_inbox_summary()') && sql.includes("'claimed_item_ids'"), 'B1: get_reward_inbox_summary RPC');
assert.ok(/create or replace function public\.claim_reward_inbox\(p_ids uuid\[\] default null\)[\s\S]*?for update/.test(sql) && !/for update\s+loop[\s\S]{0,80}limit 200/.test(sql), 'B1: claim_reward_inbox limit 200 제거');
const claimFn = sql.slice(sql.indexOf('create or replace function public.claim_reward_inbox'));
assert.ok(!/order by r\.created_at asc\s+limit 200/.test(claimFn), 'B1: claim_reward_inbox 대기 루프 limit 200 없음');

// ---------- 3) B2: 꾸미기 DB 이관 ----------
{
  const st = D.emptyDiamondStore();
  const raw = { ok: true, owned: ['skin_shiba_05', 'bogus', 'aura_gold'], equipped: { bg: 'bg_hangang_sunset', skin: 'skin_shiba_05' }, equippedSkins: { shiba: 'skin_shiba_05' }, migrated: false };
  const next = D.mergeDbUserCosmetics(st, 'u1', raw);
  const u = D.userDiamondStore(next, 'u1');
  assert.ok(u.owned.includes('skin_shiba_05') && u.owned.includes('bg_hangang_sunset') && u.owned.includes('aura_gold') && !u.owned.includes('bogus'), 'B2: DB 상태 병합(유효 아이템만 · 장착 포함)');
  assert.equal(u.equipped.bg, 'bg_hangang_sunset', 'B2: 장착 배경 병합');
  assert.equal(u.equippedSkinsBySpecies.shiba, 'skin_shiba_05', 'B2: 종별 스킨 병합');
  // 다른 사용자 캐시 보존
  const st2 = { version: 1, users: { u2: { owned: ['aura_gold'], equipped: { aura: 'aura_gold' }, equippedSkinsBySpecies: {} } } };
  const next2 = D.mergeDbUserCosmetics(st2, 'u1', raw);
  assert.ok(D.userDiamondStore(next2, 'u2').owned.includes('aura_gold'), 'B2: 다른 사용자 로컬 캐시 유지');
  assert.ok(D.userHasLocalCosmetics(D.userDiamondStore(next2, 'u1')), 'B2: 로컬 유료 구매 감지(최초 1회 이관 대상)');
  assert.equal(D.userHasLocalCosmetics(D.emptyUserDiamondStore()), false, 'B2: 빈 로컬은 이관 대상 아님');
  assert.equal(D.userHasLocalCosmetics({ owned: ['bg_navy'], equipped: { bg: 'bg_navy' }, equippedSkinsBySpecies: {} }), true, 'B2: 무료 장착만 있어도 보존 이관');
  assert.equal(C.isMissingCosmeticsError({ code: 'PGRST202' }), true, 'B2: RPC 미적용 오류 판별');
  assert.equal(C.cosmeticErrorMessage({ code: 'PT402', message: '다이아가 부족해요. 보유 0다이아 · 필요 400다이아' }), '다이아가 부족해요. 보유 0다이아 · 필요 400다이아', 'B2: PT402 서버 메시지 표시');
  let seen = null;
  const fakeDb = { rpc: async (fn, args) => { seen = { fn, args }; return { data: { ok: true, owned: ['skin_shiba_05'], equipped: {}, equippedSkins: {} }, error: null }; } };
  const rb = await C.buyCosmeticItemDb(fakeDb, 'skin_shiba_05', 3150);
  assert.equal(seen.fn, 'buy_cosmetic_item'); assert.deepEqual(seen.args, { p_item_id: 'skin_shiba_05', p_earned_hint: 3150 });
  assert.equal(rb.data.ok, true); assert.equal(rb.missing, false);
  await C.equipCosmeticItemDb(fakeDb, 'bg_sunset_plaza', true);
  assert.equal(seen.fn, 'equip_cosmetic_item'); assert.deepEqual(seen.args, { p_item_id: 'bg_sunset_plaza', p_toggle: true });
  await C.migrateMyCosmetics(fakeDb, ['aura_gold'], { aura: 'aura_gold' }, {});
  assert.equal(seen.fn, 'migrate_cosmetics'); assert.deepEqual(seen.args, { p_owned: ['aura_gold'], p_equipped: { aura: 'aura_gold' }, p_skins: {} });
}
assert.ok(main.includes('fetchMyCosmetics(db)') && main.includes('migrateMyCosmetics(db,local.owned,local.equipped,local.equippedSkinsBySpecies)') && main.includes('buyCosmeticItemDb(db,itemId,myDiamondEarned)') && main.includes('equipCosmeticItemDb(db,itemId,true)'), 'B2: main 꾸미기 DB 동기화 배선(조회·1회 이관·구매·장착)');
assert.ok(main.includes('cosmeticsDbReadyRef.current') && main.includes('mergeDbUserCosmetics(diamondStoreRef.current'), 'B2: DB 정본 동기화 + 준비 전 localStorage 폴백');
assert.ok(sql.includes('create table if not exists public.user_cosmetic_store') && sql.includes('user_cosmetic_store_read') && sql.includes('revoke all on public.user_cosmetic_store from anon, authenticated'), 'B2: user_cosmetic_store 테이블 + RLS + RPC 전용 쓰기');
assert.ok(sql.includes('create table if not exists public.cosmetic_items') && (sql.match(/\n  \('skin_/g) || []).length === 100, 'B2: cosmetic_items 카탈로그 스킨 100종');
for (const fn of ['public.get_my_cosmetics(', 'public.migrate_cosmetics(', 'public.buy_cosmetic_item(', 'public.equip_cosmetic_item(', 'private.diamond_earned_total(', 'private.member_max_level_ever(', 'private.cosmetic_claimed_items(', 'private.cosmetic_state_json(']) {
  assert.ok(sql.includes('create or replace function ' + fn), 'B2: RPC 정의 ' + fn);
}
assert.ok(sql.includes("raise exception '다이아가 부족해요. 보유 %다이아 · 필요 %다이아'") && sql.includes("errcode = 'PT402'"), 'B2: 서버 잔액 검증(PT402)');
assert.ok(sql.includes('private.diamond_earned_total(v_uid)') && sql.includes("'포인트'") === false, 'B2: 서버 적립 총액 기준 잔액 검증');

// ---------- 4) B4: 분기 동적 매칭 + end_date 클램프 제거 ----------
for (const [name, src] of [['v45', v45Src], ['titles', titlesSrc], ['GoalBoard', goalBoard], ['krAuto', krAutoSrc]]) {
  assert.ok(!/1b51c5b1|f1947a9c|bf5ea046/.test(src), `${name}: Q1 UUID 하드코딩 0건`);
}
assert.ok(!/O1_OBJECTIVE_ID|O2_OBJECTIVE_ID|O3_OBJECTIVE_ID/.test(v45Src + goalBoard + titlesSrc + main), 'B4: O1/O2/O3 UUID 상수 의존 제거');
{
  assert.equal(V45.kstQuarterOf(new Date('2027-01-15T12:00:00+09:00')), '2027-Q1', 'B4: kstQuarterOf 1월 → 2027-Q1');
  assert.equal(V45.kstQuarterOf(new Date('2027-04-01T00:00:01+09:00')), '2027-Q2', 'B4: kstQuarterOf 4/1 00:00:01 KST → 2027-Q2');
  assert.equal(V45.kstQuarterOf(new Date('2027-03-31T15:30:00Z')), '2027-Q2', 'B4: UTC 3/31 15:30 = KST 4/1 00:30 → 2027-Q2');
  assert.equal(V45.quarterStartDate('2027-Q2'), '2027-04-01');

  const UID = 'u-kdh';
  const q1 = [
    { id: 'q1-o1', period: '2027-Q1', created_at: '2027-01-01T00:00:00Z', title: '매출 체급 올리기', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
      { id: 'k1p', title: '[김동환] 월 개발 110만원', unit: '만원', target_value: 110, owner_id: UID, is_shared: false },
      { id: 'k1c', title: '월 누적 원금 개발 900만 원', unit: '만원', target_value: 900, is_shared: true },
    ] },
    { id: 'q1-o2', period: '2027-Q1', created_at: '2027-01-01T00:00:00Z', title: '건당 어마운트·퀄리티 끌어올리기', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
      { id: 'k2z', title: '지점 평균 제로율 24.4% → 15% 이하', unit: '%', target_value: 15, baseline_value: 24.4, is_shared: true },
    ] },
    { id: 'q1-o3', period: '2027-Q1', created_at: '2027-01-01T00:00:00Z', title: '누락 제로(0) 운영 체계', start_date: '2027-01-01', end_date: '2027-03-31', key_results: [
      { id: 'k3r', title: '업무일지 등록률 100%', unit: '%', target_value: 100, is_shared: true },
    ] },
  ];
  const q2 = [
    { id: 'q2-o2', period: '2027-Q2', created_at: '2027-04-01T00:00:00Z', title: '건당 어마운트·퀄리티 끌어올리기', start_date: '2027-04-01', end_date: '2027-06-30', key_results: [
      { id: 'n2z', title: '지점 평균 제로율 20% → 12% 이하', unit: '%', target_value: 12, baseline_value: 20, is_shared: true },
      { id: 'n2a', title: '건당 평균 개발액 20,000원 → 24,000원', unit: '원', target_value: 24000, is_shared: true },
    ] },
    { id: 'q2-o1', period: '2027-Q2', created_at: '2027-04-01T00:00:01Z', title: '매출 체급 올리기', start_date: '2027-04-01', end_date: '2027-06-30', key_results: [
      { id: 'n1p', title: '[김동환] 월 개발 130만원', unit: '만원', target_value: 130, owner_id: UID, is_shared: false },
      { id: 'n1c', title: '월 누적 원금 개발 1,200만 원', unit: '만원', target_value: 1200, is_shared: true },
    ] },
    { id: 'q2-o3', period: '2027-Q2', created_at: '2027-04-01T00:00:02Z', title: '누락 제로(0) 운영 체계', start_date: '2027-04-01', end_date: '2027-06-30', key_results: [
      { id: 'n3r', title: '업무일지 등록률 100%', unit: '%', target_value: 100, is_shared: true },
    ] },
  ];
  const all = [...q2, ...q1];
  const apr2 = new Date('2027-04-02T09:00:00+09:00');
  const coreApr = V45.resolveCoreObjectives(all, apr2);
  assert.equal(coreApr.o1.id, 'q2-o1', 'B4: 4/2 동적 매칭 — O1 = Q2 새 목표(매출)');
  assert.equal(coreApr.o2.id, 'q2-o2', 'B4: 4/2 동적 매칭 — O2 = Q2(건당·퀄리티)');
  assert.equal(coreApr.o3.id, 'q2-o3', 'B4: 4/2 동적 매칭 — O3 = Q2(누락 제로)');
  assert.equal(V45.findO1PersonalKr(all, UID, apr2).id, 'n1p', 'B4: findO1PersonalKr → Q2 개인 월 개발 KR');
  assert.equal(V45.findO1CommonKr(all, apr2).id, 'n1c', 'B4: findO1CommonKr → Q2 공통 월 개발 KR');
  const coreJan = V45.resolveCoreObjectives(all, new Date('2027-01-15T09:00:00+09:00'));
  assert.equal(coreJan.o1.id, 'q1-o1', 'B4: 1월에는 Q1 목표 매칭');
  const o2sApr = V45.o2Summary({ eligible_count: 10, months: [{ ym: '2027-04', report_count: 10, dev_sum: 50, sales_sum: 2500, zero_count: 2 }], days: [] }, '2027-04', all, apr2);
  assert.equal(o2sApr.zeroTarget, 12, 'B4: o2Summary → Q2 제로율 목표 12');
  const o3sApr = V45.o3Summary({ eligible_count: 10, months: [], days: [{ d: '2027-04-01', n: 10 }, { d: '2027-04-02', n: 9 }] }, '2027-04-02', '2027-04-01', all, apr2);
  assert.equal(o3sApr.eligible, 10, 'B4: o3Summary Q2 기간 집계');
  assert.equal(o3sApr.registered, 19, 'B4: o3Summary Q2 등록 19건');

  // titles.personalMonthlyTargetOf — Q2 개인 KR 130만원 우선
  const krs = all.flatMap(o => (o.key_results || []).map(k => ({ ...k, objective: o })));
  assert.equal(T.personalMonthlyTargetOf(UID, krs, apr2), 130, 'B4: personalMonthlyTargetOf 4/2 → Q2 130만원');
  assert.equal(T.personalMonthlyTargetOf(UID, krs, new Date('2027-01-15T09:00:00+09:00')), 110, 'B4: personalMonthlyTargetOf 1월 → Q1 110만원');

  // resolveEvalMonth / computeAutoKr — end_date(3/31) 지나도 4월 평가(3월 고정 아님)
  assert.equal(KA.resolveEvalMonth('2027-01-01', '2027-03-31', '2027-04-02'), '2027-04', 'B4: resolveEvalMonth end_date 클램프 제거 → 현재 월');
  assert.equal(KA.resolveEvalMonth('2027-04-01', '2027-06-30', '2027-03-15'), '2027-04', 'B4: 시작 전이면 시작 월');
  const krQ1 = { id: 'k1p', title: '[김동환] 월 개발 110만원', unit: '만원', target_value: 110, owner_id: UID, start_date: '2027-01-01', end_date: '2027-03-31' };
  const krQ2 = { id: 'n1p', title: '[김동환] 월 개발 130만원', unit: '만원', target_value: 130, owner_id: UID, start_date: '2027-04-01', end_date: '2027-06-30' };
  const reports = [
    { author_id: UID, report_date: '2027-03-30', development_amount: 3, sales: 1, field_hours: 4, contacts: 20, closes: 4 },
    { author_id: UID, report_date: '2027-04-01', development_amount: 5, sales: 1, field_hours: 4, contacts: 20, closes: 4 },
    { author_id: UID, report_date: '2027-04-02', development_amount: 5, sales: 1, field_hours: 4, contacts: 20, closes: 4 },
  ];
  const a1 = KA.computeAutoKr(krQ1, q1[0], { performanceReports: reports, now: apr2, members: [], branchSummary: null });
  assert.equal(a1.month, '2027-04', 'B4: Q1 KR computeAutoKr 4/2 → 2027-04 평가');
  assert.equal(a1.value, 10, 'B4: Q1 KR 4/2 값 = 4월 개발액 10(3월 3 고정 아님)');
  const a2 = KA.computeAutoKr(krQ2, q2[1], { performanceReports: reports, now: apr2, members: [], branchSummary: null });
  assert.equal(a2.month, '2027-04'); assert.equal(a2.value, 10); assert.equal(a2.pending, false);
  assert.ok(krAutoSrc.includes('end_date 클램프 제거'), 'B4: resolveEvalMonth 주석');
  assert.ok(sql.includes('v_month := case when v_tm < v_sm then v_sm else v_tm end;') && !sql.includes('when v_tm > v_em then v_em'), 'B4: SQL kr_auto_eval 클램프 제거');
  assert.ok(goalBoard.includes('resolveCoreObjectives(objectives, nowDate)') && goalBoard.includes("kstQuarterOf(nowDate).replace('-', ' ')"), 'B4: GoalBoard 동적 목표 + 분기 칩 동적');
  assert.ok(main.includes('[period,Period]=useState(()=>kstQuarterOf(new Date()))'), 'B4: 새 목표 기본 period = 현재 KST 분기');
}

// ---------- 5) #4: title_earn_history + 반복 25% ----------
{
  // v69: 칭호 포인트 ×1.35 → 재도전 보너스 25%(5P 반올림) · 하한 170P (170P × 1.35 = 168.75 → 170) · 기본값 상한
  const want = [[100, 100], [135, 135], [200, 170], [250, 170], [340, 170], [675, 170], [810, 205], [1015, 255], [1350, 340], [1690, 425], [2025, 505], [3040, 760], [3375, 845], [6750, 1690], [10125, 2530], [101250, 25315]];
  for (const [base, rep] of want) {
    assert.equal(P.titleRepeatPoints(base), rep, `#4: titleRepeatPoints(${base}) = ${rep} (SQL 동일)`);
    assert.equal(P.titleAwardPoints(base, true), rep, `#4: 반복 ${base} → ${rep}`);
    assert.equal(P.titleAwardPoints(base, false), base, `#4: 최초 ${base} → 100%`);
  }
  assert.ok(P.titleAwardPoints(1000, false) === 1000 && P.titleAwardPoints(1000, true) === 250, '#4: 같은 칭호 최초 1,000P → 반복 250P');
}
assert.ok(sql.includes('create table if not exists public.title_earn_history') && sql.includes('unique (user_id, title_id, period_key)'), '#4: title_earn_history UNIQUE(user_id, title_id, period_key)');
assert.ok(sql.includes("period_key text not null check (period_key = 'lifetime' or period_key ~ '^[0-9]{4}-[0-9]{2}$')"), '#4: period_key YYYY-MM | lifetime');
assert.ok(sql.includes('create or replace function public.point_title_repeat_amount(p_base integer)'), '#4: point_title_repeat_amount v53 정의 존재(역사)');
{
  const mig68 = read('supabase/migrations/202701020007_v68_all_rewards_diamond_split.sql');
  assert.ok(mig68.includes('create or replace function public.point_title_repeat_amount(p_base integer)') && mig68.includes('greatest(125, round(coalesce(p_base, 0) * 0.25)::int)'), '#4/v68: point_title_repeat_amount SQL = JS(25%·최소 125·상한)');
}
assert.ok(sql.includes('public.point_title_amount_for(v_tid, v_uid, v_period_key)') && sql.includes('public.point_title_amount_for(p_title_id, v_uid, v_period_key)'), '#4: reward_inbox_sync · claim_title_point 모두 서버 반복 재계산');
assert.ok(sql.includes('insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)') && sql.includes('on conflict (user_id, title_id, period_key) do update'), '#4: 이력 기록 + 멱등 upsert');
assert.ok(sql.includes('create or replace function public.get_my_title_earn_history()') && sql.includes("'repeat_count', t.rep"), '#4: 향후 ×2·×3·×6 배지용 이력 조회 RPC');
assert.ok(sql.includes('insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)\nselect s.user_id'), '#4: 기존 보상함 title 행 백필');

// ---------- 6) #5: 보상 받기 즉각 연출 ----------
const claimStart = main.indexOf('async function claimRewardInbox(ids){');
const claimBlock = main.slice(claimStart, claimStart + 1100);
assert.ok(!/await Promise\.all\(\[refreshPoints\(\),refreshRewardInbox\(\)\]\)/.test(claimBlock), '#5: claim 후 refresh 를 await 로 막지 않음');
assert.ok(claimBlock.includes('const bg=Promise.allSettled([Promise.resolve().then(()=>refreshPoints()),Promise.resolve().then(()=>refreshRewardInbox()),Promise.resolve().then(()=>refreshV46Daily())') && !claimBlock.includes('await bg') && claimBlock.indexOf('return payload;') > claimBlock.indexOf('Promise.allSettled('), '#5: 수령 RPC 응답 즉시 반환 + 백그라운드 병렬 새로고침');
assert.ok(claimBlock.includes('finally{setRewardClaimBusy(false);}'), '#5: 수령 직후 busy 해제(연출 즉시)');
assert.ok(inboxSheet.includes('pressKey') && inboxSheet.includes('is-pressing') && inboxSheet.includes('onPointerDown') && inboxSheet.includes('is-busy'), '#5: 보상함 버튼 누르는 즉시 is-pressing/글루 피드백');
assert.ok(css53.includes('.rib-item-claim.is-pressing') && css53.includes('.rib-all-btn.is-pressing') && css53.includes('0 0 18px rgba(96,165,250,.62)'), '#5: 즉각 active/glow CSS');
// onReveal 은(는) await onClaim 다음 같은 마이크로태스크에서 호출 (refresh 대기 없음)
assert.ok(inboxSheet.includes('const res = await onClaim(ids);') && inboxSheet.indexOf('buildClaimRevealEntries(items, res)') > inboxSheet.indexOf('const res = await onClaim(ids);'), '#5: onClaim 응답 후 즉시 buildClaimRevealEntries → RewardRevealModal');

// ---------- 7) #6: 주말 [오늘 나가요] 자율 보너스 ----------
assert.equal(V46.V53_WEEKEND_OPTIN_LABEL, '오늘 나가요', '#6: 버튼 라벨 오늘 나가요');
{
  const restRaw = { ok: true, active: false, preview: false, rest_day: true, weekend_optin: false, weekend_bonus: false, date: '2027-01-09', granted: 0, assignments: [] };
  const rest = V46.normalizeDailyBoard(restRaw);
  assert.equal(rest.rest_day, true); assert.equal(rest.weekend_bonus, false);
  const restView = V46.buildDailyView(rest);
  assert.equal(restView.restDay, true); assert.equal(restView.weekendBonus, false); assert.equal(restView.quests.length, 0);
  const rawBonus = { ok: true, active: true, preview: false, rest_day: false, weekend_optin: true, weekend_bonus: true, date: '2027-01-09', name: '정건영', granted: 3, all_clear_done: true, assignments: [
    { slot: 1, mission_key: 'weekend_m:u:2027-01-09:1', title: '주말 출석', metric: 'report_exists', target_value: 1, reward_points: 75, reward_diamonds: 10, reason: '주말에 일지를 1건 등록하면 자동 달성 (+75P · 다이아 10)', meta: { icon: 'check', source: 'weekend_mission' }, progress_value: 1, achieved: true, pct: 100, inbox_status: 'pending' },
    { slot: 2, mission_key: 'weekend_m:u:2027-01-09:2', title: '오늘 1건+ 달성', metric: 'sales', target_value: 1, reward_points: 150, reward_diamonds: 15, reason: '주말에 세일즈 1건 이상 기록하면 자동 달성 (+150P · 다이아 15)', meta: { icon: 'target', source: 'weekend_mission' }, progress_value: 1, achieved: true, pct: 100, inbox_status: 'pending' },
    { slot: 4, mission_key: 'weekend_m:u:2027-01-09:4', title: '주말 올클리어 보너스', metric: 'all_clear', target_value: 2, reward_points: 0, reward_diamonds: 10, reason: '주말 보너스 미션 2개를 모두 달성하면 자동 적립 (+10 다이아)', meta: { icon: 'sparkle', source: 'weekend_mission' }, progress_value: 2, achieved: true, pct: 100, inbox_status: 'pending' },
  ] };
  const board = V46.normalizeDailyBoard(rawBonus);
  assert.equal(board.weekend_bonus, true); assert.equal(board.weekend_optin, true);
  const view = V46.buildDailyView(board);
  assert.equal(view.restDay, false); assert.equal(view.weekendBonus, true);
  assert.equal(view.quests.length, 2, '#6: 주말 보너스 퀘스트 2개 + 올클리어 보너스 1개');
  assert.equal(view.total, 2); assert.equal(view.doneCount, 2); assert.equal(view.allClearDone, true);
  assert.equal(view.quests[0].rewardPoints, 75); assert.equal(view.quests[1].rewardPoints, 150);
  assert.equal(view.quests[0].rewardDiamonds, 10); assert.equal(view.quests[1].rewardDiamonds, 15);
  assert.equal(view.bonus.rewardDiamonds, 10); assert.equal(view.bonus.status, 'done');
  const pendingView = V46.buildDailyView({ ...board, assignments: board.assignments.map(a => ({ ...a, achieved: false, progress_value: 0, inbox_status: null })), all_clear_done: false });
  assert.equal(pendingView.doneCount, 0); assert.equal(pendingView.allClearDone, false); assert.equal(pendingView.bonus.status, 'now');
  assert.equal(pendingView.bonus.valueMain, '0 / 2개', '#6: 올클리어 0/2개 표시');
  // 주말 보너스 보드도 평일과 같은 normalizeDailyBoard 형태
  assert.equal(V46.normalizeDailyBoard(rawBonus).assignments.map(a => a.slot).join(','), '1,2,4');
}
assert.ok(track.includes('data-v53-weekend-optin="1"') && track.includes('V53_WEEKEND_OPTIN_LABEL') && track.includes('canOptIn={!!onOptInWeekend}'), '#6: 휴식 카드 안 [오늘 나가요] 버튼(본인 일간 미션에만)');
assert.ok(track.includes('data-v53-weekend-bonus={weekend ? \'1\' : undefined}') && track.includes('V53_WEEKEND_BONUS_TITLE') && track.includes('주말 보너스 2개 다 달성하면 보너스'), '#6: 클릭 후 주말 보너스 3종 보드 렌더');
assert.ok(!track.includes('canOptIn={true}') && !/PreviewTrack[\s\S]{0,600}canOptIn/.test(track), '#6: 미리보기 카드에는 [오늘 나가요] 없음');
assert.ok(main.includes("db.rpc('opt_in_weekend_mission',{p_date:null})") && main.includes('onOptInWeekend:optInWeekendMission') && mission.includes('onOptInWeekend={v46.onOptInWeekend}'), '#6: opt_in_weekend_mission RPC 배선');
assert.ok(sql.includes('create table if not exists public.weekend_mission_optin') && sql.includes('create or replace function public.opt_in_weekend_mission(p_date date default null)'), '#6: weekend_mission_optin + opt_in_weekend_mission RPC');
assert.ok(sql.includes("title := '주말 출석'") && sql.includes('reward_points := 150') && sql.includes("title := '오늘 1건+ 달성'") && sql.includes('reward_points := 300') && sql.includes("title := '주말 올클리어 보너스'") && sql.includes('reward_diamonds := 10'), '#6: 주말 보너스 3종 SQL(출석 150P · 1건+ 300P · 올클리어 10다이아)');
assert.ok(sql.includes('weekend_mission_optin') && sql.includes("'rest_day', true") && sql.includes("'weekend_bonus', v_is_weekend"), '#6: v46_daily_board 기본 휴식 유지 + opt_in 분기');

// ---------- 8) #7: 새 아이콘 + 스플래시/오프너 ----------
assert.equal(manifest.theme_color, '#133382', '#7 v54: manifest theme_color = 포우 아이콘 외곽 로열블루 #133382');
assert.equal(manifest.background_color, '#133382', '#7 v54: manifest background_color = 포우 아이콘 외곽 로열블루 #133382');
const iconEntries = manifest.icons || [];
for (const wantIcon of [['/icon-192.png?v=6', '192x192', 'any'], ['/icon-512.png?v=6', '512x512', 'any'], ['/icon-maskable-192.png?v=6', '192x192', 'maskable'], ['/icon-maskable-512.png?v=6', '512x512', 'maskable']]) {
  const it = iconEntries.find(x => x.src === wantIcon[0]);
  assert.ok(it && it.sizes === wantIcon[1] && it.purpose === wantIcon[2] && it.type === 'image/png', '#7: manifest 아이콘 ' + wantIcon.join(' · '));
}
function pngInfo(path) {
  const b = readFileSync(path);
  assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path + ' PNG 시그니처');
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  return { w, h, bytes: b.length };
}
const iconSizes = { 'public/icon-512.png': 512, 'public/icon-192.png': 192, 'public/apple-touch-icon.png': 180, 'public/icon-maskable-512.png': 512, 'public/icon-maskable-192.png': 192 };
for (const [f, s] of Object.entries(iconSizes)) {
  assert.ok(existsSync(f), '#7: ' + f + ' 존재');
  const info = pngInfo(f);
  assert.equal(info.w, s, '#7: ' + f + ' 너비 ' + s);
  assert.equal(info.h, s, '#7: ' + f + ' 높이 ' + s);
  assert.ok(info.bytes > 3000, '#7: ' + f + ' 고해상도 아이콘(빈 파일 아님)');
}
// v54: 앱 아이콘 = 3안 3D 포우 마스코트(PNG 5종) — 구 gold 왕관/방패 icon.svg 제거
assert.ok(!existsSync('public/icon.svg') && !read('public/manifest.webmanifest').includes('icon.svg'), '#7 v54: 구 gold 엠블럼 icon.svg 제거');
assert.ok(indexHtml.includes('content="#133382"') && indexHtml.includes('apple-touch-icon') && indexHtml.includes('/icon-192.png?v=6'), '#7 v54: index.html 테마 컬러·포우 아이콘 링크');
assert.ok(sw.includes("'/icon-192.png?v=6'") && sw.includes("'/icon-512.png?v=6'") && sw.includes("'/icon-maskable-512.png?v=6'") && sw.includes("'/apple-touch-icon.png?v=6'"), '#7 v54: sw.js CORE_ASSETS 포우 아이콘');
// v55: 인앱 오프너는 4종 시간대 이미지 + 실시간 골드 게이지 (v53 장식은 제거 유지)
const css55 = read('src/style-v55.css');
assert.ok(main.includes('app-opener v55-opener') && main.includes('OPENER_ASSET[openerVariant]') && main.includes('className="v55-gauge"'), '#7 v55: 인앱 오프너 4종 시간대 이미지 + 실시간 골드 게이지');
for (const gone of ['v53-opener', 'opener-v53-emblem', 'opener-v53-word', 'v53-opener-ring', 'v53-opener-glow', 'v53Ring']) {
  assert.ok(!main.includes(gone) && !css53.includes(gone) && !css55.includes(gone), '#7 v55: v53 오프너 장식 제거(' + gone + ')');
}
assert.ok(main.includes('className="opener-greeting"') && main.includes("timeGreetingOf(new Date(),profile?.full_name||'')"), '#7: 오프너 시간대 인사 1줄 유지');
assert.ok(css53.includes('.app-opener{background:radial-gradient(120% 90% at 50% 28%,#1e4ed8 0%,#12358f 38%,#0b215c 70%,#07173f 100%);color:#ffffff}'), '#7 v54: 오프너 CSS v53 딥 로열블루 바탕 유지');
assert.ok(css53.includes('.app-opener .opener-brand{color:#ffffff}') && css53.includes('.app-opener .opener-greeting{color:rgba(255,255,255,.86)}'), '#7 v54: 오프너 글자색만 흰색(워드마크 #ffffff · 인사말 rgba(255,255,255,.86))');
assert.ok(main.includes("import './style-v55.css';"), '#7 v55: style-v55.css 로드');

console.log('✓ v53 upgrade tests passed: B1·B2·B4 + title history + instant reveal + weekend opt-in + new icon (v54 opener)');
