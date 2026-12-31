import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { avatarFrontUrl, getAvatar } from '../lib/avatars';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';

// v27: 캐릭터 해금 풀스크린 등장 연출 (브롤스타즈 / 게임 뽑기 느낌) — 순수 CSS 60fps · 외부 에셋 0KB
// - 흰 플래시 → 스프링 탄성 팝(0.15 → 1.08 → 1.0) → 떠있는 글로우
// - 배경: 딥 로열 블루 라디얼 스포트라이트 + 회전 빛줄기(conic-gradient) + 골드/화이트 파티클
// - 상단 NEW! 캐릭터 해금 뱃지 · 큰 이름 · 해금 레벨 · 보너스(다이아)·포인트 뱃지
// - 닫기 / 캐릭터 보기 · 여러 캐릭터면 큐 순차 재생(다음 → 마지막 확인)
// - prefers-reduced-motion 존중 · Escape · 배경 클릭(1.2초 연출 후) 닫기

const ARM_MS = 1200;

const seeded = (i, n) => {
  const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const STARS = Array.from({ length: 20 }, (_, i) => ({
  x: Math.round(seeded(i, 1) * 92 + 4),
  y: Math.round(seeded(i, 2) * 76 + 4),
  s: 4 + Math.round(seeded(i, 3) * 6),
  d: (1.5 + seeded(i, 4) * 1.7).toFixed(2),
  dl: (seeded(i, 5) * 1.8).toFixed(2),
}));

const CONFETTI_COLORS = ['#FDE047', '#FBBF24', '#FFFFFF', '#FEF3C7', '#7DD3FC', '#F59E0B'];
const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: Math.round(seeded(i, 11) * 96 + 2),
  w: 6 + Math.round(seeded(i, 12) * 4),
  h: 10 + Math.round(seeded(i, 13) * 8),
  cx: Math.round((seeded(i, 14) - 0.5) * 120),
  cr: Math.round((seeded(i, 15) - 0.5) * 900),
  d: (2.0 + seeded(i, 16) * 1.1).toFixed(2),
  dl: (seeded(i, 17) * 0.55).toFixed(2),
  c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  round: i % 4 === 0,
}));

