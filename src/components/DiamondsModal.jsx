import React from 'react';
import { X } from 'lucide-react';
import RewardIcon from './RewardIcon';
import { DIAMOND_SLOT_LABEL, DIAMOND_RULES, formatDiamonds } from '../lib/diamonds';

/**
 * v62: 상단 💎 다이아 알약 → '다이아 내역·안내' 모달 (포인트 내역·안내 모달과 완전히 같은 구조)
 *   보유 다이아 · 적립 기준 5종(출근·컨택·클로즈·칭호·시즌 레벨) · 적립/사용 합계 · 최근 내역(있을 때) · 하단 [스토어 가기]
 */
export default function DiamondsModal({
  open, onClose, name, balance = 0, earnings, spent = 0, ownedPaid = [], recentDays = [], onGoStore,
}) {
  if (!open) return null;
  const e = earnings || {};
  const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  const earnRows = [
    { key: 'day', label: '출근', value: num(e.reportDays) + '일', amount: num(e.dayDiamonds) },
    { key: 'contact', label: '컨택', value: num(e.contacts).toLocaleString('ko-KR') + '명', amount: num(e.contactDiamonds) },
    { key: 'close', label: '클로즈', value: num(e.closes).toLocaleString('ko-KR') + '건', amount: num(e.closeDiamonds) },
    { key: 'title', label: '칭호', value: num(e.titleCount) + '개', amount: num(e.titleDiamonds) },
    { key: 'season', label: '시즌 레벨', value: 'Lv.' + num(e.seasonLevel || 1), amount: num(e.seasonDiamonds) },
  ];
  const earnTotal = num(e.total);
  const dayLabel = (d) => {
    const s = String(d || '').slice(5, 10);
    return s ? s.replace('-', '.') : '';
  };
  const recent = [
    ...(Array.isArray(recentDays) ? recentDays : []).slice(0, 3).map((d) => ({
      key: 'day-' + d, kind: 'plus', tag: '출근', title: '출근 다이아', sub: dayLabel(d), delta: DIAMOND_RULES.perReportDay,
    })),
    ...(Array.isArray(ownedPaid) ? [...ownedPaid].reverse().slice(0, 5) : []).map((it) => ({
      key: 'buy-' + it.id, kind: 'minus', tag: DIAMOND_SLOT_LABEL[it.slot] || '꾸미기', title: it.name, sub: '스토어 구매', delta: -num(it.price),
    })),
  ];
  return (
    <div className="modal-bg coin-modal-bg cur-modal-bg" onClick={onClose}>
      <div className="modal coin-modal cur-modal cur-modal-diamond" role="dialog" aria-modal="true" aria-label="다이아 내역·안내" data-cur-modal="diamond" onClick={(ev) => ev.stopPropagation()}>
        <div className="modal-head">
          <h3><RewardIcon name="diamond" size={20}/> {name || '내'} 다이아 내역·안내</h3>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={18}/></button>
        </div>
        <div className="cur-hero cur-hero-diamond">
          <span>보유 다이아</span>
          <b><RewardIcon name="diamond" size={26}/> {formatDiamonds(balance)}<small>다이아</small></b>
          <em>출근·컨택·클로즈·칭호·시즌 레벨로 쌓여요</em>
        </div>
        <section className="cur-section cur-guide">
          <b>적립 기준 5종</b>
          <div className="cur-earn-grid">
            {earnRows.map((r) => (
              <span key={r.key} className="cur-earn-row">
                <i>{r.label}</i><span>{r.value}</span><em>+{formatDiamonds(r.amount)}</em>
              </span>
            ))}
          </div>
        </section>
        <section className="cur-section cur-sum">
          <b>적립·사용 합계</b>
          <div className="cur-sum-row"><span>적립 합계</span><b className="plus">+{formatDiamonds(earnTotal)}</b></div>
          <div className="cur-sum-row"><span>사용 합계</span><b className="minus">-{formatDiamonds(spent)}</b></div>
        </section>
        <section className="cur-section cur-recent">
          <b>최근 내역</b>
          {recent.length ? (
            <div className="coin-ledger-list cur-ledger-list">
              {recent.map((r) => (
                <div className={'coin-ledger-row cur-ledger-row ' + r.kind} key={r.key}>
                  <span className="coin-ledger-kind">{r.tag}</span>
                  <div className="coin-ledger-main">
                    <b>{r.title}</b>
                    <small>{r.sub}</small>
                  </div>
                  <strong>{r.delta > 0 ? '+' : (r.delta < 0 ? '-' : '')}{formatDiamonds(Math.abs(r.delta))}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="coin-empty">아직 사용 내역이 없어요. 스토어에서 마음에 드는 꾸미기를 골라 보세요.</p>
          )}
        </section>
        <div className="cur-actions">
          <button type="button" className="primary cur-store-btn" data-cur-store="diamond" onClick={() => onGoStore && onGoStore()}>스토어 가기</button>
        </div>
      </div>
    </div>
  );
}
