import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { formatDiamonds } from '../lib/diamonds';
import { DIAMOND_RARITY_LABEL } from '../lib/diamonds';

/**
 * 💎 다이아 스토어 구매 / 장착 확인 팝업
 * - 구매: "이 아이템 살까요?" — 미리보기 + 이름 + 가격 💎 + 구매 후 잔여 💎 + [취소] [구매]
 * - 장착: "지금 장착할까요?" — 미리보기 + 이름 + [취소] [장착]
 * - 포인트 스토어의 기존 확인창은 그대로 두고, 다이아 스토어에서만 사용한다.
 */
export default function DiamondConfirmModal({ open, kind = 'buy', item, balance = 0, preview = null, onCancel, onConfirm }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onCancel) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open || !item) return null;
  const isBuy = kind === 'buy';
  const rarity = String(item.rarity || 'COMMON').toLowerCase();
  const price = Number(item.price) || 0;
  const remain = Math.max(0, Math.round(Number(balance) || 0) - price);
  const title = isBuy ? '이 아이템 살까요?' : '지금 장착할까요?';

  const modal = (
    <div className="diamond-confirm-bg" role="presentation" onClick={onCancel}>
      <section
        className={'diamond-confirm rarity-' + rarity}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-confirm-kind={kind}
        data-confirm-item={item.id}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="dc-kicker">CHAMPIONS · STYLE SHOP</span>
        <h3 className="dc-title">{title}</h3>
        <div className={'dc-preview rarity-' + rarity}>
          {preview || (item.thumb || item.image ? <img src={item.thumb || item.image} alt="" loading="lazy" decoding="async" draggable="false"/> : null)}
          {item.hasSheet360 && <span className="skin-360-badge dc-skin-360" title="360° 회전 스킨" aria-label="360° 회전 스킨">360°</span>}
        </div>
        <div className="dc-item">
          <span className={'diamond-rarity-tag rarity-' + rarity}>{DIAMOND_RARITY_LABEL[item.rarity] || item.rarity}</span>
          <b className="dc-name">{item.name}</b>
        </div>
        {isBuy ? (
          <div className="dc-rows">
            <div className="dc-row"><span>가격</span><b className="dc-price">💎 {formatDiamonds(price)}</b></div>
            <div className="dc-row"><span>구매 후 잔여 다이아</span><b className="dc-remain">💎 {formatDiamonds(remain)}</b></div>
          </div>
        ) : (
          <p className="dc-note">이 아이템을 지금 캐릭터에 장착할게요.</p>
        )}
        <div className="dc-actions">
          <button type="button" className="dc-cancel" onClick={onCancel}>취소</button>
          <button type="button" className={'dc-ok' + (isBuy ? ' is-buy' : ' is-equip')} onClick={onConfirm}>{isBuy ? '구매' : '장착'}</button>
        </div>
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
