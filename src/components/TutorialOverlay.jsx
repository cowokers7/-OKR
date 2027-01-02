import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconCheck, IconBolt, IconStar, IconArrowRight, IconClose } from './V45Icons';
import RewardIcon from './RewardIcon';

/**
 * v48 튜토리얼 연속 체인 + 게임급 코치마크 오버레이 (외부 라이브러리 0 · GPU transform/opacity 만)
 *  - 실시간 위치 추적(rAF): [data-v47-guide] 또는 [data-v47-guide-alt] 타깃의 getBoundingClientRect 를 매 프레임 따라간다.
 *  - 컷아웃 스포트라이트: 주변은 rgba(12,24,58,.52) 딤, 타깃만 둥근 창으로 환하게 뚫는다(box-shadow 9999px · pointer-events:none → 클릭/드래그 통과).
 *  - 오프스크린·하단 도크에 가려진 타깃은 scrollIntoView(smooth, center) 로 먼저 보이게 한 뒤 조준.
 *  - 동작별 인라인 SVG 애니메이션: drag(좌우 ↔ 스와이프 포인터) · tap(통통 화살표 + 동심원 리플) · multi(톡-톡-톡 리플 + 1/3→2/3→3/3 카운터).
 *  - 타깃 옆 1줄 말풍선 설명(위/아래 여유 공간에 자동 부착 · 320px 클리핑 0 · 가이드 바/HUD 회피).
 *  - 하단 미니 진행 바(Step N / 8 · 현재 할 일 1줄 · 잠깐 멈추기) — 하단 도크·+ 버튼과 겹치지 않는 safe-zone.
 *  - 단계 완료 미니 토스트(완료 · +100P) · 8/8 완주 축하 모달(보상 받기 → 보상함).
 *  - prefers-reduced-motion 존중은 style-v48.css 에서 처리.
 */

const V48_TIP_MAX_W = 300;

function dockRectOf() {
  if (typeof document === 'undefined') return null;
  const dock = document.querySelector('.lobby-bottom');
  if (!dock) return null;
  const r = dock.getBoundingClientRect();
  const vh = window.innerHeight;
  if (r.height <= 0 || r.top < vh * 0.5 || r.top > vh) return null;
  return r;
}

function bottomObstacle(el) {
  const r = dockRectOf();
  if (!r) return 0;
  const inDock = el && el.closest && el.closest('.lobby-bottom');
  return inDock ? 0 : Math.max(0, Math.round(window.innerHeight - r.top));
}

