import React, { useId } from 'react';
import { rewardIconKey } from '../lib/rewardIcons';

// v31 커스텀 글로시 3D 보상 아이콘 세트 — 이모지 대신 직접 그린 다층 벡터 SVG.
// 모든 아이콘 공통: linear/radial 그라데이션 · 스페큘러 하이라이트 · 다크 림 외곽선 · 소프트 드롭섀도.
// viewBox 0 0 32 32 · geometricPrecision · 3x OLED 에서도 선명.

function Gift({ id }) {
  const u = (n) => `${id}g${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('box')} x1="8" y1="14" x2="24" y2="28.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFE98F" />
          <stop offset=".46" stopColor="#FBBF24" />
          <stop offset="1" stopColor="#C2620A" />
        </linearGradient>
        <linearGradient id={u('lid')} x1="8" y1="8.4" x2="24" y2="15.6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFCE0" />
          <stop offset=".46" stopColor="#FDE047" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={u('rib')} x1="13.2" y1="8" x2="19" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D4F6FF" />
          <stop offset=".4" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={u('bow')} x1="7" y1="3.4" x2="25" y2="9.4" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8FAFF" />
          <stop offset=".48" stopColor="#7DD3FC" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={u('shade')} x1="16" y1="20" x2="16" y2="27.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7C2D12" stopOpacity="0" />
          <stop offset="1" stopColor="#7C2D12" stopOpacity=".5" />
        </linearGradient>
        <radialGradient id={u('gloss')} cx=".3" cy=".18" r=".78">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".9" />
          <stop offset=".5" stopColor="#FFFFFF" stopOpacity=".2" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <clipPath id={u('bodyClip')}>
          <rect x="5.4" y="14" width="21.2" height="13.6" rx="4" />
        </clipPath>
        <filter id={u('ds')} x="-25%" y="-25%" width="150%" height="165%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".9" floodColor="#7C2D12" floodOpacity=".45" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.2" rx="9.6" ry="1.7" fill="#0F172A" opacity=".17" />
      <g filter={`url(#${u('ds')})`}>
        {/* 박스 몸통 */}
        <rect x="5.4" y="14" width="21.2" height="13.6" rx="4" fill={`url(#${u('box')})`} stroke="#8A3E08" strokeWidth="1.6" />
        <g clipPath={`url(#${u('bodyClip')})`}>
          <rect x="5.4" y="20.4" width="21.2" height="7.2" fill={`url(#${u('shade')})`} />
          <rect x="13.1" y="14" width="5.8" height="13.6" fill={`url(#${u('rib')})`} />
          <rect x="14.3" y="15.2" width="1" height="11" rx=".5" fill="#FFFFFF" opacity=".55" />
          <rect x="13.1" y="14" width="5.8" height="13.6" fill="none" stroke="#1E3A8A" strokeOpacity=".55" strokeWidth=".7" />
          <path d="M8.2 15.2 C7.4 17.6 7.2 22 7.8 26" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" opacity=".38" />
        </g>
        <rect x="5.4" y="14" width="21.2" height="13.6" rx="4" fill={`url(#${u('gloss')})`} opacity=".55" />
        {/* 뚜껑 */}
        <rect x="3.7" y="8.6" width="24.6" height="7" rx="3.2" fill={`url(#${u('lid')})`} stroke="#8A3E08" strokeWidth="1.6" />
        <path d="M6.4 10.5 C10.4 9.5 18.6 9.4 25 10.2" fill="none" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" opacity=".8" />
        <rect x="13.1" y="8.9" width="5.8" height="6.6" fill={`url(#${u('rib')})`} />
        <rect x="14.3" y="9.6" width="1" height="5.4" rx=".5" fill="#FFFFFF" opacity=".6" />
        <rect x="13.1" y="8.9" width="5.8" height="6.6" fill="none" stroke="#1E3A8A" strokeOpacity=".55" strokeWidth=".7" />
        {/* 리본 나비 매듭 */}
        <path d="M16 8.7 C14.5 4.2 9.4 3.3 8.6 6.1 C7.9 8.5 11.6 9.3 16 8.7 Z" fill={`url(#${u('bow')})`} stroke="#1E3A8A" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M16 8.7 C17.5 4.2 22.6 3.3 23.4 6.1 C24.1 8.5 20.4 9.3 16 8.7 Z" fill={`url(#${u('bow')})`} stroke="#1E3A8A" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M10.7 6.2 C11.9 5.3 13.7 5.8 14.6 7.3" fill="none" stroke="#FFFFFF" strokeWidth=".9" strokeLinecap="round" opacity=".85" />
        <path d="M21.3 6.2 C20.1 5.3 18.3 5.8 17.4 7.3" fill="none" stroke="#FFFFFF" strokeWidth=".9" strokeLinecap="round" opacity=".85" />
        <circle cx="16" cy="8.6" r="2.3" fill="#38BDF8" stroke="#1E3A8A" strokeWidth="1.2" />
        <circle cx="15.3" cy="7.9" r=".75" fill="#FFFFFF" opacity=".85" />
      </g>
      {/* 반짝임 */}
      <path d="M26.9 1.9 Q27.4 4.1 29.6 4.6 Q27.4 5.1 26.9 7.3 Q26.4 5.1 24.2 4.6 Q26.4 4.1 26.9 1.9 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".5" />
    </>
  );
}

