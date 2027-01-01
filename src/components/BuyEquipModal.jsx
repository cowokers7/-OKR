import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DIAMOND_RARITY_LABEL, DIAMOND_SLOT_LABEL, formatDiamonds } from '../lib/diamonds';
import RewardIcon from './RewardIcon';

/**
 * v59 구매 직후 "지금 바로 장착할까요?" 확인 모달
 *  - 스킨 · 배경 · 오라 · 동반자 · 탭이펙트 어느 상품이든 구매 완료 직후 노출
 *  - [방금 산 아이템 미니 프리뷰] + "{아이템명}" 구매 완료! 지금 바로 장착할까요? + [나중에] / [바로 장착]
 *  - window.confirm 금지 · ESC / 배경 클릭 = 나중에
 */
export default function BuyEquipModal({ open, item, preview = null, balance = 0, onLater, onEquipNow }) {
  const equipRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { if (onLater) onLater(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onLater]);
  useEffect(() => {
    if (open && equipRef.current && typeof equipRef.current.focus === 'function') {
      try { equipRef.current.focus({ preventScroll: true }); } catch { /* 포커스 실패는 무시 */ }
    }
  }, [open]);

  if (!open || !item) return null;
  const rarity = String(item.rarity || 'COMMON').toUpperCase();
  const rar = rarity.toLowerCase();
  const isSkin = item.slot === 'skin';
  const slotLabel = isSkin ? (item.speciesName || '스킨') : (DIAMOND_SLOT_LABEL[item.slot] || '아이템');
  const price = Math.max(0, Number(item.price) || 0);
  const remain = Math.max(0, Math.round(Number(balance) || 0));

  const modal = (
    <div className="beq-bg" role="presentation" onClick={onLater} data-buy-equip-backdrop="1">
      <section
        className={'beq-modal rarity-' + rar}
        role="dialog"
        aria-modal="true"
        aria-label={item.name + ' 구매 완료 · 지금 바로 장착할까요?'}
        data-buy-equip-modal="1"
        data-buy-equip-item={item.id}
        data-buy-equip-slot={item.slot}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="beq-kicker">CHAMPIONS · SKIN SHOP</span>
        <div className={'beq-preview rarity-' + rar}>
          {preview || (isSkin && (item.thumb || item.image)
            ? <img src={item.thumb || item.image} alt="" loading="lazy" decoding="async" draggable="false"/>
            : <img src={item.image || '/companions/' + item.id + '.webp'} alt="" loading="lazy" decoding="async" draggable="false"/>)}
          <span className="beq-done-tag">구매 완료</span>
        </div>
        <div className="beq-itemrow">
          <span className={'diamond-rarity-tag rarity-' + rar}>{DIAMOND_RARITY_LABEL[rarity] || rarity}</span>
          <span className="beq-slot">{slotLabel}</span>
        </div>
        <h3 className="beq-title">“{item.name}” 구매 완료!</h3>
        <p className="beq-question">지금 바로 장착할까요?</p>
        <div className="beq-meta">
          <span className="beq-chip pay"><RewardIcon name="diamond" size={13}/> -{formatDiamonds(price)}</span>
          <span className="beq-chip remain">잔액 {formatDiamonds(remain)}</span>
        </div>
        <div className="beq-actions">
          <button type="button" className="beq-btn ghost" data-buy-equip-action="later" onClick={onLater}>나중에</button>
          <button type="button" className="beq-btn primary" data-buy-equip-action="equip" ref={equipRef} onClick={onEquipNow}>바로 장착</button>
        </div>
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
