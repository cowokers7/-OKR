// v57 — 2027 리텐션 엔진 회귀 테스트
//  ① 연속 칭호 배지 ×2·×3+·×6+ (title_earn_history 누적 횟수 + 최장 연속 달)
//  ② Lv.100 오버레벨 보너스 상자 (300 XP마다 1개 · 클레임 상태 · 진행률)
//  ③ 시즌 레벨 XP 완화 175 → 140 (20% ↓) — 중견·신입도 타이(Lv.88)·레오(Lv.100)가 보인다
//  ④ 주말 스페셜 칭호 2종 (주말의 개척자 · 주말 챔피언) — [오늘 나가요] 주말 업무일지 기반
// Run: node scripts/test-v57-retention.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const sw = read('public/sw.js');
const css57 = read('src/style-v57.css');
const book = read('src/components/TitleBookPanel.jsx');
const detail = read('src/components/TitleDetailModal.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const roadmap = read('src/components/SeasonRoadmapModal.jsx');
const picker = read('src/components/AvatarPickerModal.jsx');
const dailyReward = read('src/components/DailyRewardModal.jsx');
const homeTab = read('src/components/HomeTab.jsx');
const profileModal = read('src/components/MemberProfileModal.jsx');
const seasonSrc = read('src/lib/season.ts');
const titlesSrc = read('src/lib/titles.ts');
const pointsSrc = read('src/lib/points.ts');
const sql = read('supabase/migrations/202701010009_v57_retention_engine.sql');
const pkg = JSON.parse(read('package.json'));
const diamondStore = read('src/components/DiamondStorePanel.jsx');

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'") || sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js v57 이상 캐시 이름');
assert.ok(main.includes("import './style-v57.css';") && existsSync('src/style-v57.css'), 'v57 CSS 로드');
assert.ok(existsSync('supabase/migrations/202701010009_v57_retention_engine.sql'), 'v57 DB 마이그레이션 존재');
assert.ok(pkg.scripts.test.includes('test-v57-retention.mjs'), 'npm test 에 v57 테스트 포함');