function Trophy({ id }) {
  const u = (n) => `${id}t${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('cup')} x1="9" y1="5.5" x2="23" y2="18.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFCE0" />
          <stop offset=".34" stopColor="#FDE047" />
          <stop offset=".72" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={u('base')} x1="9" y1="21" x2="23" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset=".5" stopColor="#D97706" />
          <stop offset="1" stopColor="#7C2D12" />
        </linearGradient>
        <linearGradient id={u('plinth')} x1="8" y1="23" x2="24" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F59E0B" />
          <stop offset=".55" stopColor="#B45309" />
          <stop offset="1" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id={u('handle')} x1="4" y1="7" x2="28" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FDE047" />
          <stop offset=".5" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={u('gloss')} cx=".3" cy=".16" r=".8">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" />
          <stop offset=".5" stopColor="#FFFFFF" stopOpacity=".22" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <filter id={u('ds')} x="-25%" y="-25%" width="150%" height="165%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".85" floodColor="#78350F" floodOpacity=".48" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.4" rx="8.4" ry="1.6" fill="#0F172A" opacity=".17" />
      <g filter={`url(#${u('ds')})`}>
        {/* 손잡이 */}
        <path d="M9.7 7.5 H7.5 C6 7.5 5 8.6 5 10.1 C5 12.7 7.2 14.2 10.3 14.1" fill="none" stroke="#7C2D12" strokeWidth="3.3" strokeLinecap="round" />
        <path d="M9.7 7.5 H7.5 C6 7.5 5 8.6 5 10.1 C5 12.7 7.2 14.2 10.3 14.1" fill="none" stroke={`url(#${u('handle')})`} strokeWidth="1.9" strokeLinecap="round" />
        <path d="M22.3 7.5 H24.5 C26 7.5 27 8.6 27 10.1 C27 12.7 24.8 14.2 21.7 14.1" fill="none" stroke="#7C2D12" strokeWidth="3.3" strokeLinecap="round" />
        <path d="M22.3 7.5 H24.5 C26 7.5 27 8.6 27 10.1 C27 12.7 24.8 14.2 21.7 14.1" fill="none" stroke={`url(#${u('handle')})`} strokeWidth="1.9" strokeLinecap="round" />
        {/* 컵 */}
        <path d="M9.4 5.2 H22.6 V11.6 C22.6 15.7 19.8 18.6 16 18.6 C12.2 18.6 9.4 15.7 9.4 11.6 Z" fill={`url(#${u('cup')})`} stroke="#7C2D12" strokeWidth="1.6" strokeLinejoin="round" />
        <ellipse cx="16" cy="5.5" rx="6.5" ry="1.45" fill="#B45309" stroke="#7C2D12" strokeWidth="1.2" />
        <ellipse cx="16" cy="5.8" rx="5.05" ry=".85" fill="#FDE68A" />
        <path d="M11.4 7.6 C11.4 11.4 12.4 14.2 14.4 16.2" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity=".65" />
        <path d="M9.4 5.2 H22.6 V11.6 C22.6 15.7 19.8 18.6 16 18.6 C12.2 18.6 9.4 15.7 9.4 11.6 Z" fill={`url(#${u('gloss')})`} opacity=".55" />
        {/* 컵 엠블럼 별 */}
        <path d="M16 8.1 Q16.7 10.8 19.4 11.5 Q16.7 12.2 16 14.9 Q15.3 12.2 12.6 11.5 Q15.3 10.8 16 8.1 Z" fill="#FFFEF2" opacity=".92" stroke="#F59E0B" strokeWidth=".4" />
        {/* 목 · 받침 */}
        <rect x="13.1" y="18" width="5.8" height="1.7" rx=".85" fill="#FDE68A" stroke="#7C2D12" strokeWidth="1" />
        <rect x="14.2" y="19.4" width="3.6" height="2.3" fill={`url(#${u('base')})`} stroke="#7C2D12" strokeWidth="1" />
        <rect x="10.2" y="21.3" width="11.6" height="2.2" rx="1.1" fill={`url(#${u('base')})`} stroke="#7C2D12" strokeWidth="1.2" />
        <rect x="8.6" y="23.3" width="14.8" height="3.5" rx="1.75" fill={`url(#${u('plinth')})`} stroke="#7C2D12" strokeWidth="1.3" />
        <rect x="10.8" y="24.2" width="6.2" height=".9" rx=".45" fill="#FFFFFF" opacity=".35" />
      </g>
      <path d="M4.4 3.4 Q4.8 5.2 6.6 5.6 Q4.8 6 4.4 7.8 Q4 6 2.2 5.6 Q4 5.2 4.4 3.4 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".45" />
    </>
  );
}

