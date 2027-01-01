import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { avatarHeadUrl } from '../lib/avatars';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';
import RewardIcon from './RewardIcon';
import {
  pendingRewardItems, claimedRewardItems, pendingRewardTotals,
  buildClaimRevealEntries,
} from '../lib/rewardInbox';

function ItemIcon({ item }) {
  const avatarId = item.meta && (item.meta.avatar_id || (item.reward_type === 'unlock' ? item.item_id : ''));
  if (avatarId && /^[a-z]+$/.test(String(avatarId))) {
    return <span className="rib-item-ico rib-item-ico-avatar"><img src={avatarHeadUrl(avatarId)} alt="" draggable="false" decoding="async"/></span>;
  }
  return <span className="rib-item-ico" aria-hidden="true"><RewardIcon value={item.icon} size={27}/></span>;
}

function RewardChips({ item }) {
  const pts = Number(item.points || 0);
  const dia = Number(item.diamonds || 0);
  const isUnlock = item.reward_type === 'unlock';
  return (
    <span className="rib-chips">
      {pts > 0 && <em className="rib-chip pts"><RewardIcon name="coin" size={13}/> +{formatPoints(pts)} P</em>}
      {dia > 0 && <em className="rib-chip dia">{isUnlock ? '보너스 ' : ''}<RewardIcon name="diamond" size={13}/> +{formatDiamonds(dia)}</em>}
      {item.item_name && <em className="rib-chip item"><RewardIcon name={isUnlock ? 'unlock' : 'frame'} size={13}/> {item.item_name}</em>}
      {pts === 0 && dia === 0 && !item.item_name && <em className="rib-chip"><RewardIcon name="gift" size={13}/> 보상</em>}
    </span>
  );
}

