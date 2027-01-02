// v77 — ① 참여형 일간 미션 (평일 월~금 3초 재미 미션 5종: 다짐·퀴즈·스탬프·노하우·MVP)
//          + 고정 1(업무일지) · 실적 1(맞춤 챌린지) · 참여 1 · 올클리어 = v69 예산 275P · 💎35 불변
//          ② 소식 피드(get_branch_public_feed)에 수·목·금 참여 글(동료 인정·한 줄 노하우·이번 주 한마디) 노출
//          ③ 첫 시작 튜토리얼 날짜 마감 제거 — 계정당 1회 상시 오픈 (신입이 언제 합류해도 8단계 400P·💎110)
//  · DB 202701020016: daily_participation_logs · daily_quiz_bank(16문제) · submit_daily_participation RPC
//  · sw team-okr-v78 · 점검 모드 ON 유지 · 불변 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v77-test-'));
const outV46 = join(outDir, 'v46.mjs');
const outFeed = join(outDir, 'homeFeed.mjs');
await build({ entryPoints: ['src/lib/v46.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outV46 });
await build({ entryPoints: ['src/lib/homeFeed.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFeed });
const V = await import(pathToFileURL(outV46).href);
const F = await import(pathToFileURL(outFeed).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020016_v77_participation_missions.sql');
const track = read('src/components/DailyMissionTrack.jsx');
const sheet = read('src/components/MissionSheet.jsx');
const part = read('src/components/ParticipationCard.jsx');
const homeFeed = read('src/components/HomeFeed.jsx');
const feedLib = read('src/lib/homeFeed.ts');
const v46src = read('src/lib/v46.ts');
const css = read('src/style-v77.css');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js team-okr-v78');
assert.ok(!sw.includes('team-okr-v77'), 'sw.js v77 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v77.mjs'), 'package.json test 에 v77 포함');
assert.equal(readdirSync('supabase/migrations').length, 45, '마이그레이션 45개 (v77 1개 추가)');
assert.ok(main.includes("import './style-v77.css';"), 'main.jsx: style-v77.css import');
assert.ok(existsSync('src/components/ParticipationCard.jsx') && existsSync('src/style-v77.css') && existsSync('scripts/test-v77.mjs'), 'v77 신규 파일 존재');

// ---------- 1) 마이그레이션 — 새 테이블 2개 · 16문제 · RPC · 피드 확장 · 불변 ----------
for (const needle of [
  'create table if not exists public.daily_participation_logs',
  'unique (user_id, mission_date, mission_kind)',
  'mission_kind text not null check (mission_kind in (\'pledge\',\'quiz\',\'stamp\',\'knowhow\',\'mvp\'))',
  'revoke all on public.daily_participation_logs from public, anon, authenticated;',
  'grant select on public.daily_participation_logs to authenticated;',
  'create policy daily_participation_logs_read on public.daily_participation_logs',
  'create table if not exists public.daily_quiz_bank',
  'revoke all on public.daily_quiz_bank from public, anon, authenticated;',
  "check (metric in ('report_exists','field_hours','contacts','sales','development_amount','all_clear','participation'))",
  'create or replace function private.v77_participation_kind(p_date date)',
  "when 1 then 'pledge'",
  "when 2 then 'quiz'",
  "when 3 then 'stamp'",
  "when 4 then 'knowhow'",
  "when 5 then 'mvp'",
  "title', '아침 한 줄 다짐'",
  "title', '현장 3초 퀴즈'",
  "title', '동료 인정 스탬프'",
  "title', '한 줄 노하우'",
  "title', '이번 주 MVP 한마디'",
  "jsonb_build_array('오늘은 탈제로 스타트', '컨택 먼저 힘차게', '차분하게 진심 전하기')",
  'create or replace function private.v77_quiz_for(p_uid uuid, p_date date)',
  'create or replace function private.v77_participation_config(p_uid uuid, p_date date, p_kind text, p_done boolean, p_payload jsonb)',
  'create or replace function private.v77_submit_participation(p_uid uuid, p_date date, p_kind text, p_payload jsonb, p_grant boolean default true)',
  'create or replace function public.submit_daily_participation(p_kind text, p_payload jsonb default \'{}\'::jsonb)',
  'v_uid uuid := auth.uid();',
  'return private.v77_submit_participation(v_uid, v_today, btrim(coalesce(p_kind, \'\')), coalesce(p_payload, \'{}\'::jsonb), true);',
  'revoke all on function public.submit_daily_participation(text, jsonb) from public, anon;',
  'grant execute on function public.submit_daily_participation(text, jsonb) to authenticated;',
  "when 'stamp' then 'peer_stamp' when 'knowhow' then 'knowhow' else 'weekly_mvp' end",
  'where l.mission_kind in (\'stamp\', \'knowhow\', \'mvp\')',
  "raise exception '주말에는 참여 미션이 없어요. 편하게 쉬세요.'",
  "raise exception '한 줄을 8자 이상 적어 주세요.'",
  "raise exception '한 줄은 120자까지 적을 수 있어요.'",
  "raise exception '함께 일하는 동료를 한 명 골라 주세요.'",
  "raise exception '오늘의 참여 미션은 %예요.'",
  'revoke all on function private.v77_submit_participation(uuid, date, text, jsonb, boolean) from public, anon, authenticated;',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 80));

// 퀴즈 16문제 시드
const quizRows = [...mig.matchAll(/\('q\d{2}',\s*\n\s*'/g)];
assert.equal(quizRows.length, 16, '퀴즈 뱅크 16문제 시드');
for (const qid of ['q01','q04','q05','q07','q08','q09','q10','q11','q12','q13','q14','q15','q16']) {
  assert.ok(mig.includes("('" + qid + "',"), '퀴즈 ' + qid);
}
// v77 평일 배점 50/100/75/50 + 💎5/10/10/10 (compute 함수 안)
const computeBlock = mig.slice(mig.indexOf('create or replace function private.compute_daily_missions'), mig.indexOf('private.v46_daily_board'));
for (const pair of [
  'reward_points := 50;\n  reward_diamonds := 5;',
  'slot := 2;\n  reward_points := 100;\n  reward_diamonds := 10;',
  'reward_points := 75;\n  reward_diamonds := 10;',
  'reward_points := 50;\n  reward_diamonds := 10;',
]) assert.ok(computeBlock.includes(pair), 'compute 배점: ' + pair.replace(/\n/g, ' | '));
assert.ok(computeBlock.includes("v_dow in (2, 4)"), '화·목 = 기본기(필드/컨택) 실적 챌린지');
assert.ok(computeBlock.includes("metric := 'participation';"), '슬롯 3 = 참여 미션');
assert.ok(!/reward_points := 150;\s*\n\s*reward_diamonds := 0/.test(computeBlock), '옛 평일 150P 슬롯 제거');
// 주말 보너스 3종(v53/v67) 그대로 유지
assert.ok(computeBlock.includes("title := '주말 출석'") && computeBlock.includes('reward_points := 150;') && computeBlock.includes("title := '주말 올클리어 보너스'"), '주말 보너스 유지');

const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!/update\s+public\./.test(migCode), '기존 행 UPDATE 0건');
for (const t of ['point_ledger', 'daily_performance_reports', 'shop_orders', 'title_earn_history', 'baseline_unlocked_titles', 'point_balances', 'tutorial_mission_progress', 'daily_mission_assignments']) {
  if (t === 'daily_mission_assignments') {
    // v77: metric CHECK 에 participation 만 추가 (행 쓰기 0)
    assert.ok(!migCode.includes('insert into public.' + t) && !migCode.includes('update public.' + t) && !migCode.includes('delete from public.' + t), '불변 테이블 무변경: ' + t);
    continue;
  }
  assert.ok(!migCode.includes('alter table public.' + t) && !migCode.includes('insert into public.' + t) && !migCode.includes('update public.' + t) && !migCode.includes('delete from public.' + t), '불변 테이블 무변경: ' + t);
}
// reward_inbox 는 v53/v67 과 동일한 일간 미션 자동 적립 블록(v46_daily_board) 1곳에서만 insert (on conflict do nothing · 1일 1회 멱등)
assert.ok(!migCode.includes('alter table public.reward_inbox') && !migCode.includes('update public.reward_inbox') && !migCode.includes('delete from public.reward_inbox'), 'reward_inbox DDL/UPDATE/DELETE 0');
assert.equal((migCode.match(/insert into public\.reward_inbox/g) || []).length, 1, 'reward_inbox insert 는 v46_daily_board 자동 적립 1곳');
assert.ok(mig.includes('on conflict (user_id, event_key) do nothing'), '보상함 적립 = 1일 1회 멱등');
// 금지어 0건 (마이그레이션 본문 · 새 프론트 파일)
const BANNED = [['대','구'].join(''), ['지','사'].join(''), ['배','율'].join(''), ['가','중'].join(''), ['인','게','임'].join(''), ['회사','비용'].join(' '), ['원','가'].join(''), ['판','매'].join(''), ['팔았','어요'].join(''), ['빅','데이'].join(' ')];
for (const w of BANNED) {
  assert.ok(!mig.includes(w), 'migration 금지어 0: ' + w);
  for (const [nm, src] of [['ParticipationCard', part], ['style-v77', css], ['v46', v46src], ['DailyMissionTrack', track], ['HomeFeed', homeFeed], ['homeFeed.ts', feedLib]]) {
    assert.ok(!src.includes(w), `${nm} 금지어 0: ${w}`);
  }
}

// ---------- 2) v46.ts — 튜토리얼 상시 오픈 + 참여 보드 정규화/뷰 ----------
assert.equal(V.V46_TUTORIAL_ALWAYS_NOTE, '첫 시작 1회 · 상시 진행');
for (const d of ['2027-01-01', '2027-01-03', '2027-01-04', '2027-06-15', '2028-03-01']) {
  assert.equal(V.isV46TutorialOpen(d), true, '튜토리얼 상시 오픈: ' + d);
  assert.equal(V.isV46TutorialWindow(d), true, '튜토리얼 날짜 제한 없음: ' + d);
}
assert.ok(!v46src.includes("V46_TUTORIAL_END = '2027-01-03'"), 'v46: 1/3 만료 상수 제거');
assert.ok(track.includes('isV46DailyActive') && !track.includes('isV46TutorialWindow'), 'DailyMissionTrack: 날짜 만료 대신 일간 시작일 기준');
assert.ok(track.includes('V46_TUTORIAL_ALWAYS_NOTE') && track.includes("' / 8 진행중 · 총 '"), '튜토리얼 카드: 첫 시작 1회 · 상시 진행 문구 + 진행률');

const v77Board = {
  ok: true, active: true, preview: true, date: '2027-01-05', today: '2027-01-02', name: '박동혁',
  granted: 0, all_clear_done: false, rest_day: false, weekend_optin: false, weekend_bonus: false,
  participation: {
    kind: 'quiz', title: '현장 3초 퀴즈', subtitle: '현장에서 바로 쓰는 상식 한 문제', reason: '현장 3초 퀴즈 한 문제를 맞히면 돼요',
    weekday: '화', done: false, payload: {}, reward_points: 75, reward_diamonds: 10,
    min_len: 8, max_len: 120, message_max_len: 60,
    quiz: { id: 'q14', question: '월드비전이 돕는 가족돌봄청소년은 어떤 청소년일까요?', options: ['a', 'b', 'c', 'd'] },
  },
  assignments: [
    { slot: 1, mission_key: 'daily_m:u:2027-01-05:1', title: '오늘 업무일지 등록', metric: 'report_exists', target_value: 1, baseline_value: null, reward_points: 50, reward_diamonds: 5, reason: 'r', meta: { icon: 'check', role: 'habit' }, progress_value: 0, achieved: false, pct: 0, event_key: 'e1', inbox_status: null },
    { slot: 2, mission_key: 'daily_m:u:2027-01-05:2', title: '필드 시간 +5%', metric: 'field_hours', target_value: 0.5, baseline_value: 0.2, reward_points: 100, reward_diamonds: 10, reason: 'r', meta: { icon: 'bolt', role: 'challenge' }, progress_value: 0, achieved: false, pct: 0, event_key: 'e2', inbox_status: null },
    { slot: 3, mission_key: 'daily_m:u:2027-01-05:3', title: '현장 3초 퀴즈', metric: 'participation', target_value: 1, baseline_value: null, reward_points: 75, reward_diamonds: 10, reason: 'r', meta: { icon: 'sparkle', role: 'participation', kind: 'quiz' }, progress_value: 0, achieved: false, pct: 0, event_key: 'e3', inbox_status: null },
    { slot: 4, mission_key: 'daily_m:u:2027-01-05:4', title: '일간 미션 올클리어 보너스', metric: 'all_clear', target_value: 3, baseline_value: null, reward_points: 50, reward_diamonds: 10, reason: 'r', meta: { icon: 'sparkle', role: 'bonus' }, progress_value: 0, achieved: false, pct: 0, event_key: 'e4', inbox_status: null },
  ],
};
{
  const b = V.normalizeDailyBoard(v77Board);
  assert.equal(b.participation.kind, 'quiz');
  assert.equal(b.participation.quiz.id, 'q14');
  assert.equal(b.participation.quiz.correct_index, undefined, '정답은 내려오지 않는다');
  assert.deepEqual(b.participation.quiz.options, ['a', 'b', 'c', 'd']);
  const v = V.buildDailyView(b);
  assert.equal(v.quests.length, 3, '고정 1 + 실적 1 + 참여 1 = 3종');
  assert.equal(v.total, 3);
  assert.equal(v.totalPoints, 275, 'v77 합계 275P (v69 불변)');
  assert.equal(v.totalDiamonds, 35, 'v77 합계 💎35 (v69 불변)');
  assert.equal(v.quests[2].special, 'participation', '슬롯 3 = 참여 카드');
  assert.equal(v.quests[2].bar, false);
  assert.equal(v.quests[0].special, '');
  assert.equal(v.quests[1].special, '');
  assert.equal(v.participation.title, '현장 3초 퀴즈');
  assert.equal(v.bonus.slot, 4);
  assert.equal(v.bonus.valueMain, '0 / 3개');
}
// 참여 완료 보드: doneCount 3 → 올클리어
{
  const done = JSON.parse(JSON.stringify(v77Board));
  done.preview = false; done.all_clear_done = true; done.granted = 1;
  done.participation.done = true; done.participation.payload = { quiz_id: 'q14', choice: 1, correct: true };
  done.assignments.forEach((a) => { a.achieved = true; a.pct = 100; a.inbox_status = 'pending'; });
  const v = V.buildDailyView(V.normalizeDailyBoard(done));
  assert.equal(v.doneCount, 3);
  assert.equal(v.allClearDone, true);
  assert.equal(v.participation.done, true);
  assert.equal(v.quests[2].status, 'done');
}

// ---------- 3) 참여형 미션 UI — 5종 렌더링 · 서버 RPC 배선 ----------
for (const needle of [
  "kind === 'pledge'", 'data-v77-pledge-choice', "kind === 'quiz'", 'data-v77-quiz-choice', 'data-v77-quiz-feedback',
  "kind === 'stamp'", 'data-v77-target', 'data-v77-emoji', 'data-v77-stamp-message',
  "kind === 'knowhow'", "kind === 'mvp'", 'data-v77-mvp-target', 'data-v77-text', 'data-v77-submit',
  '오늘의 3초 재미 미션', '미리보기예요 · 실제 참여는 그날 열려요', '오늘 남긴 글은', '소식',
]) assert.ok(part.includes(needle), 'ParticipationCard: ' + needle);
assert.ok(part.includes("if (res.correct === false)") && part.includes('feedback.explanation'), '퀴즈 오답 → 해설 표시 후 재시도');
assert.ok(part.includes('disabled={working}') && part.includes('const locked = preview || busy || done;'), '미리보기·완료 시 비활성(쓰기 0)');
assert.ok(part.includes("t.length < minLen") && part.includes('maxLength={maxLen}'), '노하우/MVP 8~120자 검증');
assert.ok(track.includes("import ParticipationCard from './ParticipationCard';"), 'DailyMissionTrack: ParticipationCard import');
assert.ok(track.includes("q.special === 'participation'"), '슬롯 3 → ParticipationCard');
assert.ok(track.includes('onSubmitParticipation={onSubmitParticipation}'), 'DailyTrack 으로 onSubmitParticipation 전달');
assert.ok(sheet.includes('onSubmitParticipation={v46.onSubmitParticipation}'), 'MissionSheet → DailyMissionTrack');
assert.ok(main.includes("db.rpc('submit_daily_participation',{p_kind:String(kind||''),p_payload:payload||{}})"), 'main: submit_daily_participation RPC');
assert.ok(main.includes('onSubmitParticipation:submitV77Participation'), 'main: v46Prop 에 onSubmitParticipation');
assert.ok(main.includes('const newsFeed=mergeHomeFeeds(') && main.includes("<NewsSheet feed={newsFeed}"), '소식 시트 = 참여 글 20건까지 노출');
assert.ok(track.includes('1/4(월) 맞춤 미션 미리보기') && track.includes('보상 없음'), '1/4 이전 미리보기 유지');

// ---------- 4) 소식 피드 — 수·목·금 참여 글이 따뜻한 카드로 ----------
{
  const rows = [
    { kind: 'peer_stamp', user_id: 'u1', full_name: '박동혁', avatar_id: 'fox', event_date: '2027-01-06', title_name: null, message: '정건영님께 🙌 응원을 보냈어요 — 오늘 같이 고생했어요' },
    { kind: 'knowhow', user_id: 'u2', full_name: '김수현', avatar_id: 'wolf', event_date: '2027-01-07', title_name: null, message: '가까운 건 인정하고 반복 통원과 비급여로 이어가요' },
    { kind: 'weekly_mvp', user_id: 'u3', full_name: '이도건', avatar_id: 'bear', event_date: '2027-01-08', title_name: null, message: '인정 한 문장 뒤에 핵심으로 넘어가는 순서가 잘 먹혔어요 — 정건영님께 응원을 보내요' },
    { kind: 'title_unlocked', user_id: 'u4', full_name: '박민석', avatar_id: 'tiger', event_date: '2027-01-08', title_name: '첫 날', message: "'첫 날' 칭호를 받았어요" },
  ];
  const items = F.publicFeedToHomeItems(rows, {}, new Date('2027-01-08T12:00:00+09:00'));
  assert.equal(items.length, 4);
  const stamp = items.find((x) => x.userId === 'u1');
  const know = items.find((x) => x.userId === 'u2');
  const mvp = items.find((x) => x.userId === 'u3');
  assert.equal(stamp.kind, 'stamp'); assert.equal(stamp.tag, '동료 인정'); assert.equal(stamp.emoji, '👏');
  assert.ok(stamp.text.includes('정건영님께 🙌 응원을 보냈어요'));
  assert.equal(know.kind, 'knowhow'); assert.equal(know.tag, '한 줄 노하우'); assert.equal(know.emoji, '💡');
  assert.equal(mvp.kind, 'mvp'); assert.equal(mvp.tag, '이번 주 한마디'); assert.equal(mvp.emoji, '🌟');
  const merged = F.mergeHomeFeeds([], items, { viewerId: 'u9', isAdmin: false, limit: 20 });
  assert.equal(merged.length, 4);
  assert.ok(merged.findIndex((x) => x.kind === 'title') === 3 || merged.findIndex((x) => x.kind === 'title') > merged.findIndex((x) => x.kind === 'mvp'), '참여 글이 칭호보다 위');
  assert.ok(F.mergeHomeFeeds([], items, { limit: 20 }).every((x) => !/\d+P|💎/.test(x.text) || x.kind === 'title'), '참여 글 금액 노출 0');
}
assert.ok(homeFeed.includes('WARM_KINDS') && homeFeed.includes('home-feed-quote') && homeFeed.includes('home-feed-tag'), 'HomeFeed: 따뜻한 참여 카드');
assert.ok(css.includes('.home-feed-row.is-warm') && css.includes('.kind-knowhow') && css.includes('.kind-mvp') && css.includes('.kind-stamp'), 'style-v77: 참여 카드 스타일');
assert.ok(css.includes('.v77p-pledge-btn') && css.includes('.v77p-quiz-opt') && css.includes('.v77p-chip') && css.includes('.v77p-emoji') && css.includes('.v77p-textarea') && css.includes('.v77p-submit'), 'style-v77: 5종 컨트롤');
assert.ok(css.includes('@media(max-width:359px)'), 'style-v77: 320px 대응');
assert.ok(!css.includes('min-height:44px!important') || css.includes('.v77p button{min-height:0!important'), '전역 44px 버튼 규칙 무력화');

console.log('✓ v77 tests passed: 참여형 일간 미션 5종(다짐·퀴즈·스탬프·노하우·MVP) · 275P·💎35 불변 · 소식 피드 참여 글 · 튜토리얼 상시 오픈 · sw team-okr-v78');