function Target({ id }) {
  const u = (n) => `${id}x${n}`;
  return (
    <>
      <defs>
        <radialGradient id={u('outer')} cx=".34" cy=".26" r=".86">
          <stop offset="0" stopColor="#93C5FD" />
          <stop offset=".45" stopColor="#2563EB" />
          <stop offset="1" stopColor="#1E3A8A" />
        </radialGradient>
        <radialGradient id={u('mid')} cx=".36" cy=".28" r=".85">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset=".5" stopColor="#2563EB" />
          <stop offset="1" stopColor="#1D4ED8" />
        </radialGradient>
        <radialGradient id={u('center')} cx=".36" cy=".28" r=".8">
          <stop offset="0" stopColor="#FFFDE7" />
          <stop offset=".5" stopColor="#FDE047" />
          <stop offset="1" stopColor="#F59E0B" />
        </radialGradient>
        <filter id={u('ds')} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="1" stdDeviation=".85" floodColor="#1E3A8A" floodOpacity=".48" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.2" rx="8.8" ry="1.6" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <circle cx="16" cy="16" r="12" fill={`url(#${u('outer')})`} stroke="#172554" strokeWidth="1.7" />
        <circle cx="16" cy="16" r="8.6" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="1" />
        <circle cx="16" cy="16" r="5.5" fill={`url(#${u('mid')})`} stroke="#1E40AF" strokeWidth=".9" />
        <circle cx="16" cy="16" r="2.7" fill={`url(#${u('center')})`} stroke="#92400E" strokeWidth=".9" />
        <ellipse cx="11.2" cy="9.9" rx="4.4" ry="2.2" transform="rotate(-34 11.2 9.9)" fill="#FFFFFF" opacity=".42" />
        <path d="M16 4.9 A11.1 11.1 0 0 1 26.2 12.5" fill="none" stroke="#FFFFFF" strokeWidth=".9" strokeLinecap="round" opacity=".45" />
      </g>
      <path d="M26.4 21.6 Q26.9 23.8 29.1 24.3 Q26.9 24.8 26.4 27 Q25.9 24.8 23.7 24.3 Q25.9 23.8 26.4 21.6 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth=".45" />
    </>
  );
}

