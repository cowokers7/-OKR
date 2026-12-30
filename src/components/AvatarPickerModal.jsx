import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AVATARS, getAvatar } from '../lib/avatars';

/** 10종 독점 3D 캐릭터 선택 모달 — 고르면 즉시 카드에 반영 */
export default function AvatarPickerModal({ open, currentId, onPick, onClose, memberName }) {
  if (!open) return null;
  const current = getAvatar(currentId);
  const modal = (
    <div className="modal-bg avatar-picker-bg" onClick={onClose}>
      <div className="modal avatar-picker" role="dialog" aria-modal="true" aria-label="캐릭터 선택" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="player-card-kicker">CHAMPIONS · CHARACTER</span>
            <h3>캐릭터 선택 <small>{memberName ? memberName + '님의 플레이어' : ''}</small></h3>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={20} /></button>
        </div>
        <p className="avatar-picker-sub">10종의 독점 3D 캐릭터 중 나를 대표할 캐릭터를 골라보세요. 카드에서 좌우로 드래그하면 360°로 돌려볼 수 있어요.</p>
        <div className="avatar-picker-current" style={{ '--avatar-accent': current.accent }}>
          <b>{current.name}</b><span>{current.statLabel}</span><small>{current.desc}</small>
        </div>
        <div className="avatar-picker-grid" role="listbox" aria-label="10종 캐릭터">
          {AVATARS.map((a) => {
            const active = a.id === currentId;
            return (
              <button
                type="button"
                key={a.id}
                role="option"
                aria-selected={active}
                className={'avatar-pick-card' + (active ? ' is-active' : '')}
                style={{ '--avatar-accent': a.accent }}
                onClick={() => onPick(a.id)}
              >
                <span className="avatar-pick-thumb">
                  <img src={a.frontUrl} alt="" loading="lazy" decoding="async" draggable="false" />
                  {active && <em className="avatar-pick-check" aria-hidden="true">✓</em>}
                </span>
                <b>{a.name}</b>
                <small>{a.statLabel}</small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
