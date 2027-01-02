import React, { useMemo, useState } from 'react';
import RewardIcon from './RewardIcon';
import {
  IconCheck, IconInbox, IconArrowRight, IconBolt, IconStar, IconCoinP,
} from './V45Icons';
import { formatPoints } from '../lib/points';

const EMOJI_FALLBACK = ['👏', '🙌', '💪', '🔥', '✨'];
const QUIZ_MARKS = ['①', '②', '③', '④', '⑤'];

function RewardBadge({ points, diamonds }) {
  const p = Math.max(0, Math.round(Number(points) || 0));
  const d = Math.max(0, Math.round(Number(diamonds) || 0));
  return (
    <span className="v45q-reward">
      {p > 0 && <span className="v46-rw-p"><IconCoinP size={13} />+{formatPoints(p)}P</span>}
      {d > 0 && <span className="v46-rw-d"><RewardIcon name="diamond" size={13} />+{d}</span>}
    </span>
  );
}

/**
 * v77 — 오늘의 3초 재미 미션 카드 (평일 월~금 요일별 로테이션 5종)
 *   월: 아침 한 줄 다짐 · 화: 현장 3초 퀴즈 · 수: 동료 인정 스탬프 · 목: 한 줄 노하우 · 금: 이번 주 MVP 한마디
 *   · 판정·지급·멱등은 100% 서버 RPC(submit_daily_participation)가 결정한다. 화면은 즉시 반영만 한다.
 *   · 미리보기(preview)에서는 컨트롤을 비활성화해 보여주기만 한다 (쓰기 0).
 */
