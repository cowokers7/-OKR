// v46 — 첫 시작 튜토리얼(계정당 1회 · 상시 오픈) + 1/4~ 개인 맞춤 일간 미션 순수 계산 라이브러리
//  · v77: 튜토리얼 날짜 마감(1/1~1/3) 제거 → 신입이 언제 합류해도 1회 완주 가능 · 평일 참여형 미션(월~금 5종) 추가
//  - 화면 표시용 카드 모델(퀘스트 트랙)과 RPC 응답 정규화만 담당한다. 서버 판정·지급은 DB(SECURITY DEFINER)가 최종 결정.
//  - 새 보상은 모두 reward_inbox(보상함)로 적립되고, 수령은 기존 claim_reward_inbox(모두 받기) 하나로 일원화한다.
import { formatPoints } from './points';

export const V46_TUTORIAL_START = '2027-01-01';
// v77: 튜토리얼은 날짜에 묶이지 않는다 — 계정당 1회, 언제든 열려 있다 (신입이 중간에 합류해도 동일)
export const V46_TUTORIAL_ALWAYS_NOTE = '첫 시작 1회 · 상시 진행';
export const V46_TUTORIAL_ALWAYS_TITLE = '첫 시작 1회 · 상시 진행';
export const V46_DAILY_START = '2027-01-04';
export const V46_PREVIEW_DATE = '2027-01-04';

export type V46RewardIconKey = 'unlock' | 'target' | 'gift' | 'bolt' | 'coin' | 'trophy' | 'sparkle' | 'check' | 'diamond';

export interface V46TutorialDef {
  key: string;
  step: number;
  day: 1 | 2 | 3;
  title: string;
  action: string;
  points: number;
  diamonds: number;
  icon: V46RewardIconKey;
}

/** 첫 시작 튜토리얼 — 순차 단계별 해금(Step 1 → … → 8 → 올클리어), 서버 스펙(private.v46_tutorial_spec)과 1:1 */
// v68: 포인트 절반(100P → 50P) + 다이아 전환(단계마다 💎5 · 3단계 tut_reward_box 는 기존 💎20 + 💎5 = 💎25)
//      합계 8×50P = 400P · 💎(5×7 + 25 + 50) = 💎110 (DB private.v46_tutorial_spec 과 1:1)
export const V46_TUTORIAL_MISSIONS: V46TutorialDef[] = [
  { key: 'tut_character', step: 1, day: 1, title: '캐릭터 돌려보기', action: '로비에서 캐릭터를 좌우로 돌려보기', points: 50, diamonds: 5, icon: 'unlock' },
  { key: 'tut_goal', step: 2, day: 1, title: '우리 지점 목표 보기', action: '목표 화면 열기', points: 50, diamonds: 5, icon: 'target' },
  { key: 'tut_reward_box', step: 3, day: 1, title: '보상함 열어보기', action: '보상함 열기', points: 50, diamonds: 25, icon: 'gift' },
  { key: 'tut_stats', step: 4, day: 2, title: '내 강점·보완 팁 보기', action: '로비에서 스탯 열기', points: 50, diamonds: 5, icon: 'bolt' },
  { key: 'tut_store', step: 5, day: 2, title: '스토어 구경하기', action: '스토어 열기', points: 50, diamonds: 5, icon: 'coin' },
  { key: 'tut_titles', step: 6, day: 2, title: '도감에서 다음 칭호 보기', action: '칭호 도감 열기', points: 50, diamonds: 5, icon: 'trophy' },
  { key: 'tut_quotes', step: 7, day: 3, title: '말풍선 팁 보기', action: '로비 말풍선·캐릭터를 3번 탭하기', points: 50, diamonds: 5, icon: 'sparkle' },
  { key: 'tut_upload', step: 8, day: 3, title: '+ 일지 창 미리 보기', action: '+ 일지 버튼 누르기', points: 50, diamonds: 5, icon: 'check' },
];