function Bolt({ id }) {
  const u = (n) => `${id}b${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('body')} x1="9" y1="3" x2="22" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFDE7" />
          <stop offset=".32" stopColor="#FDE047" />
          <stop offset=".68" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={u('rim')} x1="10" y1="3" x2="22" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B45309" />
          <stop offset="1" stopColor="#7C2D12" />
        </linearGradient>
        <filter id={u('ds')} x="-25%" y="-20%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".9" floodColor="#92400E" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.4" rx="7.6" ry="1.5" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <path d="M18.9 2.6 L6.6 17.5 C6.1 18.1 6.5 19.1 7.4 19.1 H13.9 L12.3 29.1 C12.2 29.8 13.1 30.2 13.6 29.6 L25.5 14 C26 13.4 25.6 12.4 24.7 12.4 H18.3 L20.3 3.6 C20.5 2.8 19.5 2.1 18.9 2.6 Z" fill={`url(#${u('body')})`} stroke="#7C2D12" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M18.1 5.6 L10 16.6 H15.4" fill="none" stroke="#FFFFFF" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" opacity=".72" />
        <path d="M17.6 14.2 H23.2" fill="none" stroke="#FFFFFF" strokeWidth=".9" strokeLinecap="round" opacity=".4" />
      </g>
      <path d="M26.6 2.6 Q27.1 4.8 29.3 5.3 Q27.1 5.8 26.6 8 Q26.1 5.8 23.9 5.3 Q26.1 4.8 26.6 2.6 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".5" />
    </>
  );
}

function Coin({ id }) {
  const u = (n) => `${id}c${n}`;
  return (
    <>
      <defs>
        <radialGradient id={u('face')} cx=".34" cy=".24" r=".86">
          <stop offset="0" stopColor="#FFFCE0" />
          <stop offset=".3" stopColor="#FDE047" />
          <stop offset=".68" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </radialGradient>
        <linearGradient id={u('rim')} x1="5" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FEF3C7" />
          <stop offset=".45" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#7C2D12" />
        </linearGradient>
        <filter id={u('ds')} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="1" stdDeviation=".85" floodColor="#78350F" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.3" rx="8.8" ry="1.5" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <circle cx="16" cy="16" r="12.3" fill={`url(#${u('rim')})`} stroke="#7C2D12" strokeWidth="1.5" />
        <circle cx="16" cy="15.7" r="10.3" fill={`url(#${u('face')})`} stroke="#B45309" strokeWidth="1" />
        <circle cx="16" cy="15.7" r="8.5" fill="none" stroke="#FEF3C7" strokeWidth=".9" opacity=".65" />
        {/* P 엠보스 */}
        <path d="M13.2 10 H17.5 C19.9 10 21.4 11.4 21.4 13.7 C21.4 16 19.9 17.4 17.5 17.4 H15.4 V22 H13.2 Z M15.4 12.1 V15.3 H17.2 C18.3 15.3 19 14.9 19 13.7 C19 12.5 18.3 12.1 17.2 12.1 Z" fill="#78350F" fillRule="evenodd" />
        <path d="M13.2 9.3 H17.5 C19.9 9.3 21.4 10.7 21.4 13 C21.4 15.3 19.9 16.7 17.5 16.7 H15.4 V21.3 H13.2 Z M15.4 11.4 V14.6 H17.2 C18.3 14.6 19 14.2 19 13 C19 11.8 18.3 11.4 17.2 11.4 Z" fill="#FFFDE7" fillRule="evenodd" opacity=".55" />
        <ellipse cx="11.5" cy="9.5" rx="4.4" ry="2" transform="rotate(-32 11.5 9.5)" fill="#FFFFFF" opacity=".55" />
      </g>
      <path d="M26.2 2.2 Q26.7 4.3 28.8 4.8 Q26.7 5.3 26.2 7.4 Q25.7 5.3 23.6 4.8 Q25.7 4.3 26.2 2.2 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".45" />
    </>
  );
}

