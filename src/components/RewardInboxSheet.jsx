import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { avatarHeadUrl } from '../lib/avatars';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';
import {
  REWARD_CATEGORY_META, REWARD_CATEGORY_TABS, pendingRewardItems, claimedRewardItems,
  pendingRewardTotals, claimSummaryText, filterInboxByTab,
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
  return (
    <span className="rib-chips">
      {pts > 0 && <em className="rib-chip pts">🪙 +{formatPoints(pts)} P</em>}
      {dia > 0 && <em className="rib-chip dia">💎 +{formatDiamonds(dia)}</em>}
      {item.item_name && <em className="rib-chip item">{item.reward_type === 'unlock' ? '🔓' : '🎨'} {item.item_name}</em>}
      {pts === 0 && dia === 0 && !item.item_name && <em className="rib-chip">🎁 보상</em>}
    </span>
  );
}

/** 🎁 보상함 — 로열 블루 · 아이스블루 글래스 바텀시트 (4분류 · 개별 받기 · 모두 받기) */
export default function RewardInboxSheet({
  open, items = [], loading = false, ready = true, reason = '', busy = false,
  onClose, onClaim, pointBalance = 0, diamondBalance = 0,
}) {
  const [tab, setTab] = useState('all');
  const [localBusy, setLocalBusy] = useState('');
  const [burst, setBurst] = useState(null);
  const [note, setNote] = useState('');
  const burstTimer = useRef(0);
  const noteTimer = useRef(0);

  useEffect(() => {
    if (open) { setTab('all'); setBurst(null); setNote(''); setLocalBusy(''); }
    return () => { if (burstTimer.current) clearTimeout(burstTimer.current); if (noteTimer.current) clearTimeout(noteTimer.current); };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const pending = useMemo(() => pendingRewardItems(items), [items]);
  const claimed = useMemo(() => claimedRewardItems(items, 4), [items]);
  const totals = useMemo(() => pendingRewardTotals(pending), [pending]);
  const counts = useMemo(() => {
    const out = { all: pending.length };
    for (const it of pending) out[it.category] = (out[it.category] || 0) + 1;
    return out;
  }, [pending]);
  const visible = useMemo(() => filterInboxByTab(pending, tab), [pending, tab]);
  const tabMeta = REWARD_CATEGORY_TABS.find(t => t.key === tab) || REWARD_CATEGORY_TABS[0];

  const runClaim = async (ids, busyKey) => {
    if (busy || localBusy || !onClaim) return;
    setLocalBusy(busyKey);
    setNote('');
    try {
      const res = await onClaim(ids);
      if (res && Number(res.claimed || 0) > 0) {
        setBurst({ key: Date.now(), points: Number(res.points || 0), diamonds: Number(res.diamonds || 0), count: Number(res.claimed || 0) });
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

  const summaryLine = [
    totals.points > 0 ? '+' + formatPoints(totals.points) + ' P' : '',
    totals.diamonds > 0 ? '+' + formatDiamonds(totals.diamonds) + ' 💎' : '',
  ].filter(Boolean).join(' · ');

  const sheet = (
    <div className="rib-bg" role="presentation" onClick={onClose}>
      <section className="rib" role="dialog" aria-modal="true" aria-label="보상함" onClick={(e) => e.stopPropagation()}>
        <header className="rib-head">
          <div className="rib-head-title">
            <span className="rib-head-ico" aria-hidden="true">🎁</span>
            <div>
              <span className="rib-kicker">CHAMPIONS · REWARD BOX</span>
              <h2>보상함</h2>
            </div>
          </div>
          <button type="button" className="rib-close" onClick={onClose} aria-label="닫기"><X size={24}/></button>
        </header>

        <div className="rib-wallet">
          <span className="rib-wallet-pill pts">🪙 <b>{formatPoints(pointBalance)}</b> P</span>
          <span className="rib-wallet-pill dia">💎 <b>{formatDiamonds(diamondBalance)}</b></span>
          <span className={'rib-wallet-count' + (totals.count > 0 ? ' is-ready' : '')}>받을 보상 <b>{totals.count}</b>개</span>
        </div>

        <div className="rib-tabs" role="tablist" aria-label="보상 분류">
          {REWARD_CATEGORY_TABS.map(t => (
            <button
              type="button" key={t.key} role="tab" aria-selected={tab === t.key}
              className={'rib-tab' + (tab === t.key ? ' is-active' : '') + (t.key !== 'all' && !counts[t.key] ? ' is-empty' : '')}
              onClick={() => setTab(t.key)}
            >
              <span aria-hidden="true">{t.icon}</span>{t.label}
              {t.key !== 'all' && counts[t.key] > 0 && <em className="rib-tab-count">{counts[t.key]}</em>}
            </button>
          ))}
        </div>

        <div className="rib-body">
          {loading && <div className="rib-note">보상함을 불러오는 중…</div>}
          {!loading && !ready && (
            <div className="rib-setup" role="status">
              <b>보상함 DB 준비 중입니다</b>
              <span>{reason || 'supabase/migrations/202612310002_reward_inbox.sql 을 적용하면 보상함이 열립니다.'}</span>
            </div>
          )}
          {!loading && ready && visible.length > 0 && (
            <div className="rib-list">
              {visible.map(it => (
                <article className={'rib-item cat-' + it.category} key={it.id} data-category={it.category} data-event-key={it.event_key}>
                  <ItemIcon item={it}/>
                  <div className="rib-item-main">
                    <span className="rib-item-cat">{REWARD_CATEGORY_META[it.category]?.icon} {REWARD_CATEGORY_META[it.category]?.label}</span>
                    <b>{it.title}</b>
                    {it.description && <small>{it.description}</small>}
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
          {!loading && ready && visible.length === 0 && (
            <div className="rib-empty">
              <span className="rib-empty-ico" aria-hidden="true">🎉</span>
              <b>{tab === 'all' && totals.count === 0 && claimed.length > 0 ? '받을 보상을 모두 받았어요!' : tabMeta.empty}</b>
              <small>칭호 · KR · 레벨업 · 특수 보상이 생기면 여기에 자동으로 쌓여요.</small>
            </div>
          )}
          {!loading && ready && tab === 'all' && claimed.length > 0 && (
            <section className="rib-claimed" aria-label="최근 받은 보상">
              <div className="rib-claimed-head"><span>✓ 최근 받은 보상</span></div>
              {claimed.map(it => (
                <div className="rib-claimed-item" key={it.id} data-category={it.category}>
                  <ItemIcon item={it}/>
                  <div className="rib-item-main">
                    <b>{it.title}</b>
                    <RewardChips item={it}/>
                  </div>
                  <span className="rib-claimed-chip">수령 완료</span>
                </div>
              ))}
            </section>
          )}
        </div>

        {note && <div className="rib-note is-warn" role="status">{note}</div>}

        <footer className="rib-foot">
          <div className="rib-foot-sum">
            <span>받을 수 있는 보상 <b>{totals.count}개</b></span>
            {summaryLine && <em>{summaryLine}</em>}
          </div>
          <button
            type="button" className="rib-all-btn"
            disabled={busy || !!localBusy || totals.count === 0}
            onClick={() => runClaim(null, '__all__')}
          >
            {localBusy === '__all__' || (busy && localBusy === '__all__') ? '받는 중…' : '🎁 모두 받기'}
          </button>
        </footer>

        {burst && (
          <div className="rib-burst" role="status" aria-live="polite" key={burst.key}>
            <div className="rib-burst-card">
              <span className="rib-burst-ico" aria-hidden="true">🎉</span>
              <b className="rib-burst-amt">{claimSummaryText(burst)}</b>
              <small>보상을 받았어요!</small>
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
