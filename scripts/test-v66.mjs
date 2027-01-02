// v66 — 주간·월간 목표 마일스톤 UI + 보상함 자동 지급(DB 멱등 가드) 회귀 테스트
//  · evaluate_goal_milestones RPC(서버 판정 · 멱등 키 · 소급 차단 · anon 차단)
//  · v45.ts 마일스톤 스펙(JS ↔ SQL 1:1) · 정규화 · 로컬 폴백
//  · GoalMilestoneTrack 4상태(claimed/reached/next/locked) + 목표 미설정 안내 + main 훅(로드·미션 열기·일지 저장)
//  · sw team-okr-v70 · 점검 모드 유지 · v64 R-1 줄바꿈 문구 유지 · 금지어/이모지 0
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v66-test-'));
const outs = {};
for (const [name, entry] of Object.entries({ v45: 'src/lib/v45.ts', krAuto: 'src/lib/krAuto.ts' })) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const V = await import(outs.v45);
const K = await import(outs.krAuto);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const mission = read('src/components/MissionSheet.jsx');
const track = read('src/components/GoalMilestoneTrack.jsx');
const css = read('src/style-v66.css');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020005_v66_goal_milestones.sql');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("const CACHE_NAME = 'team-okr-v70';"), 'sw.js team-okr-v70');
assert.ok(!sw.includes('team-okr-v65'), 'sw.js v65 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), 'v66: 점검 모드 ON 유지');
assert.ok(main.includes("import './style-v66.css';"), 'main.jsx: style-v66.css import');
assert.ok(!mig.split('\n').some((l) => /^\s*create table\b/i.test(l)), 'migration: 새 테이블 없음(멱등)');

// ---------- 1) 마이그레이션: evaluate_goal_milestones ----------
for (const needle of [
  'create or replace function public.evaluate_goal_milestones(p_date date default null)',
  'security definer',
  "set search_path = public",
  'v_uid uuid := auth.uid()',
  'not public.is_approved()',
  "if v_date < date '2027-01-01' then",
  "v_reason := 'before_start'",
  "elsif v_date <> v_today then",
  "v_reason := 'date_mismatch'",
  "v_reason := 'no_target'",
  "private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'dev_sum'",
  'and k.target_value > 0',
  "and k.unit = '만원'",
  "coalesce(k.is_shared, false) = false",
  'and r.report_date <= least(v_date, v_week_end)',
  'and r.report_date <= v_date',
  "greatest(v_week_start, v_month_first, date '2027-01-01')",
  "greatest(v_month_first, date '2027-01-01')",
  'when r.development_amount > 0 and r.development_amount < 100',
  'v_week_target := greatest(1, floor(v_target / 4.0 + 0.5))',
  "select * from (values (25, 50, 0), (50, 100, 0), (75, 150, 0), (100, 300, 10)) as t(tier, pts, dia)",
  "select * from (values (25, 150, 0), (50, 250, 0), (75, 350, 0), (100, 500, 20), (120, 400, 30)) as t(tier, pts, dia)",
  "v_ek := 'milestone:week:' || to_char(v_week_start, 'YYYY-MM-DD') || ':' || v_uid::text || ':' || v_t.tier::text",
  "v_ek := 'milestone:month:' || v_ym || ':' || v_uid::text || ':' || v_t.tier::text",
  'insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)',
  "v_uid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia",
  'on conflict (user_id, event_key) do nothing',
  "'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' else 'locked' end",
  "'granted', v_granted",
  "'new_rewards', v_new",
  'revoke all on function public.evaluate_goal_milestones(date) from public, anon;',
  'grant execute on function public.evaluate_goal_milestones(date) to authenticated;',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 80));

// 기존 monthly_kr 완료 보상(claim_kr_point)과의 관계가 주석으로 명확해야 한다 + 손대지 않는다
assert.ok(mig.includes('claim_kr_point'), 'migration 주석: 기존 monthly_kr 완료 보상(claim_kr_point) 명시');
assert.ok(mig.includes('claim_reward_inbox'), 'migration 주석: 보상함 수령 경로 재사용 명시');
assert.ok(!/create or replace function public\.claim_reward_inbox/.test(mig), 'migration: claim_reward_inbox 변경 없음');
assert.ok(!/create or replace function public\.claim_kr_point/.test(mig), 'migration: claim_kr_point 변경 없음');
assert.ok(!mig.includes('delete from') && !mig.includes('update public.'), 'migration: 기존 데이터 수정·삭제 없음');
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
assert.ok(!migCode.includes("'kr'") && !migCode.includes(", 'kr',"), "migration: milestone 은 category 'special' 만 사용(기존 'kr' 완료 보상과 분리)");

// ---------- 2) v45.ts 스펙 ↔ SQL 1:1 + 정규화/로컬 폴백 ----------
// v69: 포인트 ×2.5 (JS 스펙 = v69 마이그레이션 evaluate_goal_milestones · 다이아 배점은 v68 그대로)
assert.deepEqual(V.WEEKLY_MILESTONE_SPEC, [
  { tier: 25, points: 65, diamonds: 5 }, { tier: 50, points: 125, diamonds: 5 },
  { tier: 75, points: 190, diamonds: 10 }, { tier: 100, points: 375, diamonds: 25 },
], '주간 스펙 v69');
assert.deepEqual(V.MONTHLY_MILESTONE_SPEC, [
  { tier: 25, points: 190, diamonds: 10 }, { tier: 50, points: 315, diamonds: 15 },
  { tier: 75, points: 440, diamonds: 20 }, { tier: 100, points: 625, diamonds: 45 },
  { tier: 120, points: 500, diamonds: 50 },
], '월간 스펙 v69');
assert.equal(V.WEEKLY_MILESTONE_SPEC.reduce((a, t) => a + t.points, 0), 755, '주간 풀클리어 755P (×2.5)');
assert.equal(V.WEEKLY_MILESTONE_SPEC.reduce((a, t) => a + t.diamonds, 0), 45, '주간 풀클리어 다이아 45 유지');
assert.equal(V.MONTHLY_MILESTONE_SPEC.reduce((a, t) => a + t.points, 0), 2070, '월간 풀클리어 2,070P (×2.5)');
assert.equal(V.MONTHLY_MILESTONE_SPEC.reduce((a, t) => a + t.diamonds, 0), 140, '월간 풀클리어 다이아 140 유지');
{
  const mig69 = read('supabase/migrations/202701020009_v69_budget_4m_redesign.sql');
  assert.ok(mig69.includes('select * from (values (25, 65, 5), (50, 125, 5), (75, 190, 10), (100, 375, 25)) as t(tier, pts, dia)'), 'v69 SQL 주간 = JS 스펙');
  assert.ok(mig69.includes('select * from (values (25, 190, 10), (50, 315, 15), (75, 440, 20), (100, 625, 45), (120, 500, 50)) as t(tier, pts, dia)'), 'v69 SQL 월간 = JS 스펙');
}
assert.equal(V.fmtMan2(6.25), '6.25');
assert.equal(V.fmtMan2(25), '25');

const UID = 'u-lee';
const KR_ID = 'kr-minseok';
const objectives = [
  { id: 'o1', title: '매출 체급 올리기', period: '2027-Q1', objective_status: 'active', owner_id: UID, key_results: [
    { id: 'common', title: '월 누적 원금 개발 900만 원', target_value: 900, current_value: 0, unit: '만원', is_shared: true, owner_id: 'admin', auto: true, auto_pending: false },
    { id: KR_ID, title: '[이도건] 월 개발 100만원', target_value: 100, current_value: 0, unit: '만원', is_shared: false, owner_id: UID, auto: true, auto_pending: false },
  ] },
];
const settings = { daily_report_points: 100, initiative_points: 500, kr_points: 3000 };
const summary = { eligible_count: 10, months: [{ ym: '2027-01', report_count: 10, dev_sum: 105, sales_sum: 40, zero_count: 0 }], days: [] };
const reports = [
  { author_id: UID, report_date: '2027-01-05', sales: 2, development_amount: 30, contacts: 5, closes: 1 },
  { author_id: UID, report_date: '2027-01-12', sales: 2, development_amount: 30, contacts: 5, closes: 1 },
  { author_id: UID, report_date: '2027-01-13', sales: 2, development_amount: 30, contacts: 5, closes: 1 },
  { author_id: UID, report_date: '2027-01-18', sales: 2, development_amount: 7.5, contacts: 5, closes: 1 },
  { author_id: UID, report_date: '2027-01-20', sales: 2, development_amount: 7.5, contacts: 5, closes: 1 },
];
const autoObjectives = K.applyAutoKeyResults(objectives, { performanceReports: reports, branchSummary: summary, now: new Date('2027-01-21T03:00:00Z') });
const qb = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-21', reports, objectives: autoObjectives, branchSummary: summary, settings, missions: [] });
const wkQ = qb.weekly.find((q) => q.id === 'weekly_pace');
const moQ = qb.monthly.find((q) => q.id === 'monthly_kr');
assert.equal(qb.monthlyTarget, 100, 'QuestBoard.monthlyTarget');
assert.equal(wkQ.soon, false, '주간 페이스 v66 지급 룰 구현');
assert.deepEqual(wkQ.msMeta, { target: 25, actual: 15, pct: 60 }, '주간 15/25 = 60% (1/18~1/21 주간)');
assert.deepEqual(moQ.msMeta, { target: 100, actual: 105, pct: 105 }, '월간 105/100 = 105%');
const local = V.buildLocalGoalMilestones(qb);
assert.equal(local.source, 'local');
assert.equal(local.weekly.tiers.map((t) => t.status).join(','), 'reached,reached,locked,locked', '로컬 주간: 25·50 달성, 75 다음');
assert.equal(local.monthly.tiers.map((t) => t.status).join(','), 'reached,reached,reached,reached,locked', '로컬 월간: 25~100 달성, 120 다음');
assert.deepEqual(local.weekly.tiers.map((t) => t.threshold), [6.25, 12.5, 18.75, 25], '주간 단계 금액(목표 100만 → 주 25만)');

// 관리자(개인 KR 없음) → monthlyTarget null · 마일스톤 없음
const qbAdmin = V.buildQuestBoard({ uid: 'u-admin', name: '박동혁', today: '2027-01-21', reports: [], objectives: autoObjectives, branchSummary: summary, settings, missions: [] });
assert.equal(qbAdmin.monthlyTarget, null, '목표 없음 → monthlyTarget null');
assert.ok(!qbAdmin.weekly.some((q) => q.id === 'weekly_pace') && !qbAdmin.monthly.some((q) => q.id === 'monthly_kr'), '목표 없으면 pace/KR 퀘스트 없음');
const localAdmin = V.buildLocalGoalMilestones(qbAdmin);
assert.equal(localAdmin.weekly, null);
assert.equal(localAdmin.reason, 'no_target');

// 서버 RPC 응답 정규화 — 상태 3종(claimed/reached/locked)
const rpcSample = {
  ok: true, date: '2027-01-21', granted: 0, reason: null,
  weekly: { enabled: true, week_start: '2027-01-18', period_key: '2027-01-18', target: 25, actual: 15, pct: 60, tiers: [
    { tier: 25, points: 50, diamonds: 0, threshold: 6.25, status: 'claimed', event_key: 'milestone:week:2027-01-18:u:25' },
    { tier: 50, points: 100, diamonds: 0, threshold: 12.5, status: 'reached', event_key: 'milestone:week:2027-01-18:u:50' },
    { tier: 75, points: 150, diamonds: 0, threshold: 18.75, status: 'locked', event_key: 'milestone:week:2027-01-18:u:75' },
    { tier: 100, points: 300, diamonds: 10, threshold: 25, status: 'locked', event_key: 'milestone:week:2027-01-18:u:100' },
  ] },
  monthly: { enabled: true, ym: '2027-01', period_key: '2027-01', target: 100, actual: 105, pct: 105, tiers: [
    { tier: 25, points: 150, diamonds: 0, threshold: 25, status: 'claimed' },
    { tier: 50, points: 250, diamonds: 0, threshold: 50, status: 'claimed' },
    { tier: 75, points: 350, diamonds: 0, threshold: 75, status: 'claimed' },
    { tier: 100, points: 500, diamonds: 20, threshold: 100, status: 'claimed' },
    { tier: 120, points: 400, diamonds: 30, threshold: 120, status: 'locked' },
  ] },
};
const norm = V.normalizeGoalMilestones(rpcSample);
assert.equal(norm.source, 'rpc');
assert.equal(norm.weekly.pct, 60);
assert.equal(norm.weekly.tiers.map((t) => t.status).join(','), 'claimed,reached,locked,locked');
assert.equal(norm.weekly.tiers[3].diamonds, 10);
assert.equal(norm.monthly.pct, 105);
assert.equal(norm.monthly.tiers.map((t) => t.status).join(','), 'claimed,claimed,claimed,claimed,locked');
assert.equal(norm.monthly.tiers[4].points, 400);
assert.equal(V.normalizeGoalMilestones({ ok: true, reason: 'no_target', weekly: { enabled: false, tiers: [] }, monthly: { enabled: false, tiers: [] } }).reason, 'no_target');
assert.equal(V.normalizeGoalMilestones(null), null);
assert.equal(V.normalizeGoalMilestones([{ ok: true }]).weekly, null, '배열 응답 언랩 · 빈 보드 안전');
assert.equal(V.normalizeGoalMilestones({ ok: false }), null);

// ---------- 3) UI 컴포넌트 ----------
assert.ok(track.includes('data-v66-ms={scope}') && track.includes('data-v66-tier={t.tier}') && track.includes('data-v66-status={cls}'), 'GoalMilestoneTrack: 테스트 훅');
assert.ok(track.includes('보상함에서 받기') && track.includes('data-v66-cta="inbox"'), 'GoalMilestoneTrack: 수령 가능 → 보상함에서 받기 CTA');
assert.ok(track.includes("cls === 'claimed' ? <IconCheck") && track.includes("cls === 'reached' ? <IconStar"), 'GoalMilestoneTrack: 상태별 아이콘');
assert.ok(track.includes("const cls = st === 'locked' && i === nextIdx ? 'next' : st"), 'GoalMilestoneTrack: 다음 목표 = next');
assert.ok(track.includes('월 목표 설정 후 마일스톤이 열려요'), 'MilestoneEmptyNote: 목표 미설정 안내 문구');
assert.ok(track.includes("source === 'local' ? 'claimed' : 'reached'"), 'GoalMilestoneTrack: 로컬 폴백은 진행 상태만');
assert.ok(track.includes('viewingOther') && track.includes('!viewingOther'), 'GoalMilestoneTrack: 타인 미리보기 CTA 숨김');
assert.ok(track.includes('+{t.points}P'), 'GoalMilestoneTrack: 단계 포인트 표시');
assert.ok(track.includes('IconGem'), 'GoalMilestoneTrack: 다이아는 인라인 SVG(이모지 0)');

assert.ok(mission.includes("import GoalMilestoneTrack, { MilestoneEmptyNote } from './GoalMilestoneTrack';"), 'MissionSheet: 마일스톤 컴포넌트 import');
assert.ok(mission.includes("const msScope = q.id === 'weekly_pace' ? 'week' : q.id === 'monthly_kr' ? 'month' : '';"), 'MissionSheet: weekly_pace/monthly_kr 카드에 트랙 연결');
assert.ok(mission.includes('const localMilestones = useMemo(() => buildLocalGoalMilestones(questBoard), [questBoard]);'), 'MissionSheet: 로컬 폴백');
assert.ok(mission.includes("const msView = (!viewingOther && goalMilestones && goalMilestones.source === 'rpc') ? goalMilestones : localMilestones;"), 'MissionSheet: 서버 RPC 정본 · 타인 화면 로컬');
assert.ok(mission.includes("{tab === 'weekly' && !hasWeeklyPace && <MilestoneEmptyNote scope=\"week\" />}"), 'MissionSheet: 주간 목표 미설정 안내');
assert.ok(mission.includes("{tab === 'monthly' && !hasMonthlyKr && <MilestoneEmptyNote scope=\"month\" />}"), 'MissionSheet: 월간 목표 미설정 안내');
assert.ok(!/\.rpc\(|claim_reward_inbox|reward_inbox_sync|evaluate_goal_milestones/.test(mission), 'MissionSheet 는 RPC 를 직접 호출하지 않는다(상태만 표시)');
// v64 R-1 줄바꿈 문구 유지
assert.ok(read('src/lib/v45.ts').includes("title: '0건인 날 3일 이하로 지키기'"), 'v64 R-1 문구 유지');
assert.ok(main.includes('<b className="v45q-title">{q.title}</b>') || mission.includes('<b className="v45q-title">{q.title}</b>'), '카드 제목 = q.title');

// ---------- 4) main.jsx 훅: 앱 로드 · 미션 시트 열기 · 일지 저장 ----------
assert.ok(main.includes("db.rpc('evaluate_goal_milestones')"), 'main: evaluate_goal_milestones 호출');
assert.ok(main.includes('const [goalMilestones,setGoalMilestones]=useState(null);'), 'main: goalMilestones 상태');
assert.ok(main.includes('async function refreshGoalMilestones(force){'), 'main: refreshGoalMilestones');
assert.ok(main.includes("if(page!=='home'||!session?.user?.id)return undefined;"), 'main: 미션 시트 열기 시 자동 판정');
assert.ok(main.includes("{try{refreshGoalMilestones(true);}catch{}}") && main.includes("try{syncRewardInbox(true);}catch{}\n  try{refreshV46Daily();}catch{}\n  try{refreshGoalMilestones(true);}catch{}"), 'main: 일지 저장 직후 자동 판정');
assert.ok(main.includes('Promise.resolve().then(()=>refreshGoalMilestones(true))'), 'main: 보상함 수령 후 상태 갱신');
assert.ok(main.includes('if(norm.granted>0){try{await refreshRewardInbox();}catch{}try{await refreshPoints();}catch{}}'), 'main: 신규 지급 즉시 보상함 배지·포인트 갱신');
assert.ok(main.includes('goalMilestones={goalMilestones}'), 'main → MissionSheet goalMilestones 전달');
assert.ok(main.includes("const norm=normalizeGoalMilestones(res&&res.data);"), 'main: 응답 정규화');
assert.ok(main.includes("normalizeGoalMilestones,salesCountLabel} from './lib/v45'"), 'main: normalizeGoalMilestones import');

// ---------- 5) CSS: 4상태·4해상도·모션 배려 ----------
for (const needle of [
  '.v66-ms{', '.v66-ms-head{', '.v66-ms-cta{', '.v66-ms-track{', '.v66-ms-rail{',
  '.v66-ms-stop{', '.v66-ms-pct{', '.v66-ms-node{', '.v66-ms-rw{', '.v66-ms-gem{',
  '.v66-ms-stop.is-claimed .v66-ms-node{', '.v66-ms-stop.is-reached .v66-ms-node{',
  '.v66-ms-stop.is-next .v66-ms-node{', '.v66-ms-stop.is-locked .v66-ms-rw b{',
  '.v66-ms-empty{', '@media(prefers-reduced-motion:reduce){', '@media(max-width:359px){',
  'min-height:0!important;', 'min-width:0!important;',
]) assert.ok(css.includes(needle), 'style-v66: ' + needle);

// ---------- 6) 금지어 · 이모지 0 (신규 파일) ----------
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const [f, src] of [['GoalMilestoneTrack', track], ['style-v66', css], ['MissionSheet', mission]]) {
  assert.ok(!EMOJI.test(src), f + ': 유니코드 이모지 0');
  for (const w of BANNED) assert.ok(!src.includes(w), f + ': 금지어 0 ' + w);
}
assert.ok(!EMOJI.test(mig.replace(/--.*$/gm, '')), 'migration SQL(주석 제외): 이모지 0');

// ---------- 7) 빌드 산출물(dist) 확인 (빌드 후에만) ----------
if (existsSync('dist/assets')) {
  const distJs = readdirSync('dist/assets').filter((f) => f.endsWith('.js')).map((f) => read('dist/assets/' + f)).join('\n');
  const distCss = readdirSync('dist/assets').filter((f) => f.endsWith('.css')).map((f) => read('dist/assets/' + f)).join('\n');
  assert.ok(distJs.includes('evaluate_goal_milestones'), 'dist: evaluate_goal_milestones 호출 포함');
  assert.ok(distJs.includes('v66-ms-track') || distCss.includes('v66-ms-track'), 'dist: v66 마일스톤 스타일/마크업 포함');
  assert.ok(distCss.includes('.v66-ms-track{'), 'dist CSS: v66 마일스톤 규칙 포함');
  assert.ok(!/team-okr-v65/.test(distJs), 'dist: 구버전 캐시 문자열 없음');
}

// ---------- 8) 패키지 test 체인 ----------
assert.ok(pkg.includes('node scripts/test-v66.mjs'), 'package.json: test-v66 체인 등록');

console.log('✓ v66 tests passed: 주간·월간 마일스톤 스펙(JS↔SQL 1:1) · evaluate_goal_milestones 멱등/소급 차단 · GoalMilestoneTrack 4상태 · 목표 미설정 안내 · sw team-okr-v70');
