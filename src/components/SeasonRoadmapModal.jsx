import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AVATARS_BY_UNLOCK, avatarHeadUrl, avatarUnlockBadge, isAvatarSelectable } from '../lib/avatars';
import { SEASON_STEP_XP, SEASON_MAX_LEVEL, SEASON_XP_RULES } from '../lib/season';
import { calcSeasonDiamondReward, SEASON_DIAMOND_RULES } from '../lib/diamonds';

const fmt = (v) => Number(v || 0).toLocaleString('ko-KR');

/** 시즌 레벨 · 캐릭터 해금 로드 모달 (Q1 Lv.1~100 · 영구 소장) */
export default function SeasonRoadmapModal({ open, stats, displayName, isAdmin, onClose, overlevelClaimed = 0, overlevelBusy = false, onClaimOverlevel }) {
  if (!open) return null;
  const ss = stats || {};
  const shortLabel = ss.shortLabel || 'Q1';
  const seasonLabel = ss.seasonLabel || '2027 Q1';
  const level = ss.level ?? 1;
  const maxLevelEver = ss.maxLevelEver ?? level;
  const currentInLevel = ss.currentInLevel ?? 0;
  const stepXp = ss.stepXp ?? SEASON_STEP_XP;
  const progressPct = Math.max(0, Math.min(100, ss.progressPct ?? 0));
  const maxed = level >= SEASON_MAX_LEVEL || !!ss.maxed;
  const xpToNext = maxed ? 0 : Math.max(0, stepXp - currentInLevel);
  const overlevelXp = Math.max(0, Number(ss.overlevelXp) || 0);
  const boxesEarned = Math.max(0, Number(ss.overlevelBoxes) || 0);
  const boxProgressPct = maxed ? Math.max(0, Math.min(100, Number(ss.boxProgressPct) || 0)) : 0;
  const xpToNextBox = maxed ? Math.max(0, Number(ss.xpToNextBox) || 0) : 0;
  const boxesOpened = Math.max(0, Math.floor(Number(overlevelClaimed) || 0));
  const boxesLeft = Math.max(0, boxesEarned - boxesOpened);
  const reward = calcSeasonDiamondReward(level);
  const rewardMax = calcSeasonDiamondReward(SEASON_MAX_LEVEL).total;
  const roadmap = AVATARS_BY_UNLOCK;
  const unlockedCount = roadmap.filter((a) => Number(maxLevelEver || 1) >= a.unlockLevel).length;

  const modal = (
    <div className="modal-bg season-roadmap-bg" role="presentation" onClick={onClose}>
      <div className="modal season-roadmap-modal" role="dialog" aria-modal="true" aria-label="시즌 레벨 · 캐릭터 해금 로드" onClick={(e) => e.stopPropagation()}>
        <div className="season-roadmap-head">
          <div>
            <span className="player-card-kicker">SEASON PASS · {seasonLabel}</span>
            <h3>시즌 레벨 · 캐릭터 해금 로드</h3>
            {displayName ? <small className="season-roadmap-owner">{displayName}님의 {shortLabel} 시즌</small> : null}
          </div>
          <button type="button" className="season-roadmap-close" onClick={onClose} aria-label="닫기"><X size={19} /></button>
        </div>

        <div className="season-roadmap-body">
          <section className="season-hero" aria-label="현재 시즌 레벨">
            <div className="season-hero-top">
              <span className="season-hero-tag">{seasonLabel} 시즌</span>
              <span className="season-hero-max">역대 최고 Lv.{maxLevelEver} · 해금한 캐릭터 {unlockedCount}/10</span>
            </div>
            <div className="season-hero-lv">
              <strong>{shortLabel} Lv.{level}</strong>
              <span>{maxed ? '상자까지 ' + fmt(xpToNextBox) + ' XP' : 'XP ' + fmt(currentInLevel) + ' / ' + fmt(stepXp)}</span>
            </div>
            <div className={'season-hero-track' + (maxed ? ' is-max' : '')}><i style={{ width: (maxed ? boxProgressPct : progressPct) + '%' }} /></div>
            <p className="season-hero-note">
              {maxed ? 'Lv.100 MAX 달성 · 넘친 XP는 300 XP마다 보너스 상자로 쌓여요!' : '다음 Lv.' + (level + 1) + '까지 ' + fmt(xpToNext) + ' XP'}
              {' · '}새 분기마다 모두 Lv.1에서 다시 시작해요. 지난 시즌 기록은 이번 시즌에 안 가져와요.
            </p>
          </section>

          {maxed && (
            <section className="season-card season-overlevel" aria-label="Lv.100 초과 보너스 상자">
              <div className="season-card-head"><b>Lv.100 초과 보너스 상자</b><small>300 XP마다 1개</small></div>
              <div className="season-overlevel-stat">
                <span>열어 둔 상자 <b>{boxesOpened} / {boxesEarned}</b></span>
                <span>다음 보너스 상자까지 <b>{fmt(xpToNextBox)} XP</b></span>
              </div>
              <div className="season-hero-track season-overlevel-track" aria-hidden="true"><i style={{ width: boxProgressPct + '%' }} /></div>
              <p className="season-card-note">Lv.100을 넘긴 XP {fmt(overlevelXp)} XP · 남은 보너스 상자 {boxesLeft}개 · 상자 하나당 +150P · +3 다이아</p>
              {boxesLeft > 0 && onClaimOverlevel ? (
                <button type="button" className="season-overlevel-btn" disabled={!!overlevelBusy} onClick={() => onClaimOverlevel && onClaimOverlevel()}>{overlevelBusy ? '여는 중…' : '보너스 상자 열기 · 남은 ' + boxesLeft + '개'}</button>
              ) : (
                <p className="season-overlevel-empty">{boxesLeft > 0 ? '남은 보너스 상자 ' + boxesLeft + '개 · 본인 화면에서 열 수 있어요.' : boxesEarned > 0 ? '연 상자는 보상함에서 받아요.' : 'Lv.100에 닿으면 초과 XP가 상자로 쌓여요.'}</p>
              )}
            </section>
          )}

          <section className="season-card" aria-label="XP 적립 공식">
            <div className="season-card-head"><b>⚡ XP 적립 공식</b><small>업무일지에서 자동 적립</small></div>
            <div className="season-xp-grid">
              <div><span>출근 · 일지 1일당</span><b>+{SEASON_XP_RULES.attendancePerDay} XP</b></div>
              <div><span>세일즈 · 1건당</span><b>+{SEASON_XP_RULES.salePerCount} XP</b></div>
              <div><span>개발액 · 1만원당</span><b>+{SEASON_XP_RULES.developmentPerManwon} XP</b></div>
            </div>
            <p className="season-card-note">컨택·클로즈는 XP에 넣지 않았어요. 개발액 소수점은 반올림하고, 레벨마다 {SEASON_STEP_XP} XP예요. Lv.100 이후에는 300 XP마다 보너스 상자가 열려요.</p>
          </section>

          <section className="season-card" aria-label="시즌 다이아 보상">
            <div className="season-card-head"><b>💎 시즌 다이아 보상</b><small>{shortLabel} 시즌 보상 {fmt(reward.total)}💎</small></div>
            <div className="season-reward-grid">
              <div><span>{SEASON_DIAMOND_RULES.levelStep}레벨 달성마다</span><b>+{fmt(SEASON_DIAMOND_RULES.perStep)}💎</b></div>
              <div><span>Lv.{SEASON_DIAMOND_RULES.maxLevel} MAX 달성</span><b>+{fmt(SEASON_DIAMOND_RULES.maxBonus)}💎</b></div>
            </div>
            <p className="season-card-note">Lv.5~95 5레벨 단위 19회(+1,900💎) + Lv.100(+1,500💎) = 최대 {fmt(rewardMax)}💎 · 캐릭터 꾸미는 데 써요</p>
          </section>

          <section className="season-card" aria-label="캐릭터 해금 로드">
            <div className="season-card-head"><b>🔓 캐릭터 해금 로드</b><small>Lv.1~100 · 한 번 해금하면 계속 써요</small></div>
            {isAdmin ? <p className="season-admin-note">관리자 미리보기 · 10종 모두 선택 가능 (회색 = 아직 해금 레벨 전)</p> : null}
            <ol className="season-roadmap-list">
              {roadmap.map((a) => {
                const grayed = Number(maxLevelEver || 1) < a.unlockLevel;
                const unlocked = isAvatarSelectable(a, maxLevelEver, !!isAdmin) && !grayed;
                return (
                  <li key={a.id} className={'season-roadmap-row' + (unlocked ? ' is-unlocked' : ' is-locked') + (grayed ? ' is-gray' : '')}>
                    <span className="srr-thumb"><img src={avatarHeadUrl(a.id)} alt="" loading="lazy" decoding="async" draggable="false" /></span>
                    <span className="srr-main">
                      <b>{a.name} <small>{a.statLabel}</small></b>
                      <span className="srr-badge">{avatarUnlockBadge(a)}</span>
                    </span>
                    <span className="srr-state">{unlocked ? '✓ 해금' : '🔒 Lv.' + a.unlockLevel}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
