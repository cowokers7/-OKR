import React from 'react';

// v58 미니 동반자 — 캐릭터 발옆 안전 구역에서 둥둥 떠다니는 커스텀 벡터 SVG (이미지 0KB)
//  · COMMON: 단일 모션 둥실 (작은 SVG 1개)
//  · RARE  : 투톤 + 은은한 글로우 + 궤도 점
//  · EPIC  : 8자 유영 + 글로우 펄스 + 보조 링
//  · LEGEND: 회전 후광 + 위성 3개 공전 + 강한 광채

const MOTIFS = {
  // ===== COMMON 6 =====
  star: (
    <>
      <path d="M24 5l5.4 11.6L42 18.2l-9.2 8.7 2.4 12.5L24 33.4 12.8 39.4l2.4-12.5L6 18.2l12.6-1.6z" fill="#FFD86B" stroke="#FFF3C4" strokeWidth="1.4" strokeLinejoin="round"/>
      <circle cx="20" cy="19" r="1.7" fill="#7C4A03"/><circle cx="28" cy="19" r="1.7" fill="#7C4A03"/>
      <path d="M21.4 23.4c1.6 1.3 3.6 1.3 5.2 0" fill="none" stroke="#7C4A03" strokeWidth="1.4" strokeLinecap="round"/>
    </>
  ),
  paper_plane: (
    <>
      <path d="M5 22 43 6 31 42 23 28z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="M23 28 43 6 18 25z" fill="#BFDBFE" opacity=".8"/>
      <path d="M23 28l.6 9 5-6.6" fill="#93C5FD"/>
    </>
  ),
  cloud: (
    <>
      <path d="M13 34a8 8 0 0 1 .6-15.9A11 11 0 0 1 34.6 19 7.6 7.6 0 0 1 35 34z" fill="#F8FAFC" stroke="#BAE6FD" strokeWidth="1.4"/>
      <path d="M17 28c2.6-2.4 5.2-2.4 7.8 0 2.6-2.4 5.2-2.4 7.8 0" fill="none" stroke="#C7E6FB" strokeWidth="1.4" strokeLinecap="round"/>
    </>
  ),
  heart: (
    <>
      <path d="M24 40S8 30.4 8 19.6A8.6 8.6 0 0 1 24 15a8.6 8.6 0 0 1 16 4.6C40 30.4 24 40 24 40z" fill="#FB7185" stroke="#FECDD3" strokeWidth="1.4"/>
      <ellipse cx="17" cy="20" rx="2.6" ry="1.8" fill="#FFE4E6" opacity=".85" transform="rotate(-24 17 20)"/>
    </>
  ),
  coffee_cup: (
    <>
      <path d="M12 20h22v12a6 6 0 0 1-6 6h-10a6 6 0 0 1-6-6z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.4"/>
      <path d="M34 23h4a4 4 0 0 1 0 8h-4" fill="none" stroke="#CBD5E1" strokeWidth="2.2"/>
      <rect x="10" y="16.5" width="26" height="4.6" rx="2.3" fill="#92400E"/>
      <path d="M18 12c-1.6-1.6 1.6-2.8 0-4.6M24 12c-1.6-1.6 1.6-2.8 0-4.6M30 12c-1.6-1.6 1.6-2.8 0-4.6" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round"/>
    </>
  ),
  clover: (
    <>
      <path d="M24 26c-4-6-11-8-11-14 0-3.4 4.6-4.4 6.6-1.8L24 16l4.4-5.8c2-2.6 6.6-1.6 6.6 1.8 0 6-7 8-11 14z" fill="#34D399" stroke="#A7F3D0" strokeWidth="1.2"/>
      <path d="M13 28c4.6-1.6 8 .4 11 5 3-4.6 6.4-6.6 11-5-2 5.4-6.6 8-11 8s-9-2.6-11-8z" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.2"/>
      <path d="M24 35c0 4-1.4 6.6-4.4 8.4" fill="none" stroke="#047857" strokeWidth="2" strokeLinecap="round"/>
    </>
  ),
  // ===== RARE 6 =====
  moon_lantern: (
    <>
      <path d="M34 8a12.6 12.6 0 1 0 5 22.6A10.4 10.4 0 0 1 34 8z" fill="#FDE68A" stroke="#FEF3C7" strokeWidth="1.2"/>
      <path d="M17 12v4" stroke="#CBD5E1" strokeWidth="1.6"/>
      <rect x="10" y="16" width="14" height="4" rx="2" fill="#B45309"/>
      <path d="M10.6 20h12.8l-1.6 15a4 4 0 0 1-4 3.4h-1.6a4 4 0 0 1-4-3.4z" fill="#FBBF24" stroke="#FDE68A" strokeWidth="1.3"/>
      <path d="M12 22.6h10l-1 10a2 2 0 0 1-2 1.6h-4a2 2 0 0 1-2-1.6z" fill="#FEF3C7"/>
      <circle cx="17" cy="28" r="3" fill="#FFF7CC"/>
      <path d="M13.4 40h7.2" stroke="#B45309" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="38" cy="38" r="1.6" fill="#FDE68A"/><circle cx="40" cy="14" r="1.3" fill="#FDE68A"/>
    </>
  ),
  blue_cube: (
    <>
      <path d="M24 6 40 15v18L24 42 8 33V15z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M24 6 40 15 24 24 8 15z" fill="#7DD3FC"/>
      <path d="M24 24v18L8 33V15z" fill="#0284C7"/>
      <path d="M24 24 40 15v18L24 42z" fill="#0EA5E9"/>
      <path d="M24 6v18M8 15l16 9 16-9M8 33l16 9 16-9" fill="none" stroke="#BAE6FD" strokeWidth="1" opacity=".8"/>
    </>
  ),
  mini_balloon: (
    <>
      <ellipse cx="24" cy="19" rx="12.6" ry="14.6" fill="#FB7185" stroke="#FECDD3" strokeWidth="1.3"/>
      <path d="M24 33.6c-2.6 0-4 2-4 3.6 0 1.6 1.6 2.2 2.6 1.2" fill="#FBBF24"/>
      <ellipse cx="19" cy="13.6" rx="3" ry="4.6" fill="#FFE4E6" opacity=".7" transform="rotate(-24 19 13.6)"/>
      <path d="M24 37c0 4 3 5.6 1.6 9" fill="none" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round"/>
      <circle cx="35.6" cy="9" r="2.2" fill="#FBBF24"/><circle cx="9.4" cy="26" r="1.8" fill="#7DD3FC"/>
    </>
  ),
  gem_shard: (
    <>
      <path d="M24 5 38 17 30 42H18L10 17z" fill="#22D3EE" stroke="#E0F2FE" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M24 5 30 17 30 42H18L18 17z" fill="#67E8F9" opacity=".75"/>
      <path d="M10 17h28M24 5 18 17l6 25 6-25 6-12" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity=".85"/>
      <path d="M15 20l4-2M33 28l-3 8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity=".7"/>
    </>
  ),
  butterfly: (
    <>
      <path d="M24 24C18 10 6 8 7 18c.8 7 8 10 17 8" fill="#C084FC" stroke="#F5D0FE" strokeWidth="1.3"/>
      <path d="M24 24c6-14 18-16 17-6-.8 7-8 10-17 8" fill="#F472B6" stroke="#FBCFE8" strokeWidth="1.3"/>
      <path d="M24 25c-4 4-9 7-11 13 4 2 9-2 11-8" fill="#A78BFA" stroke="#EDE9FE" strokeWidth="1.2"/>
      <path d="M24 25c4 4 9 7 11 13-4 2-9-2-11-8" fill="#FB7185" stroke="#FCE7F3" strokeWidth="1.2"/>
      <path d="M24 17v20" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M24 17c-2-3-4-4-6-4M24 17c2-3 4-4 6-4" fill="none" stroke="#1E293B" strokeWidth="1.3" strokeLinecap="round"/>
    </>
  ),
  note: (
    <>
      <path d="M19 33V11l17-4v20" fill="none" stroke="#38BDF8" strokeWidth="3.2" strokeLinejoin="round"/>
      <ellipse cx="15" cy="34" rx="6" ry="4.6" fill="#0EA5E9" stroke="#BAE6FD" strokeWidth="1.2" transform="rotate(-18 15 34)"/>
      <ellipse cx="32" cy="28" rx="6" ry="4.6" fill="#7DD3FC" stroke="#E0F2FE" strokeWidth="1.2" transform="rotate(-18 32 28)"/>
      <path d="M19 11l17-4v6l-17 4z" fill="#BAE6FD"/>
      <circle cx="39" cy="9" r="2" fill="#FDE68A"/><circle cx="7" cy="14" r="1.6" fill="#F472B6"/>
    </>
  ),
  // ===== EPIC 5 =====
  holo_drone: (
    <>
      <ellipse cx="24" cy="24" rx="19" ry="6.6" fill="none" stroke="#22D3EE" strokeWidth="1.6" strokeDasharray="5 3"/>
      <rect x="17" y="20" width="14" height="9" rx="4" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3"/>
      <circle cx="24" cy="24.5" r="2.6" fill="#F0F9FF"/>
      <path d="M10 18h8M30 18h8" stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round"/>
      <ellipse cx="8" cy="18" rx="5" ry="1.8" fill="none" stroke="#A78BFA" strokeWidth="1.6"/>
      <ellipse cx="40" cy="18" rx="5" ry="1.8" fill="none" stroke="#A78BFA" strokeWidth="1.6"/>
      <path d="M24 29v6" stroke="#22D3EE" strokeWidth="1.6" strokeLinecap="round"/>
      <circle cx="24" cy="37" r="2" fill="#FDE047"/>
    </>
  ),
  gold_compass: (
    <>
      <circle cx="24" cy="24" r="18" fill="#1E293B" stroke="#FBBF24" strokeWidth="2.4"/>
      <circle cx="24" cy="24" r="13.4" fill="none" stroke="#FDE68A" strokeWidth="1" strokeDasharray="2.6 3.4"/>
      <path d="M24 11l3.4 10.6L38 24l-10.6 2.4L24 37l-2.4-10.6L11 24l10.6-2.4z" fill="#FDE047" stroke="#B45309" strokeWidth="1.2"/>
      <path d="M24 24 34 14l-7 12z" fill="#FB923C"/>
      <circle cx="24" cy="24" r="2.4" fill="#FFF7CC" stroke="#B45309" strokeWidth="1"/>
    </>
  ),
  ember_wisp: (
    <>
      <path d="M24 5c7 8 12 13 12 21a12 12 0 0 1-24 0c0-6 3-9 6-13 1.6 3 3 4 4 4 0-5 1-8 2-12z" fill="#FB923C" stroke="#FDE68A" strokeWidth="1.3"/>
      <path d="M24 19c3 4 5.6 6.4 5.6 10.6a5.6 5.6 0 0 1-11.2 0c0-3 1.6-4.6 3-6.6.8 1.4 1.6 2 2.6 2.4 0-2.4 0-4.4 0-6.4z" fill="#FDE047"/>
      <circle cx="12" cy="40" r="1.8" fill="#FB923C"/><circle cx="37" cy="36" r="1.4" fill="#FBBF24"/><circle cx="36" cy="12" r="1.6" fill="#F87171"/>
    </>
  ),
  aurora_orb: (
    <>
      <circle cx="24" cy="24" r="12.4" fill="#0EA5E9" stroke="#BAE6FD" strokeWidth="1.3"/>
      <path d="M13 22c6-7 16-4 22 1-6 2-10 9-17 5-3-1.6-5-3.4-5-6z" fill="#4ADE80" opacity=".85"/>
      <path d="M14 30c5 3 11 1 15-4 3-3 5-4 8-3-3 6-9 9-15 9-3 0-6-.8-8-2z" fill="#C084FC" opacity=".8"/>
      <path d="M18 17c3-4 9-6 14-4-4 0-8 2-11 6z" fill="#F0F9FF" opacity=".85"/>
      <ellipse cx="24" cy="24" rx="19" ry="7.6" fill="none" stroke="#67E8F9" strokeWidth="1.5" transform="rotate(-24 24 24)"/>
      <circle cx="40" cy="14" r="2" fill="#FDE68A"/>
    </>
  ),
  crystal_feather: (
    <>
      <path d="M38 7C22 10 12 20 10 38l6 3c16-2 24-14 22-34z" fill="#7DD3FC" stroke="#E0F2FE" strokeWidth="1.3"/>
      <path d="M38 7C28 16 20 26 16 41" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M30 14l-4 8M25 19l-4 9M21 26l-4 8M28 20l8 1M23 27l8 1" stroke="#E0F2FE" strokeWidth="1.2" strokeLinecap="round" opacity=".9"/>
      <path d="M10 38 6 44l6-2z" fill="#BAE6FD"/>
      <circle cx="41" cy="30" r="1.8" fill="#FDE68A"/><circle cx="10" cy="12" r="1.6" fill="#C084FC"/>
    </>
  ),
  // ===== LEGEND 3 =====
  champion_crown: (
    <>
      <path d="M9 34 7 14l10 8 7-13 7 13 10-8-2 20z" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.6" strokeLinejoin="round"/>
      <rect x="9" y="34" width="30" height="6" rx="2.4" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.2"/>
      <circle cx="7" cy="13" r="2.6" fill="#FBBF24" stroke="#FFF7CC" strokeWidth="1"/><circle cx="41" cy="13" r="2.6" fill="#FBBF24" stroke="#FFF7CC" strokeWidth="1"/>
      <circle cx="24" cy="8" r="2.8" fill="#FBBF24" stroke="#FFF7CC" strokeWidth="1"/>
      <circle cx="24" cy="26" r="3.2" fill="#22D3EE" stroke="#E0F2FE" strokeWidth="1.1"/>
      <circle cx="15.6" cy="27" r="2.1" fill="#FB7185"/><circle cx="32.4" cy="27" r="2.1" fill="#A78BFA"/>
      <path d="M24 15l2.2 4.6 5 .6-3.6 3.4.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.4 5-.6z" fill="#FFF7CC" opacity=".9"/>
    </>
  ),
  galaxy_saturn: (
    <>
      <circle cx="24" cy="24" r="10.6" fill="#A78BFA" stroke="#EDE9FE" strokeWidth="1.3"/>
      <path d="M14 21c5-3 15-3 20 1M15 28c5 3 14 2 19-1" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity=".85"/>
      <ellipse cx="24" cy="24" rx="20" ry="6.4" fill="none" stroke="#FDE047" strokeWidth="2.4" transform="rotate(-18 24 24)"/>
      <ellipse cx="24" cy="24" rx="20" ry="6.4" fill="none" stroke="#FFFFFF" strokeWidth=".8" opacity=".7" transform="rotate(-18 24 24)"/>
      <circle cx="8.6" cy="29.4" r="2.4" fill="#FDE68A"/><circle cx="40" cy="17.4" r="2" fill="#67E8F9"/><circle cx="33" cy="8" r="1.6" fill="#F472B6"/>
      <circle cx="18.6" cy="20" r="2.4" fill="#FFFFFF" opacity=".55"/>
    </>
  ),
  sun_phoenix: (
    <>
      <circle cx="24" cy="24" r="8.4" fill="#FDE047" stroke="#FFF7CC" strokeWidth="1.3"/>
      <g stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round">
        <path d="M24 3v5.6M24 39.4V45M3 24h5.6M39.4 24H45M9.2 9.2l4 4M34.8 34.8l4 4M38.8 9.2l-4 4M13.2 34.8l-4 4"/>
      </g>
      <path d="M24 15c5 3.6 7.6 8.6 7.6 14 0 4-3.4 7-7.6 7s-7.6-3-7.6-7c0-5.4 2.6-10.4 7.6-14z" fill="#FB923C" stroke="#FEF3C7" strokeWidth="1.2"/>
      <path d="M24 20c2.6 2.4 4 5.6 4 8.6 0 2.6-1.8 4.4-4 4.4s-4-1.8-4-4.4c0-3 1.4-6.2 4-8.6z" fill="#FDE047"/>
      <path d="M24 16 19 11l5 1.6L24 8l5 4.6 5-1.6-5 5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1"/>
    </>
  ),
};

