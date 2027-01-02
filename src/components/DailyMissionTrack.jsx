import React, { useEffect, useMemo, useRef, useState } from 'react';
import RewardIcon from './RewardIcon';
import {
  IconCheck, IconTrend, IconStar, IconBolt, IconRefresh, IconInbox, IconArrowRight,
  IconCalendar, IconCheckCircle, IconCoinP, IconLock,
} from './V45Icons';
import ParticipationCard from './ParticipationCard';
import {
  V46_DAILY_START, V46_PREVIEW_DATE, V46_TUTORIAL_TOTAL, V46_TUTORIAL_LOCKED_HINT,
  V46_TUTORIAL_ALWAYS_NOTE, V48_TUT_CARD_TITLE,
  V53_WEEKEND_OPTIN_LABEL, V53_WEEKEND_OPTIN_BUSY, V53_WEEKEND_OPTIN_HINT,
  V53_WEEKEND_BONUS_TITLE, V53_WEEKEND_BONUS_SUB,
  isV46DailyActive, buildTutorialView, buildDailyView, v46DateLabel, nextWeekdayMissionLabel,
} from '../lib/v46';
import { formatPoints } from '../lib/points';

function RewardBadge({ points, diamonds, bonus }) {
  const p = Math.max(0, Math.round(Number(points) || 0));
  const d = Math.max(0, Math.round(Number(diamonds) || 0));
  return (
    <span className="v45q-reward">
      {bonus && <span className="bn">보너스</span>}
      {p > 0 && <span className="v46-rw-p"><IconCoinP size={13} />+{formatPoints(p)}P</span>}
      {d > 0 && <span className="v46-rw-d"><RewardIcon name="diamond" size={13} />+{d}</span>}
    </span>
  );
}

function nodeIcon(q) {
  if (q.status === 'done') return <IconCheck size={16} />;
  if (q.status === 'locked') return <IconLock size={14} />;
  if (q.slot === 1) return <IconCalendar size={16} />;
  if (q.slot === 2) return <IconBolt size={14} />;
  if (q.slot === 3) return <IconTrend size={16} />;
  if (q.slot === 4) return <IconStar size={15} />;
  switch (q.key) {
    case 'tut_character': return <IconStar size={15} />;
    case 'tut_goal': return <IconCheckCircle size={16} />;
    case 'tut_reward_box': return <IconInbox size={15} />;
    case 'tut_stats': return <IconBolt size={14} />;
    case 'tut_store': return <IconCoinP size={14} />;
    case 'tut_titles': return <IconStar size={15} />;
    case 'tut_quotes': return <IconRefresh size={15} />;
    case 'tut_upload': return <IconCalendar size={16} />;
    default: return <IconTrend size={16} />;
  }
}

