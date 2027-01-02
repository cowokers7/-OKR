// 💬 10종 캐릭터 성격별 1줄 로비 말풍선 + 실데이터 연동 대사
// - v49: 로비 진입 첫 말풍선은 항상 시간대(6구간 KST 05–08/08–11/11–14/14–18/18–22/22–05) ·
//        요일(월/금/주말) · 재방문(3일 이상) 인사. 미션/일지 데이터 넛지는 말풍선을 탭한 뒤 2~3번째부터 순환한다.
// - 기본 대사: 동물 성격별 5개씩 (밝고 자연스러운 1줄 존댓말 · 금지어 0건)
// - 실데이터 대사: 본인(isSelf)일 때만! 확인할 미션 → 받을 보상(보상함) → 오늘 일지(17시 이후 우선) → 어제 세일즈 3건+ → 월간 목표 80~99%
// - 타인 캐릭터 구경 중(!isSelf)에는 그 동물의 성격별 일반 인사만 노출 (보상·일지 넛지·금액·건수 0건)
import { salesCountLabel } from './v45';

export type QuoteAction = 'missions' | 'rewards' | 'upload' | 'okr' | null;
export type QuoteSource = 'data' | 'greeting';
export type TimeBucket = 'early' | 'morning' | 'lunch' | 'afternoon' | 'evening' | 'night';

export interface CharacterQuote {
  id: string;
  text: string;
  action: QuoteAction;
  source: QuoteSource;
  avatarId: string;
}

export interface QuoteInput {
  avatarId: string;
  isSelf: boolean;
  now?: Date;
  /** 본인 화면: 확인할 미션 개수 (미션 배지) */
  missionBadge?: number;
  /** 본인 화면: 받을 보상 개수 (보상함 배지 · v50) */
  rewardInboxBadge?: number;
  /** 본인 화면: 오늘 업무일지 작성 여부 */
  hasTodayReport?: boolean;
  /** 본인 화면: 어제 세일즈 건수 */
  yesterdaySales?: number;
  /** 본인 화면: 이번 달 월간 목표 달성률(%). 현재 달이 아니면 null */
  monthlyRatePercent?: number | null;
  /** 본인 화면: 08–11시 인사에 쓸 이름 (없으면 생략) */
  memberName?: string;
  /** 본인 화면: 마지막 접속일로부터 지난 일수 (3일 이상이면 재방문 인사) */
  returningDays?: number;
  /** 직전 말풍선 id — 탭할 때 같은 대사 반복 회피용 */
  previousId?: string;
  /** 데이터 대사가 없을 때 기본 대사 순환 시드 (날짜 등) */
  seed?: number;
}

