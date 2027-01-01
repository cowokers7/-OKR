import React, { useEffect, useMemo, useState } from 'react';
import { formatPoints, POINTS_EPOCH } from '../lib/points';
import {
  IconCheck, IconTrend, IconStar, IconShield, IconLock, IconBolt, IconRefresh,
  IconInbox, IconArrowRight, IconClose, IconCalendar, IconCheckCircle, IconCoinP,
} from './V45Icons';
import DailyMissionTrack from './DailyMissionTrack';

const TABS = [
  { id: 'daily', label: '일간' },
  { id: 'weekly', label: '주간' },
  { id: 'monthly', label: '월간' },
];
const CAPTION = { daily: '오늘의 퀘스트', weekly: '이번 주 퀘스트', monthly: '이번 달 퀘스트' };

function nodeIcon(q) {
  if (q.status === 'done') return <IconCheck size={16} />;
  if (q.status === 'locked' || q.status === 'over') return <IconLock size={15} />;
  if (q.id === 'daily_report') return <IconCalendar size={16} />;
  if (q.id === 'monthly_zero') return <IconShield size={16} />;
  if (q.id.startsWith('task:')) return <IconCheckCircle size={16} />;
  if (q.id.indexOf('bigday') >= 0) return <IconStar size={16} />;
  return <IconTrend size={16} />;
}

function QuestCard({ q, viewingOther, onOpenRewardInbox }) {
  const [showSub2, showInbox] = [true, !!q.inbox];
  return (
    <article className={'v45q-quest ' + q.status} data-quest-id={q.id} data-quest-status={q.status}>
      <div className="v45q-rail">
        <div className={'v45q-node ' + q.status}>{nodeIcon(q)}</div>
      </div>
      <div className="v45q-card">
        <div className="v45q-top">
          <span className={'v45q-status ' + q.status}>{q.statusLabel}</span>
          <b className="v45q-title">{q.title}</b>
          {q.coin !== null ? (
            <span className="v45q-reward">
              {q.bonus && <span className="bn">보너스</span>}
              <IconCoinP size={13} />+{formatPoints(q.coin)}P
            </span>
          ) : (
            <span className="v45q-reward is-soon">
              {q.bonus && <span className="bn">보너스</span>}준비중
            </span>
          )}
        </div>
        <div className="v45q-sub">
          {q.dots ? (
            <>
              <span className="v45q-dots" aria-hidden="true">
                {Array.from({ length: q.dots.total }).map((_, i) => <i key={i} className={i < q.dots.on ? 'on' : ''} />)}
              </span>
              <span className="v45q-val">{q.valueMain}</span>
              {q.hint && <span className="v45q-hint">{q.hint}</span>}
            </>
          ) : q.bar ? (
            <>
              <span className={'v45q-bar' + (q.bar.big ? ' big' : '')} aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, q.bar.pct)) + '%' }} /></span>
              <span className="v45q-val">
                <b>{q.valueMain}</b>{q.valueRest}{q.valueEm && <em>{q.valueEm}</em>}
              </span>
              {q.hint && !showInbox && <span className="v45q-hint">{q.hint}</span>}
            </>
          ) : (
            <>
              <span className="v45q-val">{q.valueMain}</span>
              {q.hint && <span className="v45q-hint">{q.hint}</span>}
            </>
          )}
        </div>
        {showInbox && (
          <div className="v45q-sub v45q-sub2">
            <button
              type="button" className="v45q-inbox" disabled={viewingOther}
              onClick={() => onOpenRewardInbox && onOpenRewardInbox()}
            >
              <IconInbox size={12} />{viewingOther ? '본인만' : '보상함으로'}<IconArrowRight size={12} />
            </button>
            {q.note && <span className="v45q-done-note"><IconCheck size={11} />{q.note}</span>}
          </div>
        )}
        {!showInbox && q.status === 'done' && showSub2 && q.note && (
          <div className="v45q-sub v45q-sub2">
            <span className="v45q-done-note"><IconCheck size={11} />{q.note}</span>
          </div>
        )}
      </div>
    </article>
  );
}

/** v45 미션 탭 — 내 퀘스트 (2안 세로 점선 트랙 · 일간/주간/월간 · 보상함 일원화)
 *  v46: 일간 탭은 DailyMissionTrack(1/1~1/3 튜토리얼 + 1/4~ 개인 맞춤 +5% 일간 미션)으로 자동 전환된다. */
