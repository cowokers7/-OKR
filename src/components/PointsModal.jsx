import React from 'react';
import { X, Coins } from 'lucide-react';
import { formatPoints, pointLedgerKindLabel } from '../lib/points';

function ledgerDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function PointsModal({ open, onClose, loading, ready, reason, ledger, balance, name }) {
  if (!open) return null;
  const rows = ledger || [];
  return (
    <div className="modal-bg coin-modal-bg" onClick={onClose}>
      <div className="modal coin-modal" role="dialog" aria-modal="true" aria-label="포인트 내역" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h3><Coins size={18}/> {name || '내'} 포인트 내역</h3>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={18}/></button>
        </div>
        <div className="coin-balance-hero">
          <span>보유 포인트</span>
          <b>🪙 {ready ? formatPoints(balance) : '—'}<small>P</small></b>
          <em>1P = 1원 · 1월 1일부터 쌓여요</em>
        </div>
        {loading && <p className="coin-empty">포인트 내역을 불러오고 있어요…</p>}
        {!loading && !ready && (
          <div className="points-setup-banner compact" role="status">
            <b>지금 준비 중이에요</b>
            <span>잠시 뒤 다시 확인해 주세요.</span>
          </div>
        )}
        {!loading && ready && rows.length === 0 && (
          <p className="coin-empty">아직 내역이 없어요.<br/>첫 일지를 남기면 100P부터 쌓여요.</p>
        )}
        {!loading && ready && rows.length > 0 && (
          <div className="coin-ledger-list">
            {rows.map(r => {
              const delta = Number(r.delta || 0);
              return (
                <div className={'coin-ledger-row ' + (delta >= 0 ? 'plus' : 'minus')} key={r.id}>
                  <span className="coin-ledger-kind">{pointLedgerKindLabel(r)}</span>
                  <div className="coin-ledger-main">
                    <b>{r.title || pointLedgerKindLabel(r)}</b>
                    <small>{ledgerDate(r.created_at)}</small>
                  </div>
                  <strong>{delta > 0 ? '+' : ''}{formatPoints(delta)}P</strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
