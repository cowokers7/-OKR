import React from 'react';
import { X } from 'lucide-react';
import RewardIcon from './RewardIcon';
import { formatPoints } from '../lib/points';
import { formatDiamonds } from '../lib/diamonds';
import { fmtManwon, monthShortLabel } from '../lib/v62';

/**
 * v62 ⑪ 월간 목표 팝업 리뉴얼 — '산출 근거' 박스 · 회색 안내 문구 · 일일 할당량 계산 삭제.
 *   대신 기분 좋게 당겨 주는 두 가지:
 *   ① 내 최근 기록 비교 (지난 달 실적 · 최근 최고 월 실적 / 기록 없으면 첫 달 응원 한 줄)
 *   ② 달성 보상 미리보기 (목표 100% 달성 시 포인트 · 다이아 · 월간 칭호)
 */
export default function MonthlyGoalModal({ name, periodText, eff, month, comparison, reward, onClose }) {
  const target = eff && eff.target != null ? eff.target : null;
  const actual = eff && eff.actual != null ? eff.actual : 0;
  const rate = eff && eff.ratePercent != null ? eff.ratePercent : 0;
  const cmp = comparison || { hasRecord: false, lastMonth: null, best: null };
  const rw = reward || null;
  const bestLabel = cmp.best ? monthShortLabel(cmp.best.ym, month) : '';
  let cmpLine = '';
  if (cmp.hasRecord) {
    if (cmp.best && target && cmp.best.actual >= target) cmpLine = '최고였던 ' + bestLabel + ' 실적이면 이번 목표를 넘어요. 그때 페이스를 다시 꺼내 봐요.';
    else if (cmp.lastMonth && target && cmp.lastMonth.actual >= target) cmpLine = '지난 달처럼만 가도 이번 목표를 채워요. 그 페이스를 이어가요.';
    else if (cmp.best) cmpLine = '가장 좋았던 달은 ' + bestLabel + ' ' + fmtManwon(cmp.best.actual) + '만원이었어요. 그 감각을 떠올리며 가요.';
    else cmpLine = '기록이 쌓일수록 비교가 더 정확해져요.';
  }
  return (
    <div className="modal-bg goal-basis-bg" onClick={onClose}>
      <div className="modal goal-basis-modal goal-renew-modal" role="dialog" aria-modal="true" aria-label={name + ' ' + periodText + ' 월간 목표'} data-goal-renew="monthly" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{name} · {periodText} 월간 목표</h3>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={20}/></button>
        </div>
        <div className="goal-basis-body">
          <div className="goal-basis-hero">
            <span>목표</span>
            {target != null
              ? <strong>{target}<small>만원</small></strong>
              : <strong className="goal-basis-unset">목표 미설정</strong>}
            <div className="goal-basis-metrics">
              <em>현재 실측 {actual}만원</em>
              <em>달성률 {target != null ? rate + '%' : '—'}</em>
            </div>
            <div className={'goal-renew-track' + (rate >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, Number(rate) || 0)) + '%' }}/></div>
          </div>

          <section className="goal-renew-card goal-renew-record" data-goal-renew-record="1">
            <b className="goal-renew-title">내 최근 기록</b>
            {!cmp.hasRecord ? (
              <p className="goal-renew-first">{target != null
                ? '첫 달이에요. 오늘 남긴 첫 일지가 내 기록의 시작이에요. 이번 달 목표 ' + target + '만원을 향해 한 걸음씩 가요.'
                : '첫 달이에요. 오늘 남긴 첫 일지가 내 기록의 시작이에요. 이번 달 목표가 정해지면 여기서 함께 살펴봐요.'}</p>
            ) : (
              <>
                <div className="goal-cmp-row"><span>지난 달 실적</span><b>{cmp.lastMonth ? fmtManwon(cmp.lastMonth.actual) + '만원' : '기록 없음'}</b></div>
                <div className="goal-cmp-row"><span>최근 최고 월 실적</span><b>{cmp.best ? fmtManwon(cmp.best.actual) + '만원' : '기록 없음'}{cmp.best && <small>{bestLabel}</small>}</b></div>
                {cmpLine && <p className="goal-cmp-line">{cmpLine}</p>}
              </>
            )}
          </section>

          {rw && (
            <section className="goal-renew-card goal-renew-reward" data-goal-renew-reward="1">
              <b className="goal-renew-title">달성 보상 미리보기 <small>목표 100% 달성 시</small></b>
              <div className="goal-reward-grid">
                <div className="goal-reward-chip pts"><RewardIcon name="coin" size={18}/><b>+{formatPoints(rw.points)}P</b><small>포인트</small></div>
                <div className="goal-reward-chip dia"><RewardIcon name="diamond" size={18}/><b>+{formatDiamonds(rw.diamonds)}</b><small>다이아</small></div>
                <div className="goal-reward-chip title"><span className="goal-reward-emoji" aria-hidden="true">{rw.title.emoji}</span><b>{rw.title.name}</b><small>월간 칭호</small></div>
              </div>
              <p className="goal-reward-note">120%를 넘기면 {rw.over.name} 칭호와 +{formatPoints(rw.over.points)}P · +{formatDiamonds(rw.over.diamonds)} 다이아도 함께 와요.</p>
            </section>
          )}

          <button type="button" className="secondary goal-basis-close" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
