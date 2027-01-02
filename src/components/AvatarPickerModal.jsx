import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AVATARS_BY_UNLOCK, avatarUnlockBadge, getAvatar, isAvatarSelectable } from '../lib/avatars';
import { avatarFit, fitVars } from '../lib/charScale';

/**
 * 10종 독점 3D 캐릭터 선택 — v62 부터 캐릭터 시트(캐릭터 · 보관함 2탭)의 '캐릭터' 탭과 모달이 같은 본문을 공유한다.
 * - 상단: 현재 시즌 레벨 & XP 미니 바 (Q1 · Lv.N · XP X / 140 · Lv.100 이후엔 상자까지 N XP)
 * - 카드: 해금 조건 배지(기본 / Lv.10 / Lv.100) · 잠긴 캐릭터는 어둡게 + 🔒 Lv.N 오버레이 (관리자는 전체 선택 가능)
 */
export function AvatarPickerBody({ currentId, onPick, memberName, seasonStats, maxLevelEver, isAdmin = false, shortLabel, onToast }) {
  const [toast, setToast] = useState('');
  const current = getAvatar(currentId);
  const ss = seasonStats || {};
  const maxLv = Number.isFinite(Number(maxLevelEver)) ? Number(maxLevelEver) : (ss.maxLevelEver ?? 1);
  const short = shortLabel || ss.shortLabel || 'Q1';
  const level = ss.level ?? 1;
  const stepXp = ss.stepXp ?? 140;
  const currentInLevel = ss.currentInLevel ?? 0;
  const progressPct = Math.max(0, Math.min(100, level >= 100 || !!ss.maxed ? (ss.boxProgressPct ?? 0) : (ss.progressPct ?? 0)));
  const maxed = level >= 100 || !!ss.maxed;
  const showToast = (msg) => { setToast(msg); if (onToast) onToast(msg); };

  return (
    <>
      <div className="avatar-picker-season" aria-label="현재 시즌 레벨과 XP">
        <div className="aps-head">
          <b>{short} · Lv.{level}</b>
          <small>{maxed ? '상자까지 ' + (ss.xpToNextBox ?? 0) + ' XP' : 'XP ' + currentInLevel + ' / ' + stepXp}</small>
        </div>
        <div className={'aps-track' + (maxed ? ' is-max' : '')}><i style={{ width: progressPct + '%' }} /></div>
        <span className="aps-note">
          {isAdmin
            ? '관리자 전체 미리보기 · 10종 모두 선택 가능 (회색 = 아직 해금 레벨 전)'
            : '시즌 최고 Lv.' + maxLv + ' 기준 · 한 번 해금한 캐릭터는 계속 써요'}
        </span>
      </div>

      <p className="avatar-picker-sub">10종 중 오늘의 나를 닮은 캐릭터를 골라보세요. 카드를 좌우로 넘기면 360°로 돌아가요.</p>
      <div className="avatar-picker-current" style={{ '--avatar-accent': current.accent }}>
        <b>{current.name}</b><span>{current.statLabel}</span><small>{current.desc}</small>
      </div>

      {toast ? <div className="avatar-picker-toast" role="status">{toast}</div> : null}

      <div className="avatar-picker-grid" role="listbox" aria-label="10종 캐릭터">
        {AVATARS_BY_UNLOCK.map((a) => {
          const active = a.id === currentId;
          const unlocked = isAvatarSelectable(a, maxLv, !!isAdmin);
          // 해금 레벨 미달이면 관리자 미리보기에서도 회색 처리 (관리자는 클릭·선택 가능)
          const grayed = Number(maxLv || 1) < a.unlockLevel;
          const badge = avatarUnlockBadge(a);
          return (
            <button
              type="button"
              key={a.id}
              role="option"
              aria-selected={active}
              aria-disabled={!unlocked}
              className={'avatar-pick-card' + (active ? ' is-active' : '') + (unlocked ? '' : ' is-locked') + (grayed ? ' is-gray' : '')}
              style={{ '--avatar-accent': a.accent }}
              onClick={() => {
                if (!unlocked) {
                  showToast(a.name + '는 ' + short + ' Lv.' + a.unlockLevel + '에 해금돼요 · 지금 Lv.' + maxLv);
                  return;
                }
                showToast('');
                onPick(a.id);
              }}
            >
              <span className="avatar-pick-thumb">
                <img className="char-norm" style={fitVars(avatarFit(a.id).front)} src={a.frontUrl} alt="" loading="lazy" decoding="async" draggable="false" />
                <em className={'avatar-pick-lv' + (a.unlockLevel <= 1 ? ' is-free' : '')}>{badge}</em>
                {active && <em className="avatar-pick-check" aria-hidden="true">✓</em>}
                {!unlocked && (
                  <span className="avatar-pick-lock" aria-hidden="true">
                    <b>🔒</b><small>Lv.{a.unlockLevel}</small>
                  </span>
                )}
              </span>
              <b>{a.name}</b>
              <small>{a.statLabel}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

export default function AvatarPickerModal({ open, currentId, onPick, onClose, memberName, seasonStats, maxLevelEver, isAdmin = false, shortLabel }) {
  if (!open) return null;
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
        <AvatarPickerBody
          currentId={currentId} onPick={onPick} memberName={memberName} seasonStats={seasonStats}
          maxLevelEver={maxLevelEver} isAdmin={isAdmin} shortLabel={shortLabel}
        />
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
