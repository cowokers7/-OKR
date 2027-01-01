// v59 코스메틱 60종 아트 정의 — 시네마틱 VFX 스프라이트 텍스처(/vfx/*.webp) + CSS 합성
//  · AURA_ART[art]   : 발밑 오라 색 (r,g,b 문자열 — CSS var --a1/--a2/--a3 로 주입)
//  · AURA_FX[art]    : 오라 보조 텍스처(accent)와 회전 속도
//  · TAPFX_ART[art]  : 탭 이펙트 색 · 형태(어떤 VFX 텍스처를 조합할지 결정)
//  · 동반자 20종은 3D 렌더 PNG → 누끼 WebP(/companions/{id}.webp) 를 CompanionLayer 가 그대로 그린다.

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

export type AuraAccent = 'none' | 'bokeh' | 'burst' | 'petal';

export interface AuraFx {
  /** 등급 위에 얹는 시네마틱 VFX 보조 텍스처 */
  accent: AuraAccent;
  /** 마법진 회전 주기(초) — 작을수록 빠름 */
  spin: number;
}

/** v59 발밑 오라 20종 — VFX 스프라이트 조합 (ring=마법진 · pillar=빛기둥 · bokeh=별가루 · burst=섬광 · petal=결정꽃잎) */
export const AURA_FX: Record<string, AuraFx> = {
  default: { accent: 'none', spin: 34 },
  mint: { accent: 'bokeh', spin: 30 },
  peach: { accent: 'petal', spin: 28 },
  azure: { accent: 'bokeh', spin: 26 },
  sunbeam: { accent: 'burst', spin: 24 },
  violet: { accent: 'bokeh', spin: 26 },
  particle_gold: { accent: 'burst', spin: 22 },
  rose: { accent: 'petal', spin: 24 },
  gold: { accent: 'burst', spin: 22 },
  cyan: { accent: 'bokeh', spin: 20 },
  amber: { accent: 'burst', spin: 20 },
  ice: { accent: 'petal', spin: 22 },
  emerald: { accent: 'bokeh', spin: 19 },
  particle_ember: { accent: 'burst', spin: 16 },
  thunder: { accent: 'burst', spin: 14 },
  aurora: { accent: 'petal', spin: 16 },
  phoenix: { accent: 'burst', spin: 14 },
  champion: { accent: 'burst', spin: 12 },
  cosmic: { accent: 'bokeh', spin: 14 },
  celestial: { accent: 'petal', spin: 12 },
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
  /** EPIC·LEGEND 중심 글로우 색상 키 (텍스처 색조 회전용) */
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
export const AURA_DEFAULT_FX: AuraFx = AURA_FX.default;

/** 'r,g,b' 문자열 → 색상환 각도(0~360) */
export function rgbHue(rgb: unknown): number {
  const parts = String(rgb || '').split(',').map((v) => Number(v.trim()));
  if (parts.length < 3 || parts.some((v) => !Number.isFinite(v))) return 200;
  return hueOfRgb(parts[0], parts[1], parts[2]);
}

/** '#RRGGBB' → 색상환 각도(0~360) */
export function hexHue(hex: unknown): number {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || '').trim());
  if (!m) return 40;
  return hueOfRgb(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
}

function hueOfRgb(r: number, g: number, b: number): number {
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb);
  const d = mx - mn;
  if (d <= 0.0001) return 0;
  let h = 0;
  if (mx === rr) h = ((gg - bb) / d) % 6;
  else if (mx === gg) h = (bb - rr) / d + 2;
  else h = (rr - gg) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/** 텍스처 기본 색조 대비 회전각(도, -180~180)으로 정규화 */
export function hueDelta(targetHue: number, baseHue: number): number {
  let d = (targetHue - baseHue) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return Math.round(d);
}