function Diamond({ id }) {
  const u = (n) => `${id}d${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('hi')} x1="9" y1="7" x2="14" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".55" stopColor="#BAE6FD" />
          <stop offset="1" stopColor="#7DD3FC" />
        </linearGradient>
        <linearGradient id={u('mid')} x1="12" y1="7" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E0F2FE" />
          <stop offset=".5" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={u('deep')} x1="14" y1="12" x2="22" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset=".5" stopColor="#2563EB" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={u('right')} x1="20" y1="7" x2="27" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <clipPath id={u('gemClip')}>
          <path d="M9.4 7.2 H22.6 L27.6 13.1 L16 27.4 L4.4 13.1 Z" />
        </clipPath>
        <filter id={u('ds')} x="-25%" y="-20%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".9" floodColor="#0C4A6E" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.2" rx="7.4" ry="1.4" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <path d="M9.4 7.2 H22.6 L27.6 13.1 L16 27.4 L4.4 13.1 Z" fill={`url(#${u('mid')})`} />
        <g clipPath={`url(#${u('gemClip')})`}>
          <path d="M9.4 7.2 H12.9 L9.9 13.1 H4.4 Z" fill={`url(#${u('hi')})`} />
          <path d="M12.9 7.2 H19.1 L20 13.1 H12 Z" fill="#E0F2FE" />
          <path d="M19.1 7.2 H22.6 L27.6 13.1 H22.2 Z" fill={`url(#${u('right')})`} />
          <path d="M4.4 13.1 H9.9 L16 27.4 Z" fill={`url(#${u('mid')})`} />
          <path d="M9.9 13.1 H22.2 L16 27.4 Z" fill={`url(#${u('deep')})`} />
          <path d="M22.2 13.1 H27.6 L16 27.4 Z" fill="#1D4ED8" />
          <path d="M10.3 8.1 H14.6 L13.3 12.2 H9.9 Z" fill="#FFFFFF" opacity=".55" />
        </g>
        <g fill="none" stroke="#0C4A6E" strokeOpacity=".55" strokeWidth=".7" strokeLinejoin="round">
          <path d="M9.4 7.2 L9.9 13.1 L16 27.4 L22.2 13.1 L22.6 7.2" />
          <path d="M4.4 13.1 H27.6" />
          <path d="M12.9 7.2 L12 13.1 L19.1 7.2" />
          <path d="M19.1 7.2 L20 13.1 L22.6 7.2" />
          <path d="M12 13.1 L16 27.4 L20 13.1" />
        </g>
        <path d="M9.4 7.2 H22.6 L27.6 13.1 L16 27.4 L4.4 13.1 Z" fill="none" stroke="#0C4A6E" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <path d="M24.3 2.2 Q24.9 4.7 27.4 5.3 Q24.9 5.9 24.3 8.4 Q23.7 5.9 21.2 5.3 Q23.7 4.7 24.3 2.2 Z" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth=".5" />
      <path d="M5.4 20.4 Q5.8 22.2 7.6 22.6 Q5.8 23 5.4 24.8 Q5 23 3.2 22.6 Q5 22.2 5.4 20.4 Z" fill="#E0F2FE" stroke="#38BDF8" strokeWidth=".45" />
    </>
  );
}