export default function ParticipationCard({
  q, part, preview = false, busy = false, onOpenRewardInbox, onSubmit,
}) {
  const kind = part?.kind || '';
  const done = part?.done === true || q?.status === 'done';
  const payload = part?.payload || {};
  const locked = preview || busy || done;

  const minLen = Number(part?.min_len) || 8;
  const maxLen = Number(part?.max_len) || 120;
  const msgMax = Number(part?.message_max_len) || 60;
  const emojis = useMemo(() => (part?.emojis && part.emojis.length ? part.emojis : EMOJI_FALLBACK), [part?.emojis]);
  const targets = part?.targets || [];
  const presets = part?.presets || [];
  const quiz = part?.quiz || null;

  const [localBusy, setLocalBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null); // { correct, explanation, chosen }
  const [picked, setPicked] = useState(null);
  const [toUserId, setToUserId] = useState('');
  const [emoji, setEmoji] = useState('');
  const [message, setMessage] = useState('');
  const [text, setText] = useState('');
  const [mvpTo, setMvpTo] = useState('');

  const emojiSel = emoji || emojis[0] || '👏';
  const working = locked || localBusy;

  async function send(kindArg, payloadArg, chosenIdx) {
    if (working) return;
    setError('');
    setLocalBusy(true);
    try {
      const res = await onSubmit?.(kindArg, payloadArg);
      if (!res || res.ok === false) {
        setError((res && res.error) || '잠시 뒤 다시 시도해 주세요.');
        return;
      }
      if (kindArg === 'quiz') {
        if (res.correct === false) {
          setFeedback({ correct: false, explanation: res.explanation || '', chosen: chosenIdx });
          setPicked(null);
          return;
        }
        setFeedback({ correct: true, explanation: res.explanation || '', chosen: chosenIdx });
      }
    } catch (e) {
      setError('잠시 뒤 다시 시도해 주세요.');
    } finally {
      setLocalBusy(false);
    }
  }

  function sendStamp() {
    if (!toUserId) { setError('함께 일하는 동료를 한 명 골라 주세요.'); return; }
    send('stamp', { to_user_id: toUserId, emoji: emojiSel, message: message.trim() });
  }
  function sendText(kindArg, extra) {
    const t = text.trim();
    if (t.length < minLen) { setError('한 줄을 ' + minLen + '자 이상 적어 주세요.'); return; }
    send(kindArg, { text: t, ...(extra || {}) });
  }

  const st = done ? 'done' : 'now';
  const inboxStatus = done ? (q?.inboxStatus || '') : '';
  const cardCls = 'v45q-quest v46q v47q v77p v77p-' + (kind || 'none') + ' ' + st
    + (preview ? ' is-preview' : '') + (working && !done ? ' is-busy' : '');

  const doneLine = (() => {
    if (kind === 'pledge') return { k: '오늘의 다짐', v: '“' + (payload.text || '') + '”' };
    if (kind === 'quiz') {
      const opt = quiz && Array.isArray(quiz.options) && typeof payload.choice === 'number' ? quiz.options[payload.choice] : '';
      return { k: '정답', v: opt || '정답을 맞혔어요' };
    }
    if (kind === 'stamp') return { k: '응원 보냄', v: (payload.to_name || '동료') + '님께 ' + (payload.emoji || '👏') + ' 응원을 보냈어요' };
    if (kind === 'knowhow') return { k: '오늘의 한 줄', v: '“' + (payload.text || '') + '”' };
    if (kind === 'mvp') return { k: '이번 주 한마디', v: '“' + (payload.text || '') + '”' };
    return { k: '', v: '' };
  })();

  return (
    <article
      className={cardCls}
      data-v46-quest={q?.id || 'participation'} data-v46-status={st} data-v46-slot="3"
      data-v77-participation={kind} data-v77-done={done ? '1' : '0'} data-v77-preview={preview ? '1' : '0'}
      data-v77-kind={kind}
    >
      <div className="v45q-rail">
        <div className={'v45q-node ' + st}>
          {done ? <IconCheck size={16} /> : (preview ? <IconStar size={15} /> : <IconBolt size={14} />)}
        </div>
      </div>
      <div className="v45q-card">
        <div className="v77p-eyebrow">
          <span className="v77p-eyebrow-tag"><IconBolt size={11} />오늘의 3초 재미 미션</span>
          {part?.weekday && <span className="v77p-eyebrow-wd">{part.weekday}요일</span>}
        </div>
        <div className="v45q-top">
          <span className={'v45q-status ' + st}>{preview ? '미리보기' : (done ? '완료' : '진행 중')}</span>
          <b className="v45q-title">{part?.title || q?.title || '오늘의 3초 미션'}</b>
          <RewardBadge points={part?.reward_points ?? q?.rewardPoints} diamonds={part?.reward_diamonds ?? q?.rewardDiamonds} />
        </div>
        {part?.subtitle && <div className="v77p-sub">{part.subtitle}</div>}

        {done ? (
          <div className="v77p-done" data-v77-done-body="1">
            <div className="v77p-done-box">
              <span className="v77p-done-k">{doneLine.k}</span>
              <b className="v77p-done-v">{doneLine.v}</b>
              {kind === 'stamp' && payload.message ? <span className="v77p-done-msg">“{payload.message}”</span> : null}
              {kind === 'mvp' && payload.to_name ? <span className="v77p-done-msg">{payload.to_name}님께 응원을 보냈어요</span> : null}
            </div>
            {(inboxStatus === 'pending' || (q?.note && inboxStatus !== 'claimed')) && (
              <div className="v45q-sub v45q-sub2">
                {inboxStatus === 'pending' && onOpenRewardInbox && (
                  <button type="button" className="v45q-inbox" onClick={(e) => { e.stopPropagation(); onOpenRewardInbox(); }}>
                    <IconInbox size={12} />보상함으로<IconArrowRight size={12} />
                  </button>
                )}
                {q?.note && <span className="v45q-done-note"><IconCheck size={11} />{q.note}</span>}
              </div>
            )}
          </div>
        ) : kind === 'pledge' ? (
          <div className="v77p-body">
            <div className="v77p-pledges" role="group" aria-label="오늘의 마음가짐 고르기">
              {presets.map((t, i) => (
                <button
                  key={i} type="button" disabled={working}
                  className={'v77p-pledge-btn' + (picked === i ? ' on' : '')}
                  data-v77-pledge-choice={i} aria-pressed={picked === i}
                  onClick={() => { setPicked(i); send('pledge', { choice: i }); }}
                >
                  <span className="v77p-pledge-num">{i + 1}</span>
                  <span className="v77p-pledge-t">{t}</span>
                  <IconArrowRight size={14} />
                </button>
              ))}
              {presets.length === 0 && <span className="v77p-empty">마음가짐 선택지를 불러오고 있어요…</span>}
            </div>
          </div>
        ) : kind === 'quiz' ? (
          <div className="v77p-body">
            {quiz ? (
              <>
                <div className="v77p-quiz-q" data-v77-quiz-question="1">{quiz.question}</div>
                <div className="v77p-quiz-opts" role="group" aria-label="퀴즈 보기">
                  {quiz.options.map((opt, i) => (
                    <button
                      key={i} type="button" disabled={working}
                      className={'v77p-quiz-opt' + (feedback && feedback.correct === false && feedback.chosen === i ? ' is-wrong' : '')}
                      data-v77-quiz-choice={i}
                      onClick={() => { setPicked(i); send('quiz', { quiz_id: quiz.id, choice: i }, i); }}
                    >
                      <span className="v77p-quiz-mark">{QUIZ_MARKS[i] || (i + 1)}</span>
                      <span className="v77p-quiz-t">{opt}</span>
                    </button>
                  ))}
                </div>
                {feedback && feedback.correct === false && (
                  <div className="v77p-quiz-fb is-wrong" role="status" data-v77-quiz-feedback="wrong">
                    <b>아쉬워요! 다시 골라 보세요</b>
                    <span>{feedback.explanation}</span>
                  </div>
                )}
              </>
            ) : (
              <span className="v77p-empty">오늘의 퀴즈를 준비하고 있어요…</span>
            )}
          </div>
        ) : kind === 'stamp' ? (
          <div className="v77p-body">
            <div className="v77p-lbl">함께 일하는 동료 <em>1명</em></div>
            <div className="v77p-chips" role="group" aria-label="동료 선택">
              {targets.map((t) => (
                <button
                  key={t.id} type="button" disabled={working}
                  className={'v77p-chip' + (toUserId === t.id ? ' on' : '')} aria-pressed={toUserId === t.id}
                  data-v77-target={t.id}
                  onClick={() => { setToUserId(t.id); setError(''); }}
                >{t.name}</button>
              ))}
              {targets.length === 0 && <span className="v77p-empty">동료 목록을 불러오고 있어요…</span>}
            </div>
            <div className="v77p-lbl">응원 이모지</div>
            <div className="v77p-emojis" role="group" aria-label="응원 이모지">
              {emojis.map((e) => (
                <button
                  key={e} type="button" disabled={working}
                  className={'v77p-emoji' + (emojiSel === e ? ' on' : '')} aria-pressed={emojiSel === e}
                  data-v77-emoji={e}
                  onClick={() => setEmoji(e)}
                >{e}</button>
              ))}
            </div>
            <label className="v77p-input-wrap">
              <span className="v77p-input-lbl">한마디 <small>선택 · {message.length}/{msgMax}</small></span>
              <input
                type="text" className="v77p-input" value={message} maxLength={msgMax}
                placeholder="예: 오늘 같이 고생했어요" disabled={working}
                data-v77-stamp-message="1" onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <button type="button" className="v77p-submit" disabled={working || !toUserId} data-v77-submit="stamp" onClick={sendStamp}>
              응원 보내기<IconArrowRight size={14} />
            </button>
          </div>
        ) : kind === 'knowhow' ? (
          <div className="v77p-body">
            <textarea
              className="v77p-textarea" rows={2} value={text} maxLength={maxLen} disabled={working}
              placeholder="예: 가까운 건 인정하고 반복 통원·비급여로 이어가요"
              data-v77-text="1" onChange={(e) => { setText(e.target.value); setError(''); }}
            />
            <div className="v77p-counter">
              <span>{text.trim().length < minLen ? (minLen + '자 이상 적으면 보낼 수 있어요') : '한 줄이면 충분해요'}</span>
              <b>{text.length}/{maxLen}</b>
            </div>
            <button type="button" className="v77p-submit" disabled={working || text.trim().length < minLen} data-v77-submit="knowhow" onClick={() => sendText('knowhow')}>
              노하우 남기기<IconArrowRight size={14} />
            </button>
          </div>
        ) : kind === 'mvp' ? (
          <div className="v77p-body">
            <textarea
              className="v77p-textarea" rows={2} value={text} maxLength={maxLen} disabled={working}
              placeholder="예: 인정 한 문장 뒤에 핵심으로 넘어가는 순서가 잘 먹혔어요"
              data-v77-text="1" onChange={(e) => { setText(e.target.value); setError(''); }}
            />
            <div className="v77p-counter">
              <span>{text.trim().length < minLen ? (minLen + '자 이상 적으면 보낼 수 있어요') : '한 줄이면 충분해요'}</span>
              <b>{text.length}/{maxLen}</b>
            </div>
            {targets.length > 0 && (
              <>
                <div className="v77p-lbl">동료 응원 <em>선택</em></div>
                <div className="v77p-chips" role="group" aria-label="동료 응원 선택">
                  {targets.map((t) => (
                    <button
                      key={t.id} type="button" disabled={working}
                      className={'v77p-chip' + (mvpTo === t.id ? ' on' : '')} aria-pressed={mvpTo === t.id}
                      data-v77-mvp-target={t.id}
                      onClick={() => setMvpTo(mvpTo === t.id ? '' : t.id)}
                    >{t.name}</button>
                  ))}
                </div>
              </>
            )}
            <button
              type="button" className="v77p-submit" disabled={working || text.trim().length < minLen}
              data-v77-submit="mvp" onClick={() => sendText('mvp', mvpTo ? { to_user_id: mvpTo } : {})}
            >
              한마디 남기기<IconArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="v77p-body"><span className="v77p-empty">오늘의 3초 미션을 준비하고 있어요…</span></div>
        )}

        {error && <div className="v77p-error" role="alert" data-v77-error="1">{error}</div>}
        {preview && <div className="v77p-note is-preview">미리보기예요 · 실제 참여는 그날 열려요</div>}
        {!preview && !done && (kind === 'stamp' || kind === 'knowhow' || kind === 'mvp') && (
          <div className="v77p-note">오늘 남긴 글은 <b>소식</b>에 따뜻하게 올라가요</div>
        )}
      </div>
    </article>
  );
}
