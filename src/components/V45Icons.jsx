import React from 'react';

// v45 인라인 SVG 아이콘 — 유니코드 이모지 없이 mockup 2안 톤(둥근 선 2.6~3.4)으로 통일
const base = (className, size = 16) => ({
  className: className || undefined,
  width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
  fill: 'none', stroke: 'currentColor', strokeWidth: 2.8, strokeLinecap: 'round', strokeLinejoin: 'round',
});

export function IconCheck({ className, size }) {
  return <svg {...base(className, size || 16)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}
export function IconTrend({ className, size }) {
  return <svg {...base(className, size || 16)}><path d="M4 17l5.5-5.5 3.5 3.5L20 7" /><path d="M14.5 7H20v5.5" /></svg>;
}
export function IconStar({ className, size }) {
  return <svg {...base(className, size || 16)}><path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>;
}
export function IconShield({ className, size }) {
  return <svg {...base(className, size || 16)}><path d="M12 3l7 3v5.2c0 4.4-2.9 7.8-7 9.8-4.1-2-7-5.4-7-9.8V6z" /><path d="M9 12l2 2 4-4" /></svg>;
}
export function IconLock({ className, size }) {
  return <svg {...base(className, size || 15)}><rect x="5" y="11" width="14" height="10" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
}
export function IconBolt({ className, size }) {
  return <svg className={className || undefined} width={size || 14} height={size || 14} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M13 2L4.5 13.2h6.2L9.5 22 19 10.4h-6.4z" /></svg>;
}
export function IconRefresh({ className, size }) {
  return <svg {...base(className, size || 13)}><path d="M20 11a8 8 0 0 0-14.3-3" /><path d="M4 4v5h5" /><path d="M4 13a8 8 0 0 0 14.3 3" /><path d="M20 20v-5h-5" /></svg>;
}
export function IconUsers({ className, size }) {
  return <svg {...base(className, size || 14)}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 5.4a3.2 3.2 0 0 1 0 6" /><path d="M18 14.3c2 .9 3 2.9 3 5.7" /></svg>;
}
export function IconInbox({ className, size }) {
  return <svg {...base(className, size || 12)}><path d="M4 13l2.4-7h11.2L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M4 13h5l1 2h4l1-2h5" /></svg>;
}
export function IconArrowRight({ className, size }) {
  return <svg {...base(className, size || 12)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}
export function IconCalendar({ className, size }) {
  return <svg {...base(className, size || 16)}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /><path d="M9 14.5l2 2 4-4" /></svg>;
}
export function IconCheckCircle({ className, size }) {
  return <svg {...base(className, size || 16)}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.5" /></svg>;
}
export function IconCoinP({ className, size }) {
  return (
    <svg className={className || undefined} width={size || 13} height={size || 13} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
      <text x="12" y="16.4" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" fontFamily="'Noto Sans KR',sans-serif">P</text>
    </svg>
  );
}
export function IconGem({ className, size }) {
  return (
    <svg className={className || undefined} width={size || 10} height={size || 10} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6.2 3.2h11.6L22 9 12 21 2 9l4.2-5.8Z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M2 9h20M9.2 3.4 12 9l2.8-5.6M12 9v11.4" fill="none" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function IconClose({ className, size }) {
  return <svg {...base(className, size || 20)} strokeWidth={3.2}><path d="M6 6l12 12M18 6L6 18" /></svg>;
}
