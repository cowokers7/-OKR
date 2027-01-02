// v45 목표(우리 지점 전광판)·미션(내 퀘스트 2안) + O1 900만 분산 + 보이스 삭제 회귀 테스트
// Run: node scripts/test-v45-okr-quests.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v45-test-'));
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
const goal = read('src/components/GoalBoard.jsx');
const mission = read('src/components/MissionSheet.jsx');
const icons = read('src/components/V45Icons.jsx');
const css = read('src/style-v45.css');
const sw = read('public/sw.js');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v70'"), 'sw.js team-okr-v70');
assert.ok(main.includes("import './style-v45.css';"), 'v45 CSS 로드');
assert.ok(existsSync('src/style-v45.css'), 'style-v45.css 존재');

// ---------- 1) 금지어 0건 (신규 UI 소스) ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const [name, src] of [['GoalBoard', goal], ['MissionSheet', mission], ['V45Icons', icons], ['style-v45', css]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  assert.ok(!src.includes('보이스'), `${name} 보이스 목표/팀 0건`);
}
// 유니코드 이모지 없이 인라인 SVG만 사용
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
for (const [name, src] of [['GoalBoard', goal], ['MissionSheet', mission], ['V45Icons', icons]]) {
  assert.ok(!EMOJI_RE.test(src), `${name} 유니코드 이모지 0건`);
}
assert.ok(goal.includes('IconCoinP') && mission.includes('IconCoinP'), '골드 P 코인 배지 = 인라인 SVG');
assert.ok(goal.includes('v45-ms-track') && goal.includes('v45-team-grid'), '목표 탭 마일스톤 트랙 + 10명 보드');
assert.ok(goal.includes("chapter === 'O1'") && goal.includes("chapter === 'O2'") && goal.includes("chapter === 'O3'"), 'O1/O2/O3 3챕터');
assert.ok(goal.includes('O1 월 목표 달성률 순') && !goal.includes('진척률만 함께 봐요'), 'v64: 보드 캡션 = O1 월 목표 달성률 순 (Y-8)');
assert.ok(goal.includes("'팀원 ' + board.length + '명 진행률'") && !goal.includes('팀원 10명 진행률'), 'v49 목표 보드 인원 동적');
assert.ok(goal.includes('goalStatusLine') && goal.includes('이번 달은 아직 0%예요'), 'v49 목표 상태 1줄');