export const V46_TUTORIAL_ALL_CLEAR: V46TutorialDef = {
  key: 'tut_all_clear', step: 9, day: 3, title: '튜토리얼 올클리어 보너스', action: '8개 모두 완료하면 자동 적립', points: 0, diamonds: 50, icon: 'diamond',
};

/** 상단 배너 문구 — 첫 시작 1회(3분) 안내 (v77: 날짜 제한 없음) */
export const V46_TUTORIAL_BANNER = '첫 시작 튜토리얼 · 3분이면 사용법을 다 볼 수 있어요';
export const V46_TUTORIAL_BANNER_MAIN = '첫 시작 튜토리얼';
export const V46_TUTORIAL_BANNER_SUB = '3분이면 다 볼 수 있고, 400P와 다이아 110을 받아요';
export const V46_TUTORIAL_LOCKED_HINT = '이전 단계를 완료하면 열려요';

/** 스포트라이트 가이드 — 튜토리얼 카드 탭 시 이동할 화면과 하이라이트 대상(data-v47-guide) */
/** v48: 실제 버튼·카드에 코치마크를 조준한다(target) · 없을 때는 [data-v47-guide-alt] 로 폴백 */
/**      gesture: drag(좌우 스와이프) · tap(화살표+리플) · multi(3번 연타 리플+카운터) */
export type V48GuideGesture = 'drag' | 'tap' | 'multi';
export interface V46TutorialGuideDef { target: string; hint: string; gesture?: V48GuideGesture }
export const V46_TUTORIAL_GUIDE: Record<string, V46TutorialGuideDef> = {
  tut_character: { target: 'character', hint: '캐릭터를 좌우로 돌려보세요', gesture: 'drag' },
  tut_goal: { target: 'goal', hint: '여기를 누르면 우리 지점 목표가 펼쳐져요', gesture: 'tap' },
  tut_reward_box: { target: 'reward_box', hint: '여기를 누르면 받을 보상이 보여요', gesture: 'tap' },
  tut_stats: { target: 'stats', hint: '내 강점과 보완 팁이 여기 있어요', gesture: 'tap' },
  tut_store: { target: 'store', hint: '여기를 누르면 스토어가 열려요', gesture: 'tap' },
  tut_titles: { target: 'titles', hint: '여기를 누르면 도감이 열려요', gesture: 'tap' },
  tut_quotes: { target: 'quotes', hint: '말풍선을 세 번 누르면 다음 팁으로 바뀌어요', gesture: 'multi' },
  tut_upload: { target: 'upload_fab', hint: '여기를 누르면 + 일지 창이 열려요', gesture: 'tap' },
};

export const V46_TUTORIAL_CORE_KEYS = V46_TUTORIAL_MISSIONS.map((m) => m.key);
export const V46_TUTORIAL_ALL_KEYS = [...V46_TUTORIAL_CORE_KEYS, V46_TUTORIAL_ALL_CLEAR.key];
export const V46_TUTORIAL_TOTAL = { points: 400, diamonds: 110 }; // v68: 800P·💎70 → 400P·💎110