export default function CharacterUnlockModal({
  entries = [],
  onClose,
  onViewCharacter,
}) {
  const list = useMemo(
    () => (Array.isArray(entries) ? entries.filter((e) => e && e.avatarId) : []),
    [entries],
  );
  const sig = list.map((e) => e.id).join('|');
  const total = list.length;
  const [idx, setIdx] = useState(0);
  const [armed, setArmed] = useState(false);
  const safeIdx = Math.min(idx, Math.max(0, total - 1));
  const entry = total ? list[safeIdx] : null;
  const isLast = safeIdx >= total - 1;

  // 큐가 바뀌면 처음부터
  useEffect(() => { setIdx(0); }, [sig]);

  // 배경 클릭 닫기는 1.2초 연출이 끝난 뒤에만
  useEffect(() => {
    setArmed(false);
    const t = window.setTimeout(() => setArmed(true), ARM_MS);
    return () => window.clearTimeout(t);
  }, [sig, safeIdx]);

  // Escape 닫기
  useEffect(() => {
    if (!entry) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onClose]);

  if (!entry) return null;

  const avatar = getAvatar(entry.avatarId);
  // v29: 화면 큰 이름은 항상 캐릭터 공식 이름(avatars.ts)을 쓴다.
  const name = avatar.name || entry.name;
  const emoji = entry.emoji || '🔓';
  const level = Number(entry.level) > 0 ? Math.round(Number(entry.level)) : avatar.unlockLevel;
  const points = Math.max(0, Math.round(Number(entry.points) || 0));
  const diamonds = Math.max(0, Math.round(Number(entry.diamonds) || 0));
  const animKey = `${entry.id}:${safeIdx}`;

  const goNext = () => setIdx((i) => Math.min(i + 1, total - 1));
  const viewCharacter = () => {
    if (onViewCharacter) onViewCharacter(entry);
    else if (onClose) onClose();
  };
  const primary = !isLast
    ? { label: '다음', run: goNext, ico: '▸' }
    : total === 1
      ? { label: '캐릭터 보기', run: viewCharacter, ico: '▸' }
      : { label: '확인', run: () => onClose && onClose(), ico: '' };

  const onBgClick = (e) => {
    if (e.target && e.target.closest && e.target.closest('.cu-stage')) return;
    if (!armed) return;
    if (onClose) onClose();
  };

  const modal = (
    <div className="cu-bg" role="presentation" data-avatar={entry.avatarId} onClick={onBgClick}>
      {/* 배경 연출 레이어 */}
      <div className="cu-rays is-1" aria-hidden="true"/>
      <div className="cu-rays is-2" aria-hidden="true"/>
      <div className="cu-vignette" aria-hidden="true"/>
      <div className="cu-stars" aria-hidden="true">
        {STARS.map((s, i) => (
          <i key={i} style={{ '--x': s.x + 'vw', '--y': s.y + 'vh', '--s': s.s + 'px', '--d': s.d + 's', '--dl': s.dl + 's' }}/>
        ))}
      </div>
      <div className="cu-confetti" aria-hidden="true" key={'cf' + animKey}>
        {CONFETTI.map((c, i) => (
          <i key={i} style={{
            left: c.x + 'vw', width: c.w + 'px', height: c.h + 'px', background: c.c,
            '--cx': c.cx + 'px', '--cr': c.cr + 'deg', '--d': c.d + 's', '--dl': c.dl + 's',
            borderRadius: c.round ? '50%' : '2px',
          }}/>
        ))}
      </div>
      <div className="cu-flash" aria-hidden="true" key={'fl' + animKey}/>

      {/* 등장 무대 */}
      <section
        className="cu-stage"
        role="dialog"
        aria-modal="true"
        aria-label={`${name} 캐릭터 해금`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cu-top">
          <div className="cu-badge" key={'bd' + animKey}>
            <span className="cu-badge-new">NEW!</span>
            <span className="cu-badge-txt">캐릭터 해금</span>
          </div>
          {total > 1 && (
            <span className="cu-step" aria-label={`${safeIdx + 1} / ${total}`}>{safeIdx + 1} / {total}</span>
          )}
        </div>

        <div className="cu-hero">
          <div className="cu-ring" aria-hidden="true" key={'rg' + animKey}/>
          <div className="cu-halo" aria-hidden="true" key={'hl' + animKey}/>
          <div className="cu-shadow" aria-hidden="true" key={'sh' + animKey}/>
          <img
            className="cu-char"
            key={'ch' + animKey}
            src={avatarFrontUrl(entry.avatarId)}
            alt={`${name} 캐릭터`}
            draggable="false"
            decoding="async"
          />
        </div>

        <div className="cu-info" key={'in' + animKey} aria-live="polite">
          <h2 className="cu-name"><span className="cu-name-emoji" aria-hidden="true">{emoji}</span>{name}</h2>
          <div className="cu-meta">
            <span className="cu-level">Lv.{level} 해금</span>
            {diamonds > 0 && <span className="cu-chip bonus">보너스 💎 +{formatDiamonds(diamonds)}</span>}
            {points > 0 && <span className="cu-chip pts">🪙 +{formatPoints(points)} P</span>}
          </div>
        </div>

        <div className="cu-actions">
          {total > 1 && (
            <button type="button" className="cu-viewlink" onClick={viewCharacter}>캐릭터 보기 →</button>
          )}
          <div className="cu-btns">
            <button type="button" className="cu-btn ghost" onClick={onClose}>닫기</button>
            <button type="button" className="cu-btn primary" onClick={primary.run}>
              {primary.label}{primary.ico ? <span className="cu-btn-ico" aria-hidden="true"> {primary.ico}</span> : null}
            </button>
          </div>
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