function Unlock({ id }) {
  const u = (n) => `${id}u${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('body')} x1="6" y1="13" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFCE0" />
          <stop offset=".4" stopColor="#FDE047" />
          <stop offset=".78" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={u('shackle')} x1="10" y1="4" x2="23" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FEF9C3" />
          <stop offset=".5" stopColor="#93C5FD" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <radialGradient id={u('gloss')} cx=".3" cy=".16" r=".8">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".9" />
          <stop offset=".5" stopColor="#FFFFFF" stopOpacity=".2" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <filter id={u('ds')} x="-25%" y="-25%" width="150%" height="165%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".9" floodColor="#78350F" floodOpacity=".48" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.3" rx="9.2" ry="1.6" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        {/* 열린 고리 — 왼쪽 다리가 들려 있다 */}
        <path d="M20.8 14.6 V9.6 C20.8 6.6 18.7 4.8 15.8 4.8 C13.1 4.8 11.2 6.4 10.9 9.1" fill="none" stroke="#1E3A8A" strokeWidth="4.1" strokeLinecap="round" />
        <path d="M20.8 14.6 V9.6 C20.8 6.6 18.7 4.8 15.8 4.8 C13.1 4.8 11.2 6.4 10.9 9.1" fill="none" stroke={`url(#${u('shackle')})`} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M19.9 8.6 C19.5 6.7 18 5.6 16.3 5.6" fill="none" stroke="#FFFFFF" strokeWidth=".8" strokeLinecap="round" opacity=".8" />
        {/* 잠금 몸통 */}
        <rect x="5.3" y="13.2" width="21.4" height="14.4" rx="4.4" fill={`url(#${u('body')})`} stroke="#78350F" strokeWidth="1.6" />
        <rect x="5.3" y="13.2" width="21.4" height="14.4" rx="4.4" fill={`url(#${u('gloss')})`} opacity=".6" />
        <path d="M8.2 15.1 C12.2 13.9 19.8 13.9 23.8 15.1" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity=".85" />
        <path d="M7.7 17.2 C7.2 19.6 7.2 22.4 7.7 24.6" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity=".4" />
        {/* 열쇠 구멍 */}
        <circle cx="16" cy="19" r="2.5" fill="#78350F" />
        <path d="M14.8 20.2 H17.2 L18 24.6 H14 Z" fill="#78350F" />
        <circle cx="15.3" cy="18.3" r=".7" fill="#FDE68A" opacity=".55" />
      </g>
      <path d="M26.9 2.4 Q27.4 4.6 29.6 5.1 Q27.4 5.6 26.9 7.8 Q26.4 5.6 24.2 5.1 Q26.4 4.6 26.9 2.4 Z" fill="#FFFEF2" stroke="#38BDF8" strokeWidth=".5" />
    </>
  );
}

