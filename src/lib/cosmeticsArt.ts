// v60 코스메틱 아트 정의 — 현실 배경 · 계절/날씨 효과 · 절제된 탭 이펙트
//  · 모든 효과는 순수 CSS(transform/opacity) + DOM 파티클 — 이미지 0KB
//  · TAPFX_ART[art] : 탭 이펙트 색 팔레트(8종) — TapFxOverlay 가 그린다
//  · AMBIENT_ART[art] : 날씨효과 등급별 메타(파티클 수·속도감) — AmbientWeatherLayer 가 그린다

export interface TapFxPalette {
  /** 주 색 */
  c1: string;
  /** 보조 색 */
  c2: string;
  /** 밝은 강조 색 */
  c3: string;
}

/** v60 절제된 탭 이펙트 8종 팔레트 (각 등급 정확히 2종) */
export const TAPFX_ART: Record<string, TapFxPalette> = {
  // COMMON
  white_pop: { c1: '#FFFFFF', c2: '#F1F5F9', c3: '#E0F2FE' },
  soft_ring: { c1: '#E2E8F0', c2: '#CBD5E1', c3: '#FFFFFF' },
  // RARE
  blossom_pinch: { c1: '#FBCFE8', c2: '#F9A8D4', c3: '#FFF1F2' },
  soft_spark: { c1: '#FDE68A', c2: '#FCD34D', c3: '#FFFBEB' },
  // EPIC
  gold_confetti: { c1: '#FACC15', c2: '#F59E0B', c3: '#FEF3C7' },
  camera_flash: { c1: '#FFFFFF', c2: '#E0F2FE', c3: '#BAE6FD' },
  // LEGEND
  champagne_bubble: { c1: '#FDE68A', c2: '#FEF3C7', c3: '#FFFFFF' },
  gold_foil: { c1: '#FACC15', c2: '#F59E0B', c3: '#FFFBEB' },
};

export const TAPFX_DEFAULT_PALETTE: TapFxPalette = TAPFX_ART.white_pop;

/** v60 날씨효과 8종 메타 — 파티클 밀도/속도/원근 레이어 수 (CSS 클래스와 함께 사용) */
export interface AmbientMeta {
  /** 원경·근경 레이어 수 (등급 차이) */
  layers: 1 | 2 | 3;
  /** 기본 입자 수 (원경) */
  far: number;
  /** 중경 입자 수 */
  mid: number;
  /** 전경(아웃포커싱 보케) 입자 수 */
  near: number;
  /** 한 바퀴 낙하/상승 주기(초) */
  dur: number;
}

export const AMBIENT_META: Record<string, AmbientMeta> = {
  // COMMON — 1층 단정 모션
  soft_dust: { layers: 1, far: 0, mid: 17, near: 0, dur: 16 },
  spring_rain: { layers: 1, far: 0, mid: 30, near: 0, dur: 1.6 },
  // RARE — 2층 원근감
  cherry_petals: { layers: 2, far: 8, mid: 12, near: 0, dur: 14 },
  summer_sunbeam: { layers: 2, far: 0, mid: 15, near: 6, dur: 15 },
  // EPIC — 입체 회전 + 전경 보케
  autumn_leaves: { layers: 3, far: 6, mid: 10, near: 4, dur: 13 },
  // v62: 첫눈 보케 = 작고 성긴 투명 첫눈(사선 살랑) · 배경 색감 변화 0
  first_snow: { layers: 3, far: 4, mid: 6, near: 2, dur: 18 },
  // LEGEND — 로비 전체 분위기 체인지 (v62: 함박눈 밀도 ~2배 · 느리고 입체적)
  winter_snowfall: { layers: 3, far: 24, mid: 20, near: 6, dur: 16 },
  // v74: 골드 컨페티 샤워 전설급 리뉴얼 — 밀도 2.5배(86개) + 샴페인 골드 무대 조명
  gold_confetti: { layers: 3, far: 28, mid: 42, near: 16, dur: 10 },
};

export const AMBIENT_DEFAULT_META: AmbientMeta = AMBIENT_META.soft_dust;

/** 결정적(시드) 난수 — 같은 아이템은 늘 같은 배치(테스트·스크린샷 안정) */
export function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
