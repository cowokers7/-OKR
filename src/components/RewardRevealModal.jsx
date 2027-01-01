import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { avatarFrontUrl, avatarHeadUrl, getAvatar } from '../lib/avatars';
import RewardIcon from './RewardIcon';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';

// v30~v31 전 보상 수령 풀스크린 연출 — v27 CharacterUnlockModal 확장/재사용 (v31: 커스텀 글로시 SVG 아이콘)
// - unlock   : v27 그대로 (딥 로열 블루 스포트라이트 · 회전 빛줄기 · HD front_cut · 공식 이름 · 보너스 다이아 분리)
// - points   : 골드 스포트라이트 · 회전 빛줄기 · 코인 반짝임 · 큰 +N P 카운트업(~0.6s)
// - diamonds : 시안/아이스 스포트라이트 · 크리스탈 반짝임 · 큰 +N 다이아 카운트업
// - frame    : 퍼플/로열블루 스포트라이트 · 아이템 아이콘/배지 · '아이템을 받았어요.'
// - bundle   : 총합 리워드 카드(+N P · +N 다이아 · N개 받았어요) — 모두 받기 마지막 한 방
// - purchase : 스토어 구매 완료!(스킨 HD 정면 이미지 / 꾸미기 프리뷰 + 바로 장착)
// - order    : 포인트 스토어 실물 상품 신청 완료!(상품 이미지 + 확인)
// 순수 CSS 60fps · 추가 에셋 0KB · Escape/배경 클릭(1.2초 후) · reduced-motion 존중

const ARM_MS = 1200;
const COUNT_MS = 620;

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

function useCountUp(target, duration = COUNT_MS) {
  const value = Math.max(0, Math.round(Number(target) || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (value <= 0) { setShown(0); return undefined; }
    const reduce = typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame !== 'function') { setShown(value); return undefined; }
    let raf = 0;
    const start = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setShown(0);
    raf = requestAnimationFrame(tick);
    return () => { if (raf) cancelAnimationFrame(raf); };
  }, [value, duration]);
  return shown;
}

function UnlockStage({ entry, total, safeIdx, isLast, animKey, onClose, onViewCharacter, goNext }) {
  const avatar = getAvatar(entry.avatarId);
  // v29: 화면 큰 이름은 항상 캐릭터 공식 이름(avatars.ts)을 쓴다.
  const name = avatar.name || entry.name;
  const level = Number(entry.level) > 0 ? Math.round(Number(entry.level)) : avatar.unlockLevel;
  const points = Math.max(0, Math.round(Number(entry.points) || 0));
  const diamonds = Math.max(0, Math.round(Number(entry.diamonds) || 0));
  const viewCharacter = () => {
    if (onViewCharacter) onViewCharacter(entry);
    else if (onClose) onClose();
  };
  const primary = !isLast
    ? { label: '다음', run: goNext, ico: '▸' }
    : total === 1
      ? { label: '캐릭터 보기', run: viewCharacter, ico: '▸' }
      : { label: '확인', run: () => onClose && onClose(), ico: '' };

  return (
    <section
      className="cu-stage"
      role="dialog"
      aria-modal="true"
      aria-label={`${name} 캐릭터를 얻었어요`}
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
        <h2 className="cu-name"><span className="cu-name-head" aria-hidden="true">{entry.avatarId ? <img src={avatarHeadUrl(entry.avatarId)} alt="" draggable="false" decoding="async"/> : <RewardIcon name="unlock" size={30}/>}</span>{name}</h2>
        <p className="cu-say" data-cu-say="1">{name} 캐릭터를 얻었어요.</p>
        <div className="cu-meta">
          <span className="cu-level">Lv.{level} 해금</span>
          {diamonds > 0 && <span className="cu-chip bonus">보너스 <RewardIcon name="diamond" size={14}/> +{formatDiamonds(diamonds)}</span>}
          {points > 0 && <span className="cu-chip pts"><RewardIcon name="coin" size={14}/> +{formatPoints(points)} P</span>}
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
  );
}

