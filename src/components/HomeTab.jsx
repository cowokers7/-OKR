import React, { useMemo, useState } from 'react';
import { ChevronRight, Coins, ShieldCheck, Sparkles } from 'lucide-react';
import { formatPoints, POINTS_EPOCH } from '../lib/points';
import HomeFeed from './HomeFeed';

const CATEGORY_ORDER = ['daily', 'task', 'kr', 'title'];

function MissionRow({ m, busy, viewingOther, onClaim, epochOk }) {
  const canPress = m.claimable && !viewingOther && !busy;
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
          <button type="button" className="mission-claim" disabled={!canPress} onClick={e => onClaim(m, e)}>
            {busy ? '처리 중…' : viewingOther ? '본인만' : '받기'}
          </button>
        ) : (
          <span className="mission-wait">{viewingOther && m.waitLabel === '' ? '본인만' : m.waitLabel}</span>
        )}
      </div>
    </article>
  );
}

export default function HomeTab({
  admin, profile, dashMember, dashUserId, viewingOther, adminPreviewMembers, teamNameOf,
  viewUserId, onViewUser, myRepresentative, lockedNext, titleRemainingText, myTitles, openTitleBook,
  teamSummary, pointsLoading, pointsReady, pointsReason, missions, claimMission, claimBusy,
  epochOk, daysToEpoch, myBalance, onGoOkr, onOpenPoints, onGoUpload, onOpenNextTitle, feed = [], onFeedSelect,
}) {
  const [showAll, setShowAll] = useState(false);
  const list = missions || [];
  const ready = list.filter(m => m.claimable);
  const inProgress = list.filter(m => !m.claimable);
  const orderedProgress = useMemo(() => {
    const rank = { daily: 0, task: 1, kr: 2, title: 3 };
    return [...inProgress].sort((a, b) => (rank[a.kind] - rank[b.kind]) || (b.progress - a.progress) || (b.reward - a.reward));
  }, [inProgress]);
  const shownProgress = showAll ? orderedProgress : orderedProgress.slice(0, 6);
  const hiddenCount = orderedProgress.length - shownProgress.length;
  const unlockedCount = (myTitles || []).filter(t => t.unlocked).length;
  const claimableTotal = ready.reduce((s, m) => s + Number(m.reward || 0), 0);

  return (
    <div className="home-tab">
      {admin && (
        <div className="home-admin-row">
          <label className="admin-preview-switch">
            <span className="admin-preview-switch-label">대시보드 보기</span>
            <select aria-label="다른 팀원 대시보드 보기" value={viewingOther ? viewUserId : ''} onChange={e => onViewUser(e.target.value)}>
              <option value="">내 대시보드 ({profile?.full_name || '나'})</option>
              {(adminPreviewMembers || []).map(m => <option key={m.id} value={m.id}>{(m.full_name || m.email) + ' · ' + teamNameOf(m.team_id)}</option>)}
            </select>
          </label>
          <div className="home-team-line">
            챔피언 팀 평균 <b>{teamSummary?.avg === null || teamSummary?.avg === undefined ? '—' : teamSummary.avg + '%'}</b>
            <span>· 목표 {teamSummary?.objectives ?? 0}개</span>
            <span>· 완료 과제 {teamSummary?.doneInitiatives ?? 0}개</span>
          </div>
        </div>
      )}
      {viewingOther && (
        <div className="admin-preview-banner" role="status">
          <span>👀 <b>{dashMember?.full_name || '팀원'}</b>님 대시보드 미리보기 중 · 읽기 전용</span>
          <button type="button" onClick={() => onViewUser('')}>내 화면으로</button>
        </div>
      )}

      <section className="home-mini-card" aria-label="내 칭호와 다음 칭호">
        <div className="home-mini-id">
          {myRepresentative
            ? <span className={'field-title-pill ' + myRepresentative.tier + (myRepresentative.unlocked && myRepresentative.streakTier ? ' has-streak streak-' + myRepresentative.streakTier : '')}>{myRepresentative.emoji} {myRepresentative.name}{myRepresentative.unlocked && myRepresentative.streakTier && <i className={'title-streak-chip streak-' + myRepresentative.streakTier}>{myRepresentative.streakLabel}</i>}</span>
            : <span className="field-title-pill normal">🌱 첫 칭호 도전 중</span>}
          <button type="button" className="home-mini-link" onClick={() => openTitleBook(dashUserId)}>
            칭호 {unlockedCount}/{(myTitles || []).length} · 도감 <ChevronRight size={14}/>
          </button>
        </div>
        <div className="home-mini-next">
          {lockedNext ? (
            <button type="button" className="home-mini-next-btn" onClick={() => onOpenNextTitle && onOpenNextTitle(lockedNext)} aria-haspopup="dialog" aria-label={lockedNext.name + ' 칭호 자세히 보기'}>
              <div className="home-mini-next-line">
                <span>다음 칭호</span>
                <b>{lockedNext.emoji} {lockedNext.name}</b>
                <em>{titleRemainingText(lockedNext)}</em>
                <ChevronRight className="home-mini-next-chev" size={15} aria-hidden="true"/>
              </div>
              <div className="home-mini-next-bar" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, lockedNext.progress || 0)) + '%' }}/></div>
            </button>
          ) : (
            <div className="home-mini-next-line"><b>🏆 모든 칭호 해금!</b></div>
          )}
        </div>
      </section>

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

      <section className="home-missions" aria-label="내 미션">
        <div className="home-missions-head">
          <div>
            <h3>내 미션</h3>
          </div>
          <div className="home-missions-head-side">
            <button type="button" className="home-ledger-link" onClick={onOpenPoints} title="포인트 내역 보기">
              내역 <ChevronRight size={13}/>
            </button>
            <button type="button" className="home-log-btn" onClick={onGoUpload} aria-label="성장 탭 일지 업로드로 이동">+ 일지</button>
          </div>
        </div>

        {ready.length > 0 && (
          <div className="mission-group mission-group-ready">
            <div className="mission-group-head">
              <span className="mission-group-title"><Sparkles size={14}/> 받을 수 있어요 <b>{ready.length}</b></span>
              <em>+{formatPoints(claimableTotal)}P</em>
            </div>
            {ready.map(m => <MissionRow key={m.key} m={m} busy={claimBusy === m.eventKey} viewingOther={viewingOther} onClaim={claimMission} epochOk={epochOk}/>)}
          </div>
        )}

        {shownProgress.length > 0 && (
          <div className="mission-group">
            <div className="mission-group-head">
              <span className="mission-group-title"><ShieldCheck size={14}/> 도전 중 <b>{orderedProgress.length}</b></span>
            </div>
            {shownProgress.map(m => <MissionRow key={m.key} m={m} busy={claimBusy === m.eventKey} viewingOther={viewingOther} onClaim={claimMission} epochOk={epochOk}/>)}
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
      </section>

      <HomeFeed items={feed} onSelect={onFeedSelect} />
    </div>
  );
}
