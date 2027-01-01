import React, { useEffect, useMemo, useState } from 'react';
import RewardIcon from './RewardIcon';
import {
  IconCheck, IconTrend, IconStar, IconBolt, IconRefresh, IconInbox, IconArrowRight,
  IconCalendar, IconCheckCircle, IconCoinP,
} from './V45Icons';
import {
  V46_DAILY_START, V46_PREVIEW_DATE, V46_TUTORIAL_TOTAL,
  isV46TutorialWindow, buildTutorialView, buildDailyView, v46DateLabel,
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

function V46Card({ q, onOpenRewardInbox }) {
  const done = q.status === 'done';
  const canInbox = done && q.inboxStatus === 'pending' && !!onOpenRewardInbox;
  return (
    <article className={'v45q-quest v46q ' + q.status} data-v46-quest={q.id} data-v46-status={q.status} data-v46-slot={q.slot || ''}>
      <div className="v45q-rail">
        <div className={'v45q-node ' + q.status}>{nodeIcon(q)}</div>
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
          <div className="v45q-sub v46q-how"><span className="v46q-how-t">{q.valueMain}</span></div>
        )}
        {q.hint && <div className="v46q-reason">{q.hint}</div>}
        {done && (
          <div className="v45q-sub v45q-sub2">
            {canInbox && (
              <button type="button" className="v45q-inbox" onClick={() => onOpenRewardInbox()}>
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

function Seg({ items, value, onChange }) {
  return (
    <div className="v46-seg" role="tablist" aria-label="일간 미션 보기">
      {items.map((it) => (
        <button
          key={it.id} type="button" role="tab" aria-selected={value === it.id}
          className={'v46-seg-btn' + (value === it.id ? ' on' : '') + (it.alert ? ' is-alert' : '')}
          onClick={() => onChange(it.id)}
        >{it.label}</button>
      ))}
    </div>
  );
}

function TutorialTrack({ view, onOpenRewardInbox }) {
  const total = view.total || 8;
  return (
    <div className="v46-tut" data-v46-tutorial="1">
      <div className="v46-banner">
        <div className="v46-banner-l">
          <b>첫 시작 튜토리얼</b>
          <span>1/1~1/3 · 눌러 보면 앱이 저절로 익숙해져요</span>
        </div>
        <span className="v46-banner-r">총 {formatPoints(V46_TUTORIAL_TOTAL.points)}P · 다이아 {V46_TUTORIAL_TOTAL.diamonds}</span>
      </div>
      <div className="v45q-cap">
        <span className="v45q-cap-l"><IconBolt size={14} /><span>튜토리얼 퀘스트</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.doneCount} / {total} 완료</span>
      </div>
      <div className="v46-days">
        {view.days.map((d) => (
          <section className="v46-day" key={d.day} data-v46-day={d.day}>
            <div className="v46-day-hd">
              <span className="v46-day-pill">Day {d.day}</span>
              <b className="v46-day-title">{d.subtitle}</b>
              <span className="v46-day-date">{d.label}</span>
            </div>
            <div className="v46-day-quests">
              {d.quests.map((q) => <V46Card key={q.id} q={q} onOpenRewardInbox={onOpenRewardInbox} />)}
            </div>
          </section>
        ))}
        <section className="v46-day v46-day-bonus">
          <div className="v46-day-hd">
            <span className="v46-day-pill is-bonus">Bonus</span>
            <b className="v46-day-title">올클리어 보너스</b>
            <span className="v46-day-date">8개 모두 완료</span>
          </div>
          <div className="v46-day-quests">
            <V46Card q={view.allClear} onOpenRewardInbox={onOpenRewardInbox} />
          </div>
        </section>
      </div>
      <div className="v45q-auto-note">
        <IconRefresh size={14} />
        <span>앱에서 직접 해 보면 <b>자동 체크</b>돼요</span>
      </div>
    </div>
  );
}

function DailyTrack({ view, loading, error, name, dateLabel, onOpenRewardInbox }) {
  if (loading && !view.active) return <div className="v45q-banner">오늘의 맞춤 미션을 불러오는 중…</div>;
  if (error) return <div className="v45q-banner" role="status"><b>일간 미션을 불러오지 못했습니다</b><span>{error}</span></div>;
  if (!view.active) {
    return (
      <div className="v45q-empty">
        <b>아직 일간 미션이 시작되지 않았어요.</b>
        <span>2027-01-04 (월) 00:00부터 매일 개인 맞춤 미션이 열려요.</span>
      </div>
    );
  }
  return (
    <div className="v46-daily" data-v46-daily="1">
      <div className="v46-banner">
        <div className="v46-banner-l">
          <b>{name ? name + '님 ' : ''}오늘의 맞춤 미션</b>
          <span>{dateLabel} · 최근 14일 평균 대비 +5%{view.newHire ? ' · 신입 금액 미션 제외' : ''}</span>
        </div>
        <span className="v46-banner-r">자동 판정</span>
      </div>
      <div className="v45q-cap">
        <span className="v45q-cap-l"><IconBolt size={14} /><span>오늘의 퀘스트</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.doneCount} / {view.total} 완료</span>
      </div>
      <div className="v45q-quests">
        {view.quests.map((q) => <V46Card key={q.id} q={q} onOpenRewardInbox={onOpenRewardInbox} />)}
      </div>
      <div className="v45q-cap">
        <span className="v45q-cap-l"><IconStar size={13} /><span>올클리어 보너스</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.allClearDone ? '달성' : '3종 모두 달성 시'}</span>
      </div>
      <div className="v45q-quests">
        <V46Card q={view.bonus} onOpenRewardInbox={onOpenRewardInbox} />
      </div>
      <div className="v45q-auto-note">
        <IconRefresh size={14} />
        <span>업무일지 실적으로 <b>자동 판정</b> · 못 깨도 패널티 없어요</span>
      </div>
    </div>
  );
}

function PreviewTrack({ view, loading, error, date, members, memberId, admin, viewingOther, onPreviewMember, onOpenRewardInbox }) {
  const label = v46DateLabel(view.date || date);
  return (
    <div className="v46-daily v46-preview" data-v46-preview="1">
      <div className="v46-banner is-preview">
        <div className="v46-banner-l">
          <b>{view.name ? view.name + '님 ' : ''}{label} 맞춤 미션</b>
          <span>미리보기 · 실제 지급 없음{view.windowDays ? ' · 최근 14일 중 ' + view.windowDays + '일 기록 기준' : ''}</span>
        </div>
        <span className="v46-banner-r">미리보기</span>
      </div>
      {admin && members.length > 1 && !viewingOther && (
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
        <div className="v45q-banner">미리보기를 불러오는 중…</div>
      ) : error ? (
        <div className="v45q-banner" role="status"><b>미리보기를 불러오지 못했습니다</b><span>{error}</span></div>
      ) : !view.active ? (
        <div className="v45q-empty"><b>이 날짜에는 일간 미션이 없어요.</b><span>2027-01-04 (월)부터 시작됩니다.</span></div>
      ) : (
        <>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconBolt size={14} /><span>개인 맞춤 3종</span></span>
            <span className="v45q-cap-r"><IconTrend size={11} />+5% 목표</span>
          </div>
          <div className="v45q-quests">
            {view.quests.map((q) => <V46Card key={q.id} q={q} onOpenRewardInbox={onOpenRewardInbox} />)}
          </div>
          <div className="v45q-cap">
            <span className="v45q-cap-l"><IconStar size={13} /><span>올클리어 보너스</span></span>
            <span className="v45q-cap-r"><IconCheck size={11} />3종 모두 달성 시</span>
          </div>
          <div className="v45q-quests">
            <V46Card q={view.bonus} onOpenRewardInbox={onOpenRewardInbox} />
          </div>
          <div className="v45q-auto-note">
            <IconRefresh size={14} />
            <span>1/4(월) 00:00부터 <b>실제 지급</b> 시작 · 지금은 미리보기</span>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * v46 일간 탭 — 1/1~1/3 튜토리얼 트랙 + 1/4~ 개인 맞춤 +5% 일간 미션 + 미리보기.
 * 모든 판정·지급은 서버 RPC(get_my_daily_missions · preview_daily_missions · complete_tutorial_mission)가 결정한다.
 */
export default function DailyMissionTrack({
  todayKst = '', admin = false, viewingOther = false, dashName = '', dashUserId = '',
  tutorialKeys = [], tutorialInbox = {}, dailyBoard = null, dailyLoading = false, dailyError = '', dailyMissing = false,
  initialPreviewDate = '',
  preview = { date: '', memberId: '', loading: false, board: null, error: '' },
  previewMembers = [], previewMemberId = '',
  onPreviewMember, onRequestPreview, onRefreshDaily, onOpenRewardInbox,
}) {
  const tutorialWindow = isV46TutorialWindow(todayKst);
  const tutorialView = useMemo(() => buildTutorialView(tutorialKeys, tutorialInbox), [tutorialKeys, tutorialInbox]);
  const [tab, setTab] = useState(() => {
    if (viewingOther || initialPreviewDate) return 'preview';
    return tutorialWindow ? 'tutorial' : 'daily';
  });
  const activeTab = viewingOther ? 'preview' : tab;
  const previewDate = viewingOther
    ? (String(todayKst || '') >= V46_DAILY_START ? String(todayKst).slice(0, 10) : V46_PREVIEW_DATE)
    : (initialPreviewDate || (tutorialWindow ? V46_PREVIEW_DATE : String(todayKst || '').slice(0, 10)));
  const targetMember = viewingOther ? (dashUserId || '') : (admin ? (previewMemberId || '') : '');

  useEffect(() => {
    if (activeTab !== 'preview' || !onRequestPreview) return;
    if (preview.loading) return;
    if (preview.date === previewDate && preview.memberId === (targetMember || '') && (preview.board || preview.error)) return;
    onRequestPreview(previewDate, targetMember || '');
  }, [activeTab, previewDate, targetMember, preview.loading, preview.date, preview.memberId, preview.board, preview.error, onRequestPreview]);

  useEffect(() => {
    if (activeTab !== 'daily' || viewingOther) return;
    if (!dailyBoard && !dailyLoading && !dailyMissing && onRefreshDaily) onRefreshDaily();
  }, [activeTab, dailyBoard, dailyLoading, dailyMissing, viewingOther, onRefreshDaily]);

  const previewView = useMemo(() => buildDailyView(preview.board), [preview.board]);
  const dailyView = useMemo(() => buildDailyView(dailyBoard), [dailyBoard]);

  const segItems = useMemo(() => {
    const out = [];
    if (viewingOther) return out;
    if (tutorialWindow) {
      out.push({ id: 'tutorial', label: '튜토리얼', alert: !tutorialView.complete });
      out.push({ id: 'preview', label: '1/4 미리보기' });
    } else {
      out.push({ id: 'daily', label: '오늘의 미션' });
      if (!tutorialView.complete) out.push({ id: 'tutorial', label: '튜토리얼 ' + tutorialView.doneCount + '/8', alert: true });
      if (admin) out.push({ id: 'preview', label: '팀원 미리보기' });
    }
    return out;
  }, [viewingOther, tutorialWindow, tutorialView.complete, tutorialView.doneCount, admin]);

  if (dailyMissing && !tutorialWindow && activeTab === 'daily') {
    return (
      <div className="v45q-empty">
        <b>일간 미션 준비 중이에요.</b>
        <span>잠시 후 다시 확인해 주세요.</span>
      </div>
    );
  }

  return (
    <div className="v46m" data-v46-view={activeTab}>
      {segItems.length > 1 && <Seg items={segItems} value={activeTab} onChange={setTab} />}
      {activeTab === 'tutorial' && (
        <TutorialTrack view={tutorialView} onOpenRewardInbox={onOpenRewardInbox} />
      )}
      {activeTab === 'daily' && (
        <DailyTrack
          view={dailyView} loading={dailyLoading} error={dailyError}
          name={dailyView.name || dashName} dateLabel={v46DateLabel(dailyView.date || todayKst)}
          onOpenRewardInbox={onOpenRewardInbox}
        />
      )}
      {activeTab === 'preview' && (
        <PreviewTrack
          view={previewView} loading={preview.loading} error={preview.error} date={previewDate}
          members={previewMembers} memberId={admin ? (previewMemberId || '') : ''} admin={admin} viewingOther={viewingOther}
          onPreviewMember={onPreviewMember} onOpenRewardInbox={onOpenRewardInbox}
        />
      )}
    </div>
  );
}
