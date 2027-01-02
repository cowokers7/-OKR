import React, { useEffect, useMemo, useState } from 'react';
import { formatPoints, POINTS_EPOCH } from '../lib/points';
import {
  IconCheck, IconTrend, IconStar, IconShield, IconLock, IconBolt, IconRefresh,
  IconInbox, IconArrowRight, IconClose, IconCalendar, IconCheckCircle, IconCoinP,
} from './V45Icons';
import DailyMissionTrack from './DailyMissionTrack';
import GoalMilestoneTrack, { MilestoneEmptyNote } from './GoalMilestoneTrack';
import { buildLocalGoalMilestones } from '../lib/v45';

const TABS = [
  { id: 'daily', label: '일간' },
  { id: 'weekly', label: '주간' },
  { id: 'monthly', label: '월간' },
];
const CAPTION = { daily: '오늘의 퀘스트', weekly: '이번 주 퀘스트', monthly: '이번 달 퀘스트' };

/** v68: 전환 다이아 인라인 SVG (이모지 0) — GoalMilestoneTrack 의 보석 아이콘과 동일 도형 */
function IconGem({ size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6.2 3.2h11.6L22 9 12 21 2 9l4.2-5.8Z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M2 9h20M9.2 3.4 12 9l2.8-5.6M12 9v11.4" fill="none" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function nodeIcon(q) {
  if (q.status === 'done') return <IconCheck size={16} />;
  if (q.status === 'locked' || q.status === 'over') return <IconLock size={15} />;
  if (q.id === 'daily_report') return <IconCalendar size={16} />;
  if (q.id === 'monthly_zero') return <IconShield size={16} />;
  if (q.id.startsWith('task:')) return <IconCheckCircle size={16} />;
  if (q.id.indexOf('bigday') >= 0) return <IconStar size={16} />;
  return <IconTrend size={16} />;
}

function QuestCard({ q, viewingOther, onOpenRewardInbox, milestone = null, milestoneSource = 'local' }) {
  const [showSub2, showInbox] = [true, !!q.inbox];
  const hintCls = 'v45q-hint' + (String(q.hint || '').length > 14 ? ' is-long' : '');
  const msScope = q.id === 'weekly_pace' ? 'week' : q.id === 'monthly_kr' ? 'month' : '';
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
              <IconCoinP size={13} />+{formatPoints(q.coin)}P{Number(q.coinDiamonds) > 0 && <em className="v45q-reward-gem" aria-label={'다이아 ' + q.coinDiamonds}><IconGem size={10} />+{formatPoints(q.coinDiamonds)}</em>}
            </span>
          ) : q.bonus ? (
            <span className="v45q-reward"><span className="bn">보너스</span></span>
          ) : null}
        </div>
        <div className="v45q-sub">
          {q.dots ? (
            <>
              <span className="v45q-dots" aria-hidden="true">
                {Array.from({ length: q.dots.total }).map((_, i) => <i key={i} className={i < q.dots.on ? 'on' : ''} />)}
              </span>
              <span className="v45q-val">{q.valueMain}</span>
              {q.hint && <span className={hintCls}>{q.hint}</span>}
            </>
          ) : q.bar ? (
            <>
              <span className={'v45q-bar' + (q.bar.big ? ' big' : '')} aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, q.bar.pct)) + '%' }} /></span>
              <span className="v45q-val">
                <b>{q.valueMain}</b>{q.valueRest}{q.valueEm && <em>{q.valueEm}</em>}
              </span>
              {q.hint && !showInbox && <span className={hintCls}>{q.hint}</span>}
            </>
          ) : (
            <>
              <span className="v45q-val">{q.valueMain}</span>
              {q.hint && <span className={hintCls}>{q.hint}</span>}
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
        {msScope && (
          <GoalMilestoneTrack
            scope={msScope}
            board={milestone}
            source={milestoneSource}
            viewingOther={viewingOther}
            onOpenRewardInbox={onOpenRewardInbox}
          />
        )}
      </div>
    </article>
  );
}

/** v45 미션 탭 — 내 퀘스트 (2안 세로 점선 트랙 · 일간/주간/월간 · 보상함 일원화)
 *  v46/v77: 일간 탭은 DailyMissionTrack(첫 시작 튜토리얼 상시 1회 + 1/4~ 개인 맞춤 일간 미션 + 평일 3초 재미 미션)으로 자동 전환된다. */
