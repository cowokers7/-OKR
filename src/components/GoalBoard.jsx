import React, { useMemo, useState } from 'react';
import {
  resolveCoreObjectives, sharedKrsOfObjective, findO1CommonKr,
  kstTodayOf, kstQuarterOf, monthRowOf, o1Milestone, o2Milestone, o3Milestone, o2Summary, o3Summary, fmtMan, clampPct, num,
  O2_MILESTONE_REWARDS, O3_MILESTONE_REWARDS,
} from '../lib/v45';
import {
  IconClose, IconRefresh, IconCheck, IconStar, IconUsers, IconLock, IconCoinP, IconGem, IconBolt,
} from './V45Icons';

const CHAPTERS = [
  { id: 'O1', label: 'O1' },
  { id: 'O2', label: 'O2' },
  { id: 'O3', label: 'O3' },
];

const fmtValue = (v) => {
  const n = num(v);
  return Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 100) / 100);
};

function krPctOf(k) {
  if (!k) return null;
  if (k.auto_pending) return 0;
  const target = Number(k.target_value);
  const current = Number(k.current_value);
  if (!Number.isFinite(target) || !Number.isFinite(current)) return null;
  const lower = k.measurement_direction === 'lower'
    || (k.baseline_value !== null && k.baseline_value !== undefined && Number(k.target_value) < Number(k.baseline_value));
  if (lower) {
    if (current <= target) return 100;
    const rawStart = k.baseline_value ?? k.start_value;
    if (rawStart === null || rawStart === undefined || rawStart === '') return null;
    const start = Number(rawStart);
    if (!Number.isFinite(start) || start <= target) return null;
    return Math.min(99, Math.max(0, Math.round(((start - current) / (start - target)) * 10000) / 100));
  }
  if (target <= 0) return current >= target ? 100 : 0;
  return Math.round(Math.max(0, Math.min(100, (current / target) * 100)) * 100) / 100;
}

/** v49 목표 탭 상태 1줄 — 0% / 진행 / 80~99% / 100% (숫자는 그대로, 해석만 담백하게) */
export function goalStatusLine(pctRaw, nowDate) {
  const pct = Math.max(0, Math.min(100, Math.round(num(pctRaw))));
  if (pct <= 0) return '이번 달은 아직 0%예요. 일지를 남기면 여기서부터 올라가요.';
  if (pct >= 100) return '이번 달 목표를 채웠어요. 남은 기간은 이 페이스를 지켜요.';
  if (pct >= 87) return pct + '%예요. 거의 다 왔어요.';
  if (pct >= 80) return pct + '%예요. 목표까지 ' + (100 - pct) + '% 남았어요.';
  const d = new Date((nowDate || new Date()).getTime() + 9 * 3600 * 1000);
  const day = d.getUTCDate();
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const elapsed = Math.round((day / lastDay) * 100);
  if (pct >= elapsed) return '지금까지 ' + pct + '% 왔어요. 이 페이스면 충분해요.';
  return '지금까지 ' + pct + '%예요. 남은 기간 페이스를 맞춰 봐요.';
}

