import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Zap, Lock } from 'lucide-react';
import { avatarHeadUrl } from '../lib/avatars';
import RewardIcon from './RewardIcon';

const fmt = (v) => Math.max(0, Math.round(Number(v) || 0)).toLocaleString('ko-KR');

/**
 * 업무일지 신규 등록 직후 뜨는 '퇴근 보상' 팝업 (다크 네이비 글래스 게임 보상 연출).
 * data: {
 *   memberName, reportDate,
 *   xp: { total, attendance, sales, development, salesCount, devAmount, applied },
 *   season: { shortLabel, seasonLabel, beforeLevel, afterLevel, beforeInLevel, afterInLevel, beforePct, afterPct, stepXp, maxed },
 *   levelUp, gainedLevels,
 *   unlockedAvatars: [{ id, name, unlockLevel, headUrl }],
 *   diamonds: { total, attendance, contacts, closes, applied },
 *   points: { amount, eligible },
 * }
 */
export default function DailyRewardModal({ open, data, onClose, onGoCharacter }) {
  const [barPct, setBarPct] = useState(0);
  const timersRef = useRef([]);

  useEffect(() => {
    if (!open || !data) return undefined;
    const before = Number(data.season?.beforePct || 0);
    const after = Number(data.season?.afterPct || 0);
    setBarPct(before);
    const t1 = window.setTimeout(() => {
      if (data.levelUp) {
        setBarPct(100);
        const t2 = window.setTimeout(() => setBarPct(after), 820);
        timersRef.current.push(t2);
      } else {
        setBarPct(after);
      }
    }, 140);
    timersRef.current.push(t1);
    return () => { timersRef.current.forEach((t) => window.clearTimeout(t)); timersRef.current = []; };
  }, [open, data]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !data) return null;
  const xp = data.xp || {};
  const sea = data.season || {};
  const dia = data.diamonds || {};
  const pts = data.points || {};
  const unlocked = data.unlockedAvatars || [];

  const modal = (
    <div className="drw-bg" role="presentation" onClick={onClose}>
      <section className="drw" role="dialog" aria-modal="true" aria-label="퇴근 보상" onClick={(e) => e.stopPropagation()}>
        <div className="drw-glow" aria-hidden="true"/>
        <div className="drw-head">
          <div>
            <span className="drw-kicker">DAILY REWARD · WORK LOG</span>
            <h3><RewardIcon name="moon" size={21}/>퇴근 보상</h3>
            <small>{data.memberName || '플레이어'} · {data.reportDate}</small>
          </div>
          <button type="button" className="drw-close" onClick={onClose} aria-label="닫기"><X size={18}/></button>
        </div>

        {data.levelUp && (
          <div className="drw-levelup" role="status">
            <b><RewardIcon name="bolt" size={20}/>LEVEL UP!</b>
            <span>{sea.shortLabel || 'Q1'} Lv.{sea.beforeLevel} → Lv.{sea.afterLevel}</span>
          </div>
        )}

        <section className="drw-xp" aria-label="시즌 XP 적립">
          <div className="drw-xp-top">
            <span className="drw-xp-badge"><Zap size={14} aria-hidden="true"/> +{fmt(xp.total)} XP</span>
            <span className="drw-xp-lv">{sea.shortLabel || 'Q1'} Lv.<b>{sea.beforeLevel ?? 1}</b>{data.levelUp ? ' → Lv.' + (sea.afterLevel ?? 1) : ''}</span>
          </div>
          <div className="drw-xp-track" aria-hidden="true">
            <i style={{ width: Math.max(0, Math.min(100, barPct)) + '%' }}/>
          </div>
          <div className="drw-xp-meta">
            <span>{sea.maxed ? 'MAX' : 'XP ' + fmt(sea.afterInLevel) + ' / ' + fmt(sea.stepXp || 175)}</span>
            <span>{xp.applied === false ? '2027-01-01 시즌부터 적립' : '업무일지에서 자동 적립'}</span>
          </div>
          <div className="drw-xp-break">
            <span>출근 <b>+{fmt(xp.attendance)}</b></span>
            <span>세일즈 {fmt(xp.salesCount)}건 <b>+{fmt(xp.sales)}</b></span>
            <span>개발 {fmt(xp.devAmount)}만원 <b>+{fmt(xp.development)}</b></span>
          </div>
        </section>

        {unlocked.length > 0 && (
          <section className="drw-unlock" aria-label="새 캐릭터 해금">
            <div className="drw-unlock-list">
              {unlocked.map((a) => (
                <div className="drw-unlock-card" key={a.id}>
                  <span className="drw-unlock-thumb"><img src={a.headUrl || avatarHeadUrl(a.id)} alt="" loading="lazy" decoding="async" draggable="false"/></span>
                  <span className="drw-unlock-main"><b><RewardIcon name="unlock" size={15}/> {a.name} 해금!</b><small>Lv.{a.unlockLevel} 달성 · 영구 소장</small></span>
                </div>
              ))}
            </div>
            <button type="button" className="drw-go" onClick={() => { if (onGoCharacter) onGoCharacter(); if (onClose) onClose(); }}>
              캐릭터 보러가기 →
            </button>
          </section>
        )}

        <div className="drw-rewards">
          <div className="drw-reward drw-reward-dia">
            <span className="drw-reward-icon"><RewardIcon name="diamond" size={19}/></span>
            <div>
              <b>+{fmt(dia.total)} 다이아</b>
              <small>
                {dia.applied === false
                  ? '2027-01-01부터 적립'
                  : '출근 +' + fmt(dia.attendance) + ' · 컨택 +' + fmt(dia.contacts) + ' · 클로즈 +' + fmt(dia.closes)}
              </small>
            </div>
          </div>
          <div className={'drw-reward drw-reward-pts' + (pts.eligible ? '' : ' is-locked')}>
            <span className="drw-reward-icon">{pts.eligible ? <RewardIcon name="coin" size={19}/> : <Lock size={15} aria-hidden="true"/>}</span>
            <div>
              <b>+{fmt(pts.amount)}P</b>
              <small>{pts.eligible ? '업무일지 등록 포인트 · 홈에서 받기' : '2027-01-01부터 적립되는 신규 포인트'}</small>
            </div>
          </div>
        </div>

        <button type="button" className="drw-confirm" onClick={onClose}>확인</button>
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