/** v47: 미션 빨간 알림 배지 — 마지막으로 확인한 일간 미션 날짜(localStorage) */
export const V47_DAILY_SEEN_KEY = 'last_seen_daily_mission_date';
/** v48: 첫 접속 자동 온보딩 웰컴 카드 '나중에' 저장 키 · 연속 가이드 완료 피드백(ms) */
export const V48_WELCOME_DISMISS_KEY = 'champions-tut-welcome-dismissed';
export const V48_ADVANCE_MS = 1200;
export const V48_DONE_DELAY_MS = 450;
// v49: 하단 미니 바 전용 짧은 액션 라벨(390/320 모두 말줄임 0) + 화면 기반 단계 자동 확인 지연
export const V49_GUIDED_LABELS: Record<string, string> = {
  tut_character: '캐릭터 돌려보기',
  tut_goal: '목표 화면 확인',
  tut_reward_box: '보상함 열기',
  tut_stats: '스탯 보기',
  tut_store: '스토어 열기',
  tut_titles: '칭호 도감 열기',
  tut_quotes: '말풍선·캐릭터 3번 탭',
  tut_upload: '+ 일지 열기',
};
export const V49_STEP_CONFIRM_MS = 650;
export const V48_WELCOME_TITLE = '처음이시죠? 반가워요!';
export const V48_WELCOME_SUB = '3분이면 앱 사용법을 다 볼 수 있어요. 다 마치면 400P와 다이아 110을 보상함에서 받아요.';
export const V48_WELCOME_CTA = '둘러보기 시작';
export const V48_WELCOME_META = '3분 · 400P + 다이아 110';
export const V48_WELCOME_LATER = '나중에 볼게요';
export const V48_TUT_CARD_TITLE = '첫 시작 튜토리얼 완료';
export const V48_GUIDE_MULTI_TOTAL = 3;
export const V48_REWARD_CHIP = '누르면 받을 보상을 한 번에 받아요';
// v53 #6: 주말 [오늘 나가요] 자율 보너스 모드 — 기본은 휴식 카드, 누른 사람만 보너스 3종 오픈
export const V53_WEEKEND_OPTIN_LABEL = '오늘 나가요';
export const V53_WEEKEND_OPTIN_BUSY = '여는 중…';
export const V53_WEEKEND_OPTIN_HINT = '나가면 주말 보너스 3종(+75P · 💎10 · +150P · 💎15 · +💎10)이 열려요'; // v67 실배점 정합
export const V53_WEEKEND_BONUS_TITLE = '주말 보너스 미션';
export const V53_WEEKEND_BONUS_SUB = '주말 출석 +75P·💎10 · 1건+ +150P·💎15 · 올클리어 💎10'; // v67 실배점 정합

export function tutorialEventKey(uid: string, key: string): string {
  return 'tutorial:' + String(uid || '') + ':' + String(key || '');
}

export function dailyMissionEventKey(uid: string, date: string, slot: number): string {
  return 'daily_m:' + String(uid || '') + ':' + String(date || '') + ':' + String(slot);
}

/**
 * v77: 튜토리얼 날짜 제한 제거 — 계정당 1회 상시 오픈.
 *   · 과거 1/1~1/3 한정 로직을 없애 날짜와 무관하게 항상 열려 있다 (2027-01-04 이후·미래 날짜 합류 신입도 동일).
 *   · 완료·수령 여부는 tutorial_mission_progress(user_id, mission_key) + reward_inbox 멱등 키가 결정한다.
 */
export function isV46TutorialOpen(_todayKst?: string): boolean {
  return true;
}
/** 이전 이름 호환 — v77 부터는 항상 true (날짜 만료 없음) */
export function isV46TutorialWindow(todayKst: string): boolean {
  return isV46TutorialOpen(todayKst);
}

export function isV46DailyActive(todayKst: string): boolean {
  return String(todayKst || '').slice(0, 10) >= V46_DAILY_START;
}