// ---------- 2) 비공개 숫자 원칙(목표 탭 10명 보드) ----------
// GoalBoard 는 개인 일지·금액 원본(performanceReports/members)을 아예 받지 않는다.
assert.ok(!/performanceReports|members=\{/.test(goal), 'GoalBoard 는 개인 실적 원본을 받지 않는다');
assert.ok(!goal.includes('owner_id'), 'GoalBoard 에서 담당자별 개인 KR 를 직접 계산하지 않는다');
{
  const i = goal.indexOf('const board = useMemo');
  const j = goal.indexOf('}, [o1PctRows, publicRoster]);', i);
  const fn = goal.slice(i, j);
  assert.ok(fn.includes('o1PctRows'), '보드는 서버 RPC o1PctRows 만 사용');
  assert.ok(!/target_value|development_amount|current_value|sales/.test(fn), '보드 계산에 금액·건수 없음');
  assert.ok(fn.includes('full_name') && fn.includes('pct: Math.max(0, Math.round(num(r.pct)))'), '보드는 이름 + % 만');
}
assert.ok(main.includes("db.rpc('get_branch_o1_progress_pct')"), 'main 이 새 RPC 호출');
assert.ok(main.includes('o1PctRows:o1PctList'), 'SWR 캐시에 % 만 저장');
assert.ok(!main.includes('kr-filter-chips') && !main.includes('okr-team-avg'), '기존 목표 탭 필터·평균 UI 제거');
assert.ok(main.includes("<GoalBoard objectives={autoObjectives} branchSummary={branchAutoSummary} publicRoster={publicRoster} o1PctRows={o1PctRows}"), '목표 탭 = GoalBoard');
assert.ok(css.includes('@media(max-width:359px)'), '320px 대응 CSS');
assert.ok(css.includes('.v45-team-grid{') && css.includes('grid-template-columns:1fr 1fr'), '10명 보드 2열 그리드');

// ---------- 3) 미션 탭 — 2안 퀘스트 트랙 · 보상함 일원화 ----------
assert.ok(mission.includes('일간') && mission.includes('주간') && mission.includes('월간'), '일간/주간/월간 3탭');
assert.ok(mission.includes('보상함으로'), '완료 버튼 라벨 보상함으로');
assert.ok(mission.includes('onOpenRewardInbox'), '보상함 열기 연결');
assert.ok(!/\.rpc\(|claim_kr_point|claim_reward_inbox|reward_inbox_sync/.test(mission), 'MissionSheet 는 직접 청구/동기화 RPC 를 호출하지 않는다');
assert.ok(!/\.rpc\(|claim_kr_point/.test(goal), 'GoalBoard 는 청구 RPC 를 호출하지 않는다');
assert.ok(css.includes('.v45q-rail') && css.includes('repeating-linear-gradient(180deg'), '세로 점선 트랙 CSS');
assert.ok(css.includes('.v45q-node.done') && css.includes('.v45q-node.now') && css.includes('.v45q-node.locked'), '완료/진행중/잠김 노드 CSS');
assert.ok(main.includes('questBoard={v45QuestBoard}') && main.includes('const v45QuestBoard=buildQuestBoard('), 'main → MissionSheet 퀘스트 보드 전달');
assert.ok(main.includes('onOpenRewardInbox={()=>setRewardInboxOpen(true)}'), '보상함 일원화 기존 연결 유지');

// ---------- 4) 마이그레이션 정적 검증 ----------
const migPath = 'supabase/migrations/202701010004_v45_okr_o1_900_remove_voice.sql';
assert.ok(existsSync(migPath), 'v45 마이그레이션 존재');
const mig = read(migPath);
assert.ok(mig.includes("0681065a-45f1-4241-ada9-0136ff1d37d9"), '보이스 목표 id');
assert.ok(mig.includes("if v_refs = 0 then\n    delete from public.objectives where id = v_obj;"), '보이스 삭제는 원장/보상함 참조 0 가드');
assert.equal((mig.match(/delete from public\.objectives/g) || []).length, 1, 'objectives 삭제는 보이스 1건만');
assert.ok(mig.includes("'월 누적 원금 개발 900만 원'") && mig.includes('900, 0, \'만원\''), '지점 공통 KR 900만원');
assert.ok(mig.includes("('박민석', 145)") && mig.includes("('이도건', 85)") && mig.includes("('정건영', 40)"), '10명 개인 KR 분산안');
for (const [nm, tgt] of [['박민석',145],['김수현',115],['이수진',110],['김동환',110],['정재원',105],['이도건',85],['박준서',75],['김지웅',70],['전석재',45],['정건영',40]]) {
  assert.ok(mig.includes(`('${nm}', ${tgt})`), `개인 KR ${nm} ${tgt}`);
}
assert.equal([145,115,110,110,105,85,75,70,45,40].reduce((a,b)=>a+b,0), 900, '10명 합계 900');
assert.ok(mig.includes("if v_cnt <> 10 or v_sum <> 900 then"), '합계 900 서버 검증');
assert.ok(mig.includes("update public.key_results set objective_id = v_o2 where id = v_zero"), '제로율 KR 은 삭제 없이 O2로 이동 보존');
assert.ok(mig.includes('update public.initiatives i\n       set key_result_id = v_kr'), '기존 실행 과제는 새 개인 KR 로 재연결 보존');
assert.ok(!/delete from public\.(point_ledger|point_balances|reward_inbox)\b/i.test(mig), '원장·잔액·보상함 삭제 0');
assert.ok(!/(insert into|update|delete from)\s+public\.(point_ledger|point_balances|reward_inbox)/i.test(mig), '원장·잔액·보상함 쓰기 0');
assert.ok(!/delete from public\.key_results where objective_id = v_o2/.test(mig), 'O2 KR 삭제 없음');
assert.ok(mig.includes('create or replace function public.get_branch_o1_progress_pct()'), '신규 % RPC');
assert.ok(mig.includes('returns table (user_id uuid, pct integer)'), 'RPC 반환은 user_id·pct 뿐');
assert.ok(mig.includes('security definer') && mig.includes('public.is_approved()'), 'RPC 승인 팀원 전용 SECURITY DEFINER');
assert.ok(mig.includes('revoke all on function public.get_branch_o1_progress_pct() from public, anon;'), 'anon 차단');
assert.ok(mig.includes('grant execute on function public.get_branch_o1_progress_pct() to authenticated;'), 'authenticated 허용');
{
  const i = mig.indexOf('create or replace function public.get_branch_o1_progress_pct()');
  const fn = mig.slice(i);
  const header = fn.slice(0, fn.indexOf('as $$'));
  assert.ok(header.includes('returns table (user_id uuid, pct integer)'), '함수 헤더 반환 컬럼 = user_id, pct 뿐');
  assert.ok(!/numeric|bigint|dev_sum|sales_sum/.test(header), '함수 반환 헤더에 금액·건수 타입 없음');
  assert.ok(fn.includes("least(greatest(round(coalesce(d.dev, 0) / m.target_value * 100), 0), 999)::integer"), '0~100+ 정수 %');
  assert.ok(!/jsonb_build_object|to_jsonb/.test(fn), '추가 필드를 json 으로 덧붙이지 않는다');
}

// ---------- 5) 자동 KR 판별 호환 (krAuto.ts detectAutoMetric) ----------
const COMMON = { title: '월 누적 원금 개발 900만 원', unit: '만원', is_shared: true, owner_id: 'admin' };
assert.equal(K.detectAutoMetric(COMMON), 'branch_monthly_dev', '공통 900만 KR = branch_monthly_dev');
for (const [nm, tgt] of [['박민석',145],['김수현',115],['이수진',110],['김동환',110],['정재원',105],['이도건',85],['박준서',75],['김지웅',70],['전석재',45],['정건영',40]]) {
  const kr = { title: `[${nm}] 월 개발 ${tgt}만원`, unit: '만원', is_shared: false, owner_id: 'u-' + nm };
  assert.equal(K.detectAutoMetric(kr), 'dev_sum', `${nm} 개인 KR = dev_sum 자동 집계`);
}

// ---------- 6) 마일스톤 계산 ----------
const m0 = V.o1Milestone(0, 900);
assert.equal(m0.curText, '0만', '0만 표시');
assert.equal(m0.pct, 0, '0%');
assert.deepEqual(m0.nodes.map((n) => n.label), ['300만', '600만', '900만']);
assert.deepEqual(m0.nodes.map((n) => n.done), [false, false, false]);
assert.equal(m0.nodes[2].goal, true);
const m612 = V.o1Milestone(612, 900);
assert.equal(m612.pct, 68, '612/900 = 68%');
assert.deepEqual(m612.nodes.map((n) => n.done), [true, true, false]);
const m900 = V.o1Milestone(900, 900);
assert.equal(m900.pct, 100);
assert.deepEqual(m900.nodes.map((n) => n.done), [true, true, true]);

const o2m0 = V.o2Milestone(0);
assert.equal(o2m0.curText, '0원');
assert.equal(o2m0.pct, 0);
assert.deepEqual(o2m0.nodes.map((n) => n.label), ['19,000원', '20,500원', '22,000원']);
const o2m = V.o2Milestone(20400);
assert.equal(o2m.pct, 93);
assert.deepEqual(o2m.nodes.map((n) => n.done), [true, false, false]);

// ---------- 7) 퀘스트 보드 픽스처 ----------
const UID = 'u-lee';
const objectives = [
  { id: '1b51c5b1-bb85-4f5f-b36f-d946c3018be3', title: '매출 체급 올리기', key_results: [
    { id: 'c1', title: '월 누적 원금 개발 900만 원', target_value: 900, unit: '만원', is_shared: true, owner_id: 'admin' },
    { id: 'p1', title: '[이도건] 월 개발 85만원', target_value: 85, unit: '만원', is_shared: false, owner_id: UID, current_value: 0, auto: true, auto_pending: true, auto_metric: 'dev_sum', initiatives: [
      { id: 'i1', title: '매일 오프닝 멘트 점검', status: 'planned', assigned_to: UID, due_date: null, reward_points: null },
    ] },
  ] },
  { id: 'f1947a9c-118a-4af6-8789-9b2de4437e6d', key_results: [
    { id: 'z1', title: '지점 평균 제로율 24.4% → 15% 이하', target_value: 15, unit: '%', is_shared: true, baseline_value: 24.4, current_value: 0, measurement_direction: 'lower', auto: true, auto_pending: true },
    { id: 'q1', title: '즉탈·비고율 2.8% → 1% 미만', target_value: 1, unit: '%', is_shared: true, baseline_value: 2.8, current_value: 2.8, measurement_direction: 'lower' },
    { id: 'a1', title: '건당 평균 개발액 18,500원 → 22,000원', target_value: 22000, unit: '원', is_shared: true, current_value: 0, auto: true, auto_pending: true },
  ] },
  { id: 'bf5ea046-a8bc-4e62-a974-6c720f6574ea', key_results: [
    { id: 'r1', title: '업무일지 등록률 100%', target_value: 100, unit: '%', is_shared: true, current_value: 0, auto: true, auto_pending: false },
    { id: 'r2', title: '출퇴근·일지 당일 작성률 100%', target_value: 100, unit: '%', is_shared: true, current_value: 97 },
  ] },
];
const settings = { daily_report_points: 100, initiative_points: 500, kr_points: 3000 };

// 7-1) 2027-01-01 0건 상태
const emptySummary = { eligible_count: 10, months: [], days: [] };
const b0 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-01', reports: [], objectives, branchSummary: emptySummary, settings, missions: [] });
assert.equal(b0.month, '2027-01');
assert.equal(b0.daily.length, 1);
assert.equal(b0.daily[0].id, 'daily_report');
assert.equal(b0.daily[0].status, 'now');
assert.equal(b0.daily[0].coin, 100);
assert.equal(b0.daily[0].inbox, false, '미완료는 보상함 버튼 없음');
assert.equal(b0.weekly[0].id, 'weekly_pace');
assert.equal(b0.weekly[0].title, '주간 페이스 달성');
assert.equal(b0.weekly[0].valueRest, ' / 21만', '85만 ÷ 4 = 21만');
assert.equal(b0.weekly[0].coin, null, '주간 페이스 코인 배지 없음 — v66 마일스톤 트랙에서 단계별 보상');
assert.equal(b0.weekly[0].soon, false, 'v66: 주간 마일스톤 지급 룰 구현');
assert.equal(b0.weekly[1].id, 'weekly_bigday');
assert.equal(b0.weekly[1].valueMain, '0');
assert.equal(b0.weekly[1].valueRest, ' / 1일');
assert.equal(b0.weekly[2].id, 'task:i1', '실행 과제 = 주간 퀘스트');
assert.equal(b0.weekly[2].coin, 500, '실행 과제 +500P 기존 룰');
assert.equal(b0.weekly[2].status, 'now');
const k0 = b0.monthly.find((q) => q.id === 'monthly_kr');
assert.equal(k0.title, '이도건 월 개발 85만원');
assert.equal(k0.coin, 3000, 'KR +3,000P 기존 룰');
assert.equal(k0.bar.big, true, '굵은 게이지');
assert.equal(k0.status, 'now');
assert.equal(k0.valueMain, '0');
assert.equal(k0.valueRest, ' / 85만');
assert.equal(k0.valueEm, ' (0%)');
const big0 = b0.monthly.find((q) => q.id === 'monthly_bigday');
assert.equal(big0.title, '공 스매셔(하루 3건+) 3회');
assert.equal(b0.weekly[1].title, '이번 주 공 스매셔 도전');
assert.equal(big0.valueRest, ' / 3회');
const zero0 = b0.monthly.find((q) => q.id === 'monthly_zero');
assert.equal(zero0.title, '0건인 날 3일 이하로 지키기');
assert.deepEqual(zero0.dots, { on: 0, total: 3 });
assert.equal(zero0.valueMain, '0건인 날 없음');
assert.equal(zero0.hint, '이대로 이어가요');
const br0 = b0.monthly.find((q) => q.id === 'monthly_branch');
assert.equal(br0.title, '우리 지점 900만원 돌파');
assert.equal(br0.status, 'locked', '미돌파 = 차례 전');
assert.equal(br0.statusLabel, '준비 중');
assert.equal(br0.bonus, true);
assert.equal(br0.soon, true, '보너스 지급 룰 미구현 → 준비중');
assert.equal(br0.valueMain, '보상 준비 중');
assert.equal(br0.coin, null, '임의 보너스 포인트 표기 없음');
const b0json = JSON.stringify(b0);
assert.ok(!b0json.includes('보이스'), '퀘스트 보드에 보이스 없음');

// 7-2) 진행 상태 (2027-01-20, 지점 612만)
const reports = [
  { author_id: UID, report_date: '2027-01-05', sales: 4, development_amount: 20, contacts: 10, closes: 2 },
  { author_id: UID, report_date: '2027-01-06', sales: 0, development_amount: 0, contacts: 4, closes: 0 },
  { author_id: UID, report_date: '2027-01-19', sales: 2, development_amount: 39.5, contacts: 8, closes: 2 },
  // 타인 데이터는 보드에 절대 섞이지 않는다
  { author_id: 'u-other', report_date: '2027-01-20', sales: 9, development_amount: 99, contacts: 10, closes: 5 },
];
const objProg = JSON.parse(JSON.stringify(objectives));
objProg[0].key_results[1].current_value = 59.5;
objProg[0].key_results[1].auto_pending = false;
const dayRows = [];
for (let d = 1; d <= 20; d++) {
  const dt = '2027-01-' + String(d).padStart(2, '0');
  const wd = new Date(dt + 'T00:00:00Z').getUTCDay();
  if (wd >= 1 && wd <= 5) dayRows.push({ d: dt, n: 1 });
}
const sumProg = { eligible_count: 10, months: [{ ym: '2027-01', report_count: 20, dev_sum: 612, sales_sum: 300, zero_count: 2 }], days: dayRows };
const o2s = V.o2Summary(sumProg, '2027-01', objProg);
assert.equal(o2s.avgWon, 20400, '지점 건당 평균 = 612만원×10000 ÷ 300건');
assert.equal(o2s.zeroRate, 10, '제로율 2/20 = 10%');
assert.equal(o2s.zeroPct, 100, '제로율 15% 이하 달성');
assert.equal(o2s.qPct, 0, '즉탈·비고율은 아직 개선 0%');
assert.equal(o2s.pending, false);
const o3s = V.o3Summary(sumProg, '2027-01-20', '2027-01-01', objProg);
assert.equal(o3s.weekdays, 14, '2027-01-01~20 평일 14일');
assert.equal(o3s.slots, 140);
assert.equal(o3s.registered, 14, '평일 14일 × 1명');
assert.equal(o3s.rate, 10, '등록률 10%');
assert.equal(o3s.reportCount, 20, '이번 달 누적 일지 20건');
assert.equal(o3s.nodes[0].done, false);

const b1 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-20', reports, objectives: objProg, branchSummary: sumProg, settings, missions: [] });
const k1 = b1.monthly.find((q) => q.id === 'monthly_kr');
assert.equal(k1.valueMain, '59.5');
assert.equal(k1.bar.pct, 70, '59.5/85 = 70%');
assert.equal(k1.valueEm, ' (70%)');
assert.equal(k1.inbox, false);
const big1 = b1.monthly.find((q) => q.id === 'monthly_bigday');
assert.equal(big1.valueMain, '1', '공 스매셔 1회');
assert.equal(big1.bar.pct, 33);
const zero1 = b1.monthly.find((q) => q.id === 'monthly_zero');
assert.equal(zero1.valueMain, '0건인 날 1일');
assert.deepEqual(zero1.dots, { on: 1, total: 3 });
const br1 = b1.monthly.find((q) => q.id === 'monthly_branch');
assert.equal(br1.valueMain, '68% 진행 중');
assert.equal(br1.status, 'locked');

// 7-3) 오늘 일지 완료 + KR 100% 달성 + 실행 과제 완료
const todayReports = [...reports, { author_id: UID, report_date: '2027-01-20', sales: 3, development_amount: 25.5, contacts: 9, closes: 3 }];
const objDone = JSON.parse(JSON.stringify(objProg));
objDone[0].key_results[1].current_value = 85;
objDone[0].key_results[1].auto_pending = false;
objDone[0].key_results[1].initiatives[0].status = 'completed';
const missionsDone = [{ kind: 'task', initiativeId: 'i1', claimable: true, reward: 500 }];
const b2 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-20', reports: todayReports, objectives: objDone, branchSummary: sumProg, settings, missions: missionsDone });
assert.equal(b2.daily[0].status, 'done', '오늘 일지 완료');
assert.equal(b2.daily[0].inbox, true, '완료 → 보상함으로 버튼');
assert.equal(b2.daily[0].bar.pct, 100);
const k2 = b2.monthly.find((q) => q.id === 'monthly_kr');
assert.equal(k2.status, 'done', 'KR 100% 달성');
assert.equal(k2.inbox, true, 'KR 달성 → 보상함으로');
assert.equal(k2.bar.pct, 100);
const t2 = b2.weekly.find((q) => q.id === 'task:i1');
assert.equal(t2.status, 'done');
assert.equal(t2.inbox, true, '완료된 실행 과제 → 보상함으로');
assert.equal(t2.valueMain, '100%');
// 완료 후 이미 수령한 실행 과제(mission 없음)는 수령 완료 표시
const b3 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-20', reports: todayReports, objectives: objDone, branchSummary: sumProg, settings, missions: [] });
const t3 = b3.weekly.find((q) => q.id === 'task:i1');
assert.equal(t3.inbox, false);
assert.equal(t3.note, '받았어요');

// 7-4) 900만 돌파 + 지급 룰 밖 숫자 안전성
const sumDone = { eligible_count: 10, months: [{ ym: '2027-01', report_count: 40, dev_sum: 905, sales_sum: 600, zero_count: 0 }], days: dayRows };
const b4 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-20', reports: todayReports, objectives: objDone, branchSummary: sumDone, settings, missions: missionsDone });
const br4 = b4.monthly.find((q) => q.id === 'monthly_branch');
assert.equal(br4.status, 'done', '900만 돌파');
assert.equal(br4.statusLabel, '달성');
assert.equal(br4.inbox, false, '보너스는 임의 지급 버튼 없음');
const m4 = V.o1Milestone(905, 900);
assert.equal(m4.pct, 101);
assert.equal(m4.barPct, 100, '게이지 100% 상한');

// 7-5) 권한 없는 사용자(개인 KR 없음) — 크래시 없이 KR 퀘스트만 생략
const bAdmin = V.buildQuestBoard({ uid: 'u-admin', name: '박동혁', today: '2027-01-01', reports: [], objectives, branchSummary: emptySummary, settings, missions: [] });
assert.ok(!bAdmin.monthly.some((q) => q.id === 'monthly_kr'), '개인 KR 없으면 월 매출 퀘스트 생략');
assert.ok(bAdmin.monthly.length === 3, '나머지 월간 퀘스트 3개');
assert.equal(bAdmin.weekly[0].id, 'weekly_bigday', '개인 목표 없으면 주간 페이스 생략');
assert.ok(!JSON.stringify(bAdmin).includes('이도건'), '타인 이름·금액 미노출');

// 7-6) 개발액 이상치 규칙
assert.equal(V.normalizeDev(150), 0);
assert.equal(V.normalizeDev(-5), 0);
assert.equal(V.normalizeDev(25.5), 25.5);

// 7-7) 주 경계: 2027-01-01(금) 주간은 1월 1일만 집계 (12월 실적 제외)
const decReport = { author_id: UID, report_date: '2026-12-31', sales: 5, development_amount: 50 };
const bJan1 = V.buildQuestBoard({ uid: UID, name: '이도건', today: '2027-01-01', reports: [decReport], objectives, branchSummary: emptySummary, settings, missions: [] });
assert.equal(bJan1.weekly[0].valueMain, '0', '12월 실적은 1월 주간 페이스에 넣지 않는다');
assert.equal(bJan1.daily[0].status, 'now', '12월 31일 일지는 오늘 일지가 아니다');

console.log('v45 OKR board + quest track tests passed');
