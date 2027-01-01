import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AVATAR_SHEET, avatarFrontUrl, avatarSheetUrl, getAvatar } from '../lib/avatars';
import { avatarFit, skinFit, skinIdFromSheetUrl, fitVars } from '../lib/charScale';

const FRAMES = AVATAR_SHEET.frames; // 24
const COLS = AVATAR_SHEET.cols;     // 6
const ROWS = AVATAR_SHEET.rows;     // 4
const HINT_KEY = 'champions-avatar-turn-hint-v1';

const wrapFrame = (f) => ((Math.round(f) % FRAMES) + FRAMES) % FRAMES;

// v62 ④: 이미 로드된 시트 URL 기억 — 스토어 → 로비 리마운트 때 첫 프레임부터 시트 스프라이트로 바로 그린다
//   (front → sprite 교체 프레임 · 페이드 크로스오버 잔상 0 · 스토어 열기/닫기 캐릭터 크기 0px 흔들림)
const LOADED_SHEETS = new Set();

/**
 * 6×4 스프라이트 시트(24프레임) 기반 0ms 실시간 좌우 스와이프 360° 턴테이블.
 * - touch-action: pan-y → 안드로이드 세로 스크롤을 전혀 방해하지 않는다.
 * - front.webp를 즉시 표시하고 sheet.webp 프리로드가 끝나면 매끈하게 교체.
 * - v20: sheetSrc/frontSrc 를 넘기면 스킨 360° 시트(skins/{species}/{nn}_sheet.webp)도 같은 턴테이블로 회전.
 */
