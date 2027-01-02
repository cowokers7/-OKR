// v42 통합 패치(일반 팀원 E2E 7건) 정적 회귀 테스트
// Run: node scripts/test-v42.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const book = read('src/components/TitleBookPanel.jsx');
const detail = read('src/components/TitleDetailModal.jsx');
const daily = read('src/lib/dailyReport.ts');
const inbox = read('src/lib/rewardInbox.ts');
const css = read('src/style-v3.css');

// 0) 절대 불변: 점검 모드 ON 유지 · 관리자 1억 P/원장/보상함은 마이그레이션에서 미변경
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(read('public/sw.js').includes("CACHE_NAME = 'team-okr-v67'"), 'sw.js team-okr-v67');

// 1) 보상함 초기 sync 레이스 (#1)
assert.ok(main.includes('createRewardSyncRunner'), '보상함 sync 직렬 실행기 사용');
assert.ok(main.includes('rewardCandidatesRef.current={key:rewardCandidatesKey'), '최신 후보를 ref 로 유지');
assert.ok(!main.includes('rewardSyncRef.current.busy||rewardSyncRef.current.key===key'), 'busy 일 때 그냥 return 하지 않는다');
assert.ok(inbox.includes('export function createRewardSyncRunner'), '실행기 export');
assert.ok(inbox.includes('state.pending = true'), 'busy 중 요청을 pending 으로 기억');

// 2) baseline 2026-12-31 기준선 재적용 마이그레이션 (#57)
const mig2 = 'supabase/migrations/202701010002_v42_baseline_20261231.sql';
assert.ok(existsSync(mig2), 'baseline 마이그레이션 존재');
const m2 = read(mig2);
assert.ok(m2.includes("date '2026-12-31'"), '2026-12-31 기준');
assert.ok(m2.includes('private.branch_day_rows(a.uid, null, (select d from cut))'), '데이터를 2026-12-31 로 잘라 계산');
assert.ok(m2.includes("b.captured_at <= date '2026-12-31'"), '2026 기준선 행만 정리(2027 달성분 보호)');
assert.ok(/insert into public\.baseline_unlocked_titles/.test(m2), '누락 기준선 추가');
assert.ok(!/insert into public\.(point_ledger|reward_inbox|point_balances)/i.test(m2), '원장·보상함·잔액 미변경');

// 3) OKR 담당자 '미지정' 해결 (#03) + 도감 팀원 선택
assert.ok(main.includes("const directoryMembers=useMemo("), '공개 로스터 합친 팀원 디렉터리');
assert.ok(main.includes("const directoryApprovedMembers=useMemo("), '승인 팀원 디렉터리');
assert.ok(main.includes('directoryMembers.find(m=>m.id==='), '담당자 이름 조회에 디렉터리 사용');
// v45 목표 탭 전면 개편(지점 전광판)으로 목표 상세 필터 드롭다운은 제거됨 → 담당자 선택 옵션으로 디렉터리 사용을 검증
assert.ok(main.includes('directoryApprovedMembers.filter(m=>!profile.team_id||m.team_id===profile.team_id||admin).map(m=><option key={m.id} value={m.id}>'), '담당자 선택 옵션에 승인 팀원 디렉터리 사용');
// v62 ⑧: 칭호 도감 팀원 필터 삭제 — 항상 내 칭호 도감만 (승인 팀원 디렉터리는 담당자·로스터에서 계속 사용)
assert.ok(!main.includes('<TitleBookPanel members={directoryApprovedMembers}') && main.includes('<TitleBookPanel memberName='), 'v62: 도감 팀원 필터 삭제 = 내 칭호 도감만');
assert.ok(main.includes('branchTeamIds.has(o.team_id)'), '같은 지점(루트 팀) 목표를 클라이언트 스코프에 포함');

// 4) 보이스 목표 공개 — SELECT 전용 정책만 추가
const mig3 = 'supabase/migrations/202701010003_v42_branch_okr_visibility.sql';
assert.ok(existsSync(mig3), '지점 OKR 가시성 마이그레이션 존재');
const m3 = read(mig3);
for (const pol of ['objectives_read_branch', 'kr_read_branch', 'initiatives_read_branch']) assert.ok(m3.includes('create policy ' + pol), pol);
assert.equal((m3.match(/\ncreate policy /g) || []).length, 3, 'SELECT 정책 3개만 추가');
assert.equal((m3.match(/\n\s+for select to authenticated/g) || []).length, 3, '모두 SELECT 전용');
const policySection = m3.slice(m3.indexOf('-- 4) SELECT'));
const writePolicyRe = /for\s+(insert|update|delete|all)/i;
const createPolicyRe = /create policy[\s\S]*?for\s+(insert|update|delete|all)/i;
assert.equal(writePolicyRe.test(policySection), false, '쓰기 정책 없음');
assert.equal(createPolicyRe.test(m3), false, '쓰기 정책 없음');
assert.ok(m3.includes('private.same_branch_team'), '같은 지점 판정 헬퍼');
assert.ok(m3.includes('public.can_view_branch_objective'), '지점 목표 판정 헬퍼');

// 5) 도감 보상 받기 → 보상함 ▸ 일원화
assert.ok(detail.includes('보상함 ▸'), '도감/상세 보상 버튼 라벨');
assert.ok(detail.includes('onOpenRewardInbox && onOpenRewardInbox()'), '버튼이 보상함을 연다');
assert.ok(detail.includes('onOpenRewardInbox'), '상세 팝업 prop');
assert.ok(book.includes('onOpenRewardInbox={onOpenRewardInbox}'), '도감 → 카드/상세 전달');
assert.ok(charTab.includes('onOpenRewardInbox={onOpenRewardInbox}'), '로비 대표칭호 상세 전달');
assert.ok(main.includes('onOpenRewardInbox={openRewardInboxFromBook}'), '도감에서 보상함 열기');
assert.ok(main.includes('onOpenRewardInbox={()=>setRewardInboxOpen(true)}'), '홈 다음 칭호 상세에서 보상함 열기');
{
  const i = main.indexOf('async function claimTitleFromBook');
  const j = main.indexOf('if(showOpener)return', i);
  const fn = main.slice(i, j);
  assert.ok(!fn.includes("rpc('claim_title_point'"), 'claimTitleFromBook 에서 직접 청구 RPC 제거');
  assert.ok(fn.includes('previewMode&&previewTitleIds.includes(t.id)'), '미리보기만 메모리 처리');
}

// 6) 로비 게이지 월 표기
assert.ok(charTab.includes('const gaugeMonth ='), '기준 월 라벨 계산');
assert.ok(charTab.includes('monthlyGaugeLabel'), '월간 게이지 월 표기');
assert.ok(charTab.includes('weeklyGaugeLabel'), '주간 게이지 월 표기');
assert.ok(charTab.includes('{monthlyGaugeLabel}'), '월간 라벨 렌더');
assert.ok(css.includes('.char-gauge-head .char-gauge-label'), '게이지 라벨 CSS');
assert.ok(css.includes('@media(max-width:359px)'), '320px 대응 CSS');

// 7) 업무일지 대괄호 줄 날짜 제거
assert.ok(daily.includes('const cleanWho ='), '대괄호 분기 날짜·요일 제거');
assert.ok(daily.includes('let who = identity ? cleanWho(identity[1]) : \'\';'), '이름 추출에 cleanWho 적용');

console.log('v42 static regression tests passed');