function V46Card({ q, onOpenRewardInbox, pop = false, unlock = false }) {
  const done = q.status === 'done';
  const locked = q.status === 'locked';
  const canInbox = done && q.inboxStatus === 'pending' && !!onOpenRewardInbox;
  const cls = 'v45q-quest v46q v47q ' + q.status
    + (pop ? ' is-pop' : '') + (unlock ? ' is-unlock' : '')
    + (locked ? ' is-locked' : '');
  return (
    <article
      className={cls}
      data-v46-quest={q.id} data-v46-status={q.status} data-v46-slot={q.slot || ''}
      data-v47-step={q.step || ''} data-v47-locked={locked ? '1' : '0'}
    >
      <div className="v45q-rail">
        <div className={'v45q-node ' + q.status + (pop ? ' is-pop' : '')}>{nodeIcon(q)}</div>
      </div>
      <div className="v45q-card">
        <div className="v45q-top">
          <span className={'v45q-status ' + q.status}>{q.statusLabel}</span>
          <b className="v45q-title">{q.title}</b>
          <RewardBadge points={q.rewardPoints} diamonds={q.rewardDiamonds} bonus={q.bonus} />
        </div>
        {q.bar ? (
          <div className="v45q-sub">
            <span className="v45q-bar" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, q.pct)) + '%' }} /></span>
            <span className="v45q-val"><b>{q.valueMain}</b>{q.valueRest}{q.valueEm && <em>{q.valueEm}</em>}</span>
          </div>
        ) : (
          <div className="v45q-sub v46q-how">
            <span className="v46q-how-t">{q.valueMain}</span>
          </div>
        )}
        {q.hint && <div className={'v46q-reason' + (locked ? ' is-locked' : '')}>{q.hint}</div>}
        {done && (
          <div className="v45q-sub v45q-sub2">
            {canInbox && (
              <button type="button" className="v45q-inbox" onClick={(e) => { e.stopPropagation(); onOpenRewardInbox(); }}>
                <IconInbox size={12} />보상함으로<IconArrowRight size={12} />
              </button>
            )}
            {q.note && <span className="v45q-done-note"><IconCheck size={11} />{q.note}</span>}
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * v48 미션 → 일간 초간결 1장 요약 카드 — '첫 시작 튜토리얼 완료'
 *  · 8개 세부 카드·서브 토글 제거 · N / 8 진행중 · 총 800P · 다이아 70 + 시작하기 / 이어하기
 *  · 8/8 완료 시 초록 체크 '완료' 표시 + v51 [다시 보기] 보조 버튼(연습 모드 · 서버 호출·보상 0)
 */
function TutorialSummaryCard({ view, onStart, onReplay }) {
  const complete = view.complete;
  const done = view.doneCount;
  const pct = view.progressPct;
  return (
    <article className={'v48-tut-card' + (complete ? ' is-done' : '')} data-v48-tut-card="1" data-v48-tut-state={complete ? 'done' : 'now'} data-v48-tut-progress={done}>
      <span className="v48-tut-ico" aria-hidden="true">{complete ? <IconCheck size={21} /> : <IconStar size={19} />}</span>
      <div className="v48-tut-main">
        <div className="v48-tut-top">
          <span className={'v48-tut-state ' + (complete ? 'done' : 'now')}>{complete ? '완료' : '진행중'}</span>
          <b className="v48-tut-title">{V48_TUT_CARD_TITLE}</b>
        </div>
        <div className="v48-tut-sub" data-v48-tut-sub="1">{complete ? ('8 / 8 완료 · 총 ' + formatPoints(V46_TUTORIAL_TOTAL.points) + 'P · 다이아 ' + V46_TUTORIAL_TOTAL.diamonds) : (V46_TUTORIAL_ALWAYS_NOTE + ' · ' + done + ' / 8 진행중 · 총 ' + formatPoints(V46_TUTORIAL_TOTAL.points) + 'P · 다이아 ' + V46_TUTORIAL_TOTAL.diamonds)}</div>
        <div className="v48-tut-track" role="progressbar" aria-label="튜토리얼 완료 진행률" aria-valuemin="0" aria-valuemax="8" aria-valuenow={done}><i style={{ width: pct + '%' }} /></div>
      </div>
      {complete ? (
        <span className="v48-tut-side">
          <span className="v48-tut-done" data-v48-tut-done="1"><IconCheck size={12} />완료</span>
          <button type="button" className="v48-tut-replay" data-v51-tut-replay="1" onClick={() => onReplay && onReplay()} aria-label="튜토리얼 다시 보기"><IconRefresh size={11} />다시 보기</button>
        </span>
      ) : (
        <button type="button" className="v48-tut-cta" data-v48-tut-cta="1" onClick={() => onStart && onStart()}>{done === 0 ? '시작하기' : '이어하기'}<IconArrowRight size={12} /></button>
      )}
    </article>
  );
}

function RestCard({ date, canOptIn = false, onOptIn, busy = false }) {
  const nextLabel = nextWeekdayMissionLabel(date);
  return (
    <div className="v52-rest-card" role="status" data-v52-rest-card="1">
      <span className="v52-rest-ico" aria-hidden="true"><IconStar size={18} /></span>
      <div className="v52-rest-main">
        <b className="v52-rest-title">주말이에요. 편하게 쉬세요</b>
        <span className="v52-rest-sub">토·일은 일간 미션이 쉬어가요. {nextLabel}에 새 미션이 열려요.</span>
        {canOptIn && (
          <div className="v53-optin-row">
            <button
              type="button" className="v53-weekend-optin" data-v53-weekend-optin="1"
              disabled={busy} onClick={() => onOptIn && onOptIn()}
            >
              {busy ? V53_WEEKEND_OPTIN_BUSY : V53_WEEKEND_OPTIN_LABEL}<IconArrowRight size={13} />
            </button>
            <small className="v53-weekend-optin-hint">{V53_WEEKEND_OPTIN_HINT}</small>
          </div>
        )}
      </div>
    </div>
  );
}

function DailyTrack({ view, loading, error, name, dateLabel, onOpenRewardInbox, onOptInWeekend, optInBusy, onSubmitParticipation }) {
  if (view.restDay) {
    return (
      <div className="v46-daily v52-rest" data-v46-daily="1" data-v52-rest="1" data-v52-rest-date={view.date || ''}>
        <div className="v45q-cap">
          <span className="v45q-cap-l"><IconCalendar size={13} /><span>{dateLabel}</span></span>
          <span className="v45q-cap-r">주말 휴식</span>
        </div>
        <RestCard date={view.date} canOptIn={!!onOptInWeekend} onOptIn={onOptInWeekend} busy={!!optInBusy} />
        <div className="v45q-auto-note">
          <IconRefresh size={14} />
          <span>주말에 일지를 남기면 기록은 그대로 쌓여요</span>
        </div>
      </div>
    );
  }
  if (loading && !view.active) return <div className="v45q-banner">오늘의 맞춤 미션을 불러오고 있어요…</div>;
  if (error) return <div className="v45q-banner" role="status"><b>오늘의 미션을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</b><span>{error}</span></div>;
  if (!view.active) {
    return (
      <div className="v45q-empty">
        <b>아직 일간 미션이 시작되지 않았어요.</b>
        <span>1월 4일(월)부터 매일 맞춤 미션이 열려요.</span>
      </div>
    );
  }
  const days = view.windowDays || 14;
  const weekend = !!view.weekendBonus;
  if (!view.quests || view.quests.length === 0) {
    return (
      <div className="v45q-empty">
        <b>오늘의 퀘스트가 아직 없어요.</b>
        <span>잠시 뒤 다시 확인해 주세요.</span>
      </div>
    );
  }
  return (
    <div className={'v46-daily' + (weekend ? ' v53-weekend-bonus' : '')} data-v46-daily="1" data-v53-weekend-bonus={weekend ? '1' : undefined}>
      <div className={'v46-banner' + (weekend ? ' v53-weekend-banner' : '')}>
        <div className="v46-banner-l">
          <b>{weekend ? ((name ? name + '님 ' : '') + V53_WEEKEND_BONUS_TITLE) : ((name ? name + '님 ' : '') + '오늘의 맞춤 미션')}</b>
          <span>{weekend
            ? (dateLabel + ' · ' + V53_WEEKEND_BONUS_SUB)
            : <>{dateLabel} · {view.fieldMode === 'hold' ? ('최근 ' + days + '근무일 평균 페이스를 그대로 지키면 돼요') : <>최근 {days}근무일 평균보다 5%만 더 가면 돼요 · 최대 4.0h</>}{view.newHire ? ' · 신입 금액 미션 제외' : ''}</>}</span>
        </div>
        <span className="v46-banner-r">자동으로 세어요</span>
      </div>
      <div className="v45q-cap">
        <span className="v45q-cap-l"><IconBolt size={14} /><span>{weekend ? '오늘의 주말 보너스' : '오늘의 미션 3종'}</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.doneCount} / {view.total} 완료</span>
      </div>
      <div className="v45q-quests">
        {view.quests.map((q) => (q.special === 'participation'
          ? <ParticipationCard key={q.id} q={q} part={view.participation} preview={false} onOpenRewardInbox={onOpenRewardInbox} onSubmit={onSubmitParticipation} />
          : <V46Card key={q.id} q={q} onOpenRewardInbox={onOpenRewardInbox} />))}
      </div>
      <div className="v45q-cap">
        <span className="v45q-cap-l"><IconStar size={13} /><span>{weekend ? '주말 보너스 2개 다 달성하면 보너스' : '오늘 3개 다 달성하면 보너스'}</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.allClearDone ? '달성' : (weekend ? '2개 모두 달성하면 받아요' : '3개 모두 달성하면 받아요')}</span>
      </div>
      <div className="v45q-quests">
        <V46Card q={view.bonus} onOpenRewardInbox={onOpenRewardInbox} />
      </div>
      <div className="v45q-auto-note">
        <IconRefresh size={14} />
        <span>{weekend ? '오늘 나가기로 했어요 · 일지 실적으로 ' : '일지 실적으로 '}<b>자동으로 세요</b> · 못 해도 불이익 없어요</span>
      </div>
    </div>
  );
}