// ---------- 1) 금지어 · 신규 UI 유니코드 이모지 0건 ----------
for (const [name, src] of [['style-v57', css57], ['season', seasonSrc], ['sql', sql]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
}
assert.ok(!EMOJI_RE.test(css57), 'style-v57 유니코드 이모지 0건');
// v57 새 UI 조각(연속 배지 · 오버레벨 상자)에 이모지 0건 — 기존 칭호 아이콘 데이터(titles.ts defs)는 제외
const streakCardBlock = book.slice(book.indexOf('title-streak-badge') - 260, book.indexOf('title-streak-badge') + 260);
assert.ok(streakCardBlock.length > 120 && !EMOJI_RE.test(streakCardBlock), '도감 카드 연속 배지 UI 이모지 0건');
const overStart = roadmap.indexOf('<section className="season-card season-overlevel"');
const overBlock = roadmap.slice(overStart, roadmap.indexOf('</section>', overStart) + 10);
assert.ok(overBlock.length > 400 && !EMOJI_RE.test(overBlock), '오버레벨 상자 UI 이모지 0건');
const dsAt = detail.indexOf('title-detail-streak');
const detailStreakBlock = detail.slice(dsAt - 40, dsAt + 420);
assert.ok(detailStreakBlock.length > 120 && !EMOJI_RE.test(detailStreakBlock), '상세 연속 배지 UI 이모지 0건');
// 신규 칭호 아이콘 2종은 기존 코드 포인트 재사용(새 이모지 글리프 추가 0)
for (const cp of ['🚩', '🏆']) assert.ok(titlesSrc.includes(cp), '기존 코드 포인트 재사용: ' + cp);
assert.ok(!titlesSrc.includes('🪂') && !titlesSrc.includes('⛺'), '새 이모지 글리프 0건');

// ---------- 2) 시즌 XP 완화 175 → 140 · 오버레벨 상자 ----------
const outDir = mkdtempSync(join(tmpdir(), 'okr-v57-test-'));
const entries = { season: 'src/lib/season.ts', titles: 'src/lib/titles.ts', points: 'src/lib/points.ts', diamonds: 'src/lib/diamonds.ts' };
const outs = {};
for (const [name, entry] of Object.entries(entries)) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const S = await import(outs.season);
const T = await import(outs.titles);
const P = await import(outs.points);
const D = await import(outs.diamonds);
rmSync(outDir, { recursive: true, force: true });

assert.equal(S.SEASON_STEP_XP, 140, '레벨당 140 XP (20% 완화)');
assert.equal(S.SEASON_MAX_LEVEL, 100);
assert.equal(S.SEASON_MAX_XP, 13860, 'Lv.100 = 99 × 140');
assert.equal(S.SEASON_OVERLEVEL_BOX_XP, 300, '오버레벨 상자 = 300 XP마다');
assert.ok(Math.abs(175 / 140 - 1 - 0.25) < 1e-9, '175 → 140 = 20% 완화');
// Lv.77~79(175 기준, 13,475~13,825 XP)가 완화 후 Lv.97~99 → 타이(Lv.88) 도달 · 레오(Lv.100) 목전
assert.ok(S.levelFromXp(13300).level >= 88, '중견 Lv.77 상당 → 타이 도달');
assert.ok(S.levelFromXp(13300).level >= 95 && S.levelFromXp(13300).level < 100);
assert.equal(S.levelFromXp(12250).level, 88, '신입 Lv.70 상당 → 타이(Lv.88)');
assert.equal(S.levelFromXp(13860).level, 100, '레오 Lv.100');
assert.equal(S.levelFromXp(13859).level, 99);
// 오버레벨
const at100 = S.levelFromXp(13860);
assert.equal(at100.maxed, true);
assert.equal(at100.overlevelXp, 0);
assert.equal(at100.overlevelBoxes, 0);
assert.equal(at100.xpToNextBox, 300);
const b1 = S.levelFromXp(13860 + 300);
assert.equal(b1.overlevelBoxes, 1);
assert.equal(b1.boxProgress, 0);
assert.equal(b1.xpToNextBox, 300);
assert.equal(b1.boxProgressPct, 0);
const b2 = S.levelFromXp(13860 + 300 + 210);
assert.equal(b2.overlevelBoxes, 1);
assert.equal(b2.overlevelXp, 510);
assert.equal(b2.boxProgress, 210);
assert.equal(b2.xpToNextBox, 90);
assert.equal(b2.boxProgressPct, 70);
assert.equal(b2.progressPct, 100, 'Lv.100 progressPct 는 100 유지 (별도 boxProgressPct 사용)');
const below = S.levelFromXp(1000);
assert.equal(below.maxed, false);
assert.equal(below.overlevelXp, 0);
assert.equal(below.overlevelBoxes, 0);
assert.equal(below.xpToNextBox, 0);
assert.equal(below.boxProgressPct, 0);
// 공개 로스터 시즌 스탯(seasonStatsFromPublic)도 같은 규칙
const pub = S.seasonStatsFromPublic(100, 13860 + 300 * 3 + 150, new Date('2027-03-31T12:00:00+09:00'));
assert.equal(pub.level, 100);
assert.equal(pub.maxed, true);
assert.equal(pub.overlevelXp, 1050);
assert.equal(pub.overlevelBoxes, 3);
assert.equal(pub.xpToNextBox, 150);
assert.equal(pub.boxProgressPct, 50);
// computeMemberSeasonStats — 실제 rows 경계: Lv.100 + 오버레벨 300 도달
const q1 = [];
for (let i = 0; i < 90; i++) q1.push(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
const rowsBase = q1.map((d) => ({ author_id: 'u1', report_date: d, sales: 0, development_amount: 5.4 }));
const stBase = S.computeMemberSeasonStats(rowsBase, 'u1', new Date('2027-03-31T20:00:00+09:00'));
assert.equal(stBase.xp, 13860);
assert.equal(stBase.level, 100);
const rowsOver = [...rowsBase, { author_id: 'u1', report_date: '2027-03-31', sales: 10, development_amount: 0 }]; // +300 XP
const stOver = S.computeMemberSeasonStats(rowsOver, 'u1', new Date('2027-03-31T20:00:00+09:00'));
assert.equal(stOver.xp, 14160);
assert.equal(stOver.overlevelXp, 300);
assert.equal(stOver.overlevelBoxes, 1);
assert.equal(stOver.xpToNextBox, 300);
// 시즌 리셋 후(Q2 첫날): 상자 진행도 0 · maxLevelEver 100 유지
const q2 = S.computeMemberSeasonStats(rowsOver, 'u1', new Date('2027-04-02T09:00:00+09:00'));
assert.equal(q2.level, 1);
assert.equal(q2.overlevelBoxes, 0);
assert.equal(q2.maxLevelEver, 100);

// ---------- 3) 연속 칭호 배지 ×2 · ×3+ · ×6+ ----------
assert.equal(T.titleStreakTier(0), null);
assert.equal(T.titleStreakTier(1), null);
assert.equal(T.titleStreakTier(2).key, 'bronze');
assert.equal(T.titleStreakTier(2).label, '×2');
assert.equal(T.titleStreakTier(2).name, '브론즈');
assert.equal(T.titleStreakTier(3).key, 'silver');
assert.equal(T.titleStreakTier(3).label, '×3+');
assert.equal(T.titleStreakTier(5).key, 'silver');
assert.equal(T.titleStreakTier(6).key, 'gold');
assert.equal(T.titleStreakTier(6).label, '×6+');
assert.equal(T.titleStreakTier(12).key, 'gold');
assert.equal(T.longestConsecutiveMonths(['2027-01', '2027-02', '2027-03', '2027-05']), 3);
assert.equal(T.longestConsecutiveMonths(['2027-11', '2027-12', '2028-01']), 3);
assert.equal(T.longestConsecutiveMonths([]), 0);
assert.equal(T.longestConsecutiveMonths(null), 0);

// ---------- 4) 주말 스페셜 칭호 2종 + extras 반영 ----------
assert.equal(T.TITLE_DEFS.length, 75, '칭호 75종 (73 + 주말 2)');
assert.deepEqual(
  T.TITLE_DEFS.filter((t) => ['weekend_pioneer', 'weekend_champion'].includes(t.id)).map((t) => [t.id, t.name, t.scope, t.rarity]),
  [['weekend_pioneer', '주말의 개척자', 'lifetime', 'NORMAL'], ['weekend_champion', '주말 챔피언', 'lifetime', 'RARE']]
);
const member = { id: 'u1', full_name: '테스터', status: 'approved' };
const reports = [];
for (let i = 0; i < 20; i++) reports.push({ id: 'r' + i, author_id: 'u1', report_date: new Date(Date.UTC(2027, 0, 4 + i)).toISOString().slice(0, 10), sales: 2, contacts: 30, closes: 10, field_hours: 5, development_amount: 3 });
const base = T.calculateFieldTitles(member, [], reports, [member], [], reports, [], new Date('2027-01-30T12:00:00+09:00'), '2027-01', null, null);
const w0 = base.find((t) => t.id === 'weekend_pioneer');
assert.equal(w0.unlocked, false, 'opt-in 0회 → 미해금');
assert.equal(w0.progress, 0);
const ex1 = { earnCounts: { ace: 2, month_sales_10: 3, month_dev_30: 6 }, earnMonths: { ace: ['2027-01', '2027-02'], month_sales_10: ['2027-01', '2027-02', '2027-03'], month_dev_30: ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-07'] }, weekendOptinDays: 1 };
const t1 = T.calculateFieldTitles(member, [], reports, [member], [], reports, [], new Date('2027-01-30T12:00:00+09:00'), '2027-01', null, ex1);
assert.equal(t1.find((t) => t.id === 'ace').earnCount, 2);
assert.equal(t1.find((t) => t.id === 'ace').streakTier, 'bronze');
assert.equal(t1.find((t) => t.id === 'ace').streakLabel, '×2');
assert.equal(t1.find((t) => t.id === 'month_sales_10').streakTier, 'silver');
assert.equal(t1.find((t) => t.id === 'month_sales_10').streakLabel, '×3+');
assert.equal(t1.find((t) => t.id === 'month_sales_10').streakRun, 3);
assert.equal(t1.find((t) => t.id === 'month_dev_30').streakTier, 'gold');
assert.equal(t1.find((t) => t.id === 'month_dev_30').streakLabel, '×6+');
assert.equal(t1.find((t) => t.id === 'month_dev_30').streakRun, 5, '최장 연속 달 5 (7월은 끊김)');
assert.equal(t1.find((t) => t.id === 'weekend_pioneer').unlocked, true, '주말 1일 → 주말의 개척자');
assert.equal(t1.find((t) => t.id === 'weekend_champion').unlocked, false, '주말 1일 → 주말 챔피언 아직');
assert.equal(t1.find((t) => t.id === 'weekend_champion').progress, 33);
const ex3 = { ...ex1, weekendOptinDays: 3 };
const t3 = T.calculateFieldTitles(member, [], reports, [member], [], reports, [], new Date('2027-01-30T12:00:00+09:00'), '2027-01', null, ex3);
assert.equal(t3.find((t) => t.id === 'weekend_champion').unlocked, true, '주말 3일 → 주말 챔피언');
assert.equal(t3.find((t) => t.id === 'weekend_champion').progress, 100);
// 평생 칭호에는 연속 배지 없음
assert.equal(t3.find((t) => t.id === 'weekend_pioneer').streakTier, '');
// titlesFromUnlockedIds · titleDefById 도 같은 extras 규칙
const fromIds = T.titlesFromUnlockedIds(['ace', 'weekend_pioneer'], ex1);
assert.equal(fromIds.length, 75);
assert.equal(fromIds.find((t) => t.id === 'ace').streakTier, 'bronze');
assert.equal(fromIds.find((t) => t.id === 'ace').unlocked, true);
assert.equal(fromIds.find((t) => t.id === 'weekend_pioneer').unlocked, true);
assert.equal(T.titleDefById('ace', ex1).streakTier, 'bronze');
assert.equal(T.titleDefById('ace', ex1).streakLabel, '×2');
assert.equal(T.titleDefById('weekend_pioneer', ex1).streakTier, '');
assert.equal(T.titleDefById('nope'), null);

// ---------- 5) 포인트 폴백 표 · 금액 ----------
assert.equal(P.TITLE_REWARD_MAP.weekend_pioneer, 1015); // v69: 750 → 1,015 (+💎75 유지)
assert.equal(P.TITLE_REWARD_MAP.weekend_champion, 2700); // v69: 2,000 → 2,700 (+💎200 유지)
assert.equal(Object.keys(P.TITLE_REWARD_MAP).length, 75, 'TITLE_REWARD_MAP 75종');
assert.equal(P.getTitleRewardPoints('weekend_pioneer', 'NORMAL'), 1015);
assert.equal(P.getTitleRewardPoints('weekend_champion', 'RARE'), 2700);
assert.equal(P.getTitleRewardPoints('unknown_title', 'NORMAL'), 340, 'v69: 폴백 등급 단가 ×1.35(340P)');

// ---------- 6) SQL 마이그레이션 — XP 완화 · 주말 칭호 · 오버레벨 RPC · 연속 배지 RPC ----------
assert.ok(!sql.includes('/ 175.0'), 'SQL 레벨 계산 175.0 잔존 0');
assert.equal((sql.match(/\/ 140\.0/g) || []).length, 4, 'SQL 레벨 계산 140.0 (branch_season 1 · member_max_level_ever 1 · reward_inbox_sync 2)');
assert.ok(sql.includes('create or replace function private.branch_season'), 'branch_season 갱신');
assert.ok(sql.includes('create or replace function private.member_max_level_ever'), 'member_max_level_ever 갱신');
assert.ok(sql.includes('create or replace function public.reward_inbox_sync'), 'reward_inbox_sync 갱신');
assert.ok(sql.includes('create or replace function private.branch_member_titles'), 'branch_member_titles 갱신');
assert.ok(sql.includes('create or replace function private.branch_title_defs'), 'branch_title_defs 갱신');
assert.ok(sql.includes("('weekend_pioneer', 74, '주말의 개척자', 'NORMAL', 'lifetime')"), 'branch_title_defs 주말 칭호 1');
assert.ok(sql.includes("('weekend_champion', 75, '주말 챔피언', 'RARE', 'lifetime')"), 'branch_title_defs 주말 칭호 2');
assert.ok(sql.includes("('weekend_pioneer', '주말의 개척자', 'lifetime', 'NORMAL', 1500)"), 'point_title_rewards 주말 칭호 1');
assert.ok(sql.includes("('weekend_champion', '주말 챔피언', 'lifetime', 'RARE', 4000)"), 'point_title_rewards 주말 칭호 2');
assert.ok(sql.includes("if w_optin_days >= 1 then v_res := array_append(v_res, 'weekend_pioneer'); end if;"), '주말 칭호 1 서버 검증');
assert.ok(sql.includes("if w_optin_days >= 3 then v_res := array_append(v_res, 'weekend_champion'); end if;"), '주말 칭호 2 서버 검증');
assert.ok(sql.includes('from public.weekend_mission_optin o') && sql.includes('join public.daily_performance_reports r'), '주말 opt-in × 실제 업무일지 결합');
assert.ok(sql.includes('create table if not exists public.overlevel_bonus_claims'), '오버레벨 상자 테이블');
assert.ok(sql.includes('create or replace function public.claim_overlevel_bonus()'), '오버레벨 상자 RPC');
assert.ok(sql.includes('v_over := greatest(0, v_xp - (99 * 140));'), '오버레벨 기준 = Lv.100 초과 XP');
assert.ok(sql.includes('v_avail := floor(v_over / 300)::int;'), '300 XP마다 상자 1개');
assert.ok(sql.includes("raise exception '지금 열 수 있는 보너스 상자를 모두 열었어요."), '서버가 초과 청구 차단');
assert.ok(sql.includes("'gift', v_pts, v_dia,"), '상자 보상은 보상함 행으로 적립');
assert.ok(sql.includes('on conflict (user_id, season_key, box_index) do nothing'), '상자 멱등');
assert.ok(sql.includes('create or replace function public.get_title_extras(p_user_id uuid default null)'), '연속 배지 · 주말 진행도 RPC');
assert.ok(sql.includes('from public.title_earn_history h') && sql.includes("and h.period_key <> 'lifetime'"), '연속 배지 데이터 = 월간 칭호 이력');
assert.ok(sql.includes("'earn_counts', v_counts, 'earn_months', v_months, 'weekend_optin_days', v_days"), 'get_title_extras 응답 필드');
assert.ok(sql.includes('revoke all on function public.claim_overlevel_bonus() from public, anon;') && sql.includes('grant execute on function public.claim_overlevel_bonus() to authenticated;'), 'claim_overlevel_bonus 권한');
assert.ok(sql.includes('revoke all on function public.get_title_extras(uuid) from public, anon;') && sql.includes('grant execute on function public.get_title_extras(uuid) to authenticated;'), 'get_title_extras 권한');
assert.ok(sql.includes('enable row level security') && sql.includes('overlevel_bonus_claims_read'), '오버레벨 상자 RLS');
assert.ok(sql.includes('if v_uid is null or not public.is_approved() then'), 'approved 가드');
assert.ok(sql.includes('anyone') === false);
assert.ok(!/grant .* to anon/i.test(sql), 'anon 권한 부여 0');

// ---------- 7) UI 와이어링 ----------
assert.ok(main.includes("db.rpc('get_title_extras',{p_user_id:id})"), 'main: get_title_extras 호출');
assert.ok(main.includes("db.rpc('claim_overlevel_bonus')"), 'main: claim_overlevel_bonus 호출');
assert.ok(main.includes("db.from('overlevel_bonus_claims').select("), 'main: 열어 둔 상자 조회');
assert.ok(main.includes('overlevelClaimed={(selectedGrowthMemberId===session?.user?.id)?mySeasonOverlevelClaimed:0}'), 'main: CharacterTab 오버레벨 props');
assert.ok(main.includes('titleExtrasByMember[m.id]||null'), 'main: 칭호 계산에 extras 전달');
assert.ok(book.includes('title-streak-badge') && book.includes('streak-'), '도감 카드 승급 티어 링/배지');
assert.ok(detail.includes('title-detail-streak') && detail.includes('연속 달성 배지'), '상세 화면 승급 티어');
assert.ok(detail.includes('최장 ') && detail.includes('개월 연속'), '상세 화면 최장 연속 달');
assert.ok(charTab.includes('title-streak-chip') && charTab.includes('has-streak streak-'), '대표 칭호 배지 승급 티어 링');
assert.ok(charTab.includes("'다음 보너스 상자까지 ' + (ss.xpToNextBox ?? 0) + ' XP'"), '로비 XP 줄: 다음 보너스 상자까지 N XP');
assert.ok(charTab.includes('ss.boxProgressPct ?? 0') && charTab.includes('overlevelClaimed={overlevelClaimed}'), '로비: 상자 진행률 + 클레임 상태 전달');
assert.ok(roadmap.includes('Lv.100 초과 보너스 상자') && roadmap.includes('다음 보너스 상자까지') && roadmap.includes('보너스 상자 열기'), '시즌 로드맵: 오버레벨 상자 UI');
assert.ok(roadmap.includes("from '../lib/season'") && roadmap.includes('SEASON_STEP_XP'), '로드맵: 140 XP 표기');
assert.ok(picker.includes('상자까지') && picker.includes('boxProgressPct'), '캐릭터 선택: Lv.100 상자 진행률');
assert.ok(dailyReward.includes('다음 보너스 상자까지') && dailyReward.includes('beforePctMaxed'), '퇴근 보상: Lv.100 상자 표기');
assert.ok(homeTab.includes('title-streak-chip') && profileModal.includes('title-streak-chip'), '홈/프로필 대표 칭호 승급 칩');
assert.ok(main.includes('title-streak-chip streak-'), 'PlayerCard 대표 칭호 승급 칩');
assert.ok(css57.includes('.title-streak-badge') && css57.includes('.streak-bronze') && css57.includes('.streak-silver') && css57.includes('.streak-gold'), 'CSS: 3티어 배지');
assert.ok(css57.includes('.title-streak-chip') && css57.includes('.title-detail-streak') && css57.includes('.season-overlevel-btn'), 'CSS: 대표 배지 칩 · 상세 줄 · 상자 버튼');
assert.ok(css57.includes('.title-streak-badge') && css57.includes('.streak-bronze') && css57.includes('.streak-silver') && css57.includes('.streak-gold'), 'CSS: 3티어 배지');
assert.ok(css57.includes('.title-streak-chip') && css57.includes('.title-detail-streak') && css57.includes('.season-overlevel-btn'), 'CSS: 대표 배지 칩 · 상세 줄 · 상자 버튼');
assert.ok(css57.includes('.season-overlevel-track') && css57.includes('.lobby-xp-row.is-box'), 'CSS: 상자 진행률 바');
// 서버 상태 문구 확인: 관리자 테스트 잔액·타 팀원 데이터는 마이그레이션이 건드리지 않는다 (개인 데이터 insert/update 0)
assert.ok(!/insert into public\.point_ledger/i.test(sql), '마이그레이션: point_ledger 무변경');
assert.ok(!/update public\.daily_performance_reports/i.test(sql), '마이그레이션: 업무일지 무변경');
assert.ok(!/delete from/i.test(sql), '마이그레이션: 삭제 0건');

// ---------- 8) 로비 프레임 삭제 (박동혁님 지시 2027-01-01) ----------
assert.equal(D.DIAMOND_STORE_TABS.some((t) => t.label === '프레임'), false, '다이아 스토어 탭: 프레임 제거');
assert.deepEqual(D.DIAMOND_STORE_TABS.map((t) => t.label), ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선'], 'v76: 다이아 스토어 6탭 (오라·동반자 제거 · 명패·말풍선 추가)');
assert.equal(D.DIAMOND_ITEMS.some((it) => it.slot === 'frame'), false, '프레임 카탈로그 0종');
assert.equal(D.DIAMOND_ITEMS.length, 43, 'v76: 꾸미기 43종 (배경 9 · 날씨효과 8 · 탭이펙트 8 · 명패 9 · 말풍선 9)');
assert.equal(D.DIAMOND_SLOT_ORDER.includes('frame'), false, '장착 슬롯 순서에서 프레임 제외');
assert.equal(D.ALL_STORE_ITEMS.length, 143, 'v76: 스토어 전체 143종 (스킨 100 + 꾸미기 43)');
for (const fid of ['frame_default', 'frame_neon', 'frame_gold']) {
  assert.equal(D.DIAMOND_ITEM_MAP[fid], undefined, '프레임 카탈로그 제거: ' + fid);
  assert.equal(D.purchaseDiamondItem(D.emptyDiamondStore(), 'u1', fid, 99999).ok, false, '프레임 신규 구매 차단: ' + fid);
}
// 기존 frame 장착 기록이 있어도 오류 없이 무시 (다른 슬롯은 유지)
const legacyFrame = D.normalizeUserStore({ owned: ['aura_gold', 'frame_gold', 'frame_neon'], equipped: { aura: 'aura_gold', frame: 'frame_gold', border: 'frame_neon' } });
assert.deepEqual(legacyFrame.owned, ['aura_gold'], 'v57: 프레임 보유 기록은 카탈로그에 없어 제거 · v60 레거시 오라는 사용액 계산용 보존');
assert.equal(legacyFrame.equipped.frame, undefined, '프레임 장착값 무시');
assert.equal(legacyFrame.equipped.aura, undefined, 'v60: 오라 장착값 무시');
const eqLegacy = D.equippedDiamondsOf(D.normalizeDiamondStore({ version: 1, users: { u1: { owned: ['frame_gold'], equipped: { frame: 'frame_gold' } } } }), 'u1');
assert.equal(eqLegacy.frame, undefined, 'equippedDiamondsOf 프레임 반환 0');
assert.equal(eqLegacy.bg.id, 'bg_default', 'v60: 기본 배경 = bg_default');
assert.ok(!charTab.includes('char-frame') && !charTab.includes('FrameCorners'), 'CharacterTab: 로비 프레임 렌더 완전 제거');
assert.ok(!charTab.includes("frame-'"), 'CharacterTab: stage frame 클래스 제거');
assert.ok(!profileModal.includes('mpm-frame') && !profileModal.includes('FrameCorners'), 'MemberProfileModal: 프레임 렌더 제거');
assert.ok(!diamondStore.includes('FrameCorners') && !diamondStore.includes("label: '프레임'") && !diamondStore.includes('배경·프레임'), 'DiamondStorePanel: 프레임 미리보기·탭·문구 제거');
assert.ok(css57.includes('.character-tab.lobby .char-frame') && css57.includes('display:none!important'), 'style-v57: 남은 프레임 요소 방어적 숨김');
assert.ok(sql.includes("alter table public.cosmetic_items add column if not exists active boolean not null default true;"), 'SQL: cosmetic_items.active 추가(멱등)');
assert.ok(sql.includes("update public.cosmetic_items set active = false where slot = 'frame';"), 'SQL: 프레임 비활성화 (행 삭제 0)');
assert.ok(sql.includes("if coalesce(v_item.active, true) = false then") && sql.includes("'지금은 판매하지 않는 아이템이에요.'"), 'SQL: buy_cosmetic_item 프레임 판매 차단');
assert.ok(sql.includes("'지금은 사용할 수 없는 아이템이에요.'"), 'SQL: equip_cosmetic_item 프레임 신규 장착 차단');
assert.ok(!/delete from public\\.cosmetic_items/i.test(sql) && !/delete from public\\.user_cosmetic_store/i.test(sql), 'SQL: 기존 보유·장착 행 삭제 0');
assert.ok(sql.includes("(50,  100, null::text,       null::text)") && sql.includes("(100, 500, null::text,       null::text)"), 'SQL: Lv.50·100 프레임 아이템 보상 제거(다이아만)');
const rewardInboxSrc = read('src/lib/rewardInbox.ts');
assert.equal(rewardInboxSrc.includes('frame_neon') || rewardInboxSrc.includes('frame_gold'), false, 'rewardInbox: 프레임 보상 항목 제거');
assert.ok(rewardInboxSrc.includes('{ level: 50, diamonds: 100, itemId: null, itemName: null }') && rewardInboxSrc.includes('{ level: 100, diamonds: 500, itemId: null, itemName: null }'), 'rewardInbox: Lv.50·100 다이아 보상 유지');

console.log('✓ v57 retention tests passed: 연속 칭호 배지 ×2·×3+·×6+ · Lv.100 오버레벨 상자(300 XP) · 시즌 XP 140(20% 완화) · 주말 스페셜 칭호 2종(75종) · sw team-okr-v78');
