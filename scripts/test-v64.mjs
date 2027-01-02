// v64 — 오픈 전 마감 패치 회귀 테스트
//  R-1 월간 미션 카드 줄바꿈 · R-2~R-5 RLS 축소(지점 전광판 RPC·리더보드 마스킹) · G-1 publicMode 배너 삭제
//  + Y-1~Y-21 주요 UI/UX 수정 · sw team-okr-v71 · 점검 모드 유지
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const main = read('src/main.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const mission = read('src/components/MissionSheet.jsx');
const goal = read('src/components/GoalBoard.jsx');
const titleBook = read('src/components/TitleBookPanel.jsx');
const monthly = read('src/components/MonthlyGoalModal.jsx');
const adminPts = read('src/components/AdminPointsPanel.jsx');
const store = read('src/components/DiamondStorePanel.jsx');
const css45 = read('src/style-v45.css');
const css3 = read('src/style-v3.css');
const css64 = read('src/style-v64.css');
const sw = read('public/sw.js');
const titles = read('src/lib/titles.ts');
const feed = read('src/lib/homeFeed.ts');
const v45 = read('src/lib/v45.ts');
const skins = read('src/lib/skins.ts');
const mig = fs.existsSync('supabase/migrations/202701020003_v64_prelaunch_security.sql')
  ? read('supabase/migrations/202701020003_v64_prelaunch_security.sql') : '';
const dist = fs.existsSync('dist/assets') ? fs.readdirSync('dist/assets').map(f => read('dist/assets/' + f)).join('\n') : '';

// 0) 불변 조건
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v71'"), 'sw.js team-okr-v71');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), 'v64: 점검 모드 ON 유지');

// 1) G-1: publicMode 하단 배너 완전 삭제
assert.ok(!charTab.includes('char-public-mode') && !charTab.includes('캐릭터와 칭호만 보여요') && !charTab.includes('금액은 서로 보지 않아요'), 'CharacterTab: publicMode 배너 삭제');
assert.ok(!css3.includes('.char-public-mode'), 'style-v3: .char-public-mode 삭제');
for (const bad of ['캐릭터와 칭호만 보여요', '금액은 서로 보지 않아요']) {
  assert.ok(!main.includes(bad) && !dist.includes(bad), '번들에 배너 문구 0건: ' + bad);
}

// 2) R-1: 월간 미션 카드 힌트 줄바꿈
assert.ok(mission.includes("hintCls = 'v45q-hint'") && mission.includes('is-long'), 'MissionSheet: 긴 힌트 is-long 클래스');
assert.ok(css45.includes('.v45q-sub{display:flex;align-items:center;flex-wrap:wrap;') && css45.includes('.v45q-hint.is-long{flex:1 1 100%'), 'style-v45: .v45q-hint.is-long 줄바꿈');
assert.ok(v45.includes("zeroDays === 0 ? '0건인 날 없음'") && v45.includes("'다음 날 한 건이면 다시 이어가요'"), 'v45: 월간 제로 퀘스트 문구 정리(Y-16)');
assert.ok(v45.includes("statusLabel: branchDone ? '달성' : '준비 중'") && v45.includes("'보상 준비 중'"), 'v45: 지점 돌파 카드 준비 중 표기(Y-21)');

// 3) R-2/R-3/R-7: 클라이언트 데이터 최소화
assert.ok(main.includes('async function fetchAllPerformanceReports(prof)'), 'v64: 업무일지 조회 역할 분기');
assert.ok(main.includes(".eq('author_id',uid)") && main.includes('fetchAllPerformanceReports(profRow)'), 'R-2/R-7: 일반 팀원 author_id 필터 + count:exact 제거');
assert.ok(main.includes("async function fetchObjectives(prof)") && main.includes("db.rpc('get_branch_goal_board')"), 'R-3: 지점 전광판 최소 필드 RPC 사용');
assert.ok(main.includes('const SWR_CACHE_VER=2;') && main.includes('purgeOldSwrCache();'), 'v64: 구버전 SWR 캐시(타인 금액 포함) 삭제');

// 4) R-4: 리더보드 금액 마스킹 대응
assert.ok(titles.includes('boardMasked') && titles.includes('sales_rank'), 'titles.ts: 마스킹된 리더보드는 sales_rank/field_rank로 판정');
assert.ok(feed.includes('salesRank') && feed.includes('fieldRank'), 'homeFeed.ts: 서버 순위 우선 사용');

// 5) DB 마이그레이션 내용
for (const needle of [
  "create or replace function private.manageable_team_ids()",
  "drop policy if exists daily_performance_select_team on public.daily_performance_reports;",
  "(team_id in (select unnest(private.manageable_team_ids())))",
  "drop policy if exists objectives_read_branch on public.objectives;",
  "drop policy if exists kr_read_branch on public.key_results;",
  "drop policy if exists initiatives_read_branch on public.initiatives;",
  "using (private.can_manage_team(team_id))",
  "drop function if exists public.get_title_monthly_leaderboard();",
  "sales_rank integer,",
  "create or replace function public.get_branch_goal_board()",
  "'description', '',",
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
assert.ok(!mig.split('\n').filter(l=>!l.trim().startsWith('--')).join('\n').includes('private.can_view_team(team_id)'), 'migration: can_view_team 상속 정책 제거');

// 6) Y-1 ~ Y-21
assert.ok(charTab.includes('월 목표 미설정') && !charTab.includes("{mp.target ?? '-'}만원"), 'Y-1: 목표 미설정 표기');
assert.ok(monthly.includes('목표 미설정'), 'Y-1: 월간 목표 모달');
assert.ok(charTab.includes('첫 기록을 기다려요') && !charTab.includes('이번 주 첫 기록을 기다려요'), 'Y-2: 360 로비 빈 문구 축약');
assert.ok(css64.includes('max-width:150px'), 'Y-3: 320 대표 칭호 알약 폭');
assert.ok(css45.includes('-webkit-line-clamp:2') && goal.includes('pending = false'), 'Y-4/Y-7: O2 제목 2줄 + pending 처리');
assert.ok(css64.includes('-webkit-line-clamp:2'), 'Y-5: 320 로스터 부제 2줄');
assert.ok(titleBook.includes('data-near-empty') && !titleBook.includes('Top {visible.length}'), 'Y-6: 도감 달성임박 빈 상태 정리');
assert.ok(!read('src/style.css').includes('해당 조건의 칭호가 아직 없어요'), 'Y-6: 유령문구 CSS 제거');
assert.ok(goal.includes("calc.o2s.pending ? '집계 전'") && goal.includes("calc.o2s.pending ? '—'") && !goal.includes("calc.o2s.pending ? '0' :"), 'Y-7: O2 pending');
assert.ok(goal.includes('O1 월 목표 달성률 순'), 'Y-8: 칩 문구');
assert.ok(main.includes("rejected?'지금은 함께하기 어려워요':'곧 함께할 수 있어요'"), 'Y-9: 거절 계정 화면');
assert.ok(main.includes('required autoComplete="email"') && main.includes("if(!em){N('이메일을 입력해 주세요.')"), 'Y-10: 로그인 필수 입력');
assert.ok(main.includes('v64-retry-bar') && main.includes('>다시 시도<'), 'Y-11: 로드 실패 유지 배너 + 재시도');
assert.ok(main.includes('dailySavingRef.current=true;DailySaving(true);') && main.includes('dailySaving?"등록 중…"'), 'Y-12: 일지 저장 중 비활성');
assert.ok(skins.includes('skinLookNote(name)') && !skins.includes("sp.name + ' 전용 트렌디 3D 스킨'"), 'Y-13: 스킨 설명 개별화');
assert.ok(adminPts.includes('Object.keys(titleRewards || {}).length') && !adminPts.includes('현재 73종'), 'Y-14: 칭호 배점 종수 동적');
assert.ok(main.includes('const openTitleBook=(memberId)=>') && main.includes('titleBookMember?.full_name||profile?.full_name'), 'Y-15: publicMode 도감 = 보고 있는 팀원');
assert.ok(store.includes('관리자 전체 미리보기') && !store.includes('테스트용 전체 해금'), 'Y-17: 테스트 문구 정리');
assert.ok(!adminPts.includes('supabase/migrations/'), 'Y-18: .sql 안내 제거');
assert.ok(charTab.includes('첫 일지를 남기면 내 실적이 여기 쌓여요.'), 'Y-19: 스탯 문구');
assert.ok(mig.includes("''' 칭호를 받았어요')"), 'Y-20: 공개 피드 칭호 문구 통일');
assert.ok(charTab.includes('char-stat-empty-note'), 'G-4: 스탯 빈 상태 안내');
assert.ok(store.includes('CHAMPIONS · STYLE SHOP'), 'G-5: 스토어 키커');
assert.ok(adminPts.includes('· 발생 {memberName(r.created_by)}'), 'G-6: 원장 라벨');
assert.ok(!main.includes('목표를 등록하면 여기에 보여요.'), 'G-7: 완료 목표 빈 화면 문구');
assert.ok(read('src/components/DailyMissionTrack.jsx').includes('오늘의 퀘스트가 아직 없어요.'), 'G-10: 일간 미션 0건 안내');
assert.ok(!main.includes('performance-list-scope">내가 남긴 일지만 보여요'), 'G-13: 내 일지 문구');
assert.ok(read('src/components/RewardInboxSheet.jsx').includes('+{formatPoints(pts)}P'), 'G-2: +NP 공백 통일');
assert.ok(read('src/lib/v46.ts').includes("case 'development_amount': return '만원';"), 'G-3: 개발액 단위 만원');
assert.ok(mig.includes('지금은 구할 수 없는 아이템이에요.') && mig.includes('지금은 구매할 수 없는 상품이에요.'), 'G-11: 판매 표현 정리(DB)');
assert.ok(read('src/lib/diamonds.ts').includes('지금은 구할 수 없는 아이템이에요.') && !read('src/lib/diamonds.ts').includes('지금은 판매하지 않는 아이템이에요.'), 'G-11: 판매 표현 정리(클라이언트)');
assert.ok(css64.includes('.v64-retry-bar{'), 'style-v64 로드');

console.log('✓ v64 tests passed: R-1 월간 카드 줄바꿈 · R-2~R-5 RLS 축소/전광판 RPC/리더보드 마스킹 · G-1 배너 삭제 · Y-1~Y-21 · sw team-okr-v71');