/** URL ?preview_date=YYYY-MM-DD (관리자 확인용 · 허용 날짜만) */
export function parseV46PreviewDate(search: string): string {
  try {
    const v = String(new URLSearchParams(search || '').get('preview_date') || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
    return v >= V46_DAILY_START ? v : '';
  } catch { return ''; }
}

/** 신규 v46 테이블·RPC 미적용 오류(마이그레이션 전 안전 폴백) */
export function isMissingV46Error(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  return ['PGRST202', 'PGRST205', '42883', '42P01', '42703', 'PGRST204'].includes(code)
    || /tutorial_mission_progress|daily_mission_assignments|daily_missions|tutorial_mission|Could not find the function/i.test(msg);
}

/** 보상함 행에서 튜토리얼 보상 상태 맵 { mission_key: 'pending' | 'claimed' } */
export function tutorialInboxStatusMap(rows: any[], uid: string): Record<string, 'pending' | 'claimed'> {
  const prefix = 'tutorial:' + String(uid || '') + ':';
  const out: Record<string, 'pending' | 'claimed'> = {};
  for (const r of rows || []) {
    if (!r || r.user_id !== uid) continue;
    const k = String(r.event_key || '');
    if (!k.startsWith(prefix)) continue;
    const key = k.slice(prefix.length);
    out[key] = r.status === 'claimed' ? 'claimed' : 'pending';
  }
  return out;
}

/** 보상함 행에서 슬롯1(업무일지 +100P) 적립이 끝난 날짜 집합 — 기존 일지 보상 후보 중복 표시 제거용 */
export function dailyPaidDates(rows: any[], uid: string): Set<string> {
  const prefix = 'daily_m:' + String(uid || '') + ':';
  const out = new Set<string>();
  for (const r of rows || []) {
    if (!r || r.user_id !== uid) continue;
    const k = String(r.event_key || '');
    if (!k.startsWith(prefix) || !k.endsWith(':1')) continue;
    const date = k.slice(prefix.length, prefix.length + 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) out.add(date);
  }
  return out;
}

export interface V46QuestCard {
  id: string;
  slot?: number;
  /** v77: 참여형 3초 미션 카드(슬롯 3) — ParticipationCard 로 렌더링 */
  special?: 'participation' | '';
  key?: string;
  step?: number;
  status: 'done' | 'now' | 'locked';
  statusLabel: string;
  title: string;
  /** 진행 값/목표 (예: '0h' / '3.6h') */
  valueMain: string;
  valueRest: string;
  valueEm: string;
  pct: number;
  bar: boolean;
  hint: string;
  rewardPoints: number;
  rewardDiamonds: number;
  bonus: boolean;
  inboxStatus: 'pending' | 'claimed' | '';
  note: string;
  icon: V46RewardIconKey;
  locked?: boolean;
  guideTarget?: string;
  guideKey?: string;
}

function pointsText(n: number): string { return formatPoints(Math.max(0, Math.round(Number(n) || 0))); }
function numText(v: any): string {
  const n = Number(v); if (!Number.isFinite(n)) return '0';
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
function num2Text(v: any): string {
  const n = Number(v); if (!Number.isFinite(n)) return '0';
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r).replace(/0$/, '');
}
export function missionUnit(metric: string): string {
  switch (metric) {
    case 'field_hours': return 'h';
    case 'contacts': return '명';
    case 'development_amount': return '만원';
    case 'sales': return '건';
    case 'report_exists': return '건';
    default: return '';
  }
}
export function rewardLabelText(points: number, diamonds: number): string {
  const parts: string[] = [];
  if (Number(points) > 0) parts.push('+' + pointsText(points) + 'P');
  if (Number(diamonds) > 0) parts.push('+' + Math.round(Number(diamonds)) + ' 다이아');
  return parts.join(' · ');
}

// ---------------------------------------------------------------------------
// 튜토리얼 트랙 (하루 완주 · 1인 평생 1회 · 순차 단계별 해금)
//   - 완료된 단계: done(초록 체크 + 보상함으로)
//   - 현재 활성 단계 딱 1개: now(진행중 · 탭 시 스포트라이트 가이드 이동)
//   - 이후 단계: locked(잠김 · 자물쇠 · 탭 시 흔들림 안내)
// ---------------------------------------------------------------------------
export type V46TutorialStatus = 'done' | 'now' | 'locked';

/** 아직 완료하지 않은 첫 단계 키 (= 순차 해금 현재 활성 단계) */
export function nextTutorialKey(progressKeys: string[]): string {
  const have = new Set((progressKeys || []).map(String));
  return V46_TUTORIAL_CORE_KEYS.find((k) => !have.has(k)) || '';
}

export function tutorialRemainingCount(progressKeys: string[]): number {
  const have = new Set((progressKeys || []).map(String));
  return V46_TUTORIAL_CORE_KEYS.filter((k) => !have.has(k)).length;
}

export function tutorialStepOf(key: string): number {
  const m = V46_TUTORIAL_MISSIONS.find((x) => x.key === key);
  return m ? m.step : 0;
}

export interface V46TutorialView {
  quests: V46QuestCard[];
  allClear: V46QuestCard & { doneCount: number; total: number };
  doneCount: number;
  total: number;
  complete: boolean;
  totalPoints: number;
  totalDiamonds: number;
  activeKey: string;
  activeStep: number;
  progressPct: number;
  lockedCount: number;
}

export function buildTutorialView(progressKeys: string[], inboxStatus: Record<string, 'pending' | 'claimed'> = {}): V46TutorialView {
  const have = new Set((progressKeys || []).map(String));
  const activeKey = nextTutorialKey(progressKeys);
  const cardOf = (def: V46TutorialDef, bonus = false): V46QuestCard => {
    const done = have.has(def.key);
    const locked = !done && def.key !== activeKey;
    const status: V46TutorialStatus = done ? 'done' : locked ? 'locked' : 'now';
    const ib = inboxStatus[def.key] || '';
    const guide = V46_TUTORIAL_GUIDE[def.key];
    return {
      id: def.key, key: def.key, step: def.step, status, statusLabel: done ? '완료' : locked ? '아직 차례 전' : '진행 중',
      title: def.title, valueMain: def.action, valueRest: '', valueEm: '', pct: done ? 100 : 0, bar: false,
      hint: locked ? V46_TUTORIAL_LOCKED_HINT : (guide ? guide.hint : ''),
      rewardPoints: def.points, rewardDiamonds: def.diamonds, bonus,
      inboxStatus: done ? (ib || 'pending') : '', note: done ? (ib === 'claimed' ? '받았어요' : '받으러 가기') : '',
      icon: def.icon, locked, guideTarget: guide ? guide.target : '', guideKey: done || locked ? '' : def.key,
    };
  };
  const quests: V46QuestCard[] = V46_TUTORIAL_MISSIONS.map((m) => cardOf(m));
  const doneCount = V46_TUTORIAL_CORE_KEYS.filter((k) => have.has(k)).length;
  const allDone = doneCount >= 8;
  const allInbox = inboxStatus[V46_TUTORIAL_ALL_CLEAR.key] || '';
  const activeDef = V46_TUTORIAL_MISSIONS.find((m) => m.key === activeKey);
  const allClear = {
    ...cardOf(V46_TUTORIAL_ALL_CLEAR, true),
    status: (allDone ? 'done' : 'locked') as V46TutorialStatus,
    statusLabel: allDone ? '완료' : '아직 차례 전',
    locked: !allDone, guideTarget: '', guideKey: '',
    hint: allDone ? '' : '8개를 모두 마치면 열려요',
    bar: true, pct: Math.round((doneCount / 8) * 100),
    valueMain: doneCount + ' / 8개', valueRest: '', valueEm: allDone ? ' (100%)' : ' (' + Math.round((doneCount / 8) * 100) + '%)',
    inboxStatus: allDone ? (allInbox || 'pending') : '',
    note: allDone ? (allInbox === 'claimed' ? '받았어요' : '받으러 가기') : '',
    doneCount, total: 8,
  };
  return {
    quests, allClear, doneCount, total: 8, complete: allDone,
    totalPoints: V46_TUTORIAL_TOTAL.points,
    totalDiamonds: V46_TUTORIAL_TOTAL.diamonds,
    activeKey: allDone ? '' : activeKey,
    activeStep: allDone ? 8 : (activeDef ? activeDef.step : 0),
    progressPct: Math.round((doneCount / 8) * 100),
    lockedCount: Math.max(0, 8 - doneCount - (allDone ? 0 : 1)),
  };
}

// ---------------------------------------------------------------------------
// v47: 미션 빨간 알림 배지 (새 일간 미션 · 미완료 튜토리얼)
//   · 보상함 배지(수령 대기 보상 수)와 별개로 '미션' 버튼·일간 탭·튜토리얼 토글에 점등
//   · 미션 → 일간 탭을 열어 확인하면 오늘 날짜가 last_seen_daily_mission_date 로 seen 처리
// ---------------------------------------------------------------------------
export function isDailyMissionUnseen(
  board: { active?: boolean; date?: string; assignments?: any[] } | null | undefined,
  seenDate: string,
): boolean {
  if (!board || board.active !== true) return false;
  const d = String(board.date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  if (!Array.isArray(board.assignments) || board.assignments.length === 0) return false;
  return String(seenDate || '').slice(0, 10) !== d;
}

export function missionAlertCount(remainingTutorial: number, unseenDaily: boolean): number {
  // v48: 미션 빨간 배지 = (튜토리얼 미완료 ? 1 : 0) + (오늘 일간 미션 미확인 ? 1 : 0) → 최대 2
  const t = Math.max(0, Math.floor(Number(remainingTutorial) || 0)) > 0 ? 1 : 0;
  return t + (unseenDaily ? 1 : 0);
}

// ---------------------------------------------------------------------------
// 개인 맞춤 +5% 일간 미션 (1/4~ · 100% DB 자동 판정)
// ---------------------------------------------------------------------------
export interface V46DailyAssignment {
  slot: number; mission_key: string; title: string; metric: string;
  target_value: number; baseline_value: number | null;
  reward_points: number; reward_diamonds: number; reason: string; meta: any;
  progress_value: number; achieved: boolean; pct: number; event_key: string;
  inbox_status: 'pending' | 'claimed' | null;
}
/** v77: 요일별 참여형 3초 미션 (월 다짐 · 화 퀴즈 · 수 스탬프 · 목 노하우 · 금 MVP) */
export interface V77ParticipationTarget { id: string; name: string }
export interface V77Participation {
  kind: string;
  title: string;
  subtitle: string;
  reason: string;
  weekday: string;
  done: boolean;
  payload: Record<string, any>;
  reward_points: number;
  reward_diamonds: number;
  presets?: string[];
  emojis?: string[];
  targets?: V77ParticipationTarget[];
  quiz?: { id: string; question: string; options: string[] } | null;
  min_len?: number;
  max_len?: number;
  message_max_len?: number;
}
export function normalizeParticipation(raw: any): V77Participation | null {
  if (!raw || typeof raw !== 'object' || !raw.kind) return null;
  const targets = Array.isArray(raw.targets)
    ? raw.targets.map((t: any) => ({ id: String(t?.id || ''), name: String(t?.name || '팀원') })).filter((t: V77ParticipationTarget) => t.id)
    : [];
  const quiz = raw.quiz && typeof raw.quiz === 'object' && raw.quiz.id
    ? { id: String(raw.quiz.id), question: String(raw.quiz.question || ''), options: Array.isArray(raw.quiz.options) ? raw.quiz.options.map((o: any) => String(o)) : [] }
    : null;
  return {
    kind: String(raw.kind),
    title: String(raw.title || ''),
    subtitle: String(raw.subtitle || ''),
    reason: String(raw.reason || ''),
    weekday: String(raw.weekday || ''),
    done: raw.done === true,
    payload: raw.payload && typeof raw.payload === 'object' ? raw.payload : {},
    reward_points: Math.max(0, Number(raw.reward_points) || 0),
    reward_diamonds: Math.max(0, Number(raw.reward_diamonds) || 0),
    presets: Array.isArray(raw.presets) ? raw.presets.map((x: any) => String(x)) : [],
    emojis: Array.isArray(raw.emojis) ? raw.emojis.map((x: any) => String(x)) : [],
    targets,
    quiz,
    min_len: Number(raw.min_len) || 8,
    max_len: Number(raw.max_len) || 120,
    message_max_len: Number(raw.message_max_len) || 60,
  };
}

export interface V46DailyBoard {
  ok: boolean; active: boolean; preview: boolean;
  /** v77: 오늘의 참여형 3초 미션 설정 (평일만 · 주말/미리보기 전 inactive 는 null) */
  participation?: V77Participation | null;
  date: string; today?: string; name?: string; new_hire?: boolean;
  window?: { from: string; to: string; days: number };
  granted?: number; all_clear_done?: boolean;
  /** v52: 주말(토·일 KST) 휴식 — 일간 미션 미발급 */
  rest_day?: boolean;
  /** v53: 주말 [오늘 나가요] opt-in 여부 · 주말 보너스 3종 보드 여부 */
  weekend_optin?: boolean;
  weekend_bonus?: boolean;
  assignments: V46DailyAssignment[];
  loading?: boolean; error?: string; missing?: boolean;
}

export function normalizeDailyBoard(raw: any): V46DailyBoard {
  const p = Array.isArray(raw) ? (raw[0] || {}) : (raw || {});
  const list = Array.isArray(p.assignments) ? p.assignments : [];
  return {
    ok: p.ok !== false,
    active: p.active === true,
    preview: p.preview === true,
    date: String(p.date || ''),
    today: p.today ? String(p.today) : undefined,
    name: p.name ? String(p.name) : undefined,
    new_hire: p.new_hire === true,
    window: p.window && typeof p.window === 'object' ? { from: String(p.window.from || ''), to: String(p.window.to || ''), days: Number(p.window.days) || 0 } : undefined,
    granted: Number(p.granted) || 0,
    all_clear_done: p.all_clear_done === true,
    rest_day: p.rest_day === true,
    weekend_optin: p.weekend_optin === true,
    weekend_bonus: p.weekend_bonus === true,
    participation: normalizeParticipation(p.participation),
    assignments: list.map((a: any) => ({
      slot: Number(a.slot) || 0,
      mission_key: String(a.mission_key || ''),
      title: String(a.title || ''),
      metric: String(a.metric || ''),
      target_value: Number(a.target_value) || 0,
      baseline_value: a.baseline_value === null || a.baseline_value === undefined ? null : Number(a.baseline_value),
      reward_points: Math.max(0, Number(a.reward_points) || 0),
      reward_diamonds: Math.max(0, Number(a.reward_diamonds) || 0),
      reason: String(a.reason || ''),
      meta: a.meta && typeof a.meta === 'object' ? a.meta : {},
      progress_value: Math.max(0, Number(a.progress_value) || 0),
      achieved: a.achieved === true,
      pct: Math.max(0, Math.min(100, Math.round(Number(a.pct) || 0))),
      event_key: String(a.event_key || a.mission_key || ''),
      inbox_status: a.inbox_status === 'pending' || a.inbox_status === 'claimed' ? a.inbox_status : null,
    })).sort((x: V46DailyAssignment, y: V46DailyAssignment) => x.slot - y.slot),
  };
}

function dailyValueParts(a: V46DailyAssignment): { main: string; rest: string; em: string } {
  const unit = missionUnit(a.metric);
  const prog = a.metric === 'field_hours' ? numText(a.progress_value)
    : a.metric === 'development_amount' ? numText(a.progress_value)
    : String(Math.round(a.progress_value));
  const target = a.metric === 'field_hours' || a.metric === 'development_amount' ? numText(a.target_value) : String(Math.round(a.target_value));
  if (a.metric === 'all_clear') {
    return { main: String(Math.round(a.progress_value)) + ' / ' + Math.round(a.target_value) + '개', rest: '', em: '' };
  }
  return { main: prog + unit, rest: ' / ' + target + unit, em: (a.achieved ? ' (100%)' : ' (' + a.pct + '%)') };
}

export interface V46DailyView {
  active: boolean; preview: boolean; date: string; name: string; newHire: boolean;
  windowDays: number; granted: number; allClearDone: boolean;
  /** v77: 오늘의 참여형 3초 미션 설정 */
  participation: V77Participation | null;
  /** v52: 주말 휴식 카드 */ restDay: boolean;
  /** v53 #6: 주말 [오늘 나가요] 보너스 모드 */ weekendBonus: boolean;
  /** v52: 필드 시간 목표 모드 — grow(+5%, 상한 4.0h) / hold(평균 4.0h 이상 지금 페이스 유지) */
  fieldMode: 'grow' | 'hold' | '';
  quests: V46QuestCard[]; bonus: V46QuestCard; doneCount: number; total: number;
  totalPoints: number; totalDiamonds: number;
}

export function buildDailyView(board: V46DailyBoard | null | undefined): V46DailyView {
  const b = board || ({ ok: true, active: false, preview: false, date: '', assignments: [] } as V46DailyBoard);
  const quests: V46QuestCard[] = [];
  let bonus: V46QuestCard | null = null;
  let doneCount = 0, totalPoints = 0, totalDiamonds = 0;
  for (const a of b.assignments || []) {
    const v = dailyValueParts(a);
    const inboxStatus: 'pending' | 'claimed' | '' = a.achieved ? (a.inbox_status || (a.slot === 1 ? '' : 'pending')) : '';
    const isPart = a.metric === 'participation';
    const card: V46QuestCard = {
      id: a.mission_key || ('slot' + a.slot), slot: a.slot, key: a.mission_key,
      status: a.achieved ? 'done' : 'now', statusLabel: a.achieved ? '완료' : '진행 중',
      title: a.title, valueMain: v.main, valueRest: v.rest, valueEm: v.em, pct: a.achieved ? 100 : a.pct,
      bar: !isPart,
      hint: a.reason, rewardPoints: a.reward_points, rewardDiamonds: a.reward_diamonds,
      bonus: a.slot === 4, inboxStatus, special: isPart ? 'participation' : '',
      note: a.achieved ? (inboxStatus === 'claimed' ? '받았어요' : (inboxStatus === 'pending' ? '받으러 가기' : '오늘 일지 보상 받았어요')) : '',
      icon: (a.meta && (a.meta.icon as V46RewardIconKey)) || (a.slot === 1 ? 'check' : a.slot === 2 ? 'bolt' : a.slot === 3 ? 'target' : 'sparkle'),
    };
    if (a.slot === 4) bonus = card;
    else { quests.push(card); if (a.achieved) doneCount += 1; }
    totalPoints += card.rewardPoints; totalDiamonds += card.rewardDiamonds;
  }
  if (!bonus) {
    bonus = {
      id: 'all_clear', slot: 4, status: 'now', statusLabel: '진행 중', title: '오늘 3개 다 달성하면 보너스',
      valueMain: doneCount + ' / 3개', valueRest: '', valueEm: '', pct: Math.round((doneCount / 3) * 100), bar: true,
      hint: '3개 모두 달성하면 자동으로 받아요', rewardPoints: 50, rewardDiamonds: 10, bonus: true,
      inboxStatus: '', note: '', icon: 'sparkle',
    };
  }
  return {
    active: b.active, preview: b.preview, date: b.date, name: b.name || '', newHire: b.new_hire === true,
    windowDays: Number(b.window?.days) || 0, granted: Number(b.granted) || 0, allClearDone: bonus.status === 'done',
    participation: b.participation || null,
    restDay: b.rest_day === true,
    weekendBonus: b.rest_day !== true && b.weekend_bonus === true,
    fieldMode: (() => {
      const f = (b.assignments || []).find((a) => a.metric === 'field_hours');
      const m = f && f.meta ? String(f.meta.mode || '') : '';
      return m === 'hold' ? 'hold' : (f ? 'grow' : '');
    })(),
    quests, bonus, doneCount, total: quests.length, totalPoints, totalDiamonds,
  };
}

/** v52: 주말 휴식 카드 — 다음 월요일 날짜 라벨 (예: 2027-01-09 → '1/11 (월)') */
export function nextWeekdayMissionLabel(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '월요일';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = d.getUTCDay();
  const add = (8 - dow) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + add);
  return v46DateLabel(d.toISOString().slice(0, 10));
}

/** 날짜 라벨: 2027-01-04 → '1/4 (월)' */
export function v46DateLabel(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return String(dateStr || '');
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
  return Number(m[2]) + '/' + Number(m[3]) + ' (' + dow + ')';
}
