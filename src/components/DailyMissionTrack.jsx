import React, { useEffect, useMemo, useRef, useState } from 'react';
import RewardIcon from './RewardIcon';
import {
  IconCheck, IconTrend, IconStar, IconBolt, IconRefresh, IconInbox, IconArrowRight,
  IconCalendar, IconCheckCircle, IconCoinP, IconLock,
} from './V45Icons';
import {
  V46_DAILY_START, V46_PREVIEW_DATE, V46_TUTORIAL_TOTAL, V46_TUTORIAL_LOCKED_HINT,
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

function V46Card({ q, onOpenRewardInbox, onGuide, pop = false, unlock = false }) {
  const done = q.status === 'done';
  const locked = q.status === 'locked';
  const canInbox = done && q.inboxStatus === 'pending' && !!onOpenRewardInbox;
  const canGuide = !done && !locked && !!q.guideKey && !!onGuide;
  const [shaking, setShaking] = useState(false);
  const shakeTimer = useRef(null);
  useEffect(() => () => { if (shakeTimer.current) clearTimeout(shakeTimer.current); }, []);
  const handleTap = () => {
    if (locked) {
      // 잠김 카드 — 부드러운 흔들림 안내 (탭 불가)
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
      setShaking(true);
      shakeTimer.current = setTimeout(() => setShaking(false), 520);
      return;
    }
    if (canGuide) onGuide(q.guideKey);
  };
  const cls = 'v45q-quest v46q v47q ' + q.status
    + (pop ? ' is-pop' : '') + (unlock ? ' is-unlock' : '')
    + (canGuide ? ' is-tap' : '') + (locked ? ' is-locked' : '') + (shaking ? ' is-shake' : '');
  return (
    <article
      className={cls}
      data-v46-quest={q.id} data-v46-status={q.status} data-v46-slot={q.slot || ''}
      data-v47-step={q.step || ''} data-v47-guide-key={q.guideKey || ''} data-v47-locked={locked ? '1' : '0'}
      onClick={(locked || canGuide) ? handleTap : undefined}
      role={(locked || canGuide) ? 'button' : undefined}
      tabIndex={(locked || canGuide) ? 0 : undefined}
      onKeyDown={(locked || canGuide) ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTap(); } } : undefined}
      aria-disabled={locked ? 'true' : undefined}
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
            {canGuide && <span className="v47q-go">바로 가기<IconArrowRight size={11} /></span>}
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

function Seg({ items, value, onChange }) {
  return (
    <div className="v46-seg" role="tablist" aria-label="일간 미션 보기">
      {items.map((it) => (
        <button
          key={it.id} type="button" role="tab" aria-selected={value === it.id}
          className={'v46-seg-btn' + (value === it.id ? ' on' : '') + (it.alert ? ' is-alert' : '') + (it.badge > 0 ? ' has-badge' : '')}
          data-v47-seg={it.id} data-v47-badge={it.badge || 0}
          onClick={() => onChange(it.id)}
        >
          <span className="v46-seg-label">{it.label}</span>
          {it.badge > 0 && <i className="v47-badge" aria-label={'새 알림 ' + it.badge}>{it.badge > 99 ? '99+' : it.badge}</i>}
        </button>
      ))}
    </div>
  );
}

function TutorialTrack({ view, onOpenRewardInbox, onTutorialGuide, popKey = '', onPopShown }) {
  const popList = Array.isArray(popKey) ? popKey : (popKey ? [popKey] : []);
  const popShownRef = useRef(onPopShown);
  popShownRef.current = onPopShown;
  const total = view.total || 8;
  const pct = view.progressPct || 0;
  const [popKeys, setPopKeys] = useState([]);
  const [unlockKey, setUnlockKey] = useState('');
  const prevActiveRef = useRef(view.activeKey);
  const popTimer = useRef(null);
  const unlockTimer = useRef(null);

  // 단계 전환: 앞 단계를 완료하면 다음 단계가 자물쇠 풀리며 spring pop / glow
  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = view.activeKey;
    if (prev && view.activeKey && prev !== view.activeKey) {
      setUnlockKey(view.activeKey);
      if (unlockTimer.current) clearTimeout(unlockTimer.current);
      unlockTimer.current = setTimeout(() => setUnlockKey(''), 950);
    }
  }, [view.activeKey]);
  useEffect(() => () => { if (unlockTimer.current) clearTimeout(unlockTimer.current); if (popTimer.current) clearTimeout(popTimer.current); }, []);

  // 완료된 단계 노드 팝 — main 이 마지막으로 완료된 키를 넘겨 주면(다른 화면에서 완료해 돌아온 경우도) 팝 재생
  useEffect(() => {
    if (!popList.length) return;
    setPopKeys(popList);
    if (popTimer.current) clearTimeout(popTimer.current);
    popTimer.current = setTimeout(() => {
      setPopKeys([]);
      if (popShownRef.current) popShownRef.current();
    }, 760);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popKey]);

  return (
    <div className="v46-tut v47-tut" data-v46-tutorial="1" data-v47-single-track="1">
      <div className="v46-banner v47-banner">
        <div className="v46-banner-l">
          <b>첫 시작 튜토리얼</b>
          <span>3분 만에 끝내고 800P · 다이아 70 받아 가요!</span>
        </div>
        <span className="v46-banner-r">총 {formatPoints(V46_TUTORIAL_TOTAL.points)}P · 다이아 {V46_TUTORIAL_TOTAL.diamonds}</span>
      </div>

      <div className={'v47-prog' + (view.complete ? ' is-complete' : '')} data-v47-progress={pct}>
        <div className="v47-prog-top">
          <span className="v47-prog-label">
            <IconBolt size={13} />
            {view.complete ? '튜토리얼 완주!' : 'Step ' + view.activeStep + ' / 8 · 순서대로 하나씩'}
          </span>
          <span className="v47-prog-count"><IconCheck size={11} />{view.doneCount} / {total} 완료</span>
        </div>
        <div className="v47-prog-track" role="progressbar" aria-label="튜토리얼 진행률" aria-valuemin="0" aria-valuemax={total} aria-valuenow={view.doneCount}>
          <i style={{ width: pct + '%' }} />
        </div>
      </div>

      <div className="v45q-quests v47-tut-quests" data-v47-track="single">
        {view.quests.map((q) => (
          <V46Card
            key={q.id} q={q}
            onOpenRewardInbox={onOpenRewardInbox}
            onGuide={onTutorialGuide}
            pop={popKeys.indexOf(q.key) >= 0}
            unlock={unlockKey === q.key}
          />
        ))}
      </div>

      {view.complete && (
        <div className="v47-complete-banner" role="status" data-v47-complete="1">
          <span className="v47-complete-ico" aria-hidden="true"><IconStar size={16} /></span>
          <div className="v47-complete-txt">
            <b>튜토리얼 8단계 완주!</b>
            <span>800P · 다이아 70이 보상함에 쌓였어요</span>
          </div>
          {onOpenRewardInbox && (
            <button type="button" className="v47-complete-btn" onClick={() => onOpenRewardInbox()}>
              보상함에서 받기<IconArrowRight size={12} />
            </button>
          )}
        </div>
      )}

      <div className="v45q-cap v47-cap-bonus">
        <span className="v45q-cap-l"><IconStar size={13} /><span>올클리어 보너스</span></span>
        <span className="v45q-cap-r"><IconCheck size={11} />{view.complete ? '달성' : '8단계 완료 시 자동'}</span>
      </div>
      <div className="v45q-quests">
        <V46Card q={view.allClear} onOpenRewardInbox={onOpenRewardInbox} pop={popKeys.indexOf('tut_all_clear') >= 0} />
      </div>

      <div className="v45q-auto-note">
        <IconRefresh size={14} />
        <span>카드를 누르면 해당 화면으로 안내해요 · 직접 해 보면 <b>자동 체크</b>돼요</span>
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
  const days = view.windowDays || 14;
  return (
    <div className="v46-daily" data-v46-daily="1">
      <div className="v46-banner">
        <div className="v46-banner-l">
          <b>{name ? name + '님 ' : ''}오늘의 맞춤 미션</b>
          <span>{dateLabel} · 최근 {days}근무일 기준 +5%{view.newHire ? ' · 신입 금액 미션 제외' : ''}</span>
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
          <span>미리보기 · 실제 지급 없음{view.windowDays ? ' · 최근 ' + view.windowDays + '근무일 기준' : ''}</span>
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
 * v47 일간 탭 — 하루 완주 튜토리얼(단일 세로 트랙 · 순차 단계 해금 · 스포트라이트 가이드)
 *                 + 1/4~ 개인 맞춤 +5% 일간 미션 + 미리보기.
 * 모든 판정·지급은 서버 RPC(get_my_daily_missions · preview_daily_missions · complete_tutorial_mission)가 결정한다.
 */
export default function DailyMissionTrack({
  todayKst = '', admin = false, viewingOther = false, dashName = '', dashUserId = '',
  tutorialKeys = [], tutorialInbox = {}, tutorialPopKey = '', onTutorialPopShown, onTutorialGuide,
  tutorialRemaining = 0, unseenDaily = false,
  dailyBoard = null, dailyLoading = false, dailyError = '', dailyMissing = false,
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

  const tutLeft = Number.isFinite(Number(tutorialRemaining))
    ? Math.max(0, Number(tutorialRemaining))
    : Math.max(0, 8 - tutorialView.doneCount);

  const segItems = useMemo(() => {
    const out = [];
    if (viewingOther) return out;
    if (tutorialWindow) {
      out.push({ id: 'tutorial', label: '튜토리얼', alert: !tutorialView.complete, badge: tutLeft });
      out.push({ id: 'preview', label: '1/4 미리보기', badge: 0 });
    } else {
      out.push({ id: 'daily', label: '오늘의 미션', badge: unseenDaily ? 1 : 0 });
      if (!tutorialView.complete) out.push({ id: 'tutorial', label: '튜토리얼 ' + tutorialView.doneCount + '/8', alert: true, badge: tutLeft });
      if (admin) out.push({ id: 'preview', label: '팀원 미리보기', badge: 0 });
    }
    return out;
  }, [viewingOther, tutorialWindow, tutorialView.complete, tutorialView.doneCount, tutLeft, unseenDaily, admin]);

  if (dailyMissing && !tutorialWindow && activeTab === 'daily') {
    return (
      <div className="v45q-empty">
        <b>일간 미션 준비 중이에요.</b>
        <span>잠시 후 다시 확인해 주세요.</span>
      </div>
    );
  }

  return (
    <div className="v46m" data-v46-view={activeTab} data-v47-mission-alert={unseenDaily ? 'new' : (tutLeft > 0 ? 'tutorial' : 'none')}>
      {segItems.length > 1 && <Seg items={segItems} value={activeTab} onChange={setTab} />}
      {activeTab === 'tutorial' && (
        <TutorialTrack
          view={tutorialView} onOpenRewardInbox={onOpenRewardInbox}
          onTutorialGuide={onTutorialGuide}
          popKey={tutorialPopKey} onPopShown={onTutorialPopShown}
        />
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
