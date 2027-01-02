import React from 'react';
import { X } from 'lucide-react';
import RewardIcon from './RewardIcon';
import { formatPoints, pointLedgerKindLabel } from '../lib/points';
import { pointsEarnGuide } from '../lib/v62';

function ledgerDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/**
 * v62: 상단 🪙 포인트 알약 → '포인트 내역·안내' 모달 (다이아 내역·안내 모달과 완전히 같은 구조)
 *   보유 포인트 + 1P = 1원 · 획득 안내 요약 · 최근 적립/사용 내역 · 하단 [스토어 가기]
 */
export default function PointsModal({ open, onClose, loading, ready, reason, ledger, balance, name, settings, onGoStore }) {
  if (!open) return null;
  const rows = ledger || [];
  const guide = pointsEarnGuide(settings);
  return (
    <div className="modal-bg coin-modal-bg cur-modal-bg" onClick={onClose}>
      <div className="modal coin-modal cur-modal cur-modal-points" role="dialog" aria-modal="true" aria-label="포인트 내역·안내" data-cur-modal="point" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h3><RewardIcon name="coin" size={20}/> {name || '내'} 포인트 내역·안내</h3>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={18}/></button>
        </div>
        <div className="cur-hero cur-hero-points">
          <span>보유 포인트</span>
          <b><RewardIcon name="coin" size={26}/> {ready ? formatPoints(balance) : '—'}<small>P</small></b>
          <em>1P = 1원</em>
        </div>
        <section className="cur-section cur-guide">
          <b>이렇게 쌓여요</b>
          <div className="cur-earn-grid cur-earn-grid-points">
            {guide.map((g) => (
              <span key={g.key} className="cur-earn-row">
                <i>{g.label}</i><span>{formatPoints(g.points)}P{Number(g.diamonds) > 0 && <> · <RewardIcon name="diamond" size={11}/> {formatPoints(g.diamonds)}</>}</span>
              </span>
            ))}
          </div>
          <p className="cur-guide-note">칭호를 달성하면 칭호마다 정해진 포인트도 함께 받아요. 받은 보상은 보상함에서 확인해요.</p>
        </section>
        <section className="cur-section cur-recent">
          <b>최근 적립·사용 내역</b>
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
            <div className="coin-ledger-list cur-ledger-list">
              {rows.map(r => {
                const delta = Number(r.delta || 0);
                return (
                  <div className={'coin-ledger-row cur-ledger-row ' + (delta >= 0 ? 'plus' : 'minus')} key={r.id}>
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
        </section>
        <div className="cur-actions">
          <button type="button" className="primary cur-store-btn" data-cur-store="point" onClick={() => onGoStore && onGoStore()}>스토어 가기</button>
        </div>
      </div>
    </div>
  );
}
