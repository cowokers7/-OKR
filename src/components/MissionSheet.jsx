import React, { useMemo, useState } from 'react';
import { ChevronRight, Coins, ShieldCheck, Sparkles, ListChecks } from 'lucide-react';
import { formatPoints, POINTS_EPOCH } from '../lib/points';

function MissionRow({ m, viewingOther, onOpenRewardInbox }) {
  return (
    <article className={'mission-row ' + (m.claimable ? 'is-ready' : 'is-progress') + ' kind-' + m.kind}>
      <div className="mission-reward" aria-label={'보상 ' + formatPoints(m.reward) + 'P'}>
        <Coins size={13}/>
        <b>+{formatPoints(m.reward)}</b><small>P</small>
      </div>
      <div className="mission-main">
        <div className="mission-title-line">
          <span className="mission-cat">{m.categoryLabel}</span>
          <b>{m.title}</b>
        </div>
        <small className="mission-condition">{m.condition}</small>
        <div className="mission-progress" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, m.progress)) + '%' }}/></div>
      </div>
      <div className="mission-action">
        {m.claimable ? (
          <button type="button" className="mission-claim" disabled={viewingOther} onClick={() => onOpenRewardInbox && onOpenRewardInbox()}>
            {viewingOther ? '본인만' : '보상함 ▸'}
          </button>
        ) : (
          <span className="mission-wait">{viewingOther && m.waitLabel === '' ? '본인만' : m.waitLabel}</span>
        )}
      </div>
    </article>
  );
}

const INIT_STATUS = { planned: '예정', in_progress: '진행 중', completed: '완료', on_hold: '보류' };

/** 미션 전체화면 시트 — 진행률·할 일 확인 전용 (모든 보상 수령은 보상함으로 일원화) */
export default function MissionSheet({
  viewingOther, missions, pointsLoading, pointsReady, pointsReason,
  epochOk, daysToEpoch, myBalance, onOpenPoints, onGoOkr, onOpenRewardInbox, myInitiatives = [],
}) {
  const [showAll, setShowAll] = useState(false);
  const list = missions || [];
  const ready = list.filter(m => m.claimable);
  const inProgress = list.filter(m => !m.claimable);
  const orderedProgress = useMemo(() => {
    const rank = { daily: 0, task: 1, kr: 2, title: 3 };
    return [...inProgress].sort((a, b) => (rank[a.kind] - rank[b.kind]) || (b.progress - a.progress) || (b.reward - a.reward));
  }, [inProgress]);
  const shownProgress = showAll ? orderedProgress : orderedProgress.slice(0, 8);
  const hiddenCount = orderedProgress.length - shownProgress.length;
  const claimableTotal = ready.reduce((s, m) => s + Number(m.reward || 0), 0);

  return (
    <div className="mission-sheet">
      <div className="mission-summary">
        <div>
          <span>보상함 수령 대기</span>
          <b>{ready.length}개 · +{formatPoints(claimableTotal)}P</b>
        </div>
        <div>
          <span>내 포인트</span>
          <b>{formatPoints(myBalance || 0)}P</b>
        </div>
        <button type="button" className="mission-summary-link" onClick={ready.length && onOpenRewardInbox ? onOpenRewardInbox : onOpenPoints}>{ready.length ? '보상함' : '내역'} <ChevronRight size={14}/></button>
      </div>

      {pointsLoading && <div className="points-loading">포인트 정보 불러오는 중…</div>}
      {!pointsLoading && !pointsReady && (
        <div className="points-setup-banner" role="status">
          <b>포인트·샵 DB 준비 중입니다 (마이그레이션 적용 필요)</b>
          <span>{pointsReason || 'Supabase SQL Editor에서 supabase/migrations/202612300002_points_and_shop.sql 을 실행하면 적립과 샵이 열립니다.'}</span>
        </div>
      )}
      {!pointsLoading && pointsReady && !epochOk && (
        <div className="points-epoch-banner" role="status">
          <b>🪙 포인트 적립은 {POINTS_EPOCH} 00:00 (KST)부터 시작됩니다</b>
          <span>{daysToEpoch > 0 ? 'D-' + daysToEpoch + ' · ' : ''}지금 완료한 실행 과제·KR·칭호도 그날부터 신규 적립으로 받을 수 있어요. (소급 없음)</span>
        </div>
      )}

      {ready.length > 0 && (
        <div className="mission-group mission-group-ready">
          <div className="mission-group-head">
            <span className="mission-group-title"><Sparkles size={14}/> 달성 · 보상함에서 수령 <b>{ready.length}</b></span>
            <button type="button" className="mission-summary-link" onClick={() => onOpenRewardInbox && onOpenRewardInbox()}>모두 받기 <ChevronRight size={14}/></button>
          </div>
          {ready.map(m => <MissionRow key={m.key} m={m} viewingOther={viewingOther} onOpenRewardInbox={onOpenRewardInbox}/>)}
        </div>
      )}

      {shownProgress.length > 0 && (
        <div className="mission-group">
          <div className="mission-group-head">
            <span className="mission-group-title"><ShieldCheck size={14}/> 도전 중 <b>{orderedProgress.length}</b></span>
          </div>
          {shownProgress.map(m => <MissionRow key={m.key} m={m} viewingOther={viewingOther} onOpenRewardInbox={onOpenRewardInbox}/>)}
          {hiddenCount > 0 && (
            <button type="button" className="mission-more" onClick={() => setShowAll(v => !v)}>
              {showAll ? '접기' : `미션 ${hiddenCount}개 더 보기`}
            </button>
          )}
        </div>
      )}

      {!ready.length && !orderedProgress.length && !pointsLoading && (
        <div className="home-mission-empty">
          <b>아직 진행 중인 미션이 없어요.</b>
          <span>업무일지를 올리거나, 실행 과제를 완료하면 이곳에 미션이 생깁니다.</span>
          <button type="button" className="secondary" onClick={onGoOkr}>목표 보러 가기</button>
        </div>
      )}

      <section className="mission-initiatives" aria-label="내 실행 과제">
        <div className="mission-group-head">
          <span className="mission-group-title"><ListChecks size={14}/> 내 실행 과제 <b>{myInitiatives.length}</b></span>
          <button type="button" className="mission-summary-link" onClick={onGoOkr}>목표에서 보기 <ChevronRight size={14}/></button>
        </div>
        {myInitiatives.length ? (
          <ul className="mission-initiative-list">
            {myInitiatives.map(it => (
              <li key={it.id} className={'mission-initiative-item' + (it.status === 'completed' ? ' is-done' : '')}>
                <span className="mission-initiative-check" aria-hidden="true">{it.status === 'completed' ? '✓' : ''}</span>
                <div className="mission-initiative-main">
                  <b>{it.title}</b>
                  <small>{it.objectiveCode ? '[' + it.objectiveCode + '] ' : ''}{it.krTitle}{it.due ? ' · 마감 ' + it.due : ''}</small>
                </div>
                <em className={'mission-initiative-status st-' + it.status}>{INIT_STATUS[it.status] || it.status}</em>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mission-initiative-empty">내게 배정된 실행 과제가 없어요. 목표 시트에서 실행 과제를 확인해 보세요.</p>
        )}
      </section>
    </div>
  );
}