function useTargetRect(target, nonce, active) {
  const [rect, setRect] = useState(null);
  const ref = useRef(null);
  const scrolledRef = useRef({ nonce: -1, at: 0 });
  useEffect(() => {
    if (!active || !target) {
      ref.current = null;
      setRect(null);
      return undefined;
    }
    let alive = true;
    let raf = 0;
    let miss = 0;
    const clean = String(target).replace(/"/g, '');
    const sel = '[data-v47-guide="' + clean + '"]';
    const altSel = '[data-v47-guide-alt="' + clean + '"]';
    const findEl = () => (typeof document !== 'undefined' ? (document.querySelector(sel) || document.querySelector(altSel)) : null);
    const publish = (r) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.max(0, Math.min(vw, r.left));
      const top = Math.max(0, Math.min(vh, r.top));
      const right = Math.max(left, Math.min(vw, r.right));
      const bottom = Math.max(top, Math.min(vh, r.bottom));
      const next = {
        x: Math.round(left * 10) / 10, y: Math.round(top * 10) / 10,
        w: Math.round((right - left) * 10) / 10, h: Math.round((bottom - top) * 10) / 10,
      };
      if (next.w < 2 || next.h < 2) return;
      const prev = ref.current;
      if (prev && Math.abs(prev.x - next.x) < 0.5 && Math.abs(prev.y - next.y) < 0.5 && Math.abs(prev.w - next.w) < 0.5 && Math.abs(prev.h - next.h) < 0.5) return;
      ref.current = next;
      setRect(next);
    };
    const tick = (now) => {
      if (!alive) return;
      const el = findEl();
      if (el) {
        miss = 0;
        const r = el.getBoundingClientRect();
        if (r.width >= 2 && r.height >= 2) {
          publish(r);
          // 오프스크린·하단 도크에 가려진 타깃은 화면 중앙으로 먼저 스크롤한 뒤 정확히 조준한다
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const safeBottom = bottomObstacle(el) + 6;
          const off = r.top < 6 || r.bottom > vh - safeBottom || r.left < 0 || r.right > vw;
          const last = scrolledRef.current;
          if (off && (last.nonce !== nonce || now - last.at > 900)) {
            scrolledRef.current = { nonce, at: now };
            try { el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) { /* noop */ } }
          }
        }
      } else {
        miss += 1;
        if (miss === 24) { ref.current = null; setRect(null); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onResize = () => { ref.current = null; };
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [target, nonce, active]);
  return rect;
}

/** 좌우 스와이프 — 양방향 화살표 (inline SVG) */
function IconSwipeBoth() {
  return (
    <svg viewBox="0 0 76 24" width="72" height="24" fill="none" aria-hidden="true">
      <path d="M13 12H63" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M22 4L11 12l11 8" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M54 4l11 8-11 8" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 통통 가리키는 화살표 (inline SVG · 유니코드 이모지 0) */
function IconTapArrow() {
  return (
    <svg viewBox="0 0 32 40" width="28" height="35" fill="none" aria-hidden="true">
      <path d="M16 3v13" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M5.5 16.5L16 31l10.5-14.5z" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  );
}

export default function TutorialOverlay({
  guide, toast, celebrate, guided, paused = false,
  onCloseGuide, onOpenRewardInbox, onCloseCelebrate, onStopGuided,
}) {
  // v51: 보상 수령 연출(RewardRevealModal)이 열려 있으면 코치마크·하단 미니 바·토스트를 완전히 내린다(겹침 0)
  const active = !paused && !!(guide && guide.target);
  const target = active ? guide.target : '';
  const nonce = guide && guide.nonce ? guide.nonce : 0;
  const rect = useTargetRect(target, nonce, active);

  const hint = guide && guide.hint ? String(guide.hint) : '';
  const gesture = guide && guide.gesture ? guide.gesture : 'tap';
  const done = !!(guide && guide.done);
  const count = Math.min(3, Math.max(0, Number(guide && guide.count) || 0));

  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const tipW = Math.min(V48_TIP_MAX_W, vw - 24);
  const guidedSig = guided ? [guided.key || '', guided.step || 0, guided.doneCount || 0, guided.hint || ''].join('|') : '';

  const tipRef = useRef(null);
  const [tipH, setTipH] = useState(38);
  const barRef = useRef(null);
  const [barBox, setBarBox] = useState(null);
  const [dockH, setDockH] = useState(0);

  // 비가이드(일회성) 안내만 4.5초 자동 해제 — 연속 가이드·보상 스포트라이트는 동작/닫기까지 유지(v51: 수령 연출 중에는 타이머도 멈춤)
  useEffect(() => {
    if (!guide || !onCloseGuide || paused) return undefined;
    if (guide.persist) return undefined;
    const t = window.setTimeout(() => onCloseGuide(), 4500);
    return () => window.clearTimeout(t);
  }, [guide && guide.nonce, onCloseGuide, guide && guide.persist, paused]);

  // 말풍선 실제 높이 측정(넘침 0 · 위/아래 자동 배치)
  useLayoutEffect(() => {
    if (!active || !hint) return;
    const el = tipRef.current;
    if (!el) return;
    const h = Math.ceil(el.offsetHeight || 0);
    if (h > 0 && Math.abs(h - tipH) > 0.5) setTipH(h);
  }, [active, hint, nonce, tipW, rect && rect.w, rect && rect.h, done, count]);

  // 미니 바 위치(하단 도크 위 safe-zone) + 장애물 박스 측정
  useLayoutEffect(() => {
    if (!guided) { setDockH(0); setBarBox(null); return; }
    const dr = dockRectOf();
    const nextDock = dr ? Math.round(vh - dr.top) : 0;
    if (nextDock !== dockH) setDockH(nextDock);
    const el = barRef.current;
    if (el) {
      // 등장 애니메이션(transform)에 영향받지 않는 실제 레이아웃 박스로 측정
      const cs = window.getComputedStyle(el);
      const bottomPx = parseFloat(cs.bottom) || 0;
      const h = el.offsetHeight || 0;
      const w = el.offsetWidth || 0;
      if (h > 0 && w > 0) {
        const b = { left: Math.round((vw - w) / 2), right: Math.round((vw + w) / 2), top: Math.round(vh - bottomPx - h), bottom: Math.round(vh - bottomPx) };
        setBarBox((prev) => (prev && Math.abs(prev.top - b.top) < 0.5 && Math.abs(prev.left - b.left) < 0.5 && Math.abs(prev.right - b.right) < 0.5 && Math.abs(prev.bottom - b.bottom) < 0.5 ? prev : b));
      }
    }
  }, [guidedSig, target, vw, vh, nonce, tipH, dockH]);

  // v51: 수령 연출이 열려 있는 동안 DOM 0 — 코치마크·미니 바·토스트·축하 모달을 그리지 않는다(모든 훅 호출 뒤 조기 반환)
  if (paused) return null;

  let hole = null;
  let tip = null;
  let ptr = null;
  let gestPt = null;
  let smallTap = false;
  let topZone = false;
  let bottomZone = false;
  if (active && rect && guide) {
    const pad = 6;
    const hLeft = Math.max(0, rect.x - pad);
    const hTop = Math.max(0, rect.y - pad);
    const hRight = Math.min(vw, rect.x + rect.w + pad);
    const hBottom = Math.min(vh, rect.y + rect.h + pad);
    hole = { left: hLeft, top: hTop, w: Math.max(0, hRight - hLeft), h: Math.max(0, hBottom - hTop), right: hRight, bottom: hBottom };
    ptr = { cx: Math.round(hLeft + hole.w / 2), cy: Math.round(hTop + hole.h / 2) };
    // v49: 작은 버튼은 탭 점을 우하단 가장자리로 살짝 비켜 글자 가독성 확보 · 최상단 타깃(top<90)은 화살표를 위 대신 아래에 둔다
    // v50: Step 7(multi)은 말풍선 크기와 무관하게 우하단 모서리 가장자리로 비켜 글자를 가리지 않는다 · 화면 하단 가까운 타깃(bottom>vh-120)은 화살표를 위쪽에 둔다
    smallTap = gesture === 'multi' || ((gesture === 'tap' || gesture === 'multi') && (hole.w < 120 || hole.h < 48));
    gestPt = smallTap ? { cx: Math.round(hole.right - 4), cy: Math.round(hole.bottom - 4) } : ptr;
    topZone = hole.top < 90;
    bottomZone = hole.bottom > vh - 120;
    if (hint) {
      const gap = (gesture === 'tap' || gesture === 'multi') && topZone ? Math.max(10, Math.ceil((gestPt || ptr).cy + 77 - hole.bottom + 14)) : 10;
      const above = hole.top - 8;
      const below = vh - hole.bottom - 8;
      // v63: Step 7(multi · 말풍선 3탭)은 위 공간이 있으면 항상 말풍선 위쪽에 띄운다 — 툴팁이 캐릭터 얼굴을 가리지 않는다
      const fitAbove = above >= tipH + gap;
      let placeAbove = fitAbove && (gesture === 'multi' || above >= below);
      let top = placeAbove ? hole.top - gap - tipH : hole.bottom + gap;
      if (!placeAbove && below < tipH + gap && (above >= tipH + gap || above > below)) {
        placeAbove = true;
        top = hole.top - gap - tipH;
      }
      top = Math.max(8, Math.min(vh - 8 - tipH, top));
      const cx = hole.left + hole.w / 2;
      const left = Math.max(10, Math.min(vw - 10 - tipW, Math.round(cx - tipW / 2)));
      // 미니 바·상단 HUD 와 겹치면 위/아래로 회피
      const obstacles = [];
      if (guided && barBox) obstacles.push(barBox);
      const hud = typeof document !== 'undefined' ? document.querySelector('.lobby-top') : null;
      if (hud) {
        const hr = hud.getBoundingClientRect();
        if (hr.height > 0) obstacles.push({ left: hr.left, right: hr.right, top: hr.top, bottom: hr.bottom });
      }
      const hit = (t, o) => !(t.left + tipW <= o.left + 0.5 || o.right <= t.left + 0.5 || t.top + tipH <= o.top + 0.5 || o.bottom <= t.top + 0.5);
      let box = { left, top, right: left + tipW, bottom: top + tipH };
      for (const o of obstacles) {
        if (hit(box, o)) {
          top = Math.max(8, Math.min(top, Math.round(o.top - gap - tipH)));
          if (hit({ left, top, right: left + tipW, bottom: top + tipH }, o)) {
            top = Math.min(vh - 8 - tipH, Math.round(o.bottom + gap));
          }
          box = { left, top, right: left + tipW, bottom: top + tipH };
        }
      }
      tip = { left, top, width: tipW, above: top + tipH <= hole.top + 1 };
    }
  }

  // 탭 화살표 위치: 말풍선이 위에 있거나 가이드 바·화면 상단에 가리면 아래(위쪽을 가리킴) / 꼭대기 타깃은 화면 안으로 클램프
  let arrowCls = '';
  let arrowTop = -68;
  let arrowLeft = -14;
  const gp = gestPt || ptr;
  if (gp && (gesture === 'tap' || gesture === 'multi')) {
    const tipAbove = !!(tip && tip.above);
    const barBlock = !!(guided && barBox && gp.cy > barBox.top - 20 && gp.cy - 70 < barBox.bottom);
    // v50: 화면 하단 가까운 타깃(+ 일지 등)은 화살표를 위쪽에 두어 화면 밖 잘림 0 (390×844 · 320×568)
    if (bottomZone) {
      arrowCls = ''; arrowTop = -68;
      // 좌우 가장자리 클램프(우하단 모서리 점) + 미니 바는 코치 레이어 위에 그려지므로 겹치면 바 아래로 내림
      if (gp.cx - 14 < 3) arrowLeft += 3 - (gp.cx - 14);
      if (gp.cx + 14 > vw - 3) arrowLeft -= (gp.cx + 14) - (vw - 3);
      if (guided && barBox) {
        const ax1 = gp.cx + arrowLeft, ax2 = ax1 + 28;
        const ay1 = gp.cy + arrowTop, ay2 = ay1 + 35;
        if (ax1 < barBox.right && barBox.left < ax2 && ay1 < barBox.bottom && barBox.top < ay2) arrowTop = Math.round(barBox.bottom + 10 - gp.cy);
      }
      if (gp.cy + arrowTop + 35 > vh - 3) arrowTop = Math.round(vh - 3 - 35 - gp.cy);
    }
    // v49: 최상단 타깃은 상단 칩과 겹치지 않도록 화살표를 아래(위쪽을 가리킴)에 둔다
    else if (tipAbove || barBlock || topZone) { arrowCls = ' is-arrow-below'; arrowTop = 20; }
    else if (gp.cy - 70 < 4) { arrowCls = ' is-arrow-top'; arrowTop = -(gp.cy - 14); }
  }

  const toastText = toast && toast.text ? String(toast.text) : '';
  const gDone = guided && guided.doneCount ? guided.doneCount : 0;
  const gStep = guided && guided.step ? guided.step : 1;
  const gTotal = guided && guided.total ? guided.total : 8;

  return (
    <>
      {active && hole && (
        <div className="v47-spot-layer v48-coach-layer" data-v47-spot={target} data-v48-coach="1" data-v48-gesture={gesture} aria-live="polite">
          {/* 컷아웃 스포트라이트 — 주변 딤(rgba(12,24,58,.52)) + 타깃만 둥근 창으로 뚫음 */}
          <div className={'v48-coach-hole' + (done ? ' is-done' : '')} style={{ left: hole.left, top: hole.top, width: hole.w, height: hole.h }} aria-hidden="true" />
          <div className={'v48-coach-ring' + (done ? ' is-done' : '')} style={{ left: hole.left, top: hole.top, width: hole.w, height: hole.h }} aria-hidden="true" />

          {/* 동작별 가이드 애니메이션 */}
          {gesture === 'drag' && !done && (
            <div className="v48-gest v48-gest-drag" style={{ left: ptr.cx, top: ptr.cy, '--v48-tx': Math.max(22, Math.min(62, Math.round(hole.w * 0.24))) + 'px' }} aria-hidden="true">
              <span className="v48-drag-track"><IconSwipeBoth /></span>
              <span className="v48-drag-ptr"><i className="v48-drag-ghost g1" /><i className="v48-drag-ghost g2" /><b className="v48-drag-dot" /></span>
            </div>
          )}
          {gesture === 'tap' && !done && (
            <div className={'v48-gest v48-gest-tap' + arrowCls + (smallTap ? ' is-corner' : '')} style={{ left: gp.cx, top: gp.cy }} data-v48-tap-anchor={smallTap ? 'corner' : 'center'} aria-hidden="true">
              <span className="v48-ripple r1" /><span className="v48-ripple r2" /><span className="v48-ripple r3" />
              <span className="v48-tap-dot" />
              <span className="v48-tap-arrow" style={{ top: arrowTop + 'px', left: arrowLeft + 'px' }}><IconTapArrow /></span>
            </div>
          )}
          {gesture === 'multi' && !done && (
            <div className={'v48-gest v48-gest-tap is-multi' + arrowCls + (smallTap ? ' is-corner' : '')} style={{ left: gp.cx, top: gp.cy }} data-v48-tap-anchor={smallTap ? 'corner' : 'center'} aria-hidden="true">
              <span className="v48-ripple r1" /><span className="v48-ripple r2" /><span className="v48-ripple r3" />
              <span className="v48-tap-dot" />
              <span className="v48-tap-arrow" style={{ top: arrowTop + 'px', left: arrowLeft + 'px' }}><IconTapArrow /></span>
            </div>
          )}
          {done && (
            <span className="v48-done-pop" style={{ left: ptr.cx, top: ptr.cy }} aria-hidden="true"><IconCheck size={22} /></span>
          )}

          {/* 타깃 바로 옆 1줄 말풍선 설명 */}
          {tip && (
            <div ref={tipRef} className={'v48-tip' + (tip.above ? ' is-above' : ' is-below') + (done ? ' is-done' : '')} style={{ left: tip.left, top: tip.top, width: tip.width }} role="status" data-v48-tip="1">
              <span className="v48-tip-ico" aria-hidden="true">{done ? <IconCheck size={13} /> : <IconBolt size={13} />}</span>
              <span className="v48-tip-txt">{done ? '완료! 다음으로 넘어가요' : hint}</span>
              {gesture === 'multi' && !done && (
                <span className="v48-tip-count" data-v48-counter={count} aria-label={'말풍선·캐릭터 탭 ' + count + ' / 3'}>
                  <span className="v48-tip-dots" aria-hidden="true"><i className={count >= 1 ? 'on' : ''} /><i className={count >= 2 ? 'on' : ''} /><i className={count >= 3 ? 'on' : ''} /></span>
                  <b>{count}/3</b>
                </span>
              )}
              <i className="v48-tip-caret" aria-hidden="true" />
            </div>
          )}
        </div>
      )}

      {/* 하단 미니 진행 바 — 하단 도크·+ 버튼과 겹치지 않는 safe-zone */}
      {guided && (
        <div ref={barRef} className="v48-guided" data-v48-guided="1" data-v48-guided-practice={guided.practice ? '1' : '0'} data-v48-guided-step={gStep} role="status" aria-live="polite" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + ' + (dockH ? dockH + 8 : 10) + 'px)' }}>
          <div className="v48-guided-top">
            <span className="v48-guided-step"><IconBolt size={12} />Step {gStep} / {gTotal}</span>
            <span className="v48-guided-hint" data-v48-guided-label="1" title={guided.hint || ''}>{guided.barLabel || guided.hint || ''}</span>
            <button type="button" className="v48-guided-stop" onClick={() => onStopGuided && onStopGuided()} aria-label="잠깐 멈추기"><IconClose size={13} /><span>잠깐 멈추기</span></button>
          </div>
          <div className="v48-guided-track" role="progressbar" aria-label="튜토리얼 진행률" aria-valuemin="0" aria-valuemax={gTotal} aria-valuenow={gDone}>
            <i style={{ width: Math.max(0, Math.min(100, Math.round((gDone / gTotal) * 100))) + '%' }} />
          </div>
        </div>
      )}

      {toast && toastText && (
        <div className="v47-toast" role="status" key={toast.id || toastText} data-v47-toast="1">
          <span className="v47-toast-ico" aria-hidden="true"><IconCheck size={15} /></span>
          <b>{toastText}</b>
          {toast.diamonds > 0 && <span className="v47-toast-d"><RewardIcon name="diamond" size={13} />+{toast.diamonds}</span>}
        </div>
      )}

      {celebrate && (
        <div className="v47-celebrate-bg" role="presentation" onClick={() => onCloseCelebrate && onCloseCelebrate()}>
          <section className="v47-celebrate" role="dialog" aria-modal="true" aria-label="튜토리얼 끝" onClick={(e) => e.stopPropagation()} data-v47-celebrate="1">
            <span className="v47-celebrate-burst" aria-hidden="true" />
            <span className="v47-celebrate-spark s1" aria-hidden="true" />
            <span className="v47-celebrate-spark s2" aria-hidden="true" />
            <span className="v47-celebrate-spark s3" aria-hidden="true" />
            <span className="v47-celebrate-ico" aria-hidden="true"><IconStar size={26} /></span>
            <h3>{celebrate.title || '튜토리얼 끝!'}</h3>
            <p>{celebrate.sub || '400P · 다이아 110이 보상함에 있어요'}</p>
            <div className="v47-celebrate-chips">
              <span className="v47-celebrate-chip p"><IconBolt size={13} />400P</span>
              <span className="v47-celebrate-chip d"><RewardIcon name="diamond" size={13} />다이아 110</span>
            </div>
            <div className="v47-celebrate-btns">
              <button type="button" className="v47-celebrate-btn primary" data-v48-celebrate-cta="1" onClick={() => onOpenRewardInbox && onOpenRewardInbox()}>
                보상 받기<IconArrowRight size={14} />
              </button>
              <button type="button" className="v47-celebrate-btn ghost" onClick={() => onCloseCelebrate && onCloseCelebrate()}>
                <IconClose size={13} />닫기
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