function PreviewTrack({ view, loading, error, date, members, memberId, viewingOther, onPreviewMember, onOpenRewardInbox }) {
  const label = v46DateLabel(view.date || date);
  if (view.restDay) {
    return (
      <div className="v46-daily v46-preview v52-rest" data-v46-preview="1" data-v52-rest="1" data-v52-rest-preview="1">
        <div className="v46-banner is-preview">
          <div className="v46-banner-l">
            <b>{view.name ? view.name + '님 ' : ''}{label} 주말</b>
            <span>미리보기 · 보상 없음</span>
          </div>
          <span className="v46-banner-r">휴식</span>
        </div>
        <RestCard date={view.date || date} />
      </div>
    );
  }
  return (
    <div className="v46-daily v46-preview" data-v46-preview="1">
      <div className="v46-banner is-preview">
        <div className="v46-banner-l">
          <b>{view.name ? view.name + '님 ' : ''}{label} 맞춤 미션</b>
          <span>미리보기 · 보상 없음{view.windowDays ? ' · 최근 ' + view.windowDays + '근무일 기준' : ''}</span>
        </div>
        <span className="v46-banner-r">미리보기</span>
      </div>
      {/* v76: 서버(get_daily_mission_preview_members)가 권한 범위 내 멤버만 내려줌 — 관리자·리더 모두 노출 */}
      {members.length > 1 && !viewingOther && (
        <div className="v46-members" role="tablist" aria-label="미리볼 팀원">
          {members.map((m) => (
            <button
              key={m.id} type="button" role="tab" aria-selected={m.id === memberId}
              className={'v46-mem-chip' + (m.id === memberId ? ' on' : '')}
              onClick={() => onPreviewMember && onPreviewMember(m.id)}
            >{m.name}</button>
          ))}
        </div>
      )}
      {loading && !view.active ? (
        <div className="v45q-banner">미리보기를 불러오고 있어요…</div>
      ) : error ? (
        <div className="v45q-banner" role="status"><b>미리보기를 불러오지 못했어요</b><span>{error}</span></div>
      ) : !view.active ? (
        <div className="v45q-empty"><b>이 날짜에는 일간 미션이 없어요.</b><span>1월 4일(월)부터 시작돼요.</span></div>
      ) : (
        <>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconBolt size={14} /><span>개인 맞춤 3종</span></span>
            <span className="v45q-cap-r"><IconTrend size={11} />+5% 목표</span>
          </div>
          <div className="v45q-quests">
            {view.quests.map((q) => (q.special === 'participation'
              ? <ParticipationCard key={q.id} q={q} part={view.participation} preview={true} onOpenRewardInbox={onOpenRewardInbox} />
              : <V46Card key={q.id} q={q} onOpenRewardInbox={onOpenRewardInbox} />))}
          </div>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconStar size={13} /><span>오늘 3개 다 달성하면 보너스</span></span>
            <span className="v45q-cap-r"><IconCheck size={11} />3개 모두 달성하면 받아요</span>
          </div>
          <div className="v45q-quests">
            <V46Card q={view.bonus} onOpenRewardInbox={onOpenRewardInbox} />
          </div>
          <div className="v45q-auto-note">
            <IconRefresh size={14} />
            {String(date || '') < V46_DAILY_START
              ? <span>1월 4일(월)부터 <b>실제로 받을 수 있어요</b> · 지금은 미리보기</span>
              : <span>미리보기예요 · 실제 참여는 그날 <b>일간 미션</b>에서 해요</span>}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * v48 일간 탭 — 초간결 1장 요약 카드(첫 시작 튜토리얼 완료) + 1/4~ 개인 맞춤 일간 미션.
 *  · 튜토리얼은 독립 원트(One-shot) 온보딩: 웰컴 카드/요약 카드 '시작하기 · 이어하기' 한 번으로
 *    Step 1 → 8 → 축하 모달 → 보상함 [모두 받기] 논스탑 코치마크 체인(TutorialOverlay)이 진행된다.
 *  · v77: 튜토리얼 날짜 제한 제거(첫 시작 1회 · 상시 진행) — 신입이 언제 합류해도 요약 카드가 열려 있다.
 *  · 1/4 이전에는 요약 카드 아래에 '1/4(월) 맞춤 미션 미리보기'가 서브 토글 없이 바로 보이고, 1/4 이후에는 오늘 미션이 바로 보인다.
 *  · v77: 평일 슬롯 3 '오늘의 3초 재미 미션'(월~금 5종)은 ParticipationCard 로 렌더링한다.
 * 모든 판정·지급은 서버 RPC(get_my_daily_missions · preview_daily_missions · complete_tutorial_mission)가 결정한다.
 */
export default function DailyMissionTrack({
  todayKst = '', admin = false, viewingOther = false, dashName = '', dashUserId = '',
  tutorialKeys = [], tutorialInbox = {}, tutorialPopKey = '', onTutorialPopShown, onTutorialGuide,
  tutorialRemaining = 0, unseenDaily = false, onTutorialReplay,
  dailyBoard = null, dailyLoading = false, dailyError = '', dailyMissing = false,
  initialPreviewDate = '',
  preview = { date: '', memberId: '', loading: false, board: null, error: '' },
  previewMembers = [], previewMemberId = '',
  onPreviewMember, onRequestPreview, onRefreshDaily, onOpenRewardInbox,
  onOptInWeekend, onSubmitParticipation,
}) {
  const [optInBusy, setOptInBusy] = useState(false);
  // v77: 튜토리얼 날짜 마감 제거(계정당 1회 상시 오픈) → 일간 미션 시작일(1/4) 전에는 1/4 미리보기, 시작 후에는 오늘 미션
  const dailyStarted = isV46DailyActive(todayKst);
  const todayDateStr = String(todayKst || '').slice(0, 10);
  const explicitPreview = !!initialPreviewDate && initialPreviewDate !== todayDateStr;
  const tutorialView = useMemo(() => buildTutorialView(tutorialKeys, tutorialInbox), [tutorialKeys, tutorialInbox]);
  const activeTab = viewingOther ? 'preview' : ((dailyStarted && !explicitPreview) ? 'daily' : 'tutorial');
  const previewDate = viewingOther
    ? (dailyStarted ? todayDateStr : V46_PREVIEW_DATE)
    : (initialPreviewDate || (dailyStarted ? todayDateStr : V46_PREVIEW_DATE));
  // v76: 하위 팀원 보유 리더도 이름 칩으로 하위 팀원 미리보기 조회 — 범위 검증은 서버 RPC(preview_daily_missions)가 최종 판정
  const targetMember = viewingOther ? (dashUserId || '') : (previewMemberId || '');
  const showPreview = viewingOther || !dailyStarted || explicitPreview;

  useEffect(() => {
    if (!showPreview || !onRequestPreview) return;
    if (preview.loading) return;
    if (preview.date === previewDate && preview.memberId === (targetMember || '') && (preview.board || preview.error)) return;
    onRequestPreview(previewDate, targetMember || '');
  }, [showPreview, previewDate, targetMember, preview.loading, preview.date, preview.memberId, preview.board, preview.error, onRequestPreview]);

  useEffect(() => {
    if (activeTab !== 'daily' || viewingOther) return;
    if (!dailyBoard && !dailyLoading && !dailyMissing && onRefreshDaily) onRefreshDaily();
  }, [activeTab, dailyBoard, dailyLoading, dailyMissing, viewingOther, onRefreshDaily]);

  const previewView = useMemo(() => buildDailyView(preview.board), [preview.board]);
  const dailyView = useMemo(() => buildDailyView(dailyBoard), [dailyBoard]);

  const tutLeft = Number.isFinite(Number(tutorialRemaining))
    ? Math.max(0, Number(tutorialRemaining))
    : Math.max(0, 8 - tutorialView.doneCount);

  if (dailyMissing && activeTab === 'daily') {
    return (
      <div className="v45q-empty">
        <b>일간 미션 준비 중이에요.</b>
        <span>잠시 후 다시 확인해 주세요.</span>
      </div>
    );
  }

  return (
    <div className="v46m" data-v46-view={activeTab} data-v48-single-card="1" data-v47-mission-alert={unseenDaily ? 'new' : (tutLeft > 0 ? 'tutorial' : 'none')}>
      {!viewingOther && (
        <TutorialSummaryCard view={tutorialView} onStart={() => onTutorialGuide && onTutorialGuide(tutorialView.activeKey || 'tut_character')} onReplay={onTutorialReplay} />
      )}
      {showPreview ? (
        <>
          {!viewingOther && (
            <div className="v45q-cap v48-prev-cap">
              <span className="v45q-cap-l"><IconCalendar size={13} /><span>{previewDate === V46_PREVIEW_DATE ? '1/4(월) 맞춤 미션 미리보기' : (v46DateLabel(previewDate) + ' 미리보기')}</span></span>
              <span className="v45q-cap-r">보상 없음</span>
            </div>
          )}
          <PreviewTrack
            view={previewView} loading={preview.loading} error={preview.error} date={previewDate}
            members={previewMembers} memberId={previewMemberId || ''} viewingOther={viewingOther}
            onPreviewMember={onPreviewMember} onOpenRewardInbox={onOpenRewardInbox}
          />
        </>
      ) : (
        <DailyTrack
          view={dailyView} loading={dailyLoading} error={dailyError}
          name={dailyView.name || dashName} dateLabel={v46DateLabel(dailyView.date || todayKst)}
          onOpenRewardInbox={onOpenRewardInbox}
          onSubmitParticipation={onSubmitParticipation}
          optInBusy={optInBusy}
          onOptInWeekend={onOptInWeekend ? async () => {
            if (optInBusy) return;
            setOptInBusy(true);
            try { await onOptInWeekend(); } finally { setOptInBusy(false); }
          } : undefined}
        />
      )}
    </div>
  );
}