function Frame({ id }) {
  const u = (n) => `${id}f${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('body')} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#DDD6FE" />
          <stop offset=".4" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#4C1D95" />
        </linearGradient>
        <linearGradient id={u('sky')} x1="16" y1="9.5" x2="16" y2="22.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E0F2FE" />
          <stop offset="1" stopColor="#7DD3FC" />
        </linearGradient>
        <linearGradient id={u('hill')} x1="8" y1="17" x2="24" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6EE7B7" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <radialGradient id={u('gloss')} cx=".28" cy=".14" r=".85">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".85" />
          <stop offset=".5" stopColor="#FFFFFF" stopOpacity=".18" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <clipPath id={u('canvasClip')}>
          <rect x="8" y="9.6" width="16" height="12.8" rx="2" />
        </clipPath>
        <filter id={u('ds')} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="1.1" stdDeviation=".9" floodColor="#3B0764" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="16" cy="28.4" rx="9.6" ry="1.6" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <rect x="4.4" y="5.8" width="23.2" height="20.4" rx="4.8" fill={`url(#${u('body')})`} stroke="#3B0764" strokeWidth="1.6" />
        <rect x="4.4" y="5.8" width="23.2" height="20.4" rx="4.8" fill={`url(#${u('gloss')})`} opacity=".6" />
        <rect x="8" y="9.6" width="16" height="12.8" rx="2" fill={`url(#${u('sky')})`} />
        <g clipPath={`url(#${u('canvasClip')})`}>
          <circle cx="19.6" cy="13.4" r="2" fill="#FDE047" stroke="#F59E0B" strokeWidth=".6" />
          <path d="M7.4 22 H24.8 V23.4 H7.4 Z" fill={`url(#${u('hill')})`} />
          <path d="M8 21.4 L12.2 16.8 L15.2 19.6 L18.2 17.2 L24 22.2 H8 Z" fill={`url(#${u('hill')})`} stroke="#047857" strokeWidth=".6" strokeLinejoin="round" />
          <path d="M12.2 16.8 L13.8 18.4 L12.2 17.6 L10.8 18.6 Z" fill="#FFFFFF" opacity=".65" />
        </g>
        <rect x="8" y="9.6" width="16" height="12.8" rx="2" fill="none" stroke="#3B0764" strokeWidth="1.1" />
        <path d="M6.6 7.6 C11 6.5 19.4 6.4 24.6 7.4" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity=".7" />
        <rect x="7.2" y="9" width="1.1" height="4.4" rx=".55" fill="#FFFFFF" opacity=".45" />
      </g>
      <path d="M26.4 1.9 Q26.9 4.1 29.1 4.6 Q26.9 5.1 26.4 7.3 Q25.9 5.1 23.7 4.6 Q25.9 4.1 26.4 1.9 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".5" />
    </>
  );
}

function Sparkle({ id }) {
  const u = (n) => `${id}s${n}`;
  return (
    <>
      <defs>
        <radialGradient id={u('star')} cx=".38" cy=".34" r=".72">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".3" stopColor="#FFF7CC" />
          <stop offset=".66" stopColor="#FDE047" />
          <stop offset="1" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={u('sky')} x1="21" y1="2" x2="29" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E0F2FE" />
          <stop offset=".55" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <filter id={u('glow')} x="-30%" y="-30%" width="160%" height="165%">
          <feDropShadow dx="0" dy="1" stdDeviation=".9" floodColor="#B45309" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="15.4" cy="28.6" rx="7.2" ry="1.3" fill="#0F172A" opacity=".14" />
      <g filter={`url(#${u('glow')})`}>
        <path d="M15.4 2.4 Q16.8 10.2 26 15 Q16.8 19.8 15.4 27.6 Q14 19.8 4.8 15 Q14 10.2 15.4 2.4 Z" fill={`url(#${u('star')})`} stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M15.4 6.4 Q16.1 11.8 20.6 15 Q16.1 18.2 15.4 23.6 Q14.7 18.2 10.2 15 Q14.7 11.8 15.4 6.4 Z" fill="#FFFFFF" opacity=".38" />
        <path d="M15.4 4.4 Q15.9 10.9 19.6 14.2" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity=".85" />
      </g>
      <path d="M24.6 2.4 Q25.2 4.8 27.6 5.4 Q25.2 6 24.6 8.4 Q24 6 21.6 5.4 Q24 4.8 24.6 2.4 Z" fill={`url(#${u('sky')})`} stroke="#1E40AF" strokeWidth=".7" strokeLinejoin="round" />
      <path d="M6.6 20.4 Q7 22.2 8.8 22.6 Q7 23 6.6 24.8 Q6.2 23 4.4 22.6 Q6.2 22.2 6.6 20.4 Z" fill="#BAE6FD" stroke="#0369A1" strokeWidth=".55" strokeLinejoin="round" />
      <circle cx="25.4" cy="14.2" r="1.1" fill="#7DD3FC" stroke="#0369A1" strokeWidth=".45" />
    </>
  );
}