/** 보상함 v31 — v26 정중앙 미니멀 구조 유지 + 게임급 비주얼 (단일 리스트 · 개별 받기 · 풀폭 모두 받기 · 커스텀 SVG 아이콘) */
export default function RewardInboxSheet({
  open, items = [], loading = false, ready = true, reason = '', busy = false,
  onClose, onClaim, onReveal, onUnlock, unlockLayerOpen = false, onRewardInteract,
}) {
  const [localBusy, setLocalBusy] = useState('');
  const [pressKey, setPressKey] = useState('');
  const [note, setNote] = useState('');
  const [showClaimed, setShowClaimed] = useState(false);
  const noteTimer = useRef(0);

  useEffect(() => {
    if (open) { setNote(''); setLocalBusy(''); setPressKey(''); setShowClaimed(false); }
    return () => { if (noteTimer.current) clearTimeout(noteTimer.current); };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (unlockLayerOpen) return; // v30 수령 연출이 위에 떠 있으면 그쪽이 Escape 를 처리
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
        // v30: 어떤 보상이든 수령 즉시 풀스크린 연출 큐로 (해금·포인트·다이아·아이템·총합)
        const reveals = buildClaimRevealEntries(items, res);
        if (reveals.length) {
          if (onReveal) onReveal(reveals);
          else if (onUnlock) {
            const unlocks = reveals.filter((r) => r.kind === 'unlock');
            if (unlocks.length) onUnlock(unlocks);
          }
        }
      } else if (res && Array.isArray(res.skipped) && res.skipped.length) {
        setNote(String(res.skipped[0].reason || '아직은 받을 수 없어요. 조건이 채워지면 보상함에 올라와요.'));
        if (noteTimer.current) clearTimeout(noteTimer.current);
        noteTimer.current = setTimeout(() => setNote(''), 3200);
      }
    } finally {
      setLocalBusy('');
      setPressKey('');
    }
  };

  if (!open) return null;

  const allBusy = localBusy === '__all__' || (busy && localBusy === '__all__');
  const sheet = (
    <div className="rib-bg" role="presentation" onClick={onClose}>
      <section className="rib" role="dialog" aria-modal="true" aria-label="보상함" data-v47-guide-alt="reward_box" onClick={(e) => e.stopPropagation()}>
        <header className="rib-head">
          <h2><span className="rib-head-gift" aria-hidden="true"><i><RewardIcon name="gift" size={22}/></i></span><span className="rib-head-title">보상함</span></h2>
          <button type="button" className="rib-close" onClick={onClose} aria-label="닫기"><X size={22}/></button>
        </header>

        {/* v50: 튜토리얼 Step3 은 보상함이 열렸다는 것만으로 완료하지 않고, 항목·받기·확인 영역을 실제로 눌렀을 때만 완료한다 */}
        <div className="rib-body" onClick={() => { if (onRewardInteract) onRewardInteract(); }}>
          {loading && <div className="rib-note">보상함을 불러오고 있어요…</div>}
          {!loading && !ready && (
            <div className="rib-setup" role="status">
              <b>지금 준비 중이에요</b>
              <span>보상함을 정리하고 있어요. 잠시 뒤 다시 열어 주세요.</span>
            </div>
          )}
          {!loading && ready && pending.length > 0 && (
            <div className="rib-list">
              {pending.map((it, idx) => (
                <article className={'rib-item cat-' + it.category} key={it.id} data-category={it.category} data-event-key={it.event_key} data-v47-guide={idx === 0 ? 'reward_box' : undefined}>
                  <ItemIcon item={it}/>
                  <div className="rib-item-main">
                    <b>{it.title}</b>
                    <RewardChips item={it}/>
                  </div>
                  <button
                    type="button" className={'rib-item-claim' + (pressKey === it.id ? ' is-pressing' : '') + (localBusy === it.id ? ' is-busy' : '')}
                    disabled={busy || !!localBusy}
                    onPointerDown={() => setPressKey(it.id)}
                    onPointerUp={() => setPressKey('')}
                    onPointerLeave={() => setPressKey('')}
                    onPointerCancel={() => setPressKey('')}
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
              <span className="rib-empty-stars" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>
              <span className="rib-empty-ico" aria-hidden="true"><RewardIcon name="gift" size={58}/></span>
              <b>{claimed.length > 0 ? '받을 보상을 모두 받았어요!' : '아직 받을 보상이 없어요.'}</b>
              <small>일지를 쓰거나 칭호를 받으면 여기에 모여요.</small>
            </div>
          )}
          {!loading && ready && claimed.length > 0 && (
            <div className="rib-claimed-wrap">
              <button
                type="button" className={'rib-claimed-toggle' + (showClaimed ? ' is-open' : '')}
                aria-expanded={showClaimed}
                onClick={() => setShowClaimed(v => !v)}
              >
                최근 받은 보상 {claimed.length} <span aria-hidden="true">▾</span>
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
                      <span className="rib-claimed-chip">받음</span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
        </div>

        {note && <div className="rib-note is-warn" role="status">{note}</div>}

        <footer className="rib-foot" onClick={() => { if (onRewardInteract) onRewardInteract(); }}>
          <button
            type="button"
            className={'rib-all-btn' + (totals.count >= 2 ? ' is-hot' : '') + (pressKey === '__all__' ? ' is-pressing' : '') + (allBusy ? ' is-busy' : '')}
            data-v47-guide="reward_all"
            disabled={busy || !!localBusy || totals.count === 0}
            onPointerDown={() => setPressKey('__all__')}
            onPointerUp={() => setPressKey('')}
            onPointerLeave={() => setPressKey('')}
            onPointerCancel={() => setPressKey('')}
            onClick={() => runClaim(null, '__all__')}
          >
            <span className="rib-all-shine" aria-hidden="true"/>
            <span className="rib-all-label">
              {allBusy ? '받는 중…' : (<><RewardIcon name="gift" size={18}/><span>모두 받기</span></>)}
            </span>
          </button>
        </footer>
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
