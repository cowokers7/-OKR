import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { avatarHeadUrl } from '../lib/avatars';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';
import {
  pendingRewardItems, claimedRewardItems, pendingRewardTotals, claimSummaryText,
  extractUnlockRewards, claimBurstText,
} from '../lib/rewardInbox';

function ItemIcon({ item }) {
  const avatarId = item.meta && (item.meta.avatar_id || (item.reward_type === 'unlock' ? item.item_id : ''));
  if (avatarId && /^[a-z]+$/.test(String(avatarId))) {
    return <span className="rib-item-ico rib-item-ico-avatar"><img src={avatarHeadUrl(avatarId)} alt="" draggable="false" decoding="async"/></span>;
  }
  return <span className="rib-item-ico" aria-hidden="true">{item.icon || '🎁'}</span>;
}

function RewardChips({ item }) {
  const pts = Number(item.points || 0);
  const dia = Number(item.diamonds || 0);
  const isUnlock = item.reward_type === 'unlock';
  return (
    <span className="rib-chips">
      {pts > 0 && <em className="rib-chip pts">🪙 +{formatPoints(pts)} P</em>}
      {dia > 0 && <em className="rib-chip dia">{isUnlock ? '보너스 ' : ''}💎 +{formatDiamonds(dia)}</em>}
      {item.item_name && <em className="rib-chip item">{isUnlock ? '🔓' : '🎨'} {item.item_name}</em>}
      {pts === 0 && dia === 0 && !item.item_name && <em className="rib-chip">🎁 보상</em>}
    </span>
  );
}

