// v31 보상 아이콘 키 규칙 — 이모지 대신 직접 디자인한 글로시 SVG(RewardIcon)로 렌더한다.
// - 보상함·보상 연출·퇴근 보상은 유니코드 이모지를 화면에 그리지 않는다.
// - DB 기존 행에 이모지 icon(폭죽 등)이 남아 있어도 여기서 의미 키로 바꾼 뒤 SVG 로 그린다.

export type RewardIconKey =
  | 'gift'
  | 'trophy'
  | 'target'
  | 'bolt'
  | 'coin'
  | 'diamond'
  | 'unlock'
  | 'frame'
  | 'sparkle'
  | 'check'
  | 'moon';

export const REWARD_ICON_KEYS: RewardIconKey[] = [
  'gift', 'trophy', 'target', 'bolt', 'coin', 'diamond', 'unlock', 'frame', 'sparkle', 'check', 'moon',
];

// 코드 포인트 숫자로만 적는다 — 소스와 빌드 산출물(dist) 어디에도 이모지 글리프가 남지 않는다.
const EMOJI_CODE_TO_KEY: Array<[number, RewardIconKey]> = [
  [0x1F389, 'sparkle'], // fireworks
  [0x2728, 'sparkle'],  // sparkles
  [0x1F31F, 'sparkle'], // glowing star
  [0x2B50, 'sparkle'],  // star
  [0x1F525, 'sparkle'], // fire
  [0x1F381, 'gift'],    // wrapped gift
  [0x1F4E6, 'gift'],    // package
  [0x1F3C6, 'trophy'],  // trophy
  [0x1F947, 'trophy'],  // 1st place medal
  [0x1F3AF, 'target'],  // direct hit
  [0x26A1, 'bolt'],     // high voltage
  [0x1F4A5, 'bolt'],    // collision
  [0x1FA99, 'coin'],    // coin
  [0x1F4B0, 'coin'],    // money bag
  [0x1F4B5, 'coin'],    // dollar banknote
  [0x1F48E, 'diamond'], // gem stone
  [0x1F537, 'diamond'], // large blue diamond
  [0x1F513, 'unlock'],  // open lock
  [0x1F512, 'unlock'],  // lock
  [0x1F3A8, 'frame'],   // artist palette
  [0x1F5BC, 'frame'],   // framed picture
  [0x2705, 'check'],    // check mark button
  [0x2714, 'check'],    // heavy check mark
  [0x1F319, 'moon'],    // crescent moon
];

const EMOJI_TO_KEY: Record<string, RewardIconKey> = {};
for (const [cp, key] of EMOJI_CODE_TO_KEY) EMOJI_TO_KEY[String.fromCodePoint(cp)] = key;
EMOJI_TO_KEY['P'] = 'coin';

const EMOJI_STRIP = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;

/** DB 제목·설명에 남은 이모지 글리프를 걷어낸다(보상함 화면에 이모지 0건). */
export function stripRewardEmoji(raw: unknown): string {
  return String(raw ?? '').replace(EMOJI_STRIP, '').replace(/\s{2,}/g, ' ').trim();
}

/** 어떤 값(의미 키·이모지·임의 문자열)이든 보상 SVG 키 하나로 정규화한다. */
export function rewardIconKey(raw: unknown, fallback: RewardIconKey = 'gift'): RewardIconKey {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  if ((REWARD_ICON_KEYS as string[]).includes(s)) return s as RewardIconKey;
  const chars = Array.from(s);
  for (let i = 0; i < chars.length; i += 1) {
    const two = chars[i] + (chars[i + 1] || '');
    if (EMOJI_TO_KEY[two]) return EMOJI_TO_KEY[two];
    const one = EMOJI_TO_KEY[chars[i]];
    if (one) return one;
  }
  return fallback;
}