export default function AvatarTurntable({ avatarId, interactive = true, showHint = true, className = '', label, onFrameChange, onTap, sheetSrc = '', frontSrc = '', hintKey = '', skinId = '' }) {
  // #64 360° 장식 연동: 현재 프레임(0~23 → 15° 간격)을 부모(CharacterTab)로 올려보낸다.
  const onFrameChangeRef = useRef(onFrameChange);
  useEffect(() => { onFrameChangeRef.current = onFrameChange; }, [onFrameChange]);
  // 💬 가벼운 탭(드래그 아님)일 때만 부모로 알림 → 새 말풍선 1줄
  const onTapRef = useRef(onTap);
  useEffect(() => { onTapRef.current = onTap; }, [onTap]);
  const avatar = getAvatar(avatarId);
  const isSkinSheet = !!sheetSrc;
  const sheetUrl = sheetSrc || avatarSheetUrl(avatar.id);
  const frontUrl = frontSrc || avatarFrontUrl(avatar.id);
  // v61: 알파 실측 기반 키·발바닥 기준선 정규화 — 스킨 360° 시트/정면, 기본 캐릭터 시트/정면을 각각 맞춘다
  const skinFitSet = isSkinSheet ? skinFit(skinId || skinIdFromSheetUrl(sheetSrc)) : null;
  const avatarFitSet = avatarFit(avatar.id);
  const sheetFit = skinFitSet ? skinFitSet.sheet : avatarFitSet.sheet;
  const frontFit = skinFitSet ? skinFitSet.front : avatarFitSet.front;
  // 스킨 360° 시트는 별도 힌트 키 → 아바타 힌트를 이미 닫았어도 스킨에서는 한 번 다시 보여준다
  const hintStorageKey = hintKey || (isSkinSheet ? HINT_KEY + '-skin' : HINT_KEY);
  const [frame, setFrame] = useState(0);
  const [sheetReady, setSheetReady] = useState(() => LOADED_SHEETS.has(sheetUrl));
  const [motionPaused, setMotionPaused] = useState(false); // 드래그·관성 회전 중 아이들 모션 정지
  const [tapBounce, setTapBounce] = useState(false);         // 가벼운 탭 → 통통 바운스
  const pausedRef = useRef(false);
  const bounceTimerRef = useRef(0);
  const [hintVisible, setHintVisible] = useState(() => {
    try { return localStorage.getItem(hintStorageKey) !== '1'; } catch { return true; }
  });
  useEffect(() => {
    try { setHintVisible(localStorage.getItem(hintStorageKey) !== '1'); } catch { setHintVisible(true); }
  }, [hintStorageKey]);
  const frameRef = useRef(0);
  const dragRef = useRef(null);

  // 프레임이 바뀔 때마다(마운트 0 포함) 부모 콜백으로 현재 frameIndex 전달
  useEffect(() => {
    if (onFrameChangeRef.current) onFrameChangeRef.current(frame);
  }, [frame]);
  const rafRef = useRef(0);
  const rootRef = useRef(null);

  const cancelAnim = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
  }, []);

  const setPaused = useCallback((v) => {
    if (pausedRef.current === v) return;
    pausedRef.current = v;
    setMotionPaused(v);
  }, []);

  const playTapBounce = useCallback(() => {
    setTapBounce(false);
    if (bounceTimerRef.current) { clearTimeout(bounceTimerRef.current); bounceTimerRef.current = 0; }
    requestAnimationFrame(() => {
      setTapBounce(true);
      bounceTimerRef.current = setTimeout(() => { setTapBounce(false); bounceTimerRef.current = 0; }, 440);
    });
  }, []);

  const applyFrame = useCallback((f) => {
    const nf = wrapFrame(f);
    if (nf !== frameRef.current) { frameRef.current = nf; setFrame(nf); }
  }, []);

  // 시트 프리로드 — 이미 한 번 로드한 시트는 리마운트 즉시 준비 상태(시트 스프라이트 첫 프레임부터 표시)
  useEffect(() => {
    if (LOADED_SHEETS.has(sheetUrl)) { setSheetReady(true); return undefined; }
    let alive = true;
    setSheetReady(false);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { LOADED_SHEETS.add(sheetUrl); if (alive) setSheetReady(true); };
    img.src = sheetUrl;
    if (img.complete && img.naturalWidth) { LOADED_SHEETS.add(sheetUrl); setSheetReady(true); }
    return () => { alive = false; img.onload = null; };
  }, [sheetUrl]);

  // 캐릭터(또는 스킨 360° 시트)가 바뀌면 정면(0프레임)으로 리셋
  useEffect(() => {
    cancelAnim();
    dragRef.current = null;
    frameRef.current = 0;
    setFrame(0);
    if (onFrameChangeRef.current) onFrameChangeRef.current(0);
    setPaused(false);
    setTapBounce(false);
  }, [avatar.id, sheetUrl, cancelAnim, setPaused]);

  useEffect(() => () => { cancelAnim(); if (bounceTimerRef.current) clearTimeout(bounceTimerRef.current); }, [cancelAnim]);

  const hideHint = useCallback(() => {
    setHintVisible(false);
    try { localStorage.setItem(hintStorageKey, '1'); } catch { /* noop */ }
  }, [hintStorageKey]);

  const startInertia = useCallback((velocity) => {
    cancelAnim();
    setPaused(true);
    let v = velocity; // frames / ms
    let f = frameRef.current;
    let last = performance.now();
    const tick = (t) => {
      const dt = Math.min(48, Math.max(1, t - last));
      last = t;
      f += v * dt;
      v *= Math.pow(0.93, dt / 16.7);
      applyFrame(f);
      if (Math.abs(v) > 0.0016) rafRef.current = requestAnimationFrame(tick);
      else { rafRef.current = 0; setPaused(false); }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [applyFrame, cancelAnim, setPaused]);

  const onPointerDown = (e) => {
    if (!interactive || !sheetReady) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelAnim();
    hideHint();
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch { /* noop */ }
    const rect = el.getBoundingClientRect();
    const width = rect.width || 160;
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: performance.now(),
      startFrame: frameRef.current,
      step: Math.max(84, width * 0.9), // 이 px만큼 가로로 끌면 한 바퀴(24프레임)
      moved: false,
      velocity: 0,
      downTime: performance.now(),
    };
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    setPaused(true);
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    const deltaFrames = -((e.clientX - d.lastX) / d.step) * FRAMES;
    d.velocity = d.velocity * 0.55 + (deltaFrames / dt) * 0.45;
    d.lastX = e.clientX;
    d.lastTime = now;
    applyFrame(d.startFrame + (-dx / d.step) * FRAMES);
  };

  const endDrag = (e, allowInertia) => {
    const d = dragRef.current;
    if (!d || (e && e.pointerId !== d.id)) return;
    dragRef.current = null;
    if (e && e.currentTarget && e.currentTarget.releasePointerCapture) {
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    }
    if (!d.moved) {
      // 이동 거리 < 4px(터치 오차) → 가벼운 탭: 통통 바운스 (길게 누른 경우 제외)
      if (performance.now() - d.downTime < 600) {
        playTapBounce();
        if (onTapRef.current) onTapRef.current();
      }
      return;
    }
    const now = performance.now();
    const idle = now - d.lastTime;
    const v = idle > 90 ? 0 : d.velocity;
    if (allowInertia && Math.abs(v) > 0.004) startInertia(v);
    else setPaused(false);
  };

  const onKeyDown = (e) => {
    if (!interactive || !sheetReady) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); cancelAnim(); hideHint(); applyFrame(frameRef.current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); cancelAnim(); hideHint(); applyFrame(frameRef.current + 1); }
  };

  const col = frame % COLS;
  const row = Math.floor(frame / COLS);
  const posX = COLS > 1 ? (col / (COLS - 1)) * 100 : 0;
  const posY = ROWS > 1 ? (row / (ROWS - 1)) * 100 : 0;

  return (
    // 2겹 레이어: 바깥(.avatar-bounce-layer)=탭 바운스 전담 · 안쪽(.avatar-turn)=숨쉬기 전담(탭 시 리셋 없음)
    <div
      ref={rootRef}
      className={'avatar-bounce-layer' + (tapBounce ? ' is-tap-bounce' : '') + (className ? ' ' + className : '')}
      style={{ '--avatar-accent': avatar.accent }}
    >
      <div
        className={'avatar-turn' + (sheetReady ? ' is-ready' : '') + (interactive ? ' is-interactive' : '') + (motionPaused ? ' is-motion-paused' : '')}
        tabIndex={interactive ? 0 : -1}
        role="img"
        data-frame={frame}
        data-sheet-kind={isSkinSheet ? 'skin360' : 'avatar360'}
        aria-label={`${label || avatar.name + ' 캐릭터'} · 좌우로 드래그해 360도로 돌려보기`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={(e) => endDrag(e, false)}
        onKeyDown={onKeyDown}
      >
        <img className={'avatar-turn-front char-norm' + (sheetReady ? ' is-hidden' : '')} src={frontUrl} alt="" draggable="false" decoding="async" style={fitVars(frontFit)} />
        {sheetReady && (
          <div
            className="avatar-turn-sprite char-norm"
            style={{ backgroundImage: `url(${sheetUrl})`, backgroundPosition: `${posX}% ${posY}%`, ...fitVars(sheetFit) }}
            aria-hidden="true"
          />
        )}
        <span className="avatar-turn-floor" aria-hidden="true" />
        {sheetReady && showHint && hintVisible && interactive && (
          <span className="avatar-turn-hint" aria-hidden="true">↔ 좌우로 돌려보기</span>
        )}
        {sheetReady && interactive && (
          <span className="avatar-turn-angle" aria-hidden="true">{Math.round((frame / FRAMES) * 360)}°</span>
        )}
      </div>
    </div>
  );
}