export const CHARACTER_IDS = ['shiba', 'lion', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah'] as const;

export const CHARACTER_DEFAULT_QUOTES: Record<string, string[]> = {
  shiba: [
    '오늘도 꼬리 흔들며 힘차게 가요!',
    '마루가 먼저 뛰어갈게요, 따라오시개!',
    '활짝 웃고 눈을 맞추면 반은 열려요!',
    '첫 마디는 짧게, 상대 이야기부터!',
    '진심 칭찬 한마디가 제일 잘 통해요!',
  ],
  lion: [
    '왕의 컨디션이네요, 갑시다.',
    '오늘도 씩씩하게, 뒤는 제가 지킬게요.',
    '선택은 상대에게, 제안은 자신 있게!',
    '망설이면 공감 먼저, 한 번 더 가볍게!',
    '마지막 인사까지 좋은 인상, 진짜 실력!',
  ],
  panda: [
    '천천히 가도 괜찮아요, 꾸준히 가요.',
    '대나무 한 입 삼키고 같이 가요.',
    '서두르지 말고 같은 페이스로 가요.',
    '거절은 내 탓 아니에요. 꾸준히 가요!',
    '느려도 멈추지 않으면 다 와요.',
  ],
  fox: [
    '흐름 좋아요, 오늘 각 잡혔네.',
    '제가 눈치껏 길을 찾아드릴게요.',
    '고개 끄덕이면 관심 있다는 신호예요!',
    '타이밍이 생명! 데드타임은 줄여요.',
    '핵심만 짧고 쉽게 전하면 귀가 열려요!',
  ],
  wolf: [
    '말보다 기록으로 보이죠.',
    '흔들림 없이, 오늘도 묵묵히 갑니다.',
    '제시간에 현장에 서는 게 실력이에요.',
    '준비물 챙기면 하루가 가벼워져요.',
    '오늘 최선을 다하면 내일이 단단해요!',
  ],
  bear: [
    '든든하게 오늘도 한 걸음!',
    '서두르지 않아도, 묵직하게 갑니다.',
    '힘든 날도 곁에서 같이 버텨 줄게요.',
    '표정 하나만 밝혀도 하루가 달라져요!',
    '결과와 상관없이 마지막 인사는 밝게!',
  ],
  owl: [
    '데이터 보니까 오늘 감 좋네요.',
    '차분히 하나씩 보면 답이 보여요.',
    '동네마다 통하는 곳이 달라요. 동선부터!',
    '질문엔 공감 먼저, 답은 짧고 쉽게요.',
    '조급할수록 상대 속도에 맞춰 말해요.',
  ],
  eagle: [
    '시야 넓게, 오늘은 크게 갑시다!',
    '높은 곳에서 보면 길이 한눈에 보여요!',
    '결정은 시민이, 시도는 내가! 자신 있게!',
    '첫 출금 안내까지 챙기면 완벽해요!',
    '말한 뒤엔 잠깐, 상대 대답을 들어요.',
  ],
  tiger: [
    '어흥! 오늘도 시도 횟수를 쌓아요!',
    '기세가 오르면 못 막아요, 가죠!',
    '많이 두드릴수록 확률이 따라와요!',
    '목표는 높게, 기본기부터 차근차근!',
    '타이 기운 받아서 어제의 나보다 더!',
  ],
  cheetah: [
    '오픈런 시동 걸었어요!',
    '준비됐으면 바로 출발, 속도 붙여요!',
    '문 열자마자 활짝 웃으며 인사해요!',
    '망설이면 놓쳐요, 첫 타이밍에 말 걸기!',
    '텐션 최고조! 짧고 쉽게, 빠르게 갑니다!',
  ],
};

// v49 시간대 첫인사 (KST 6구간) — 오프너 1줄 · 로비 첫 말풍선 공용. 08–11시만 {name} 포함(없으면 생략)
export const TIME_GREETINGS: Record<TimeBucket, string[]> = {
  early: ['이른 아침이에요. 서두르지 말고 시작해요.'],
  morning: ['좋은 아침이에요, {name}님. 오늘도 가볍게 시작해요.'],
  lunch: ['점심때예요. 밥 챙겨 먹고 오후도 천천히 가요.'],
  afternoon: ['오후예요. 남은 하루도 무리하지 말아요.'],
  evening: ['오늘 하루도 수고 많았어요. 이제 좀 쉬어요.'],
  night: ['늦은 시간이에요. 오늘 일은 여기까지 두고 푹 쉬세요.'],
};

// v49 요일 인사 (월/금/주말)
export const WEEKDAY_GREETINGS = {
  monday: '월요일이에요. 한 주 천천히 시작해요.',
  friday: '금요일이에요. 이번 주 수고 많았어요.',
  weekend: '주말이에요. 오늘도 편하게 시작해요.',
};

// v49 재방문 인사 (3일 이상 미접속)
export const RETURNING_GREETING = '오랜만이에요. 그동안 잘 지냈어요?';
export const RETURNING_DAYS_THRESHOLD = 3;
export const LAST_VISIT_KEY = 'champions-last-visit-date';

export const FORBIDDEN_WORDS = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];

