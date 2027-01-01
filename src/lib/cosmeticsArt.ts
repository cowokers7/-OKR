// v58 코스메틱 60종 아트 팔레트 · 형태 정의 (순수 데이터 — CSS/SVG 렌더 전용, 이미지 0KB)
//  · AURA_ART[art]   : 발밑 오라 색 (r,g,b 문자열 — CSS var --a1/--a2/--a3 로 주입)
//  · TAPFX_ART[art]  : 탭 이펙트 파티클 형태 · 색 · 중심 문양
//  · 동반자 SVG 는 CompanionLayer.jsx 가 art 키로 직접 그린다.

export interface AuraArt {
  /** 주 색 (r,g,b) */
  a1: string;
  /** 보조 색 (r,g,b) */
  a2: string;
  /** 강조 색 (r,g,b) */
  a3: string;
}

export const AURA_ART: Record<string, AuraArt> = {
  // COMMON 6
  default: { a1: '56,189,248', a2: '56,189,248', a3: '125,211,252' },
  mint: { a1: '110,231,183', a2: '52,211,153', a3: '209,250,229' },
  peach: { a1: '253,186,116', a2: '251,113,133', a3: '254,215,170' },
  azure: { a1: '96,165,250', a2: '59,130,246', a3: '191,219,254' },
  sunbeam: { a1: '253,230,138', a2: '251,191,36', a3: '254,249,195' },
  violet: { a1: '196,181,253', a2: '139,92,246', a3: '237,233,254' },
  // RARE 6
  particle_gold: { a1: '253,224,71', a2: '250,204,21', a3: '255,255,255' },
  rose: { a1: '251,113,133', a2: '244,63,94', a3: '255,228,230' },
  gold: { a1: '253,224,71', a2: '245,158,11', a3: '254,240,138' },
  cyan: { a1: '34,211,238', a2: '6,182,212', a3: '165,243,252' },
  amber: { a1: '251,191,36', a2: '217,119,6', a3: '254,215,170' },
  ice: { a1: '186,230,253', a2: '125,211,252', a3: '255,255,255' },
  // EPIC 5
  emerald: { a1: '52,211,153', a2: '16,185,129', a3: '167,243,208' },
  particle_ember: { a1: '251,146,60', a2: '239,68,68', a3: '253,224,71' },
  thunder: { a1: '250,204,21', a2: '168,85,247', a3: '254,240,138' },
  aurora: { a1: '74,222,128', a2: '56,189,248', a3: '192,132,252' },
  phoenix: { a1: '251,146,60', a2: '239,68,68', a3: '253,224,71' },
  // LEGEND 3
  champion: { a1: '253,224,71', a2: '245,158,11', a3: '255,255,255' },
  cosmic: { a1: '167,139,250', a2: '56,189,248', a3: '244,114,182' },
  celestial: { a1: '253,224,71', a2: '167,139,250', a3: '125,211,252' },
};

export type TapFxShape =
  | 'spark' | 'dot' | 'ring' | 'bubble' | 'star' | 'petal' | 'leaf'
  | 'glow' | 'crystal' | 'shockwave' | 'blossom' | 'crescent' | 'prism'
  | 'nova' | 'holo' | 'comet' | 'crown_nova';

export interface TapFxArt {
  shape: TapFxShape;
  c1: string;
  c2: string;
  c3: string;
  /** EPIC·LEGEND 중심 문양 */
  glyph?: 'blossom' | 'crescent' | 'prism' | 'snowflake' | 'holo' | 'sun' | 'crown' | 'bolt';
}

export const TAPFX_ART: Record<string, TapFxArt> = {
  // COMMON 6 — 단색 · 단순 형태
  white_spark: { shape: 'spark', c1: '#FFFFFF', c2: '#E2E8F0', c3: '#F8FAFC' },
  blue_dot: { shape: 'dot', c1: '#38BDF8', c2: '#0EA5E9', c3: '#BAE6FD' },
  silver_ring: { shape: 'ring', c1: '#CBD5E1', c2: '#94A3B8', c3: '#F1F5F9' },
  mint_pop: { shape: 'dot', c1: '#34D399', c2: '#10B981', c3: '#A7F3D0' },
  gold_dot: { shape: 'dot', c1: '#FBBF24', c2: '#F59E0B', c3: '#FDE68A' },
  light_bubble: { shape: 'bubble', c1: '#E0F2FE', c2: '#BAE6FD', c3: '#FFFFFF' },
  // RARE 6 — 투톤 + 글로우 + 보조 링
  sky_star: { shape: 'star', c1: '#38BDF8', c2: '#BAE6FD', c3: '#FFFFFF' },
  rose_petal: { shape: 'petal', c1: '#FB7185', c2: '#FECDD3', c3: '#FFE4E6' },
  emerald_leaf: { shape: 'leaf', c1: '#34D399', c2: '#A7F3D0', c3: '#ECFDF5' },
  lavender_glow: { shape: 'glow', c1: '#A78BFA', c2: '#E9D5FF', c3: '#F5F3FF' },
  ember_flare: { shape: 'spark', c1: '#FB923C', c2: '#FDE68A', c3: '#FEF3C7' },
  snow_crystal: { shape: 'crystal', c1: '#BAE6FD', c2: '#FFFFFF', c3: '#E0F2FE' },
  // EPIC 5 — 충격파 링 + 다층 복합 + 중심 문양
  blue_shockwave: { shape: 'shockwave', c1: '#3B82F6', c2: '#22D3EE', c3: '#BFDBFE', glyph: 'bolt' },
  cherry_storm: { shape: 'blossom', c1: '#F9A8D4', c2: '#FB7185', c3: '#FCE7F3', glyph: 'blossom' },
  golden_crescent: { shape: 'crescent', c1: '#FDE047', c2: '#F59E0B', c3: '#FEF9C3', glyph: 'crescent' },
  neon_prism: { shape: 'prism', c1: '#22D3EE', c2: '#E879F9', c3: '#FDE047', glyph: 'prism' },
  ice_nova: { shape: 'nova', c1: '#7DD3FC', c2: '#E0F2FE', c3: '#FFFFFF', glyph: 'snowflake' },
  // LEGEND 3 — 방사형 홀로 버스트 + 회전 후광 + 코멧/위성 공전
  champion_holo_burst: { shape: 'holo', c1: '#22D3EE', c2: '#FDE047', c3: '#E0F2FE', glyph: 'holo' },
  solar_comet: { shape: 'comet', c1: '#FBBF24', c2: '#FB923C', c3: '#FEF3C7', glyph: 'sun' },
  galaxy_crown_nova: { shape: 'crown_nova', c1: '#A78BFA', c2: '#22D3EE', c3: '#FDE047', glyph: 'crown' },
};

export const AURA_DEFAULT_PALETTE: AuraArt = AURA_ART.default;
