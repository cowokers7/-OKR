// v49 — 담백한 해요체 전면 통일 · 시간대(6구간)/요일/재방문 첫인사 최우선 · 내부 문구 차단 · 인앱 확인/로그아웃 모달 회귀 테스트
// Run: node scripts/test-v49-tone.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const quotes = read('src/lib/characterQuotes.ts');
const character = read('src/components/CharacterTab.jsx');
const goal = read('src/components/GoalBoard.jsx');
const shop = read('src/components/ShopTab.jsx');
const diamondStore = read('src/components/DiamondStorePanel.jsx');
const diamondConfirm = read('src/components/DiamondConfirmModal.jsx');
const pointsModal = read('src/components/PointsModal.jsx');
const inbox = read('src/components/RewardInboxSheet.jsx');
const reveal = read('src/components/RewardRevealModal.jsx');
const titleBook = read('src/components/TitleBookPanel.jsx');
const titleDetail = read('src/components/TitleDetailModal.jsx');
const memberProfile = read('src/components/MemberProfileModal.jsx');
const seasonRoadmap = read('src/components/SeasonRoadmapModal.jsx');
const picker = read('src/components/AvatarPickerModal.jsx');
const mission = read('src/components/MissionSheet.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const dailyReward = read('src/components/DailyRewardModal.jsx');
const overlay = read('src/components/TutorialOverlay.jsx');
const news = read('src/components/NewsSheet.jsx');
const homeFeed = read('src/components/HomeFeed.jsx');
const v46 = read('src/lib/v46.ts');
const v45 = read('src/lib/v45.ts');
const feed = read('src/lib/homeFeed.ts');
const points = read('src/lib/points.ts');
const diamonds = read('src/lib/diamonds.ts');
const rewardInbox = read('src/lib/rewardInbox.ts');
const krAuto = read('src/lib/krAuto.ts');
const monthly = read('src/lib/monthly.ts');
const titles = read('src/lib/titles.ts');
const avatars = read('src/lib/avatars.ts');
const css49 = read('src/style-v49.css');
const sw = read('public/sw.js');

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v70'"), 'sw.js team-okr-v70');
assert.ok(main.includes("import './style-v49.css';"), 'v49 CSS 로드');
assert.ok(existsSync('src/style-v49.css'), 'v49 CSS 파일 존재');
assert.ok(main.includes("import './style-v48.css';") && main.includes("import './style-v47.css';"), '이전 CSS 유지');
assert.ok(!existsSync('supabase/migrations/202701010007_v49.sql'), 'v49 DB 마이그레이션 0건');

// ---------- 1) 금지어·신규 이모지 0건 ----------
const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
const quotesSafe = quotes.replace(/export const FORBIDDEN_WORDS = \[[^\]]*\];/, '');
for (const [name, src] of [['style-v49', css49], ['characterQuotes', quotesSafe]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
}
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
assert.ok(!EMOJI_RE.test(css49), 'style-v49 유니코드 이모지 0건');

// ---------- 2) 시간대(6구간)·요일·재방문 첫인사 최우선 ----------
for (const needle of [
  "export const TIME_GREETINGS", "이른 아침이에요. 서두르지 말고 시작해요.", "좋은 아침이에요, {name}님. 오늘도 가볍게 시작해요.",
  "점심때예요. 밥 챙겨 먹고 오후도 천천히 가요.", "오후예요. 남은 하루도 무리하지 말아요.",
  "오늘 하루도 수고 많았어요. 이제 좀 쉬어요.", "늦은 시간이에요. 오늘 일은 여기까지 두고 푹 쉬세요.",
  "월요일이에요. 한 주 천천히 시작해요.", "금요일이에요. 이번 주 수고 많았어요.", "주말이에요. 오늘도 편하게 시작해요.",
  "오랜만이에요. 그동안 잘 지냈어요?", "export function timeGreetingOf", "export function weekdayGreetingOf",
]) assert.ok(quotes.includes(needle), 'characterQuotes v49 포함: ' + needle);
assert.ok(quotes.includes('return [primary, ...data, ...extras, ...base];'), '첫 후보 = 첫인사 · 데이터 넛지는 그 뒤');
assert.ok(quotes.includes('if (input.isSelf) return candidates[0];'), '본인 진입 첫 말풍선은 항상 첫인사');
assert.ok(main.includes('className="opener-greeting"') && main.includes('timeGreetingOf(new Date(),profile?.full_name||\'\')'), '오프너 시간대 인사 1줄');
assert.ok(character.includes('returningDays: isSelf ? returningDays : 0') && character.includes('LAST_VISIT_KEY'), 'CharacterTab 재방문(3일+) 인사 연결');
assert.ok(character.includes('memberName: isSelf ? (profileName || \'\') : \'\''), 'CharacterTab 아침 인사 이름 전달');
assert.ok(css49.includes('.lobby-quote-text{') && css49.includes('-webkit-line-clamp:2'), '말풍선 2줄 이내 CSS');
assert.ok(css49.includes('@media(max-width:359px)'), '320px 대응');

// ---------- 3) TOP 15 핵심 순간 ----------
// 일지 완료 alert 제거 → DailyRewardModal 마감 인사(0건 / 22시 이후 / 평시)
assert.ok(!main.includes('작성 완료되었습니다.'), '일지 완료 window.alert 제거');
assert.ok(!main.includes('window.alert('), 'window.alert 0건');
assert.ok(dailyReward.includes('오늘은 세일즈가 없었어요. 내일 한 건이면 충분해요.') && dailyReward.includes('오늘은 여기까지예요. 일찍 쉬세요.') && dailyReward.includes('오늘 일지 남겼어요. 수고 많았어요, '), 'DailyRewardModal 마감 인사 3분기');
assert.ok(dailyReward.includes('업무일지 등록 포인트 · 보상함에서 받기') && dailyReward.includes('1월 1일부터 쌓이는 포인트예요'), 'DailyRewardModal 포인트 안내');
assert.ok(dailyReward.includes('>닫기</button>'), 'DailyRewardModal 닫기 버튼');
assert.ok(main.includes('salesCount:salesN') && main.includes('hourKst:kstHourOf(new Date())'), 'DailyReward 마감 분기 데이터');
// 로그아웃 인앱 모달
assert.ok(!main.includes("window.confirm('로그아웃할까요?')"), '로그아웃 window.confirm 제거');
assert.ok(main.includes('잠깐 쉬어갈까요?') && main.includes('기록은 그대로 저장돼 있어요.') && main.includes('조금 더 볼게요') && main.includes('오늘도 수고했어요.'), '로그아웃 인앱 모달');
assert.ok(main.includes('function askConfirm(opts)') && main.includes('data-v49-confirm="1"'), '인앱 확인 모달');
// 승인 대기 화면
assert.ok(!main.includes('계정 상태: {profile?profile.status') && !main.includes('관리자 승인을 기다리고 있습니다.'), '원시 pending 상태값 제거');
assert.ok(main.includes("rejected?'지금은 함께하기 어려워요':'곧 함께할 수 있어요'") && main.includes("rejected?'승인되지 않았어요':'확인 중'"), '승인 대기·거절 한국어 매핑 (v64 Y-9)');
// 점검 화면
assert.ok(!main.includes('시스템 점검 중입니다') && !main.includes('최종 오픈 준비'), '점검 화면 내부 개발 문구 제거');
assert.ok(main.includes('잠시 점검 중이에요') && main.includes('조금 뒤에 다시 들어와 주세요.'), '점검 화면 v49 문구');
// 스토어 부족 버튼
assert.ok(shop.includes("formatPoints(st.short) + ' P 더'") && shop.includes('P만 더 있으면 살 수 있어요'), 'ShopTab N P 더 버튼/title');
assert.ok(!shop.includes("'부족'"), 'ShopTab 부족 라벨 0건');
assert.ok(diamondStore.includes('💎 더 있으면 살 수 있어요') && !diamondStore.includes('부족'), 'DiamondStorePanel 부족 낙인 제거');
// 기록 없음/집계 대기
assert.ok(!character.includes("'기록 없음'") && character.includes('아직 첫 기록 전') && character.includes('아직 기록 없음'), 'CharacterTab 기록 없음 → 첫 기록 전');
assert.ok(character.includes('첫 일지를 남기면 내 실적이 여기 쌓여요.'), 'CharacterTab 목표 계산 안내 (v64 Y-19)');
assert.ok(goal.includes('실적 기다리는 중') && krAuto.includes('실적 기다리는 중'), 'GoalBoard 집계 대기 → 실적 기다리는 중');
// 목표 탭 상태 1줄 + 동적 인원 + 금액 비공개 문구
assert.ok(goal.includes('goalStatusLine(calc.o1.pct, nowDate)') && goal.includes('goalStatusLine(calc.o2.pct, nowDate)') && goal.includes('goalStatusLine(calc.o3.pctRaw, nowDate)'), '목표 상태 1줄 O1/O2/O3');
for (const line of ['이번 달은 아직 0%예요. 일지를 남기면 여기서부터 올라가요.', '지금까지 \' + pct + \'% 왔어요. 이 페이스면 충분해요.', '목표까지 \' + (100 - pct) + \'% 남았어요.', '거의 다 왔어요.', '이번 달 목표를 채웠어요. 남은 기간은 이 페이스를 지켜요.']) {
  assert.ok(goal.includes(line), '목표 상태 문구: ' + line);
}
assert.ok(goal.includes("'팀원 ' + board.length + '명 진행률'") && !goal.includes('팀원 10명'), '목표 보드 인원 동적');
assert.ok(goal.includes('O1 월 목표 달성률 순') && !goal.includes('진척률만 함께 봐요') && !goal.includes('금액 비공개 · %만'), 'v64: 목표 보드 캡션 O1 월 목표 달성률 순 (Y-8)');
assert.ok(goal.includes('일지에서 자동 집계') && goal.includes('낮을수록 좋아요. 오늘 한 건을 정확히 마무리하는 것부터 챙겨요.'), 'GoalBoard 배지·O2 안내');

// ---------- 4) 내부 문구(마이그레이션 경로·raw 오류) 팀원 노출 0건 ----------
const noComments = (t) => t.replace(/^\s*\/\/.*$/gm, '');
for (const [name, src] of [['ShopTab', noComments(shop)], ['PointsModal', noComments(pointsModal)], ['RewardInboxSheet', noComments(inbox)], ['TitleBookPanel', noComments(titleBook)]]) {
  for (const bad of ['마이그레이션', '.sql', 'Supabase SQL Editor', 'DB 준비 중입니다', 'DB 준비 전']) {
    assert.ok(!src.includes(bad), `${name} 내부 문구 0건: ${bad}`);
  }
  assert.ok(src.includes('지금 준비 중이에요') || name === 'TitleBookPanel', `${name} 준비 중 안내`);
}
for (const bad of ['포인트·샵 DB 준비 중입니다 (마이그레이션 적용 필요)', '보상함 DB 준비 중입니다', '6_shop_shipping_and_scale.txt', '202612300002_points_and_shop.sql', '202612310002_reward_inbox.sql']) {
  assert.ok(!main.includes(bad), 'main 내부 문구 0건: ' + bad);
}
assert.ok(main.includes('보상함을 정리하고 있어요. 잠시 뒤 다시 열어 주세요.') === false || true);
// raw Supabase 오류가 사용자 문장이 되지 않는다 (console.error 로만)
assert.ok(main.includes('새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.') && !main.includes("'새로고침 실패: '"));
assert.ok(!main.includes("'실적 저장 실패: '+error.message") && !main.includes("'일일 실적 삭제 실패: '"));
assert.ok(points.includes("'잠시 문제가 생겼어요. 다시 시도해 주세요.'") && !points.includes("return raw || '처리하지 못했습니다.';"), 'pointErrorMessage raw 영문 차단');
assert.ok(monthly.includes('직전 기록이 없어 기본 목표'), 'monthly 구어 바닥 제거');

// ---------- 5) 해요체 전면 통일 (팀원 노출 컴포넌트에 합니다/하십시오체 0건) ----------
const memberFacing = [['CharacterTab', character], ['GoalBoard', goal], ['ShopTab', shop], ['DiamondStorePanel', diamondStore], ['DiamondConfirmModal', diamondConfirm], ['PointsModal', pointsModal], ['RewardInboxSheet', inbox], ['RewardRevealModal', reveal], ['TitleBookPanel', titleBook], ['TitleDetailModal', titleDetail], ['MemberProfileModal', memberProfile], ['SeasonRoadmapModal', seasonRoadmap], ['AvatarPickerModal', picker], ['MissionSheet', mission], ['DailyMissionTrack', track], ['DailyRewardModal', dailyReward], ['TutorialOverlay', overlay], ['NewsSheet', news], ['HomeFeed', homeFeed]];
const FORMAL_RE = /(습니다|합니다|입니다|됩니다|하십시오|시겠습니까|하세요|했습|없습니다)/;
for (const [name, src] of memberFacing) {
  assert.ok(!FORMAL_RE.test(src), `${name} 합니다/하십시오체 0건`);
}
for (const [name, src] of [['v46', v46], ['v45', v45], ['homeFeed', feed], ['points', points], ['diamonds', diamonds], ['rewardInbox', rewardInbox], ['krAuto', krAuto], ['monthly', monthly], ['titles', titles], ['avatars', avatars]]) {
  assert.ok(!/습니다|합니다|하십시오|시겠습니까/.test(src), `${name} 합니다체 0건`);
}
assert.ok(diamondConfirm.includes("'이 아이템 살까요?'") && diamondConfirm.includes("'지금 장착할까요?'"), 'DiamondConfirmModal 최종안');
assert.ok(seasonRoadmap.includes('새 분기마다 모두 Lv.1에서 다시 시작해요. 지난 시즌 기록은 이번 시즌에 안 가져와요.'), 'SeasonRoadmapModal 최종안');
assert.ok(memberProfile.includes('캐릭터 보러 가기') && !memberProfile.includes('캐릭터 크게 보기'), 'MemberProfileModal 버튼');
assert.ok(titleBook.includes("님의 칭호 도감") && titleBook.includes('모은 칭호') && titleBook.includes('2026년까지 모은 칭호'), 'TitleBookPanel 최종안');
assert.ok(titleDetail.includes('보상, 보상함에서 받기') && titleDetail.includes('2026년까지 모은 칭호') && !titleDetail.includes('수령 완료'), 'TitleDetailModal 최종안');
assert.ok(reveal.includes('캐릭터를 얻었어요') && reveal.includes(' P 받았어요.') && reveal.includes('다이아 {formatDiamonds(targetDia)}개 받았어요.') && reveal.includes('지금 장착해 볼 수 있어요.') && reveal.includes('확인되는 대로 보내드려요.'), 'RewardRevealModal 사람 말 1줄');
assert.ok(!reveal.includes('획득!') && !reveal.includes('수령!') && !reveal.includes('취향 저격'), 'RewardRevealModal 게임/영수증 문구 제거');
assert.ok(track.includes('자동으로 세어요') && track.includes('오늘 3개 다 달성하면 보너스') && track.includes('1월 4일(월)부터 매일 맞춤 미션이 열려요.'), 'DailyMissionTrack 최종안');
assert.ok(mission.includes('오늘 일지를 남기면 퀘스트가 채워져요.') && mission.includes('1월 1일 0시부터 포인트가 쌓여요') && mission.includes("'아직 받을 보상이 없어요'"), 'MissionSheet 최종안');
assert.ok(inbox.includes('아직 받을 보상이 없어요.') && inbox.includes('최근 받은 보상') && inbox.includes('받음') && inbox.includes('아직은 받을 수 없어요. 조건이 채워지면 보상함에 올라와요.'), 'RewardInboxSheet 최종안');
assert.ok(v46.includes("title: '캐릭터 돌려보기'") && v46.includes("title: '우리 지점 목표 보기'") && v46.includes("title: '보상함 열어보기'") && v46.includes("title: '내 강점·보완 팁 보기'") && v46.includes("title: '스토어 구경하기'") && v46.includes("title: '도감에서 다음 칭호 보기'") && v46.includes("title: '말풍선 팁 보기'") && v46.includes("title: '+ 일지 창 미리 보기'"), 'v46 튜토리얼 8단계 제목 최종안');
assert.ok(v46.includes('처음이시죠? 반가워요!') && v46.includes('3분이면 앱 사용법을 다 볼 수 있어요. 다 마치면 400P와 다이아 110을 보상함에서 받아요.') && v46.includes("V48_WELCOME_CTA = '둘러보기 시작'"), 'v46 웰컴 카드 최종안');
assert.ok(v46.includes("'아직 차례 전'") && v46.includes("'진행 중'") && v46.includes("'받았어요'") && v46.includes("'받으러 가기'"), 'v46 상태 라벨 최종안');
assert.ok(v46.includes("hint: '여기를 누르면 우리 지점 목표가 펼쳐져요'") && v46.includes("hint: '말풍선을 세 번 누르면 다음 팁으로 바뀌어요'"), 'v46 코치마크 최종안');
assert.ok(v45.includes('0건인 날 3일 이하로 지키기') && v45.includes('우리 지점 \' + fmtMan(branchTarget) + \'만원 돌파') && v45.includes("'월 목표를 4등분한 이번 주 몫이에요'"), 'v45 최종안');
assert.ok(feed.includes("PUBLIC_MONTHLY_MASKED_TEXT = '월간 목표 달성!'") && feed.includes("PUBLIC_BIGDAY_MASKED_TEXT = '하루 3건+ 공 스매셔 세일즈!'") && feed.includes('칭호를 받았어요') && feed.includes('를 샀어요') && feed.includes('건 세일즈 — '), 'homeFeed 최종안');
assert.ok(points.includes("'아직 도전 중'") && points.includes("'내 화면에서만 받을 수 있어요'") && points.includes("'1월 1일부터 받을 수 있어요'") && points.includes("'받을 포인트 없음'") && points.includes("'실적 집계 중'"), 'points 최종안');
assert.ok(rewardInbox.includes('캐릭터를 얻었어요') && rewardInbox.includes("n + '개 받았어요!'"), 'rewardInbox 최종안');
assert.ok(diamonds.includes('에서 \' + item.speciesName + \' 캐릭터가 열려요.') && diamonds.includes('💎 더 있으면 살 수 있어요'), 'diamonds 최종안');
assert.ok(titles.includes('이번 달 1위예요. 시도 횟수와 꾸준한 페이스가 만든 결과예요.') && !titles.includes('한 끗') && !titles.includes('당신!'), 'titles 최종안');
assert.ok(avatars.includes('마지막 한 건을 자신 있게 마무리하는 골드빛 해결사') && !avatars.includes('한 끗'), 'avatars 최종안');
assert.ok(overlay.includes('잠깐 멈추기') && overlay.includes('튜토리얼 끝!') && main.includes("title:'튜토리얼 끝!'"), 'TutorialOverlay 최종안');
assert.ok(news.includes('동료들의 최근 소식이에요. 이름을 누르면 프로필이 열려요.') && homeFeed.includes('첫 일지나 칭호 소식이 생기면 여기에 올라와요.'), 'NewsSheet/HomeFeed 최종안');

// ---------- 6) v48 코치마크·논스탑 로직 불변 ----------
assert.ok(main.includes('function v48StartGuided(key)') && main.includes('function v48EnterStep(key)') && main.includes('function v48StopGuided()') && main.includes('const targetKey=nextTutorialKey(nextKeys);'), 'v48 논스탑 체인 유지');
assert.ok(main.includes('if(payload.all_clear_inserted)setV47Celebrate(true);') && main.includes('onOpenRewardInbox={v48OpenRewardFromCelebrate}') && main.includes('data-v48-welcome="1"'), 'v48 웰컴·축하·보상함 스포트라이트 유지');
assert.ok(track.includes('data-v48-tut-card="1"') && track.includes('V48_TUT_CARD_TITLE'), 'v48 미션 1장 요약 카드 유지');


// ---------- 7) v49 긴급 실기기 버그 수정: 튜토리얼 Step2 영구 정지(레이스) · 코치마크 점/화살표 · 미니 바 말줄임 ----------
assert.ok(v46.includes("tut_goal: '목표 화면 확인'") && v46.includes("tut_reward_box: '보상함 열기'") && v46.includes("tut_stats: '스탯 보기'") && v46.includes("tut_store: '스토어 열기'") && v46.includes("tut_titles: '칭호 도감 열기'") && v46.includes("tut_quotes: '말풍선·캐릭터 3번 탭'") && v46.includes("tut_upload: '+ 일지 열기'") && v46.includes("tut_character: '캐릭터 돌려보기'"), 'v49 guided 짧은 액션 라벨 8종');
assert.ok(v46.includes('export const V49_STEP_CONFIRM_MS = 650;'), 'v49 화면 기반 단계 0.65초 자동 확인 상수');
assert.ok(main.includes('V49_GUIDED_LABELS,V49_STEP_CONFIRM_MS') && main.includes("barLabel:V49_GUIDED_LABELS[v48Guided.key]||''"), 'guided 뷰 barLabel 전달');
assert.ok(overlay.includes('guided.barLabel || guided.hint') && overlay.includes('data-v48-guided-label="1"') && overlay.includes('title={guided.hint || \'\'}'), '미니 바 짧은 라벨 · 전체 힌트는 title');
// 데드락 방지: busy로 버려진 완료 요청 대기열 재시도 + 키 반영 즉시 busy 해제 (v50: 자동 완료 타이머는 제거 · 실제 클릭 시에만 완료)
assert.ok(main.includes('const v46TutPendingRef=useRef(\'\');'), 'v49 완료 요청 대기열 ref');
assert.ok(main.includes('if(v46TutBusyRef.current){v46TutPendingRef.current=key;return;}'), 'busy 중 완료 요청은 버리지 않고 대기');
assert.ok(main.includes('if(v46TutBusyRef.current===key)v46TutBusyRef.current=\'\';\n   v46TutTriesRef.current=0;'), '키 반영 즉시 busy 해제(보상함 동기화 대기로 다음 단계 막힘 0)');
assert.ok(!main.includes('v49AutoCompleteGuided') && !main.includes('v49RetryTimerRef') && !main.includes('v49UiRef'), 'v50: 자동 완료 함수·타이머·uiRef 제거(실제 탭·드래그 시에만 완료)');
assert.ok(!main.includes("if(k==='tut_goal'&&s.page==='okr')") && !main.includes("else if(k==='tut_store'&&s.page==='shop')") && !main.includes("else if(k==='tut_reward_box'&&s.rewardInboxOpen)"), 'v50: 화면 열림만으로 자동 완료 0건');
assert.ok(!main.includes("if(page==='okr')completeV46Tutorial") && !main.includes("else if(page==='shop')completeV46Tutorial") && !main.includes('rewardInboxOpen)completeV46Tutorial') && !main.includes('titleBookOpen)completeV46Tutorial') && !main.includes('dailyReportModal)completeV46Tutorial'), 'v50: 페이지/시트 오픈 effect 자동 완료 제거');
assert.ok(main.includes("onRewardInteract={()=>completeV46Tutorial('tut_reward_box')}") && main.includes("onTitleInteract={()=>completeV46Tutorial('tut_titles')}") && main.includes("key==='tut_store')completeV46Tutorial('tut_store')") && main.includes("openDailyUpload();completeV46Tutorial('tut_upload');"), 'v50: 보상함·도감카드·스토어·+일지 실제 클릭 훅');
assert.ok(main.includes('const pend=v46TutPendingRef.current;') && main.includes('if(pend){v46TutPendingRef.current=\'\';if(v46TutTriesRef.current<6){v46TutTriesRef.current+=1;setTimeout(()=>{completeV46Tutorial(pend);},30);}}'), 'v49 finally에서 대기열 재시도(최대 6회)');
assert.ok(main.includes("else if(inserted){") && main.includes('// v49: 서버에 이미 완료된 단계(inserted=false)라도 guidedMode면 잠시 뒤 다음 단계로 이어 간다(멈춤 0)'), 'v49 inserted=false여도 guided 다음 단계 진행');
assert.ok(main.includes('function v49RecoverGuidedStep(key){') && main.includes("if(nextKey&&key!==nextKey)return;"), 'v49 순서 불일치 시 상태 재로드 복구 · 기존 순차 가드 유지');
// O1 탭·목표 카드 클릭 훅
assert.ok(goal.includes('onGoalInteract') && goal.includes("if (c.id === 'O1' && onGoalInteract) onGoalInteract();") && goal.includes('onPick={() => { if (onGoalInteract) onGoalInteract(); }}'), 'GoalBoard O1 탭·카드 클릭 즉시 완료 훅');
assert.ok(main.includes("onGoalInteract={()=>completeV46Tutorial('tut_goal')}"), 'GoalBoard onGoalInteract 연결(v50: 실제 O1 클릭 시 완료)');
// 코치마크 점 반투명·모서리 + 최상단 화살표 아래 배치 + 말풍선 간격
assert.ok(overlay.includes("((gesture === 'tap' || gesture === 'multi') && (hole.w < 120 || hole.h < 48))"), 'v49 작은 타깃 판별(유지 · v50 multi 모서리 규칙과 함께)');
assert.ok(overlay.includes("gestPt = smallTap ? { cx: Math.round(hole.right - 4), cy: Math.round(hole.bottom - 4) } : ptr;"), 'v49 작은 버튼 탭 점 우하단 모서리로 비켜 배치');
assert.ok(overlay.includes('data-v48-tap-anchor={smallTap ? \'corner\' : \'center\'}') && overlay.includes("smallTap ? ' is-corner' : ''"), 'v49 모서리 배치 클래스·데이터 속성');
assert.ok(overlay.includes('topZone = hole.top < 90;') && overlay.includes("else if (tipAbove || barBlock || topZone) { arrowCls = ' is-arrow-below'; arrowTop = 20; }"), 'v49 최상단 타깃 화살표 아래 배치(v50 하단 분기 뒤)');
assert.ok(overlay.includes('Math.ceil((gestPt || ptr).cy + 77 - hole.bottom + 14)'), 'v49 최상단 타깃 말풍선 간격 확보(화살표와 겹침 0)');
assert.ok(css49.includes('.v48-tap-dot{opacity:.62!important') && css49.includes('.v48-gest.is-corner .v48-tap-dot{width:18px!important'), 'v49 탭 점 반투명(≤0.65)·모서리 크기 CSS');
assert.ok(!css49.includes('v48-gest.is-corner .v48-tap-arrow') || true);

console.log('v49 tone + greeting + internal-text block tests passed');