/** 🎁 보상함 v26 — 화면 정중앙 초단순 미니멀 모달 (단일 리스트 · 개별 받기 · 모두 받기) */
export default function RewardInboxSheet({
  open, items = [], loading = false, ready = true, reason = '', busy = false,
  onClose, onClaim, onUnlock, unlockLayerOpen = false,
}) {
  const [localBusy, setLocalBusy] = useState('');
  const [burst, setBurst] = useState(null);
  const [note, setNote] = useState('');
  const [showClaimed, setShowClaimed] = useState(false);
  const burstTimer = useRef(0);
  const noteTimer = useRef(0);

  useEffect(() => {
    if (open) { setBurst(null); setNote(''); setLocalBusy(''); setShowClaimed(false); }
    return () => { if (burstTimer.current) clearTimeout(burstTimer.current); if (noteTimer.current) clearTimeout(noteTimer.current); };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (unlockLayerOpen) return; // 🦊 v27 해금 연출이 위에 떠 있으면 그쪽이 Escape 를 처리
      if (onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, unlockLayerOpen]);

  const pending = useMemo(() => pendingRewardItems(items), [items]);
  const claimed = useMemo(() => claimedRewardItems(items, 4), [items]);
  const totals = useMemo(() => pendingRewardTotals(pending), [pending]);

  const runClaim = async (ids, busyKey) => {
    if (busy || localBusy || !onClaim) return;
    setLocalBusy(busyKey);
    setNote('');
    try {
      const res = await onClaim(ids);
      if (res && Number(res.claimed || 0) > 0) {
        // 🦊 v27: 수령 완료 항목 중 캐릭터 해금(reward_type==='unlock' + 유효 avatarId)이 있으면 풀스크린 연출
        //   items 는 수령 전 렌더의 목록(클로저) — RPC 응답 items(id)와 id 로 매칭한다.
        const unlocks = extractUnlockRewards(items, res);
        if (unlocks.length && onUnlock) onUnlock(unlocks);
        setBurst({
          key: Date.now(), points: Number(res.points || 0), diamonds: Number(res.diamonds || 0), count: Number(res.claimed || 0), claimed: Number(res.claimed || 0),
          unlocks, unlockOnly: unlocks.length > 0 && Number(res.claimed || 0) <= unlocks.length,
        });
        if (burstTimer.current) clearTimeout(burstTimer.current);
        burstTimer.current = setTimeout(() => setBurst(null), 2000);
      } else if (res && Array.isArray(res.skipped) && res.skipped.length) {
        setNote(String(res.skipped[0].reason || '아직 받을 수 없는 보상이에요.'));
        if (noteTimer.current) clearTimeout(noteTimer.current);
        noteTimer.current = setTimeout(() => setNote(''), 3200);
      }
    } finally {
      setLocalBusy('');
    }
  };

  if (!open) return null;

  const sheet = (
    <div className="rib-bg" role="presentation" onClick={onClose}>
      <section className="rib" role="dialog" aria-modal="true" aria-label="보상함" onClick={(e) => e.stopPropagation()}>
        <header className="rib-head">
          <h2><span aria-hidden="true">🎁</span> 보상함</h2>
          <button type="button" className="rib-close" onClick={onClose} aria-label="닫기"><X size={22}/></button>
        </header>

        <div className="rib-body">
          {loading && <div className="rib-note">보상함을 불러오는 중…</div>}
          {!loading && !ready && (
            <div className="rib-setup" role="status">
              <b>보상함 DB 준비 중입니다</b>
              <span>{reason || 'supabase/migrations/202612310002_reward_inbox.sql 을 적용하면 보상함이 열립니다.'}</span>
            </div>
          )}
          {!loading && ready && pending.length > 0 && (
            <div className="rib-list">
              {pending.map(it => (
                <article className={'rib-item cat-' + it.category} key={it.id} data-category={it.category} data-event-key={it.event_key}>
                  <ItemIcon item={it}/>
                  <div className="rib-item-main">
                    <b>{it.title}</b>
                    <RewardChips item={it}/>
                  </div>
                  <button
                    type="button" className="rib-item-claim"
                    disabled={busy || !!localBusy}
                    onClick={() => runClaim([it.id], it.id)}
                  >
                    {localBusy === it.id ? '받는 중…' : '받기'}
                  </button>
                </article>
              ))}
            </div>
          )}
          {!loading && ready && pending.length === 0 && (
            <div className="rib-empty">
              <span className="rib-empty-ico" aria-hidden="true">🎉</span>
              <b>{claimed.length > 0 ? '받을 보상을 모두 받았어요!' : '지금은 받을 보상이 없어요.'}</b>
              <small>새 보상이 생기면 여기에 쌓여요.</small>
            </div>
          )}
          {!loading && ready && claimed.length > 0 && (
            <div className="rib-claimed-wrap">
              <button
                type="button" className={'rib-claimed-toggle' + (showClaimed ? ' is-open' : '')}
                aria-expanded={showClaimed}
                onClick={() => setShowClaimed(v => !v)}
              >
                최근 내역 {claimed.length} <span aria-hidden="true">▾</span>
              </button>
              {showClaimed && (
                <section className="rib-claimed" aria-label="최근 받은 보상">
                  {claimed.map(it => (
                    <div className="rib-claimed-item" key={it.id} data-category={it.category}>
                      <ItemIcon item={it}/>
                      <div className="rib-item-main">
                        <b>{it.title}</b>
                        <RewardChips item={it}/>
                      </div>
                      <span className="rib-claimed-chip">완료</span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
        </div>

        {note && <div className="rib-note is-warn" role="status">{note}</div>}

        <footer className="rib-foot">
          <button
            type="button"
            className={'rib-all-btn' + (totals.count >= 2 ? ' is-hot' : '')}
            disabled={busy || !!localBusy || totals.count === 0}
            onClick={() => runClaim(null, '__all__')}
          >
            {localBusy === '__all__' || (busy && localBusy === '__all__') ? '받는 중…' : '🎁 모두 받기'}
          </button>
        </footer>

        {burst && (
          <div className="rib-burst" role="status" aria-live="polite" key={burst.key}>
            <div className="rib-burst-card">
              <span className="rib-burst-ico" aria-hidden="true">{burst.unlocks && burst.unlocks.length ? (burst.unlocks[0].emoji || '🔓') : '🎉'}</span>
              <b className="rib-burst-amt">{claimBurstText(burst, burst.unlocks || [])}</b>
              <small>{burst.unlockOnly ? '새 캐릭터가 해금됐어요!' : '보상을 받았어요!'}</small>
            </div>
            <span className="rib-confetti" aria-hidden="true">
              {Array.from({ length: 16 }).map((_, i) => (
                <i key={i} style={{ '--i': i, '--dx': ((i % 2 ? 1 : -1) * (40 + (i * 37) % 110)) + 'px', '--dy': (-70 - (i * 53) % 120) + 'px', '--rot': ((i * 67) % 360) + 'deg' }}/>
              ))}
            </span>
          </div>
        )}
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