function MilestoneCard({ code, title, curText, pctRaw, barPct, nodes, coins, rewards, areaId, statusText, onPick, pending = false }) {
  const bubblePos = Math.min(88, Math.max(18, num(pctRaw)));
  const bubbleText = pending ? String(curText) : (String(curText).endsWith('%') ? String(curText) : String(curText) + ' · ' + Math.max(0, Math.round(num(pctRaw))) + '%');
  const hasBadge = (coins && coins.length) || (rewards && rewards.length);
  return (
    <section className={'v45-ms-card' + (hasBadge ? '' : ' no-coins') + (rewards && rewards.length ? ' is-bundle' : '') + (pending ? ' is-pending' : '')} id={areaId} data-v45-card={code} onClick={onPick}>
      <div className="v45-ms-head">
        <span className="v45-o-pill">{code}</span>
        <span className="v45-ms-title">{title}</span>
        <span className="v45-ms-badge"><IconRefresh size={12} />일지에서 자동 집계</span>
      </div>
      <div className="v45-ms-area">
        <div className="v45-ms-track">
          <div className="v45-ms-bubble" style={{ left: bubblePos + '%' }}><i className="bdot" />{bubbleText}</div>
          <div className="v45-ms-stem" style={{ left: bubblePos + '%' }} />
          <div className="v45-ms-line" />
          <div className="v45-ms-fill" style={{ width: Math.max(0, Math.min(100, num(barPct))) + '%' }} />
          {nodes.map((n, i) => {
            const left = ((i + 1) * 100) / nodes.length + '%';
            return (
              <React.Fragment key={i}>
                <div className={'v45-ms-node ' + (n.goal ? 'goal' : n.done ? 'done' : 'todo')} style={{ left }}>
                  {n.goal ? <IconStar size={11} /> : n.done ? <IconCheck size={11} /> : <i className="v45-ms-dot" />}
                </div>
                <div className={'v45-ms-lbl' + (n.goal ? ' goal' : '')} style={{ left }}>{n.label}</div>
                {coins && (
                  <div className="v45-ms-coin" style={{ left }}>
                    <IconCoinP size={13} />+{fmtValue(coins[i])}P
                  </div>
                )}
                {rewards && rewards[i] && (
                  <div className="v45-ms-coin is-bundle" style={{ left }} data-v45-ms-reward={i} aria-label={'+' + fmtValue(rewards[i].points) + 'P · 다이아 +' + fmtValue(rewards[i].diamonds)}>
                    <span className="v45-ms-pt"><IconCoinP size={11} />+{fmtValue(rewards[i].points)}P</span>
                    <em className="v45-ms-gem"><IconGem size={9} />+{fmtValue(rewards[i].diamonds)}</em>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
      {statusText ? <p className="v45-ms-status" data-v45-status={code}>{statusText}</p> : null}
    </section>
  );
}

function KrCard({ k }) {
  const pct = krPctOf(k);
  const pctText = (pct === null ? '—' : (Math.round(pct * 10) / 10) + '%');
  const cur = num(k.current_value);
  const target = num(k.target_value);
  const unit = String(k.unit || '');
  return (
    <article className="v45-kr-card">
      <div className="v45-kr-top">
        <span className={'v45-kr-tag' + (k.auto ? ' is-auto' : '')}>{k.auto ? '자동' : '공통'}</span>
        <b className="v45-kr-title">{k.title}</b>
        <span className="v45-kr-pct">{pctText}</span>
      </div>
      <div className="v45-kr-bar"><i style={{ width: clampPct(pct === null ? 0 : pct) + '%' }} /></div>
      <div className="v45-kr-foot">
        <span>{fmtValue(k.auto_pending ? 0 : cur)}{unit} / {fmtValue(target)}{unit}</span>
        {k.auto && <small>{k.auto_pending ? (k.auto_month || '') + ' 실적 기다리는 중' : (k.auto_label || '자동 집계')}</small>}
      </div>
    </article>
  );
}

/** v45 목표 탭 — 우리 지점 전광판 (O1 매출 · O2 퀄리티 · O3 운영) */
export default function GoalBoard({
  objectives = [], branchSummary = null, publicRoster = [], o1PctRows = [], userId = '', now = null, onClose, onGoalInteract, onMemberClick,
}) {
  const [chapter, setChapter] = useState('O1');
  const nowDate = now || new Date();
  const today = kstTodayOf(nowDate);
  const ym = today.slice(0, 7);
  const monthNum = Number(ym.slice(5, 7)) || 1;

  const core = useMemo(() => resolveCoreObjectives(objectives, nowDate), [objectives, nowDate]);

  const calc = useMemo(() => {
    const o3obj = core.o3;
    const commonKr = findO1CommonKr(objectives, nowDate);
    const branchRow = monthRowOf(branchSummary, ym);
    const o1 = o1Milestone(branchRow.dev_sum, commonKr ? num(commonKr.target_value) : 900);
    const o2s = o2Summary(branchSummary, ym, objectives, nowDate);
    const o2 = o2Milestone(o2s.avgDays, o2s.avgTarget);
    const o3s = o3Summary(branchSummary, today, o3obj?.start_date || (ym + '-01'), objectives, nowDate);
    const o3m = o3Milestone(o3s.reportPd, o3s.reportTarget);
    return { o1, o2, o2s, o3: o3s, o3m };
  }, [objectives, branchSummary, ym, today, nowDate, core]);

  const board = useMemo(() => {
    const rosterById = Object.fromEntries((publicRoster || []).map((r) => [r && r.user_id, r]));
    const rows = Array.isArray(o1PctRows) ? o1PctRows.filter((r) => r && r.user_id) : [];
    let list;
    if (rows.length) {
      list = rows.map((r) => ({
        id: r.user_id,
        name: (rosterById[r.user_id] && rosterById[r.user_id].full_name) || '팀원',
        pct: Math.max(0, Math.round(num(r.pct))),
      }));
    } else {
      list = (publicRoster || [])
        .filter((r) => r && r.user_id && !['박동혁', '박동주'].includes(String(r.full_name || '')))
        .map((r) => ({ id: r.user_id, name: r.full_name || '팀원', pct: null }));
    }
    return list.sort((a, b) => (b.pct === null ? -1 : b.pct) - (a.pct === null ? -1 : a.pct) || String(a.name).localeCompare(String(b.name), 'ko'));
  }, [o1PctRows, publicRoster]);

  const o2Shared = sharedKrsOfObjective(core.o2);
  const o3Shared = sharedKrsOfObjective(core.o3);

  return (
    <div className="v45-screen" data-v45-page="okr" data-v47-guide-alt="goal">
      <header className="v45-hdr">
        <h1 className="v45-hdr-title">목표</h1>
        <span className="v45-chip-q1">{kstQuarterOf(nowDate).replace('-', ' ')}</span>
        <nav className="v45-chapters" role="tablist" aria-label="목표 챕터">
          {CHAPTERS.map((c) => (
            <button
              key={c.id} type="button" role="tab" aria-selected={chapter === c.id}
              className={'v45-chap' + (chapter === c.id ? ' on' : '')}
              data-v47-guide={c.id === 'O1' ? 'goal' : undefined}
              onClick={() => { setChapter(c.id); if (c.id === 'O1' && onGoalInteract) onGoalInteract(); }}
            >{c.label}</button>
          ))}
        </nav>
        <button type="button" className="v45-close" onClick={onClose} aria-label="닫기"><IconClose size={20} /></button>
      </header>

      {chapter === 'O1' && (
        <>
          <MilestoneCard
            code="O1" areaId="v45-ms-O1"
            title={monthNum + '월 지점 개발 이정표'}
            curText={calc.o1.curText} pctRaw={calc.o1.pct} barPct={calc.o1.barPct}
            nodes={calc.o1.nodes} coins={[1000, 2000, 3000]}
            statusText={goalStatusLine(calc.o1.pct, nowDate)}
            onPick={() => { if (onGoalInteract) onGoalInteract(); }}
          />
          <div className="v45-team-cap">
            <span className="v45-team-cap-l"><IconUsers size={14} /><span>{'팀원 ' + board.length + '명 진행률'}</span></span>
            <span className="v45-team-cap-r" title="이번 달 O1 월 목표(개발액) 달성률이 높은 순서예요"><IconUsers size={11} />O1 월 목표 달성률 순</span>
          </div>
          <div className="v45-team-grid" data-v45-team-grid="true">
            {board.map((m) => {
              const me = m.id === userId;
              return (
                <button
                  type="button"
                  key={m.id}
                  className={'v45-mem' + (me ? ' me' : '')}
                  data-user-id={m.id}
                  data-pct={m.pct === null ? '' : String(m.pct)}
                  aria-haspopup="dialog"
                  aria-label={m.name + ' 프로필 보기' + (m.pct === null ? '' : ' · 달성률 ' + m.pct + '%')}
                  onClick={() => { if (onMemberClick) onMemberClick(m.id); if (onGoalInteract) onGoalInteract(); }}
                >
                  <span className="v45-mem-top">
                    <span className="v45-mem-name">{m.name}{me && <span className="v45-tag-na">나</span>}</span>
                    <span className="v45-mem-pct">{m.pct === null ? '—' : m.pct + '%'}</span>
                  </span>
                  <span className="v45-mem-bar"><i style={{ width: (m.pct === null ? 0 : Math.min(100, m.pct)) + '%' }} /></span>
                </button>
              );
            })}
            {!board.length && <p className="v45-empty">팀원 진척률을 불러오고 있어요…</p>}
          </div>
        </>
      )}

      {chapter === 'O2' && (
        <>
          <MilestoneCard
            code="O2" areaId="v45-ms-O2"
            title={monthNum + '월 19,000원+ 달성일'}
            curText={calc.o2s.pending ? '집계 전' : calc.o2.curText} pctRaw={calc.o2.pct} barPct={calc.o2s.pending ? 0 : calc.o2.barPct}
            nodes={calc.o2.nodes} rewards={O2_MILESTONE_REWARDS} pending={calc.o2s.pending}
            statusText={calc.o2s.pending ? '이번 달 평일이 시작되면 집계돼요.' : goalStatusLine(calc.o2.pct, nowDate)}
          />
          <div className="v45-gauge-grid">
            <div className="v45-gauge" data-v45-gauge="clear">
              <small>탈제로 성공일</small>
              <b>{calc.o2s.pending ? '—' : fmtValue(calc.o2s.zeroClear) + '회'}</b>
              <span>목표 {fmtValue(calc.o2s.zeroClearTarget)}회</span>
              <div className="v45-gauge-bar"><i style={{ width: clampPct(calc.o2s.zeroClearPct) + '%' }} /></div>
            </div>
            <div className="v45-gauge" data-v45-gauge="normal">
              <small>정상 유지 누적</small>
              <b>{calc.o2s.pending ? '—' : fmtValue(calc.o2s.normalSales) + '건'}</b>
              <span>목표 {fmtValue(calc.o2s.normalTarget)}건</span>
              <div className="v45-gauge-bar"><i style={{ width: clampPct(calc.o2s.normalPct) + '%' }} /></div>
            </div>
          </div>
          <p className="v45-o2-note">매일 쌓이는 누적 기준이에요. 일지가 올라올수록 0%부터 차오르고, 목표를 채우면 달성이에요.</p>
          <p className="v45-o2-note v45-o2-basis" data-v45-o2-basis="true">정상 유지 누적은 비고·즉탈 구분 기록이 없어 일지의 세일즈 건수 기준으로 집계해요.</p>
          <div className="v45-sec-cap"><IconBolt size={13} /><span>지점 공통 핵심 결과</span></div>
          <div className="v45-kr-list">
            {o2Shared.map((k) => <KrCard key={k.id} k={k} />)}
            {!o2Shared.length && <p className="v45-empty">아직 이 항목의 핵심 결과가 없어요.</p>}
          </div>
        </>
      )}

      {chapter === 'O3' && (
        <>
          <MilestoneCard
            code="O3" areaId="v45-ms-O3"
            title={monthNum + '월 업무일지 등록'}
            curText={calc.o3.pending ? '집계 전' : calc.o3m.curText} pctRaw={calc.o3m.pct} barPct={calc.o3.pending ? 0 : calc.o3m.barPct}
            nodes={calc.o3m.nodes} rewards={O3_MILESTONE_REWARDS} pending={calc.o3.pending}
            statusText={calc.o3.pending ? '이번 달 평일이 시작되면 집계돼요.' : goalStatusLine(calc.o3.pctRaw, nowDate)}
          />
          <div className="v45-gauge-grid">
            <div className="v45-gauge" data-v45-gauge="report">
              <small>업무일지 등록</small>
              <b>{calc.o3.pending ? '—' : fmtValue(calc.o3.reportPd) + '회'}</b>
              <span>목표 {fmtValue(calc.o3.reportTarget)}회</span>
              <div className="v45-gauge-bar"><i style={{ width: clampPct(calc.o3.reportPct) + '%' }} /></div>
            </div>
            <div className="v45-gauge" data-v45-gauge="attend">
              <small>평일 출근 완료</small>
              <b>{calc.o3.pending ? '—' : fmtValue(calc.o3.attendPd) + '회'}</b>
              <span>목표 {fmtValue(calc.o3.attendTarget)}회</span>
              <div className="v45-gauge-bar"><i style={{ width: clampPct(calc.o3.attendPct) + '%' }} /></div>
            </div>
          </div>
          <p className="v45-o2-note">매일 쌓이는 누적 기준이에요. 일지가 올라올수록 0%부터 차오르고, 목표를 채우면 달성이에요.</p>
          <p className="v45-o2-note v45-o2-basis" data-v45-o2-basis="true">평일 출근 완료는 현장 근무시간이 기록된 업무일지 기준으로 집계해요.</p>
          <div className="v45-o3-sum" data-v45-o3-sum="true">
            <div>
              <small>이번 달 평일 경과</small>
              <b>{calc.o3.weekdays}일</b>
            </div>
            <span>{calc.o3.weekdays > 0 ? '대상 ' + calc.o3.eligible + '명 · 등록된 일지 ' + calc.o3.registered + '건' : '아직 이번 달 평일이 없어요'}</span>
          </div>
          <div className="v45-sec-cap"><IconBolt size={13} /><span>지점 공통 핵심 결과</span></div>
          <div className="v45-kr-list">
            {o3Shared.map((k) => <KrCard key={k.id} k={k} />)}
            {!o3Shared.length && <p className="v45-empty">아직 이 항목의 핵심 결과가 없어요.</p>}
          </div>
        </>
      )}
    </div>
  );
}
