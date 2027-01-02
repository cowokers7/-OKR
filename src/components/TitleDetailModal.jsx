import React, { useEffect } from 'react';
import { X, Coins, Check } from 'lucide-react';
import { formatPoints, getTitleRewardPoints, getTitleRewardDiamonds, titleRewardState } from '../lib/points';

export const PREVIEW_TITLE_KEY = id => 'preview:title:' + id;

/** 칭호 상세 팝업 — 도감(TitleBookPanel)·도감 모달·홈 '다음 칭호'가 함께 쓰는 공통 시트 */
export default function TitleDetailModal({
  title, isSelf, representative, onEquip, onClose,
  pointsReady, settings, titleRewards, claimedKeys, baselineIds, selectedMonth, todayMonth,
  onClaimTitle, claimBusy, onOpenRewardInbox,
  previewClaimable = false, previewClaimed = false,
  variant = 'inline',
}) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!title) return null;
  const st = titleRewardState({
    title, month: selectedMonth, todayMonth,
    epochOk: pointsReady && todayMonth >= '2027-01',
    claimedKeys, baselineTitleIds: baselineIds, isSelf,
  });
  const pts = getTitleRewardPoints(title.id, title.rarity, settings, titleRewards);
  const bgClass = variant === 'sheet' ? 'title-detail-bg' : 'title-inline-detail-bg';
  const sheetClass = 'title-detail-sheet' + (variant === 'sheet' ? '' : ' title-inline-detail') + (title.rarity === 'LEGEND' ? ' legend' : '');

  return (
    <div className={bgClass} onClick={onClose}>
      <div className={sheetClass} role="dialog" aria-modal="true" aria-label={title.name + ' 칭호 상세'} onClick={e => e.stopPropagation()}>
        <div className="title-detail-head">
          <span className={'title-detail-emoji ' + (title.unlocked ? title.tier : '') + (title.unlocked && title.streakTier ? ' has-streak streak-' + title.streakTier : '')}>
            {title.icon}
            {title.unlocked && title.streakTier && <em className={'title-streak-badge streak-' + title.streakTier} aria-label={title.streakName + ' 연속 배지 ' + title.streakLabel}>{title.streakLabel}</em>}
          </span>
          <div className="title-detail-title">
            <b>{title.name}</b>
            <div className="title-book-tags">
              <small className={'rarity-' + title.rarity.toLowerCase()}>{title.rarity}</small>
              <small className={title.scope === 'lifetime' ? 'scope-life' : 'scope-month'}>{title.scope === 'monthly' ? '월간' : '평생'}</small>
              <small className={title.unlocked ? 'title-state-unlocked' : 'title-state-locked'}>{title.unlocked ? '획득 완료' : '도전 중'}</small>
            </div>
          </div>
          <button type="button" className="title-detail-x" onClick={onClose} aria-label="상세 닫기"><X size={18}/></button>
        </div>
        <p className="title-detail-flavor">{title.flavor}</p>
        <div className="title-detail-condition"><small>달성 조건</small><b>{title.condition}</b></div>
        {title.scope === 'monthly' && Number(title.earnCount) > 0 && (
          <div className={'title-detail-streak' + (title.streakTier ? ' has-tier streak-' + title.streakTier : '')}>
            <small>연속 달성 배지</small>
            <b>
              {title.streakTier ? title.streakName + ' ' + title.streakLabel : '첫 달성 · 기본'}
              {' · 누적 ' + Number(title.earnCount) + '회'}
              {Number(title.streakRun) > 1 ? ' · 최장 ' + Number(title.streakRun) + '개월 연속' : ''}
            </b>
          </div>
        )}
        {title.basis && <div className="title-detail-basis"><small>목표 산출 근거</small><b>{title.basis}</b></div>}
        <div className="title-detail-progress">
          <div className="title-progress"><i><em style={{ width: title.progress + '%' }}/></i><b>{title.progress}%</b></div>
          <small className="title-hint">{title.hint}</small>
        </div>
        <div className="title-detail-reward">
          <RewardBadge title={title} settings={settings} titleRewards={titleRewards}/>
          <TitleClaimAction title={title} isSelf={isSelf} unlocked={title.unlocked} st={st} pts={pts}
            claimBusy={claimBusy} onClaimTitle={onClaimTitle} onOpenRewardInbox={onOpenRewardInbox}
            previewable={previewClaimable} previewClaimed={previewClaimed}
            excludedText="2026년까지 모은 칭호"/>
        </div>
        {title.unlocked && isSelf && (
          <button type="button" className="title-equip-btn title-detail-equip" onClick={() => onEquip(title.id)}>{representative && representative.id === title.id ? '대표 칭호 장착됨' : '대표 칭호로 장착'}</button>
        )}
        <button type="button" className="title-detail-close-btn" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}

/** 칭호 보상 상태/버튼 — 도감 카드·상세 팝업 공용 (v42 #5: 실제 수령은 보상함으로 일원화 · preview 만 메모리 연출) */
export function TitleClaimAction({
  title, isSelf, unlocked, st, pts, claimBusy, onClaimTitle, onOpenRewardInbox,
  previewable = false, previewClaimed = false, excludedText = '2026년까지 모은 칭호',
}) {
  if (!isSelf) return null;
  if (previewable) {
    if (previewClaimed) return <span className="title-claim-state done"><Check size={12}/> 받았어요</span>;
    const pKey = PREVIEW_TITLE_KEY(title.id);
    return <button type="button" className="title-claim-btn reward-claim-btn" disabled={claimBusy === pKey} onClick={e => onClaimTitle(title, e)}>보상 받기 <b>+{formatPoints(pts)}P</b></button>;
  }
  if (!unlocked) return null;
  if (st.claimed) return <span className="title-claim-state done"><Check size={12}/> 받았어요</span>;
  if (st.excluded) return <span className="title-claim-state muted">{excludedText}</span>;
  if (st.canClaim) return <button type="button" className="title-claim-btn reward-claim-btn" onClick={e => { e.stopPropagation(); onOpenRewardInbox && onOpenRewardInbox(); }} aria-label={title.name + ' 보상, 보상함에서 받기'}>보상함 ▸</button>;
  return <span className="title-claim-state muted">{st.reason || '대기'}</span>;
}

/** v68: 전환 다이아 인라인 SVG (이모지 0) — 칭호 보상 배지 공용 */
function IconGem({ size = 10 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6.2 3.2h11.6L22 9 12 21 2 9l4.2-5.8Z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M2 9h20M9.2 3.4 12 9l2.8-5.6M12 9v11.4" fill="none" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RewardBadge({ title, settings, titleRewards }) {
  const pts = getTitleRewardPoints(title?.id, title?.rarity, settings, titleRewards);
  const dia = getTitleRewardDiamonds(title?.id, title?.rarity, settings, titleRewards);
  return (
    <span className={'title-reward-badge r-' + String(title?.rarity || 'NORMAL').toLowerCase()} title={'칭호 보상 ' + formatPoints(pts) + 'P · 다이아 ' + formatPoints(dia)}>
      <Coins size={11}/> +{formatPoints(pts)}P{dia > 0 && <em className="title-reward-gem"><IconGem size={10} />+{formatPoints(dia)}</em>}
    </span>
  );
}
