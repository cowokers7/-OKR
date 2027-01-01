import React from 'react';
import { AURA_ART, AURA_DEFAULT_PALETTE, AURA_FX, AURA_DEFAULT_FX, rgbHue, hueDelta } from '../lib/cosmeticsArt';

// v59 시네마틱 발밑 오라 — 2D SVG 클립아트 전면 폐기, VFX 스프라이트 텍스처(/vfx/*.webp) + CSS 합성
//  · 마법진 텍스처(vfx_aura_ring) 를 오라 색상환으로 hue-rotate + 팔레트 틴트로 20종 색 차별화
//  · COMMON: 마법진 1겹 + 부드러운 코어 글로우
//  · RARE  : 마법진 2겹(역회전) + 코어 강화
//  · EPIC  : + 상승 빛기둥(vfx_aura_pillar) + 별가루(star_bokeh) + 보조 텍스처(accent)
//  · LEGEND: + 섬광 폭발(vfx_spark_burst) + 3겹 회전 + 강한 빛기둥
// 모든 레이어는 mix-blend-mode: screen 가산 합성(알파 스프라이트라 어느 배경에서도 자연스럽다).

const RARITY_LV = { common: 0, rare: 1, epic: 2, legend: 3 };

export default function AuraLayer({ item, className = '' }) {
  const rarity = String((item && item.rarity) || 'COMMON');
  const rar = rarity.toLowerCase();
  const lv = RARITY_LV[rar] ?? 0;
  const art = (item && item.art) || 'default';
  const pal = AURA_ART[art] || AURA_DEFAULT_PALETTE;
  const fx = AURA_FX[art] || AURA_DEFAULT_FX;
  const hue = rgbHue(pal.a1);
  // 텍스처 기본 색조: 마법진 = 시안(186°), 빛기둥 = 골드(42°), 꽃잎 = 아이스블루(208°), 별가루 = 화이트(50°)
  const style = {
    '--a1': pal.a1,
    '--a2': pal.a2,
    '--a3': pal.a3,
    '--ah-ring': hueDelta(hue, 186) + 'deg',
    '--ah-acc': hueDelta(hue, 208) + 'deg',
    '--ah-pillar': hueDelta(hue, 42) + 'deg',
    '--aspin': (fx.spin || 26) + 's',
    '--aspin2': Math.max(8, Math.round((fx.spin || 26) * 0.72)) + 's',
  };
  return (
    <span
      className={'aura-v59 tier-' + rar + (className ? ' ' + className : '')}
      data-aura-art={art}
      data-aura-rarity={rarity}
      data-aura-accent={fx.accent}
      style={style}
      aria-hidden="true"
    >
      <i className="av-core" />
      <i className="av-ring r1" />
      {lv >= 1 && <i className="av-ring r2" />}
      {lv >= 2 && <i className="av-pillar" />}
      {lv >= 2 && <i className="av-bokeh" />}
      {lv >= 3 && <i className="av-burst" />}
      {fx.accent !== 'none' && <i className={'av-accent is-' + fx.accent} />}
    </span>
  );
}
