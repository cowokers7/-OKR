import React from 'react';
import { AURA_ART, AURA_DEFAULT_PALETTE } from '../lib/cosmeticsArt';

// v58 발밑 오라 — 캐릭터 뒤·바닥(z-index 0)에만 깔리는 레이어
//  · COMMON: 단색 타원 글로우 1겹
//  · RARE  : 타원 + 링 1겹 + 상승 입자 4
//  · EPIC  : 타원 + 퍼지는 펄스 링 + 링 2겹 + 상승 입자 7 + 글로우 펄스
//  · LEGEND: 다중 회전 링 + 바닥 빛기둥 + 상승 입자 10 + 강한 광채
export default function AuraLayer({ item, className = '' }) {
  const rarity = String((item && item.rarity) || 'COMMON').toLowerCase();
  const pal = AURA_ART[(item && item.art) || 'default'] || AURA_DEFAULT_PALETTE;
  const sparks = rarity === 'legend' ? 10 : rarity === 'epic' ? 7 : rarity === 'rare' ? 4 : 0;
  return (
    <span
      className={'aura-v58 tier-' + rarity + (className ? ' ' + className : '')}
      data-aura-art={(item && item.art) || 'default'}
      data-aura-rarity={String((item && item.rarity) || 'COMMON')}
      style={{ '--a1': pal.a1, '--a2': pal.a2, '--a3': pal.a3 }}
      aria-hidden="true"
    >
      <i className="au-base" />
      {rarity !== 'common' && <i className="au-ring r1" />}
      {(rarity === 'epic' || rarity === 'legend') && <i className="au-ring r2" />}
      {(rarity === 'epic' || rarity === 'legend') && <i className="au-pulse" />}
      {rarity === 'legend' && <i className="au-pillar" />}
      {sparks > 0 && (
        <i className="au-sparks">
          {Array.from({ length: sparks }).map((_, i) => <b key={i} style={{ '--i': i, '--n': sparks }} />)}
        </i>
      )}
    </span>
  );
}