const CP_GLOW = {
  star: '#FFD86B', paper_plane: '#93C5FD', cloud: '#BAE6FD', heart: '#FB7185', coffee_cup: '#FBBF24', clover: '#34D399',
  moon_lantern: '#FDE68A', blue_cube: '#38BDF8', mini_balloon: '#FB7185', gem_shard: '#22D3EE', butterfly: '#C084FC', note: '#7DD3FC',
  holo_drone: '#22D3EE', gold_compass: '#FBBF24', ember_wisp: '#FB923C', aurora_orb: '#4ADE80', crystal_feather: '#7DD3FC',
  champion_crown: '#FDE047', galaxy_saturn: '#A78BFA', sun_phoenix: '#FB923C',
};

export default function CompanionLayer({ item, variant = 'lobby', preview = false }) {
  if (!item) return null;
  const art = item.art || 'star';
  const rarity = String(item.rarity || 'COMMON');
  const motif = MOTIFS[art] || MOTIFS.star;
  const glow = CP_GLOW[art] || '#7DD3FC';
  return (
    <span
      className={
        'companion-layer tier-' + rarity.toLowerCase() + ' art-' + art
        + ' variant-' + variant + (preview ? ' is-preview' : '')
      }
      data-companion-id={item.id}
      data-companion-art={art}
      data-companion-rarity={rarity}
      style={{ '--cg': glow }}
      aria-hidden="true"
    >
      {rarity !== 'COMMON' && <i className="cp-glow" />}
      {rarity === 'EPIC' && <i className="cp-ring" />}
      {rarity === 'LEGEND' && <i className="cp-halo" />}
      {rarity === 'LEGEND' && (
        <i className="cp-sats"><b /><b /><b /></i>
      )}
      <svg className="cp-art" viewBox="0 0 48 48" role="presentation">{motif}</svg>
    </span>
  );
}
