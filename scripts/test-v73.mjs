// v73 — O2·O3 마일스톤 보상(O1 월간 50·75·100% 동일 배점) + 보상함 자동 지급 + DB 멱등 가드
//      + 로비 '보관함' 버튼 → 5탭 보관함(캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트)
//  · DB 202701020012: evaluate_goal_milestones 확장 — O2 5/10/15일 · O3 100/150/200회
//    대상 10명 reward_inbox 자동 적립 · milestone:o2:/o3: 네임스페이스 · ON CONFLICT DO NOTHING
//  · 2027-01-01 이전 소급 0 · 실 DB 판정(클라이언트 숫자 입력 없음) · O1 주간/월간 v69 배점 유지
//  · sw team-okr-v78 · 점검 모드 ON 유지 · 불변 테이블 무변경
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v73-test-'));
const outFile = join(outDir, 'v45.mjs');
await build({ entryPoints: ['src/lib/v45.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const V = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const goal = read('src/components/GoalBoard.jsx');
const v45 = read('src/lib/v45.ts');
const icons = read('src/components/V45Icons.jsx');
const sw = read('public/sw.js');
const css45 = read('src/style-v45.css');
const css62 = read('src/style-v62.css');
const css64 = read('src/style-v64.css');
const closet = read('src/components/CharacterClosetSheet.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const pkg = read('package.json');
const mig = read('supabase/migrations/202701020012_v73_o2_o3_milestone_rewards.sql');

// ---------- 0) 불변 조건 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'"), 'sw.js team-okr-v78');
assert.ok(!sw.includes('team-okr-v72'), 'sw.js v72 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(pkg.includes('node scripts/test-v73.mjs'), 'package.json test 에 v73 포함');
assert.equal(readdirSync('supabase/migrations').length, 45, '마이그레이션 41개 (v73 1개 추가)');

// ---------- 1) 마이그레이션 — O2·O3 마일스톤 지급 스펙 ----------
for (const needle of [
  'create or replace function public.evaluate_goal_milestones(p_date date default null)',
  'security definer',
  '(1, 315, 15), (2, 440, 20), (3, 625, 45)',
  "v_ek := 'milestone:o2:' || v_ym || ':' || v_thr_int::text;",
  "v_ek := 'milestone:o3:' || v_ym || ':' || v_thr_int::text;",
  "on conflict (user_id, event_key) do nothing;",
  "v_reason := 'before_start';", "v_reason := 'date_mismatch';",
  "date '2027-01-01'",
  "p.status = 'approved'", "p.system_role is distinct from 'admin'", 'p.team_id is not null',
  "btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')",
  "'branch_avg_target_days'", "'report_registration_person_days'",
  '>= 19000', 'count(distinct (r.author_id, r.report_date))',
  // O1 주간·월간 v69 배점 그대로
  '(25, 65, 5), (50, 125, 5), (75, 190, 10), (100, 375, 25)',
  '(25, 190, 10), (50, 315, 15), (75, 440, 20), (100, 625, 45), (120, 500, 50)',
  'revoke all on function public.evaluate_goal_milestones(date) from public, anon;',
  'grant execute on function public.evaluate_goal_milestones(date) to authenticated;',
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
const migCode = mig.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase();
assert.ok(!migCode.includes('delete from'), '마이그레이션 DELETE 0건');
assert.ok(!/update\s+public\./.test(migCode) && !migCode.includes('alter table') && !migCode.includes('drop '), '기존 행·테이블 UPDATE/ALTER/DROP 0건');
assert.ok(!/insert into public\.daily_performance_reports/.test(migCode), '일지 INSERT 0건');
assert.equal((migCode.match(/create or replace function/g) || []).length, 1, '함수 1개(evaluate_goal_milestones)만 교체');

// ---------- 2) JS 스펙 — O1 월간 50·75·100% 와 동일 배점 ----------
const o1part = V.MONTHLY_MILESTONE_SPEC.filter((t) => [50, 75, 100].includes(t.tier)).map((t) => ({ points: t.points, diamonds: t.diamonds }));
assert.deepEqual(o1part, [{ points: 315, diamonds: 15 }, { points: 440, diamonds: 20 }, { points: 625, diamonds: 45 }], 'O1 월간 50·75·100% 배점');
assert.deepEqual(V.O2_MILESTONE_REWARDS, o1part, 'O2 배점 = O1 월간 50·75·100%');
assert.deepEqual(V.O3_MILESTONE_REWARDS, o1part, 'O3 배점 = O1 월간 50·75·100%');
const sumPts = V.O2_MILESTONE_REWARDS.reduce((a, r) => a + r.points, 0);
const sumDia = V.O2_MILESTONE_REWARDS.reduce((a, r) => a + r.diamonds, 0);
assert.equal(sumPts, 1380); assert.equal(sumDia, 80);
assert.equal(V.O3_MILESTONE_REWARDS.reduce((a, r) => a + r.points, 0), 1380);
assert.equal(V.O3_MILESTONE_REWARDS.reduce((a, r) => a + r.diamonds, 0), 80);
assert.ok(v45.includes('O2_MILESTONE_REWARDS') && v45.includes('O3_MILESTONE_REWARDS'), 'v45.ts 보상 상수');

// ---------- 3) 이정표 노드 ↔ 보상 단계 1:1 ----------
const o2 = V.o2Milestone(0, 15);
assert.deepEqual(o2.nodes.map((n) => n.value), [5, 10, 15]);
assert.deepEqual(o2.nodes.map((n) => n.label), ['5일', '10일', '15일']);
assert.equal(o2.nodes.length, V.O2_MILESTONE_REWARDS.length);
const o3 = V.o3Milestone(0, 200);
assert.deepEqual(o3.nodes.map((n) => n.value), [100, 150, 200]);
assert.deepEqual(o3.nodes.map((n) => n.label), ['100회', '150회', '200회']);
assert.equal(o3.nodes.length, V.O3_MILESTONE_REWARDS.length);

// ---------- 4) GoalBoard 배지 — +315P / 💎+15 ----------
for (const needle of [
  'O2_MILESTONE_REWARDS, O3_MILESTONE_REWARDS',
  'rewards={O2_MILESTONE_REWARDS}', 'rewards={O3_MILESTONE_REWARDS}',
  'is-bundle', 'v45-ms-pt', 'v45-ms-gem', '<IconGem', 'data-v45-ms-reward',
  "aria-label={'+' + fmtValue(rewards[i].points) + 'P · 다이아 +' + fmtValue(rewards[i].diamonds)}",
]) assert.ok(goal.includes(needle), 'GoalBoard: ' + needle);
assert.ok(!goal.includes('coins={null}'), 'O2/O3 coins={null} 제거');
assert.ok(icons.includes('export function IconGem'), 'V45Icons: IconGem');
for (const needle of [
  '.v45-ms-card.is-bundle .v45-ms-area{height:138px}',
  '.v45-ms-card.is-bundle .v45-ms-coin{',
  '.v45-ms-gem{',
  '@media(max-width:359px){\n  .v45-ms-card.is-bundle .v45-ms-area{height:132px}',
]) assert.ok(css45.includes(needle), 'style-v45.css: ' + needle.slice(0, 50));

// ---------- 5) 보관함 5탭 (캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트) ----------
assert.ok(closet.includes('const CLOSET_TABS = [') && closet.includes("{ slot: 'character', label: '캐릭터' }") && closet.includes('...WARDROBE_TABS'), 'CLOSET_TABS 5탭');
const wBlock = closet.slice(closet.indexOf('const WARDROBE_TABS = ['), closet.indexOf('];', closet.indexOf('const WARDROBE_TABS = [')));
const closetTabsBlock = closet.slice(closet.indexOf('const CLOSET_TABS = ['), closet.indexOf('];', closet.indexOf('const CLOSET_TABS = [')));
assert.ok(closetTabsBlock.includes("{ slot: 'character', label: '캐릭터' }") && closetTabsBlock.includes('...WARDROBE_TABS'), 'CLOSET_TABS = 캐릭터 + 4탭');
let pos = -1;
for (const label of ['스킨', '배경', '날씨효과', '탭이펙트', '명패', '말풍선']) {
  const at = wBlock.indexOf("label: '" + label + "'");
  assert.ok(at > pos, '보관함 5탭 순서: ' + label);
  pos = at;
}
assert.ok(closet.includes('closet-segment-7') && closet.includes('CLOSET_TABS.map'), '상단 7탭 세그먼트 하나로 통합(v76)');
assert.ok(!closet.includes('className="closet-tabs"'), '중복 4탭 줄 제거');
assert.ok(closet.includes("tab === 'character' ?") && closet.includes('<AvatarPickerBody'), '캐릭터 탭 = 기존 10종 선택(AvatarPickerBody) 유지');
assert.ok(closet.includes('<h2>보관함</h2>') && closet.includes('aria-label="보관함"'), '시트 제목 보관함');
assert.ok(closet.includes("initialTab = 'skin'") && closet.includes("setTab(initialTab || 'skin')"), '기본 진입 탭 = 스킨(보관함 아이템)');
assert.ok(charTab.includes('lobby-rail-lbl">보관함</span>') && charTab.includes('aria-label="보관함 열기"') && !charTab.includes('lobby-rail-lbl">캐릭터</span>'), '로비 레일 버튼 라벨 보관함');
assert.ok(charTab.includes('onOpenCloset') && !charTab.includes('AvatarPickerModal'), 'CharacterTab: 보관함 버튼 → 보관함 시트');
assert.ok(main.includes("onOpenCloset={()=>{setClosetTab('skin');setClosetOpen(true);}}"), 'main: 보관함 버튼 → 스킨 탭으로 바로 열기');
assert.ok(main.includes("useState('skin')") || main.includes("useState('skin');"), 'main: closetTab 기본 skin');
assert.ok(main.includes("보관함 캐릭터 탭에서 고를 수 있어요"), '해금 안내 문구 보관함 캐릭터 탭');
for (const needle of [
  '.closet-seg-btn{flex:1 1 0;min-width:0;height:36px;padding:0 2px;',
  'white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}',
  '.closet-segment{gap:2px;padding:4px 3px;width:calc(100% - 20px);margin:8px 10px 0}',
  '.closet-seg-btn{font-size:10.5px;height:32px;padding:0 1px;letter-spacing:-.04em}',
]) assert.ok(css62.includes(needle), 'style-v62.css 5탭: ' + needle.slice(0, 50));
assert.ok(css64.includes('.lobby .char-title-badge.lobby-hpill{font-size:11px!important;padding:0 7px!important;letter-spacing:-.02em}'), 'style-v64.css: 320px 하단 도크 말줄임 0 — 칭호 알약 미세 조정');
assert.ok(css64.includes('.lobby-log-btn{padding:0 9px;font-size:13px}'), 'style-v64.css: 320px 하단 도크 + 일지 폭 확보');

console.log('✓ v73 tests passed: O2 5/10/15일 · O3 100/150/200회 = 315P·💎15 / 440P·💎20 / 625P·💎45 (풀 1,380P·💎80 = O1 월간 50·75·100%) · 보상함 자동 지급·멱등·소급 0 · 보관함 5탭(캐릭터 포함) · sw team-okr-v78');
