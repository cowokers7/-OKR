// 💬 10종 캐릭터 성격별 1줄 로비 말풍선 + 실데이터 연동 대사
// - 기본 대사: 동물 성격별 5개씩 (밝고 자연스러운 1줄 존댓말 · 금지어 0건)
// - 실데이터 대사: 본인(isSelf)일 때만! 미션 보상 → 오늘 일지(17시 이후 우선) → 어제 세일즈 3건+ → 월간 목표 80~99%
// - 타인 캐릭터 구경 중(!isSelf)에는 그 동물의 성격별 일반 인사만 노출 (보상·일지 넛지·금액·건수 0건)

export type QuoteAction = 'missions' | 'upload' | 'okr' | null;
export type QuoteSource = 'data' | 'greeting';
export type TimeBucket = 'morning' | 'lunch' | 'afternoon' | 'evening';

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
  /** 본인 화면: 받을 보상 개수 (미션 배지) */
  missionBadge?: number;
  /** 본인 화면: 오늘 업무일지 작성 여부 */
  hasTodayReport?: boolean;
  /** 본인 화면: 어제 세일즈 건수 */
  yesterdaySales?: number;
  /** 본인 화면: 이번 달 월간 목표 달성률(%). 현재 달이 아니면 null */
  monthlyRatePercent?: number | null;
  /** 직전 말풍선 id — 탭할 때 같은 대사 반복 회피용 */
  previousId?: string;
  /** 데이터 대사가 없을 때 기본 대사 순환 시드 (날짜 등) */
  seed?: number;
}

export const CHARACTER_IDS = ['shiba', 'lion', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah'] as const;

export const CHARACTER_DEFAULT_QUOTES: Record<string, string[]> = {
  shiba: [
    '오늘도 꼬리 흔들며 한 건 가요!',
    '마루가 먼저 뛰어갈게요, 따라오시개!',
    '첫눈이 마주치면 활짝 웃어요! 경계심이 스르르 풀려요.',
    '첫 마디는 짧고 다정하게, 상대 이야기부터 들어요!',
    '진심 어린 칭찬 한 마디가 오늘의 가장 큰 자극이에요!',
  ],
  lion: [
    '왕의 컨디션이네요, 갑시다.',
    '오늘도 씩씩하게, 뒤는 제가 지킬게요.',
    '마무리는 상대 선택을 존중하며 자신 있게, 한 걸음 앞으로!',
    '망설이면 공감 한마디 건네고, 가볍게 다시 제안해요.',
    '마지막 인사까지 좋은 인상, 그게 진짜 실력이죠!',
  ],
  panda: [
    '천천히 가도 목표는 먹죠~',
    '대나무 한 입 삼키고 같이 가요~',
    '서두르지 않아도 돼요. 꾸준히 같은 페이스가 이겨요.',
    '거절은 개인적으로 받지 마요. 어제의 나보다 나아지면 충분해요.',
    '느리게 시작해도 괜찮아요. 끝에서 빠르게 달려요~',
  ],
  fox: [
    '흐름 좋아요, 오늘 각 잡혔네.',
    '제가 눈치껏 길을 찾아드릴게요.',
    '눈을 반짝이고 고개를 끄덕이면 지금이 기회란 신호예요!',
    '타이밍이 생명이죠. 데드타임 없이 다음 한 분에게!',
    '핵심만 콕 짚어 짧고 쉽게 전하면 귀가 활짝 열려요.',
  ],
  wolf: [
    '말보다 기록으로 보이죠.',
    '흔들림 없이, 오늘 판을 흔들어 보죠.',
    '정한 시간에 제때 서기, 그게 하루의 주도권이에요.',
    '서류·동선·목표 미리 챙기면 현장이 가벼워져요.',
    '오늘 최선을 다하면 내일의 나는 더 단단해요.',
  ],
  bear: [
    '든든하게 오늘도 한 걸음!',
    '서두르지 않아도, 묵직하게 갑니다.',
    '힘든 날도 곁에서 같이 버텨 줄게요.',
    '긍정 태도 하나만 챙기면 하루가 달라져요.',
    '마지막 인사는 결과와 상관없이 좋은 표정으로 남겨요!',
  ],
  owl: [
    '데이터 보니까 오늘 감 좋네요.',
    '차분히 하나씩 보면 답이 보여요.',
    '구역마다 강점이 달라요. 동선을 먼저 그리고 출발해요.',
    '질문을 듣고 공감 먼저, 그다음에 짧고 쉽게 답해요.',
    '조급할수록 한 박자 쉬고, 상대 속도에 맞춰 말해요.',
  ],
  eagle: [
    '시야 트였어요, 크게 갑시다!',
    '높이 날아서 한 번에 내려다봐요.',
    '결정은 고객이, 시도는 내가! 자신 있게 제안해요.',
    '첫 출금·정기 후원·소식지까지 챙기면 든든해요.',
    '말한 뒤엔 잠깐 기다려요. 상대 대답을 들어야 하니까요.',
  ],
  tiger: [
    '어흥! 오늘도 시도 횟수를 쌓아 봅시다!',
    '기세가 오르면 못 막아요, 가죠!',
    '거절이 많을수록 성공에 가까워지는 게 평균의 법칙이에요!',
    '목표는 넉넉하게 잡고, 기본기부터 꼼꼼히 챙겨요!',
    '타이 기운 받아서 어제의 나보다 한 걸음 더 나아가요!',
  ],
  cheetah: [
    '오픈런 시동 걸었어요!',
    '준비됐으면 바로 출발, 속도 붙여요!',
    '문 열자마자 웃음·눈맞춤·열정으로 첫인사!',
    '망설이면 놓쳐요, 첫 타이밍에 가볍게 말 걸어요!',
    '텐션 최고조! 짧고 쉽게, 오늘 진짜 빠르게 갑니다!',
  ],
};

// 시간대별 인사 (본인 화면에서 기본 대사 사이에 섞임 · 안전한 일반 인사)
export const TIME_GREETINGS: Record<TimeBucket, string[]> = {
  morning: [
    '좋은 아침이에요! 오늘 컨디션 어때요?',
    '아침 첫 인사, 웃음·눈맞춤·열정으로 열어 볼까요?',
    '상쾌한 아침이네요, 준비물 챙기고 힘차게 시작해요!',
  ],
  lunch: [
    '점심 맛있게 드시고 힘내요!',
    '한 숟갈 든든히 채우고 다시 갑시다!',
    '점심 후엔 잠깐 쉬어 가며 오후 동선을 그려 봐요.',
  ],
  afternoon: [
    '나른한 오후, 한 번 더 달려볼까요?',
    '오후엔 상대 톤·속도에 맞춰 말해 보면 더 잘 통해요!',
    '오후 슬럼프는 웃음 한 번으로 날려요!',
  ],
  evening: [
    '오늘 하루 수고 많으셨어요!',
    '마지막 한 분에게도 좋은 인상으로 인사하고 마무리해요!',
    '집에 가기 전에 오늘 잘 통한 한 마디 적어 둬요!',
  ],
};

export const FORBIDDEN_WORDS = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];

