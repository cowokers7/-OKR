import React from 'react';
import { X, Check } from 'lucide-react';
import { formatPoints } from '../lib/points';
import { fmtManwon, weekRangeLabel } from '../lib/v62';

/**
 * v62 ⑫ '이번 주 목표' 전용 팝업 — 로비 하단 주간 칸을 누르면 열린다 (월간 목표 팝업과 완전 분리).
 *   · 이번 주 목표액(월 목표 ÷ 4) · 누적 실적 · 달성률 %
 *   · 월~일 요일별 기록 미니 바/체크
 *   · 이번 주 주간 미션·보상 요약 + [닫기]
 */
export default function WeeklyGoalModal({ name, week, days, monthTarget, quests, onClose }) {
  const wp = week || null;
  const target = wp && wp.weeklyTarget != null ? wp.weeklyTarget : null;
  const actual = wp && wp.actual != null ? wp.actual : 0;
  const pct = wp && wp.pct != null ? wp.pct : 0;
  const cells = Array.isArray(days) ? days : [];
  const maxAmt = Math.max(1, ...cells.map((d) => Number(d.amount) || 0));
  const list = Array.isArray(quests) ? quests : [];
  const tasks = list.filter((q) => q && String(q.id || '').startsWith('task:'));
  const taskPoints = tasks.reduce((sum, q) => sum + (q.coin != null ? Number(q.coin) || 0 : 0), 0);
  const doneCount = list.filter((q) => q && q.status === 'done').length;
  const rangeText = weekRangeLabel(cells);

  return (
    <div className="modal-bg weekly-goal-bg" onClick={onClose}>
      <div className="modal weekly-goal-modal" role="dialog" aria-modal="true" aria-label={name + ' 이번 주 목표'} data-weekly-goal="1" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{name} · 이번 주 목표</h3>
          <button type="button" onClick={onClose} aria-label="닫기"><X size={20}/></button>
        </div>
        <div className="weekly-goal-body">
          <div className="wg-hero">
            <div className="wg-hero-top">
              <div className="wg-hero-target">
                <span>이번 주 목표</span>
                <strong>{target != null ? target : '-'}<small>만원</small></strong>
              </div>
              <div className="wg-hero-metrics">
                <em>누적 실적 <b>{fmtManwon(actual)}만원</b></em>
                <em>달성률 <b>{pct}%</b></em>
              </div>
            </div>
            <div className={'wg-track' + (pct >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, Number(pct) || 0)) + '%' }}/></div>
            <small className="wg-range">
              {rangeText ? rangeText + ' · ' : ''}{monthTarget ? '이번 달 목표 ' + monthTarget + '만원의 4등분' : '이번 달 목표를 4등분한 이번 주 몫'}
            </small>
          </div>

          <section className="wg-section wg-days" data-weekly-days="1">
            <b className="wg-title">요일별 기록</b>
            <div className="wg-days-row">
              {cells.map((d) => {
                const amt = Number(d.amount) || 0;
                const h = amt > 0 ? Math.max(12, Math.round((amt / maxAmt) * 100)) : 0;
                return (
                  <div
                    key={d.date}
                    className={'wg-day' + (d.hasRecord ? ' is-on' : '') + (d.isToday ? ' is-today' : '') + (d.isFuture ? ' is-future' : '') + (d.outsideMonth ? ' is-outside' : '')}
                    data-day={d.date}
                    data-has-record={d.hasRecord ? '1' : '0'}
                    data-amount={amt}
                  >
                    <span className="wg-day-bar"><i style={{ height: h + '%' }}/></span>
                    <em className="wg-day-mark" aria-hidden="true">{d.hasRecord ? <Check size={11}/> : null}</em>
                    <b className="wg-day-amt">{amt > 0 ? fmtManwon(amt) : (d.hasRecord ? '0' : '')}</b>
                    <small className="wg-day-lbl">{d.label}</small>
                  </div>
                );
              })}
            </div>
            {!cells.length && <p className="wg-empty">이번 주 날짜를 불러오고 있어요.</p>}
          </section>

          <section className="wg-section wg-missions" data-weekly-missions="1">
            <b className="wg-title">이번 주 주간 미션·보상 <small>{doneCount} / {list.length} 완료</small></b>
            {list.length ? (
              <div className="wg-mission-list">
                {list.map((q) => (
                  <div className={'wg-mission' + (q.status === 'done' ? ' is-done' : '')} key={q.id}>
                    <span className={'wg-mission-state is-' + (q.status || 'now')}>{q.statusLabel || (q.status === 'done' ? '완료' : '진행 중')}</span>
                    <b className="wg-mission-title">{q.title}</b>
                    <span className="wg-mission-val">{q.valueMain}{q.valueRest}{q.valueEm ? ' ' + q.valueEm : ''}</span>
                    {q.coin != null
                      ? <em className="wg-mission-reward">+{formatPoints(q.coin)}P</em>
                      : (q.status === 'done' ? <em className="wg-mission-reward is-none">달성</em> : <em className="wg-mission-reward is-none" aria-hidden="true" />)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="wg-empty">아직 이번 주 미션이 없어요. 일지를 남기면 채워져요.</p>
            )}
            <p className="wg-mission-sum">
              {tasks.length ? '이번 주 실행 과제 ' + tasks.length + '건 · 보상 합계 +' + formatPoints(taskPoints) + 'P (보상함에서 받아요)' : '이번 주 실행 과제 보상은 생기면 여기에 모여요.'}
            </p>
          </section>

          <button type="button" className="secondary weekly-goal-close" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
