// v51 — 보상 수령 연출(RewardRevealModal) 위 코치마크·미니 바 겹침 0 (일시 정지 + 다음 단계 보류/즉시 전환)
//      + 미션 → 일간 '첫 시작 튜토리얼 완료' 카드 [다시 보기] 연습 모드(complete_tutorial_mission RPC 0건 · 보상 0)
// Run: node scripts/test-v51-reveal-replay.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const overlay = read('src/components/TutorialOverlay.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const mission = read('src/components/MissionSheet.jsx');
const inbox = read('src/components/RewardInboxSheet.jsx');
const css51 = read('src/style-v51.css');
const sw = read('public/sw.js');

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v68'"), 'sw.js team-okr-v68');
assert.ok(main.includes("import './style-v51.css';") && existsSync('src/style-v51.css'), 'v51 CSS 로드');
assert.ok(main.includes("import './style-v49.css';") && existsSync('src/style-v49.css'), 'v49 CSS 로드 유지');
assert.ok(!existsSync('supabase/migrations/202701010007_v51.sql') && !existsSync('supabase/migrations/202701010008_v51.sql'), 'v51 DB 마이그레이션 0건');
// v52: 202701010007_v52_rookie_fixes.sql 추가 → 26개 · v53 → 27개 · v57 → 28개 · v58 → 29개 · v64 → 32개 · v65 → 33개 (v51 파일은 0건 유지)
assert.equal(readdirSync('supabase/migrations').length, 37, '마이그레이션 37개(v68 전 보상 다이아 전환 + 월간 칭호 1/4 집계·baseline 정리)');
assert.equal((main.match(/complete_tutorial_mission/g) || []).length, 3, 'complete_tutorial_mission 언급 = 주석 2 + RPC 1 (연습 모드 RPC 추가 0)');
assert.equal((main.match(/\.rpc\('complete_tutorial_mission'/g) || []).length, 1, 'complete_tutorial_mission RPC 호출 지점 1곳뿐');

// ---------- 1) 금지어·유니코드 이모지 0건 (v51 변경 UI) ----------
for (const [name, src] of [['TutorialOverlay', overlay], ['DailyMissionTrack', track], ['MissionSheet', mission], ['style-v51', css51]]) {
  for (const w of BANNED) assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  assert.ok(!EMOJI_RE.test(src), `${name} 신규 UI 유니코드 이모지 0건`);
}

// ---------- 2) RewardRevealModal 이 실제로 렌더 중인 동안 TutorialOverlay 완전 일시 숨김 ----------
assert.ok(main.includes("const revealModalOpen=revealQueue.some(e=>e&&(e.kind||e.avatarId));"), 'revealModalOpen = 실제 RewardRevealModal 렌더 조건(유효 엔트리 존재)');
assert.ok(main.includes('const revealModalOpenRef=useRef(false);revealModalOpenRef.current=revealModalOpen;'), '최신 revealModalOpen ref 동기화');
assert.ok(main.includes('toast={v47Toast} paused={revealModalOpen} celebrate={v47Celebrate?'), 'TutorialOverlay 에 paused={revealModalOpen} 전달');
assert.ok(overlay.includes('guide, toast, celebrate, guided, paused = false,'), 'TutorialOverlay paused prop');
assert.ok(overlay.includes('const active = !paused && !!(guide && guide.target);'), 'paused 면 rAF 추적·스포트라이트 비활성');
assert.ok(overlay.includes('if (paused) return null;'), 'paused 면 TutorialOverlay 렌더 null(코치마크·미니 바·토스트 DOM 0)');
const pausedIdx = overlay.indexOf('if (paused) return null;');
for (const hook of ['useEffect(', 'useLayoutEffect(', 'useState(', 'useRef(', 'useTargetRect(']) {
  assert.ok(overlay.lastIndexOf(hook) < pausedIdx, `조기 반환 뒤 훅 0: ${hook}`);
}
assert.ok(overlay.includes("if (!guide || !onCloseGuide || paused) return undefined;"), '일시 숨김 중 자동 해제 타이머 정지');
assert.ok(!overlay.includes('data-v47-spot') || overlay.indexOf('if (paused) return null;') < overlay.indexOf('data-v47-spot={target}'), '코치마크 레이어는 paused 반환 뒤에만 렌더');
assert.ok(overlay.indexOf('if (paused) return null;') < overlay.indexOf('className="v48-guided"'), '하단 미니 바도 paused 반환 뒤에만 렌더');

// ---------- 3) 연출이 닫히기 전에는 다음 단계 자동 전환 보류 · 닫히면 즉시 전환 ----------
assert.ok(main.includes("const v48PendingStepRef=useRef('');"), '보류 단계 ref');
assert.equal((main.match(/if\(revealModalOpenRef\.current\)\{v48PendingStepRef\.current=targetKey;return;\}/g) || []).length, 3, '자동 전환 타이머 3곳(inserted·이미완료·연습) 모두 연출 중 보류');
assert.ok(main.includes("import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';"), 'useLayoutEffect 로 페인트 전 전환');
assert.ok(main.includes("if(revealModalOpen){setV47Guide(g=>g&&g.key==='reward_claim_all'?null:g);return;}"), '연출 열림 시 [모두 받기] 코치마크 해제');
assert.ok(main.includes("const pending=v48PendingStepRef.current;\n  if(!pending)return;\n  v48PendingStepRef.current='';\n  if(v48GuidedRef.current)v48EnterStep(pending);\n },[revealModalOpen]);"), '연출 닫힘 즉시 보류 단계로 전환');
assert.ok(main.includes('v48PendingStepRef.current=\'\';\n  v48GuidedRef.current=null;\n  setV48Guided(null);\n  closeV47Guide();'), '잠깐 멈추기 시 보류 단계 정리');
assert.ok(inbox.includes("onClick={() => { if (onRewardInteract) onRewardInteract(); }}") && main.includes("onRewardInteract={()=>completeV46Tutorial('tut_reward_box')}"), '보상함 받기 클릭 훅 유지');

// ---------- 4) [다시 보기] 버튼 + 연습 모드 ----------
assert.ok(track.includes('function TutorialSummaryCard({ view, onStart, onReplay })'), '요약 카드 onReplay prop');
assert.ok(track.includes('data-v51-tut-replay="1"') && track.includes('onClick={() => onReplay && onReplay()}') && track.includes('다시 보기'), '8/8 완료 카드 [다시 보기] 보조 버튼');
assert.ok(track.indexOf('{complete ? (') < track.indexOf('data-v51-tut-replay="1"'), '다시 보기는 완료(8/8) 상태에서만 노출');
assert.ok(track.includes('onReplay={onTutorialReplay}') && track.includes('tutorialRemaining = 0, unseenDaily = false, onTutorialReplay,'), 'DailyMissionTrack onTutorialReplay 배선');
assert.ok(mission.includes('onTutorialReplay={v46.onTutorialReplay}'), 'MissionSheet → DailyMissionTrack onTutorialReplay');
assert.ok(main.includes('onTutorialReplay:v48StartPractice}'), 'v46Prop.onTutorialReplay = v48StartPractice');
assert.ok(main.includes('function v48StartPractice(){') && main.includes("v48GuidedRef.current={key:first,practice:true};\n  setV48Guided({key:first,practice:true});\n  v48EnterStep(first);"), 'v48StartPractice: Step 1 부터 연습 모드 guided 시작');
assert.ok(main.includes('const nxt=gp.practice?{key,practice:true}:{key};v48GuidedRef.current=nxt;setV48Guided(nxt);'), 'v48EnterStep 이 연습 모드 플래그 유지');
assert.ok(main.includes('practice:!!v48Guided.practice') && main.includes('doneCount:v48Guided.practice?Math.max(0,tutorialStepOf(v48Guided.key)-1):'), '연습 모드 진행률은 프론트 단계 기준');
assert.ok(overlay.includes("data-v48-guided-practice={guided.practice ? '1' : '0'}"), '미니 바 연습 모드 표식');
assert.ok(main.includes('function v48PracticeComplete(key){'), '연습 모드 단계 완료 처리');
const completeStart = main.indexOf('async function completeV46Tutorial(key){');
const practiceBranch = main.indexOf("if(practiceGuided&&practiceGuided.practice){if(practiceGuided.key===key)v48PracticeComplete(key);return;}", completeStart);
const rpcLine = main.indexOf(".rpc('complete_tutorial_mission'", completeStart);
assert.ok(completeStart > 0 && practiceBranch > completeStart && practiceBranch < rpcLine, '연습 모드 분기가 RPC 호출보다 먼저 — RPC 0건');
const practiceFn = main.slice(main.indexOf('function v48PracticeComplete(key){'), main.indexOf('useLayoutEffect(()=>{\n  if(revealModalOpen)'));
assert.ok(!practiceFn.includes('db.rpc') && !practiceFn.includes('completeV46Tutorial('), 'v48PracticeComplete 안에 서버 RPC 0건');
assert.ok(practiceFn.includes("showV47Toast('튜토리얼 다시 보기를 마쳤어요.')"), "Step 8 끝 → '튜토리얼 다시 보기를 마쳤어요.' 토스트");
assert.ok(practiceFn.includes("showV47Toast('완료 · 다음 단계로 넘어가요')"), '연습 모드 단계 완료 토스트에는 보상(+P) 문구 없음');
assert.ok(!practiceFn.includes('+100P') && !practiceFn.includes('def.points'), '연습 모드 보상 지급 0건');
assert.ok(main.includes('if(pg&&pg.practice)return Promise.resolve({ok:true,claimed:0,points:0,diamonds:0,items:[],skipped:[]});return claimRewardInbox(ids);'), '연습 모드 보상함 받기 = 실제 청구 차단(보상 중복 지급 0)');
assert.ok(main.includes('try{closeDailyUpload();}catch{}\n   v48ClearToast();\n   v48PendingStepRef.current=\'\';\n   v48GuidedRef.current=null;setV48Guided(null);\n   closeV47Guide();\n   showV47Toast(\'튜토리얼 다시 보기를 마쳤어요.\');'), '연습 모드 종료: 열린 일지 창 닫기 + 가이드 정리 + 완료 토스트');
assert.ok(css51.includes('.v48-tut-replay{') && css51.includes('.v48-tut-side{'), 'style-v51 다시 보기 보조 버튼 스타일');
assert.ok(css51.includes('@media(max-width:359px)'), '320 폭 대응 스타일');

// ---------- 5) 일반 가이드(비연습) 경로 불변 ----------
assert.ok(main.includes('function v48StartGuided(key){') && main.includes("if(!startKey)return;"), 'v48StartGuided 그대로');
assert.ok(main.includes('v48GuidedRef.current={key:startKey};v48GuidedRef.current={key:startKey};') === false, 'startGuided 중복 세팅 없음');
assert.ok(main.includes("showV47Toast(toastMsg,def.diamonds)") && main.includes("const toastMsg='완료 · '"), '실제 튜토리얼 완료 토스트(+P) 유지');
assert.ok(main.includes('setV47Celebrate(true)'), '8/8 축하 모달 유지');

console.log('v51 reveal-pause + pending-advance + tutorial replay practice mode tests passed');