/** KST(UTC+9) 시(hour) 0~23 */
export function kstHourOf(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 3600 * 1000).getUTCHours();
}

/** KST 날짜 YYYY-MM-DD */
export function kstDateOf(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 오전 6~11 / 점심 11~14 / 오후 14~18 / 저녁 18~6 */
export function timeBucketOf(now: Date = new Date()): TimeBucket {
  const h = kstHourOf(now);
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 14) return 'lunch';
  if (h >= 14 && h < 18) return 'afternoon';
  return 'evening';
}

function avatarIdOf(avatarId: string): string {
  return CHARACTER_DEFAULT_QUOTES[avatarId] ? avatarId : 'shiba';
}

/**
 * 현재 상태로 만들 수 있는 말풍선 후보 목록 (우선순위 순).
 * - 타인(!isSelf): 그 동물 성격별 기본 인사만.
 * - 본인(isSelf): 데이터 대사(미션 → [17시+ 일지] → 어제 세일즈 → 월간 목표 → [17시 전 일지]) + 기본 대사 + 시간대 인사.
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
  const yesterdaySales = Math.max(0, Math.floor(Number(input.yesterdaySales) || 0));
  const pct = Number.isFinite(Number(input.monthlyRatePercent)) ? Number(input.monthlyRatePercent) : null;
  const journalMissing = input.hasTodayReport === false;

  if (missionBadge > 0) {
    data.push({
      id: 'data-mission',
      text: '받을 보상 ' + missionBadge + '개 준비됐어요! 눌러서 챙겨요',
      action: 'missions',
      source: 'data',
      avatarId: id,
    });
  }
  const journalQuote: CharacterQuote = {
    id: 'data-journal',
    text: '오늘 일지 올리고 내일의 나를 준비해요',
    action: 'upload',
    source: 'data',
    avatarId: id,
  };
  // 17시 이후엔 일지 미작성 넛지를 바로 앞 우선순위로
  if (journalMissing && hour >= 17) data.push(journalQuote);
  if (yesterdaySales >= 3) {
    data.push({
      id: 'data-sales',
      text: '어제 ' + yesterdaySales + '건 달성! 꾸준함이 평균을 이겨요, 오늘도 가요!',
      action: null,
      source: 'data',
      avatarId: id,
    });
  }
  if (pct !== null && pct >= 80 && pct < 100) {
    data.push({
      id: 'data-monthly',
      text: '월간 목표 ' + Math.round(pct) + '%! 한 끗 남았어요, 오늘도 가요!',
      action: 'okr',
      source: 'data',
      avatarId: id,
    });
  }
  if (journalMissing && hour < 17) data.push(journalQuote);

  const greetings = TIME_GREETINGS[bucket].map((text, i) => ({
    id: 'greet-' + bucket + '-' + i,
    text,
    action: null as QuoteAction,
    source: 'greeting' as QuoteSource,
    avatarId: id,
  }));
  return [...data, ...base, ...greetings];
}

/**
 * 말풍선 1개 선택.
 * - previousId 없음: 데이터 대사가 있으면 최우선 데이터 대사, 없으면 seed 순환 기본 인사.
 * - previousId 있음(탭): 후보를 순환하며 직전 대사는 건너뛴다.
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
  const firstData = candidates.find((c) => c.source === 'data');
  if (firstData) return firstData;
  const seed = Math.abs(Math.floor(Number(input.seed) || 0));
  return candidates[seed % candidates.length];
}
