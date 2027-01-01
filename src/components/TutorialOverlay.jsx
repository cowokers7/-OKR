import React, { useEffect, useState } from 'react';
import { IconCheck, IconBolt, IconStar, IconArrowRight, IconClose } from './V45Icons';
import RewardIcon from './RewardIcon';

/**
 * v47 튜토리얼 순수 CSS 연출 레이어 (외부 라이브러리 0 · GPU 가속 transform/opacity/box-shadow)
 *  - 가이드 스포트라이트: [data-v47-guide] 대상에 펄스 하이라이트 링 + 1줄 플로팅 안내 칩 (약 4.5초 자동 해제)
 *  - 단계 완료 미니 토스트: 화면 상단 "완료 · +100P" 스프링 팝 (체크는 인라인 SVG)
 *  - 8/8 완주 축하: 보상함으로 자연스럽게 연결되는 스프링 팝 카드
 *  - prefers-reduced-motion 존중은 style-v47.css 에서 처리
 */
function useTargetRect(target, nonce) {
  const [rect, setRect] = useState(null);
  useEffect(() => {
    if (!target) { setRect(null); return undefined; }
    const sel = '[data-v47-guide="' + String(target).replace(/"/g, '') + '"]';
    let alive = true;
    let raf = 0;
    let tries = 0;
    const measure = () => {
      if (!alive) return;
      const el = typeof document !== 'undefined' ? document.querySelector(sel) : null;
      if (!el) {
        if (tries < 120) { tries += 1; raf = requestAnimationFrame(measure); }
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) {
        if (tries < 120) { tries += 1; raf = requestAnimationFrame(measure); }
        return;
      }
      setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
    };
    measure();
    const remeasure = () => { tries = 0; measure(); };
    window.addEventListener('resize', remeasure);
    window.addEventListener('scroll', remeasure, true);
    const iv = window.setInterval(remeasure, 500);
    return () => {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('scroll', remeasure, true);
      window.clearInterval(iv);
    };
  }, [target, nonce]);
  return rect;
}

function chipPosition(rect) {
  if (!rect || typeof window === 'undefined') return { left: 16, top: 16 };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const chipW = Math.min(290, vw - 28);
  const cx = rect.x + rect.w / 2;
  const left = Math.max(14, Math.min(vw - 14 - chipW, cx - chipW / 2));
  const below = rect.y + rect.h + 14;
  const top = (below + 64 <= vh) ? below : Math.max(12, rect.y - 62);
  return { left, top, width: chipW };
}

export default function TutorialOverlay({ guide, toast, celebrate, onCloseGuide, onOpenRewardInbox, onCloseCelebrate }) {
  const target = guide && guide.target ? guide.target : '';
  const nonce = guide && guide.nonce ? guide.nonce : 0;
  const rect = useTargetRect(target, nonce);

  useEffect(() => {
    if (!guide || !onCloseGuide) return undefined;
    const t = window.setTimeout(() => onCloseGuide(), 4500);
    return () => window.clearTimeout(t);
  }, [guide && guide.nonce, onCloseGuide]);

  const chip = rect ? chipPosition(rect) : null;
  const toastText = toast && toast.text ? String(toast.text) : '';

  return (
    <>
      {guide && rect && (
        <div className="v47-spot-layer" data-v47-spot={target} aria-live="polite">
          <div className="v47-spot-ring" style={{ left: Math.max(2, rect.x - 6), top: Math.max(2, rect.y - 6), width: rect.w + 12, height: rect.h + 12 }} />
          {chip && (
            <div className="v47-spot-chip" style={{ left: chip.left, top: chip.top, maxWidth: chip.width }}>
              <span className="v47-spot-chip-ico" aria-hidden="true"><IconBolt size={13} /></span>
              <span className="v47-spot-chip-txt">{guide.hint}</span>
            </div>
          )}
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
          <section className="v47-celebrate" role="dialog" aria-modal="true" aria-label="튜토리얼 완주" onClick={(e) => e.stopPropagation()} data-v47-celebrate="1">
            <span className="v47-celebrate-burst" aria-hidden="true" />
            <span className="v47-celebrate-spark s1" aria-hidden="true" />
            <span className="v47-celebrate-spark s2" aria-hidden="true" />
            <span className="v47-celebrate-spark s3" aria-hidden="true" />
            <span className="v47-celebrate-ico" aria-hidden="true"><IconStar size={26} /></span>
            <h3>{celebrate.title || '튜토리얼 완주!'}</h3>
            <p>{celebrate.sub || '800P · 다이아 70이 보상함에 쌓였어요'}</p>
            <div className="v47-celebrate-chips">
              <span className="v47-celebrate-chip p"><IconBolt size={13} />800P</span>
              <span className="v47-celebrate-chip d"><RewardIcon name="diamond" size={13} />다이아 70</span>
            </div>
            <div className="v47-celebrate-btns">
              <button type="button" className="v47-celebrate-btn primary" onClick={() => onOpenRewardInbox && onOpenRewardInbox()}>
                보상함에서 받기<IconArrowRight size={13} />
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
