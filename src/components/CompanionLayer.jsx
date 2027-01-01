import React from 'react';

// v59 3D 픽사급 동반자 — 3D 렌더 누끼 WebP(/companions/{id}.webp) 20종이 캐릭터 주변을 실제로 유영한다.
//  · COMMON(잔잔한 짧은 곡선) → RARE(넓은 좌우 호) → EPIC(8자 유영 + 별가루 잔상) → LEGEND(풀 궤도 순환 + 회전 골드 헤일로 + 스파크 트레일)
//  · 궤도 좌표는 style-v59.css 의 cpFly* 키프레임이 --rx/--ry/--ox/--oy/--k 로 계산한다.
//  · 도크 버튼 안전 반경(좌우 50px 레일 바깥 0% 겹침) 안에서만 움직인다.

const CP_GLOW = {
  star: '#FFD86B', paper_plane: '#93C5FD', cloud: '#BAE6FD', heart: '#FB7185', coffee_cup: '#FBBF24', clover: '#34D399',
  moon_lantern: '#FDE68A', blue_cube: '#38BDF8', mini_balloon: '#FB7185', gem_shard: '#22D3EE', butterfly: '#C084FC', note: '#7DD3FC',
  holo_drone: '#22D3EE', gold_compass: '#FBBF24', ember_wisp: '#FB923C', aurora_orb: '#4ADE80', crystal_feather: '#7DD3FC',
  champion_crown: '#FDE047', galaxy_saturn: '#A78BFA', sun_phoenix: '#FB923C',
};

/** 3D 누끼 WebP 경로 — 카탈로그의 item.image 를 우선 쓰고 없으면 id 로 만든다 */
export function companionSrcOf(item) {
  if (!item) return '';
  if (item.image) return item.image;
  return '/companions/' + String(item.id || '') + '.webp';
}

export default function CompanionLayer({ item, variant = 'lobby', preview = false }) {
  if (!item) return null;
  const art = item.art || 'star';
  const rarity = String(item.rarity || 'COMMON').toUpperCase();
  const tier = rarity.toLowerCase();
  const src = companionSrcOf(item);
  const glow = CP_GLOW[art] || '#7DD3FC';
  return (
    <span
      className={
        'companion-layer companion-v59 tier-' + tier + ' art-' + art
        + ' variant-' + variant + (preview ? ' is-preview' : '')
      }
      data-companion-id={item.id}
      data-companion-art={art}
      data-companion-rarity={rarity}
      data-companion-src={src}
      style={{ '--cg': glow }}
      aria-hidden="true"
    >
      {rarity !== 'COMMON' && <i className="cp-glow" />}
      {(rarity === 'EPIC' || rarity === 'LEGEND') && <i className="cp-trail" />}
      {rarity === 'LEGEND' && <i className="cp-halo" />}
      {rarity === 'LEGEND' && <i className="cp-spark"><b /><b /><b /></i>}
      <img className="cp-img" src={src} alt="" draggable="false" decoding="async" loading="lazy" />
    </span>
  );
}