export default function MissionSheet({
  viewingOther, missions = [], pointsLoading, pointsReady, pointsReason,
  epochOk, daysToEpoch, myBalance, onOpenPoints, onGoOkr, onOpenRewardInbox, questBoard = null, onClose,
  v46 = null, inboxSummary = null,
}) {
  const [tab, setTab] = useState('daily');
  const v46Ready = !!(v46 && !v46.missing);
  const missionBadge = v46 && Number(v46.missionBadge) > 0 ? Math.floor(Number(v46.missionBadge)) : 0;
  // v47: 미션 → 일간 탭을 열어 확인하면 오늘 날짜가 seen 처리되어 '새 미션' 빨간 배지가 해제된다.
  useEffect(() => {
    if (tab !== 'daily' || !v46Ready || viewingOther) return;
    if (v46 && typeof v46.onDailySeen === 'function') v46.onDailySeen();
  }, [tab, v46Ready, viewingOther, v46 && v46.onDailySeen]);
  const list = (questBoard && questBoard[tab]) || [];
  const doneCount = list.filter((q) => q.status === 'done').length;
  const readySum = useMemo(() => {
    return (missions || []).filter((m) => m && m.claimable).reduce((s, m) => s + Number(m.reward || 0), 0);
  }, [missions]);
  const readyCount = useMemo(() => (missions || []).filter((m) => m && m.claimable).length, [missions]);
  const inboxCount = inboxSummary && Number.isFinite(Number(inboxSummary.count)) ? Math.max(0, Number(inboxSummary.count)) : readyCount;
  const inboxPoints = inboxSummary && Number.isFinite(Number(inboxSummary.points)) ? Math.max(0, Number(inboxSummary.points)) : readySum;

  return (
    <div className="v45q-screen" data-v45-page="mission">
      <header className="v45q-hdr">
        <h1 className="v45q-hdr-title">미션</h1>
        <span className="v45q-chip">내 퀘스트</span>
        <nav className="v45q-tabs" role="tablist" aria-label="퀘스트 기간">
          {TABS.map((t) => (
            <button
              key={t.id} type="button" role="tab" aria-selected={tab === t.id}
              className={'v45q-tab' + (tab === t.id ? ' on' : '') + (t.id === 'daily' && missionBadge > 0 ? ' has-badge' : '')}
              data-v47-tab={t.id} data-v47-badge={t.id === 'daily' ? missionBadge : 0}
              onClick={() => setTab(t.id)}
            >{t.label}{t.id === 'daily' && missionBadge > 0 && (
              <i className="v47-badge v47-tab-badge" aria-label={'미션 알림 ' + missionBadge}>{missionBadge > 99 ? '99+' : missionBadge}</i>
            )}</button>
          ))}
        </nav>
        <button type="button" className="v45q-close" onClick={onClose} aria-label="닫기"><IconClose size={20} /></button>
      </header>

      <div className="v45q-summary">
        <button
          type="button" className="v45q-sum-btn"
          onClick={() => (inboxCount > 0 && onOpenRewardInbox ? onOpenRewardInbox() : onOpenPoints && onOpenPoints())}
        >
          <span>보상함 대기</span>
          <b>{inboxCount}개 · +{formatPoints(inboxPoints)}P</b>
        </button>
        <button type="button" className="v45q-sum-btn" onClick={() => onOpenPoints && onOpenPoints()}>
          <span>내 포인트</span>
          <b>{formatPoints(myBalance || 0)}P</b>
        </button>
      </div>

      {pointsLoading && <div className="v45q-banner">포인트 정보 불러오는 중…</div>}
      {!pointsLoading && !pointsReady && (
        <div className="v45q-banner" role="status">
          <b>포인트 준비 중입니다</b>
          <span>{pointsReason || '포인트 정보를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.'}</span>
        </div>
      )}
      {!pointsLoading && pointsReady && !epochOk && (
        <div className="v45q-banner" role="status">
          <b>포인트 적립은 {POINTS_EPOCH} 00:00 (KST)부터 시작됩니다</b>
          <span>{daysToEpoch > 0 ? 'D-' + daysToEpoch + ' · ' : ''}완료한 퀘스트도 그날부터 신규 적립으로 받을 수 있어요.</span>
        </div>
      )}

      {tab === 'daily' && v46Ready ? (
        <DailyMissionTrack
          todayKst={v46.todayKst} admin={v46.admin} viewingOther={viewingOther}
          dashName={(v46.dashMember && v46.dashMember.full_name) || (v46.dashMember && v46.dashMember.email) || ''}
          dashUserId={v46.dashUserId || ''}
          tutorialKeys={v46.tutorialKeys || []} tutorialInbox={v46.tutorialInbox || {}}
          tutorialPopKey={v46.tutorialPopKey || ''} onTutorialPopShown={v46.onTutorialPopShown}
          onTutorialGuide={v46.onTutorialGuide}
          tutorialRemaining={v46.tutorialRemaining || 0} unseenDaily={!!v46.unseenDaily}
          dailyBoard={v46.dailyBoard} dailyLoading={!!v46.dailyLoading} dailyError={v46.dailyError || ''} dailyMissing={!!v46.dailyMissing}
          initialPreviewDate={v46.initialPreviewDate || ''}
          preview={v46.preview} previewMembers={v46.previewMembers || []} previewMemberId={v46.previewMemberId || ''}
          onPreviewMember={v46.onPreviewMember} onRequestPreview={v46.onRequestPreview} onRefreshDaily={v46.onRefreshDaily}
          onOpenRewardInbox={onOpenRewardInbox}
        />
      ) : (
        <>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconBolt size={14} /><span>{CAPTION[tab]}</span></span>
            <span className="v45q-cap-r"><IconCheck size={11} />{doneCount} / {list.length} 완료</span>
          </div>

          <div className="v45q-quests" data-v45q-tab={tab}>
            {list.map((q) => (
              <QuestCard key={q.id} q={q} viewingOther={viewingOther} onOpenRewardInbox={onOpenRewardInbox} />
            ))}
            {!list.length && (
              <div className="v45q-empty">
                <b>아직 이 기간의 퀘스트가 없어요.</b>
                <span>업무일지를 올리면 자동으로 퀘스트가 채워집니다.</span>
                {onGoOkr && <button type="button" className="v45q-empty-btn" onClick={onGoOkr}>목표 보기</button>}
              </div>
            )}
          </div>

          <div className="v45q-auto-note">
            <IconRefresh size={14} />
            <span>모든 퀘스트는 업무일지 등록 시 <b>자동 체크</b>돼요</span>
          </div>
        </>
      )}
    </div>
  );
}