export default function MissionSheet({
  viewingOther, missions = [], pointsLoading, pointsReady, pointsReason,
  epochOk, daysToEpoch, myBalance, onOpenPoints, onGoOkr, onOpenRewardInbox, questBoard = null, onClose,
  v46 = null, inboxSummary = null, goalMilestones = null,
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
  // v66: 마일스톤 보드 — 본인 화면은 서버 RPC 응답(정본), 타인 미리보기·RPC 미적용 시엔 같은 스펙의 로컬 진행 상태
  const localMilestones = useMemo(() => buildLocalGoalMilestones(questBoard), [questBoard]);
  const msView = (!viewingOther && goalMilestones && goalMilestones.source === 'rpc') ? goalMilestones : localMilestones;
  const hasWeeklyPace = list.some((q) => q && q.id === 'weekly_pace');
  const hasMonthlyKr = list.some((q) => q && q.id === 'monthly_kr');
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
          <span>보상함</span>
          <b>{inboxCount > 0 ? inboxCount + '개 · +' + formatPoints(inboxPoints) + 'P' : '아직 받을 보상이 없어요'}</b>
        </button>
        <button type="button" className="v45q-sum-btn" onClick={() => onOpenPoints && onOpenPoints()}>
          <span>내 포인트</span>
          <b>{formatPoints(myBalance || 0)}P</b>
        </button>
      </div>

      {pointsLoading && <div className="v45q-banner">포인트 정보를 불러오고 있어요…</div>}
      {!pointsLoading && !pointsReady && (
        <div className="v45q-banner" role="status">
          <b>포인트 준비 중이에요</b>
          <span>잠시 뒤 다시 확인해 주세요.</span>
        </div>
      )}
      {!pointsLoading && pointsReady && !epochOk && (
        <div className="v45q-banner" role="status">
          <b>1월 1일 0시부터 포인트가 쌓여요</b>
          <span>오늘 한 것도 그날부터 받을 수 있어요.</span>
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
          onTutorialReplay={v46.onTutorialReplay}
          tutorialRemaining={v46.tutorialRemaining || 0} unseenDaily={!!v46.unseenDaily}
          dailyBoard={v46.dailyBoard} dailyLoading={!!v46.dailyLoading} dailyError={v46.dailyError || ''} dailyMissing={!!v46.dailyMissing}
          initialPreviewDate={v46.initialPreviewDate || ''}
          preview={v46.preview} previewMembers={v46.previewMembers || []} previewMemberId={v46.previewMemberId || ''}
          onPreviewMember={v46.onPreviewMember} onRequestPreview={v46.onRequestPreview} onRefreshDaily={v46.onRefreshDaily}
          onOpenRewardInbox={onOpenRewardInbox} onOptInWeekend={v46.onOptInWeekend}
          onSubmitParticipation={v46.onSubmitParticipation}
        />
      ) : (
        <>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconBolt size={14} /><span>{CAPTION[tab]}</span></span>
            <span className="v45q-cap-r"><IconCheck size={11} />{doneCount} / {list.length} 완료</span>
          </div>

          <div className="v45q-quests" data-v45q-tab={tab}>
            {tab === 'weekly' && !hasWeeklyPace && <MilestoneEmptyNote scope="week" />}
            {tab === 'monthly' && !hasMonthlyKr && <MilestoneEmptyNote scope="month" />}
            {list.map((q) => (
              <QuestCard
                key={q.id} q={q} viewingOther={viewingOther} onOpenRewardInbox={onOpenRewardInbox}
                milestone={q.id === 'weekly_pace' ? msView.weekly : q.id === 'monthly_kr' ? msView.monthly : null}
                milestoneSource={msView.source}
              />
            ))}
            {!list.length && (
              <div className="v45q-empty">
                <b>아직 이 기간의 퀘스트가 없어요.</b>
                <span>오늘 일지를 남기면 퀘스트가 채워져요.</span>
                {onGoOkr && <button type="button" className="v45q-empty-btn" onClick={onGoOkr}>목표 보기</button>}
              </div>
            )}
          </div>

          <div className="v45q-auto-note">
            <IconRefresh size={14} />
            <span>일지만 올리면 퀘스트는 <b>저절로</b> 채워져요. 따로 체크할 건 없어요.</span>
          </div>
        </>
      )}
    </div>
  );
}