function Check({ id }) {
  const u = (n) => `${id}k${n}`;
  return (
    <>
      <defs>
        <radialGradient id={u('face')} cx=".34" cy=".24" r=".86">
          <stop offset="0" stopColor="#D1FAE5" />
          <stop offset=".38" stopColor="#4ADE80" />
          <stop offset=".76" stopColor="#16A34A" />
          <stop offset="1" stopColor="#14532D" />
        </radialGradient>
        <filter id={u('ds')} x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="1" stdDeviation=".85" floodColor="#14532D" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="16" cy="29.2" rx="8.8" ry="1.5" fill="#0F172A" opacity=".16" />
      <g filter={`url(#${u('ds')})`}>
        <circle cx="16" cy="16" r="12.1" fill={`url(#${u('face')})`} stroke="#14532D" strokeWidth="1.6" />
        <ellipse cx="11.4" cy="9.8" rx="4.5" ry="2.1" transform="rotate(-32 11.4 9.8)" fill="#FFFFFF" opacity=".45" />
        <path d="M9.4 16.8 L14 21.4 L22.8 11.6" fill="none" stroke="#14532D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity=".45" transform="translate(0 .9)" />
        <path d="M9.4 16.8 L14 21.4 L22.8 11.6" fill="none" stroke="#FFFFFF" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  );
}

function Moon({ id }) {
  const u = (n) => `${id}m${n}`;
  return (
    <>
      <defs>
        <linearGradient id={u('body')} x1="8" y1="4" x2="22" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFDE7" />
          <stop offset=".4" stopColor="#FDE047" />
          <stop offset=".78" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#C2410C" />
        </linearGradient>
        <filter id={u('ds')} x="-25%" y="-25%" width="150%" height="155%">
          <feDropShadow dx="0" dy="1" stdDeviation=".85" floodColor="#92400E" floodOpacity=".5" />
        </filter>
      </defs>
      <ellipse cx="15" cy="28.8" rx="7.4" ry="1.4" fill="#0F172A" opacity=".15" />
      <g filter={`url(#${u('ds')})`}>
        <path d="M26.4 19.2 A12.2 12.2 0 1 1 12.8 5.6 A9.5 9.5 0 0 0 26.4 19.2 Z" fill={`url(#${u('body')})`} stroke="#92400E" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M11.2 9.2 C9.6 11.2 8.8 13.9 9 16.6" fill="none" stroke="#FFFFFF" strokeWidth="1.25" strokeLinecap="round" opacity=".8" />
      </g>
      <path d="M25.4 4.2 Q26 6.6 28.4 7.2 Q26 7.8 25.4 10.2 Q24.8 7.8 22.4 7.2 Q24.8 6.6 25.4 4.2 Z" fill="#FFFEF2" stroke="#F59E0B" strokeWidth=".55" />
      <circle cx="21.4" cy="13.6" r="1" fill="#FEF3C7" opacity=".9" />
    </>
  );
}

const BODIES = { gift: Gift, trophy: Trophy, target: Target, bolt: Bolt, coin: Coin, diamond: Diamond, unlock: Unlock, frame: Frame, sparkle: Sparkle, check: Check, moon: Moon };

/**
 * 커스텀 글로시 SVG 보상 아이콘.
 * name/value 에 의미 키('gift' 등) 또는 예전 DB 이모지(폭죽 등)를 넘기면 알아서 SVG 로 그린다.
 */
export default function RewardIcon({ name, value, size = 20, className = '', title, decorative = true }) {
  const key = rewardIconKey(name !== undefined ? name : value);
  const uid = 'rwx' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const Body = BODIES[key] || Gift;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className ? `rw-ico rw-ico-${key} ${className}` : `rw-ico rw-ico-${key}`}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      shapeRendering="geometricPrecision"
      data-reward-icon={key}
    >
      {title ? <title>{title}</title> : null}
      <Body id={uid} />
    </svg>
  );
}