function RewardStage({ entry, total, safeIdx, isLast, animKey, onClose, onEquip, goNext }) {
  const kind = entry.kind;
  const isPurchase = kind === 'purchase';
  const isOrder = kind === 'order';
  const targetPts = Math.max(0, Math.round(Number(entry.points) || 0));
  const targetDia = Math.max(0, Math.round(Number(entry.diamonds) || 0));
  const ptsShown = useCountUp(targetPts);
  const diaShown = useCountUp(targetDia);

  const count = Math.max(1, Math.round(Number(entry.count) || 1));

  let badgePill = '받았어요';
  let badgeTxt = '보상';
  let aria = '보상을 받았어요';
  if (kind === 'points') { badgePill = '받았어요'; badgeTxt = '포인트 보상'; aria = `포인트 ${formatPoints(targetPts)} P를 받았어요`; }
  else if (kind === 'diamonds') { badgePill = '받았어요'; badgeTxt = '다이아 보상'; aria = `다이아 ${formatDiamonds(targetDia)}개를 받았어요`; }
  else if (kind === 'frame') { badgePill = '받았어요'; badgeTxt = '아이템 보상'; aria = `${entry.itemName || entry.title || '아이템'}을 받았어요`; }
  else if (kind === 'bundle') {
    badgePill = '받았어요';
    badgeTxt = count > 1 ? '모두 받기' : '보상';
    aria = `보상 ${count}개를 받았어요`;
  }
  else if (isPurchase) { badgePill = '구매 완료'; badgeTxt = entry.slotLabel || '스토어'; aria = `${entry.itemName || '아이템'} 구매 완료. 지금 장착해 볼 수 있어요.`; }
  else if (isOrder) { badgePill = '신청 완료'; badgeTxt = '포인트 스토어'; aria = `${entry.itemName || '상품'} 신청 완료. 확인되는 대로 보내드려요.`; }

  const primary = !isLast
    ? { label: '다음', run: goNext, ico: '▸' }
    : isPurchase && onEquip
      ? { label: '바로 장착', run: () => onEquip(entry), ico: '▸' }
      : { label: '확인', run: () => onClose && onClose(), ico: '' };
  const singleButton = isOrder;

  return (
    <section
      className="cu-stage rv-stage"
      role="dialog"
      aria-modal="true"
      aria-label={aria}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="cu-top">
        <div className="cu-badge rv-badge" key={'bd' + animKey}>
          <span className="cu-badge-new">{badgePill}</span>
          <span className="cu-badge-txt">{badgeTxt}</span>
        </div>
        {total > 1 && (
          <span className="cu-step" aria-label={`${safeIdx + 1} / ${total}`}>{safeIdx + 1} / {total}</span>
        )}
      </div>

      <div className="cu-hero rv-hero">
        <div className="cu-ring" aria-hidden="true" key={'rg' + animKey}/>
        <div className="cu-halo" aria-hidden="true" key={'hl' + animKey}/>
        <div className="cu-shadow" aria-hidden="true" key={'sh' + animKey}/>

        {isPurchase && entry.imageUrl && (
          <img
            className="rv-art rv-art-skin"
            key={'art' + animKey}
            src={entry.imageUrl}
            alt={entry.itemName || ''}
            draggable="false"
            decoding="async"
          />
        )}
        {isPurchase && !entry.imageUrl && entry.preview && (
          <div className="rv-preview" key={'pv' + animKey}>{entry.preview}</div>
        )}
        {isPurchase && !entry.imageUrl && !entry.preview && (
          <div className="rv-emblem rv-emblem-purchase" key={'em' + animKey} aria-hidden="true">
            <span className="rv-item-tile"><RewardIcon value={entry.icon || 'gift'} size={96}/></span>
          </div>
        )}
        {isOrder && entry.imageUrl && (
          <img className="rv-art rv-art-order" key={'art' + animKey} src={entry.imageUrl} alt={entry.itemName || ''} draggable="false" decoding="async"/>
        )}
        {isOrder && !entry.imageUrl && (
          <div className="rv-emblem rv-emblem-order" key={'em' + animKey} aria-hidden="true">
            <span className="rv-item-tile rv-order-tile"><RewardIcon value={entry.emoji || 'gift'} size={96}/></span>
          </div>
        )}
        {kind === 'points' && (
          <div className="rv-emblem rv-emblem-points" key={'em' + animKey} aria-hidden="true">
            <span className="rv-coin"><b>P</b></span>
            <span className="rv-sparkles"><i/><i/><i/><i/><i/><i/></span>
          </div>
        )}
        {kind === 'diamonds' && (
          <div className="rv-emblem rv-emblem-diamonds" key={'em' + animKey} aria-hidden="true">
            <span className="rv-gem"><RewardIcon name="diamond" size={150}/></span>
            <span className="rv-sparkles"><i/><i/><i/><i/><i/><i/></span>
          </div>
        )}
        {kind === 'frame' && (
          <div className="rv-emblem rv-emblem-frame" key={'em' + animKey} aria-hidden="true">
            <span className="rv-item-tile"><RewardIcon value={entry.icon || 'frame'} size={96}/></span>
            <span className="rv-sparkles"><i/><i/><i/><i/><i/><i/></span>
          </div>
        )}
        {kind === 'bundle' && (
          <div className="rv-emblem rv-emblem-bundle" key={'em' + animKey} aria-hidden="true">
            <span className="rv-item-tile rv-gift-tile"><RewardIcon name="gift" size={96}/></span>
            <span className="rv-sparkles"><i/><i/><i/><i/><i/><i/></span>
          </div>
        )}
      </div>

      <div className="rv-info" key={'in' + animKey} aria-live="polite">
        {kind === 'points' && (
          <>
            <b className="rv-amount rv-amount-pts">+{formatPoints(ptsShown)} P</b>
            {entry.title && <span className="rv-name">{entry.title}</span>}
            <span className="rv-say" data-rv-say="1">{formatPoints(targetPts)} P 받았어요.</span>
          </>
        )}
        {kind === 'diamonds' && (
          <>
            <b className="rv-amount rv-amount-dia">+{formatDiamonds(diaShown)}<RewardIcon name="diamond" size={34}/></b>
            {entry.title && <span className="rv-name">{entry.title}</span>}
            <span className="rv-say" data-rv-say="1">다이아 {formatDiamonds(targetDia)}개 받았어요.</span>
          </>
        )}
        {kind === 'frame' && (
          <>
            <b className="rv-pop">아이템을 받았어요.</b>
            {(entry.itemName || entry.title) && <span className="rv-name">{entry.itemName || entry.title}</span>}
            {(targetPts > 0 || targetDia > 0) && (
              <div className="rv-meta">
                {targetPts > 0 && <span className="cu-chip pts"><RewardIcon name="coin" size={14}/> +{formatPoints(ptsShown)} P</span>}
                {targetDia > 0 && <span className="cu-chip bonus"><RewardIcon name="diamond" size={14}/> +{formatDiamonds(diaShown)}</span>}
              </div>
            )}
          </>
        )}
        {kind === 'bundle' && (
          <>
            <div className="rv-amount rv-amount-bundle">
              {targetPts > 0 && <b className="rv-amt-pts">+{formatPoints(ptsShown)} P</b>}
              {targetPts > 0 && targetDia > 0 && <em className="rv-dot" aria-hidden="true">·</em>}
              {targetDia > 0 && <b className="rv-amt-dia">+{formatDiamonds(diaShown)}<RewardIcon name="diamond" size={34}/></b>}
              {targetPts === 0 && targetDia === 0 && <b className="rv-amt-gift"><RewardIcon name="gift" size={44}/></b>}
            </div>
            <span className="rv-count">{count}개 받았어요</span>
          </>
        )}
        {isPurchase && (
          <>
            <b className="rv-pop rv-pop-purchase">구매 완료</b>
            {entry.itemName && <span className="rv-name">{entry.itemName}</span>}
            <span className="rv-say" data-rv-say="1">지금 장착해 볼 수 있어요.</span>
            <div className="rv-meta">
              {entry.rarityLabel && <span className={'rv-rarity rarity-' + String(entry.rarity || 'common').toLowerCase()}>{entry.rarityLabel}</span>}
              {Number(entry.price) > 0 && <span className="cu-chip bonus"><RewardIcon name="diamond" size={14}/> -{formatDiamonds(entry.price)}</span>}
            </div>
          </>
        )}
        {isOrder && (
          <>
            <b className="rv-pop rv-pop-order">신청 완료</b>
            {entry.itemName && <span className="rv-name">{entry.itemName}</span>}
            <span className="rv-say" data-rv-say="1">확인되는 대로 보내드려요.</span>
            <div className="rv-meta">
              {Number(entry.price) > 0 && <span className="cu-chip pts"><RewardIcon name="coin" size={14}/> -{formatPoints(entry.price)} P</span>}
              {Number.isFinite(Number(entry.balanceAfter)) && <span className="cu-chip bonus">잔액 {formatPoints(entry.balanceAfter)} P</span>}
            </div>
          </>
        )}
      </div>

      <div className="cu-actions">
        {singleButton ? (
          <div className="cu-btns is-single">
            <button type="button" className="cu-btn primary" onClick={primary.run}>
              {primary.label}{primary.ico ? <span className="cu-btn-ico" aria-hidden="true"> {primary.ico}</span> : null}
            </button>
          </div>
        ) : (
          <div className="cu-btns">
            <button type="button" className="cu-btn ghost" onClick={onClose}>닫기</button>
            <button type="button" className="cu-btn primary" onClick={primary.run}>
              {primary.label}{primary.ico ? <span className="cu-btn-ico" aria-hidden="true"> {primary.ico}</span> : null}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function RevealStage({ entry, safeIdx, total, isLast, onClose, onViewCharacter, onEquip, onBgClick, goNext }) {
  const animKey = `${entry.id}:${safeIdx}`;
  const kind = entry.kind || 'unlock';
  const isUnlock = kind === 'unlock';

  return (
    <div
      className={`cu-bg rv-bg rv-k-${kind}`}
      role="presentation"
      data-avatar={entry.avatarId || undefined}
      data-reveal-kind={kind}
      onClick={onBgClick}
    >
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

      {isUnlock ? (
        <UnlockStage
          entry={entry}
          total={total}
          safeIdx={safeIdx}
          isLast={isLast}
          animKey={animKey}
          onClose={onClose}
          onViewCharacter={onViewCharacter}
          goNext={goNext}
        />
      ) : (
        <RewardStage
          entry={entry}
          total={total}
          safeIdx={safeIdx}
          isLast={isLast}
          animKey={animKey}
          onClose={onClose}
          onEquip={onEquip}
          goNext={goNext}
        />
      )}
    </div>
  );
}

export default function RewardRevealModal({
  entries = [],
  onClose,
  onViewCharacter,
  onEquip,
}) {
  const list = useMemo(
    () => (Array.isArray(entries) ? entries.filter((e) => e && (e.kind || e.avatarId)) : []),
    [entries],
  );
  const sig = list.map((e) => (e.id || '') + ':' + (e.kind || 'unlock')).join('|');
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

  const goNext = () => setIdx((i) => Math.min(i + 1, total - 1));
  const onBgClick = (e) => {
    if (e.target && e.target.closest && e.target.closest('.cu-stage')) return;
    if (!armed) return;
    if (onClose) onClose();
  };
  const modal = (
    <RevealStage
      key={`${entry.id}:${safeIdx}`}
      entry={entry}
      safeIdx={safeIdx}
      total={total}
      isLast={isLast}
      onClose={onClose}
      onViewCharacter={onViewCharacter}
      onEquip={onEquip}
      onBgClick={onBgClick}
      goNext={goNext}
    />
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
