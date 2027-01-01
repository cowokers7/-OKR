// v55 — 4종 시간대별 브롤 에너지 오프너 + 실시간 골드 로딩 바 + 상단바 최적화
// 순수 함수 모음(테스트·번들 공용): 시간대 판정 · 에셋 경로 · 상단바(theme-color) 색 · 진행률 단계

export type OpenerVariant = 'morning' | 'day' | 'evening' | 'night';

export const OPENER_VARIANTS: OpenerVariant[] = ['morning', 'day', 'evening', 'night'];

/** 4종 시간대 오프너 WebP (810×1440 · 9:16 · public/opener/) */
export const OPENER_ASSET: Record<OpenerVariant, string> = {
  morning: '/opener/morning.webp',
  day: '/opener/day.webp',
  evening: '/opener/evening.webp',
  night: '/opener/night.webp',
};

/** 오프너 시간대별 상단 바(theme-color) — 각 이미지 최상단 배경 대표색 */
export const OPENER_THEME_COLOR: Record<OpenerVariant, string> = {
  morning: '#b1d5e5',
  day: '#1858af',
  evening: '#333c63',
  night: '#1b203c',
};

/** 오프너가 닫힌 뒤 복원하는 기존 로비 테마색(v54 포우 아이콘 외곽 로열블루) */
export const LOBBY_THEME_COLOR = '#133382';

/** 시간대별 한국어 라벨(미리보기·접근성용) */
export const OPENER_LABEL: Record<OpenerVariant, string> = {
  morning: '아침',
  day: '낮',
  evening: '저녁',
  night: '밤',
};

function isOpenerVariant(v: string): v is OpenerVariant {
  return v === 'morning' || v === 'day' || v === 'evening' || v === 'night';
}

/**
 * KST 시(hour) 기준 오프너 종류
 *  6 <= h < 11 → morning / 11 <= h < 17 → day / 17 <= h < 21 → evening / 그 외 → night
 */
export function openerVariantForHour(hour: number): OpenerVariant {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'day';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

/**
 * 접속 시각(KST) 기준 자동 선택 + `?opener=morning|day|evening|night` 쿼리(테스트·미리보기용) 우선.
 */
export function getOpenerVariant(now: Date = new Date(), search: string = ''): OpenerVariant {
  const q = String(search || '');
  const m = /[?&]opener=([a-zA-Z]+)/.exec(q);
  if (m) {
    const v = m[1].toLowerCase();
    if (isOpenerVariant(v)) return v;
  }
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  return openerVariantForHour(kst.getUTCHours());
}

export function openerThemeColorOf(variant: OpenerVariant): string {
  return OPENER_THEME_COLOR[variant] || LOBBY_THEME_COLOR;
}

/** 실시간 로딩 바 단계(0~100 목표) — 실제 초기화 진행에 맞춰 올라간다 */
export const OPENER_PROGRESS = {
  boot: 10,
  image: 34,
  auth: 52,
  profile: 70,
  data: 100,
} as const;

export interface OpenerProgressInput {
  imgLoaded?: boolean;
  authChecked?: boolean;
  hasSession?: boolean;
  hasProfile?: boolean;
  dataSettled?: boolean;
}

/**
 * 현재 초기화 상태로 향하는 목표 진행률(0~100).
 * - 이미지 로드 → 인증 확인 → 프로필/캐시 → 데이터 로드 완료 순으로 차오른다.
 * - 로그인 전(세션 없음)이면 인증 확인 직후 바로 완료 목표로 간다.
 */
export function openerProgressTarget(input: OpenerProgressInput): number {
  if (!input.imgLoaded) return OPENER_PROGRESS.boot;
  if (!input.authChecked) return OPENER_PROGRESS.image;
  if (!input.hasSession) return OPENER_PROGRESS.data;
  if (!input.hasProfile) return OPENER_PROGRESS.auth;
  if (!input.dataSettled) return OPENER_PROGRESS.profile;
  return OPENER_PROGRESS.data;
}

/** 다음 프레임 진행률: 목표로 부드럽게 감속(ease-out) 수렴 */
export function stepOpenerProgress(current: number, target: number): number {
  const p = Math.max(0, Math.min(100, Number(current) || 0));
  const t = Math.max(0, Math.min(100, Number(target) || 0));
  if (p >= t) return p;
  const next = p + Math.max(0.9, (t - p) * 0.14);
  return Math.min(t, Math.round(next * 10) / 10);
}