/** KST(UTC+9) 시(hour) 0~23 */
export function kstHourOf(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 3600 * 1000).getUTCHours();
}

/** KST 날짜 YYYY-MM-DD */
export function kstDateOf(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** KST 요일 (0=일 · 1=월 · 5=금 · 6=토) */
export function kstWeekdayOf(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 3600 * 1000).getUTCDay();
}

/** v49 KST 6구간: 05–08 이른 아침 / 08–11 아침 / 11–14 점심 / 14–18 오후 / 18–22 저녁 / 22–05 늦은 밤 */
export function timeBucketOf(now: Date = new Date()): TimeBucket {
  const h = kstHourOf(now);
  if (h >= 5 && h < 8) return 'early';
  if (h >= 8 && h < 11) return 'morning';
  if (h >= 11 && h < 14) return 'lunch';
  if (h >= 14 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

/** v49 시간대 인사 1줄 (오프너 스플래시 · 로비 첫 말풍선) — {name} 은 있을 때만 넣는다 */
export function timeGreetingOf(now: Date = new Date(), name: string = ''): string {
  const raw = TIME_GREETINGS[timeBucketOf(now)][0];
  if (!raw.includes('{name}')) return raw;
  const nm = String(name || '').trim();
  return nm ? raw.replace('{name}', nm) : raw.replace(/,\s*\{name\}님\./, '.');
}

/** v49 요일 인사 (월요일 · 금요일 · 주말), 해당 없으면 '' */
export function weekdayGreetingOf(now: Date = new Date()): string {
  const d = kstWeekdayOf(now);
  if (d === 1) return WEEKDAY_GREETINGS.monday;
  if (d === 5) return WEEKDAY_GREETINGS.friday;
  if (d === 0 || d === 6) return WEEKDAY_GREETINGS.weekend;
  return '';
}

function avatarIdOf(avatarId: string): string {
  return CHARACTER_DEFAULT_QUOTES[avatarId] ? avatarId : 'shiba';
}

/**
 * 현재 상태로 만들 수 있는 말풍선 후보 목록 (우선순위 순).
 * - 타인(!isSelf): 그 동물 성격별 기본 인사만.
 * - 본인(isSelf): [첫인사(재방문 → 요일 → 시간대)] → 데이터 대사(확인할 미션 → 받을 보상 → [17시+ 일지] → 어제 세일즈 → 월간 목표 → [17시 전 일지])
 *   → 나머지 인사 변형 → 기본 대사.
 *   → 진입 첫 말풍선은 항상 인사(source:'greeting'), 데이터 넛지는 탭 후 2~3번째부터 순환한다.
 */
export function buildQuoteCandidates(input: QuoteInput): CharacterQuote[] {
  const id = avatarIdOf(input.avatarId);
  const base = CHARACTER_DEFAULT_QUOTES[id].map((text, i) => ({
    id: id + '-base-' + i,
    text,
    action: null as QuoteAction,
    source: 'greeting' as QuoteSource,
    avatarId: id,
  }));
  if (!input.isSelf) return base;

  const now = input.now || new Date();
  const hour = kstHourOf(now);
  const bucket = timeBucketOf(now);
  const data: CharacterQuote[] = [];
  const missionBadge = Math.max(0, Math.floor(Number(input.missionBadge) || 0));
  const rewardInboxBadge = Math.max(0, Math.floor(Number(input.rewardInboxBadge) || 0));
  const yesterdaySales = Math.max(0, Math.floor(Number(input.yesterdaySales) || 0));
  const pct = Number.isFinite(Number(input.monthlyRatePercent)) && input.monthlyRatePercent !== null ? Number(input.monthlyRatePercent) : null;
  const journalMissing = input.hasTodayReport === false;

  // v50: missionBadge 는 '미션' 배지이므로 미션 확인으로 안내하고, 보상함 배지(rewardInboxBadge)는 따로 '받을 보상'으로 분리한다
  if (missionBadge > 0) {
    data.push({
      id: 'data-mission',
      text: '확인할 미션이 ' + missionBadge + '개 있어요.',
      action: 'missions',
      source: 'data',
      avatarId: id,
    });
  }
  if (rewardInboxBadge > 0) {
    data.push({
      id: 'data-reward',
      text: '받을 보상이 ' + rewardInboxBadge + '개 있어요.',
      action: 'rewards',
      source: 'data',
      avatarId: id,
    });
  }
  const journalQuote: CharacterQuote = {
    id: 'data-journal',
    text: hour >= 17 ? '오늘 일지 남기고 하루 마무리해요.' : '틈날 때 오늘 일지 남겨 둬요.',
    action: 'upload',
    source: 'data',
    avatarId: id,
  };
  // 17시 이후엔 일지 미작성 넛지를 바로 앞 우선순위로
  if (journalMissing && hour >= 17) data.push(journalQuote);
  if (yesterdaySales >= 3) {
    data.push({
      id: 'data-sales',
      text: '어제 ' + yesterdaySales + '건 세일즈 — ' + salesCountLabel(yesterdaySales) + '. 오늘도 이 페이스로 가요.',
      action: null,
      source: 'data',
      avatarId: id,
    });
  }
  if (pct !== null && pct >= 80 && pct < 100) {
    data.push({
      id: 'data-monthly',
      text: pct >= 87
        ? '월간 목표 ' + Math.round(pct) + '%, 거의 다 왔어요.'
        : '월간 목표 ' + Math.round(pct) + '%예요. 남은 기간 동안 조금씩 채워요.',
      action: 'okr',
      source: 'data',
      avatarId: id,
    });
  }
  if (journalMissing && hour < 17) data.push(journalQuote);

  // v49 첫인사: 재방문(3일+) → 요일(월/금/주말) → 시간대(6구간)
  const returningDays = Math.max(0, Math.floor(Number(input.returningDays) || 0));
  const greetingList: CharacterQuote[] = [];
  if (returningDays >= RETURNING_DAYS_THRESHOLD) {
    greetingList.push({ id: 'greet-return', text: RETURNING_GREETING, action: null, source: 'greeting', avatarId: id });
  }
  const dayText = weekdayGreetingOf(now);
  if (dayText) {
    const dow = kstWeekdayOf(now);
    const dayKey = dow === 1 ? 'mon' : dow === 5 ? 'fri' : 'weekend';
    greetingList.push({ id: 'greet-weekday-' + dayKey, text: dayText, action: null, source: 'greeting', avatarId: id });
  }
  greetingList.push({ id: 'greet-time-' + bucket, text: timeGreetingOf(now, input.memberName || ''), action: null, source: 'greeting', avatarId: id });

  const primary = greetingList[0];
  const extras = greetingList.slice(1);
  return [primary, ...data, ...extras, ...base];
}

/**
 * 말풍선 1개 선택.
 * - previousId 없음: 본인 화면은 항상 첫인사(후보 0번), 타인 화면은 seed 순환 기본 인사.
 * - previousId 있음(탭): 후보를 순환하며 직전 대사는 건너뛴다. (2번째부터 데이터 넛지 순환)
 */
export function pickCharacterQuote(input: QuoteInput): CharacterQuote {
  const candidates = buildQuoteCandidates(input);
  const prev = input.previousId || '';
  if (prev) {
    const idx = candidates.findIndex((c) => c.id === prev);
    if (idx >= 0) {
      if (candidates.length > 1) return candidates[(idx + 1) % candidates.length];
      return candidates[0];
    }
    const firstOther = candidates.find((c) => c.id !== prev);
    return firstOther || candidates[0];
  }
  if (input.isSelf) return candidates[0];
  const seed = Math.abs(Math.floor(Number(input.seed) || 0));
  return candidates[seed % candidates.length];
}
