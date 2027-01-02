import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { getTitleRewardPoints, titleRewardState } from '../lib/points';
import TitleDetailModal, { RewardBadge, TitleClaimAction, PREVIEW_TITLE_KEY } from './TitleDetailModal';
import { TITLE_BOOK_TABS, NEAR_TITLE_MIN, titleBookView } from '../lib/v62';

/**
 * v62 칭호 도감 — 항상 로그인한 '내 칭호 도감'만 표시 (팀원 필터 삭제).
 *   4탭: 전체 · 월간 · 평생 · 달성임박(70% 이상 ~ 100% 미만, 0개면 가까운 진행 중 Top 3)
 *   보유 = 풀컬러 카드 + 진한 테두리 + 컬러 아이콘 + '보유' 초록 배지 / 미보유 = 쿨그레이 톤다운 + 흑백 아이콘 + 연회색 테두리
 */
export default function TitleBookPanel({
  memberName, titles, selectedMonth, todayMonth,
  isSelf, equippedId, onEquip, pointsReady, pointsReason, settings, titleRewards, claimedKeys, baselineIds,
  onClaimTitle, claimBusy, onOpenRewardInbox, onTitleInteract,
  previewMode = false, previewIds = [], previewClaimed = [],
}) {
  const [filter, setFilter] = useState('전체');
  const [detailId, setDetailId] = useState('');
  const list = titles || [];
  const detail = list.find(t => t.id === detailId) || null;

  const previewableOf = t => previewMode && isSelf && previewIds.includes(t.id);
  const previewActive = t => previewableOf(t) && !previewClaimed.includes(PREVIEW_TITLE_KEY(t.id));

  const view = useMemo(
    () => titleBookView(list, filter, { previewActive }),
    [list, filter, previewMode, isSelf, previewIds, previewClaimed],
  );
  const visible = view.list;

  const unlocked = list.filter(t => t.unlocked).length;
  const monthlyAll = list.filter(t => t.scope === 'monthly');
  const lifeAll = list.filter(t => t.scope === 'lifetime');
  const representative = list.find(t => t.id === equippedId && t.unlocked) || null;

  const stateOf = t => titleRewardState({ title: t, month: selectedMonth, todayMonth, epochOk: pointsReady && todayMonth >= '2027-01', claimedKeys, baselineTitleIds: baselineIds, isSelf });

  return (
    <div className="title-panel" data-title-filter={filter}>
      <div className="title-panel-head">
        <div>
          <h3>{memberName || '내'}님의 칭호 도감</h3>
          <p>모은 칭호 <b>{unlocked}</b> / {list.length} · 월간 {monthlyAll.filter(t => t.unlocked).length}/{monthlyAll.length} · 평생 {lifeAll.filter(t => t.unlocked).length}/{lifeAll.length}</p>
        </div>
      </div>
      <div className="title-book-filters" role="tablist" aria-label="칭호 도감 구분">
        {TITLE_BOOK_TABS.map(f => (
          <button
            type="button" key={f} role="tab" aria-selected={filter === f}
            className={filter === f ? 'active' : ''}
            data-title-tab={f}
            onClick={() => setFilter(f)}
          >{f}{f === '달성임박' && view.near.length > 0 ? <em className="title-tab-count">{view.near.length}</em> : null}</button>
        ))}
      </div>
      {!pointsReady && (
        <div className="points-setup-banner compact" role="status">
          <b>지금 준비 중이에요</b>
          <span>잠시 뒤 다시 확인해 주세요.</span>
        </div>
      )}
      {filter === '달성임박' && view.fallback && visible.length > 0 && (
        <div className="title-near-notice" role="status" data-near-fallback="1">
          <b>아직 {NEAR_TITLE_MIN}% 넘는 칭호가 없어요</b>
          <span>가장 가까운 진행 중 {visible.length}개</span>
        </div>
      )}
      <div className="title-book-grid title-panel-grid">
        {visible.map((t, idx) => {
          const st = stateOf(t);
          const owned = !!t.unlocked;
          return (
            <div
              className={'title-book-card ' + (owned ? 'unlocked is-owned' : 'locked is-unowned') + ' rarity-card-' + t.rarity.toLowerCase()}
              key={t.id}
              data-title-id={t.id}
              data-owned={owned ? '1' : '0'}
            >
              <button type="button" className="title-card-hit" data-v47-guide={idx === 0 ? 'titles' : undefined} onClick={() => { setDetailId(t.id); if (onTitleInteract) onTitleInteract(); }} aria-haspopup="dialog" aria-label={t.name + ' 칭호 자세히 보기'}>
                <div className="title-book-card-head">
                  <span className={'title-book-emoji ' + (owned ? t.tier : '') + (owned && t.streakTier ? ' has-streak streak-' + t.streakTier : '')}>
                    {t.icon}
                    {owned && t.streakTier && <em className={'title-streak-badge streak-' + t.streakTier} aria-label={t.streakName + ' 연속 배지 ' + t.streakLabel}>{t.streakLabel}</em>}
                  </span>
                  <div>
                    <b>{t.name}</b>
                    <div className="title-book-tags">
                      <small className={'rarity-' + t.rarity.toLowerCase()}>{t.rarity}</small>
                      <small className={t.scope === 'lifetime' ? 'scope-life' : 'scope-month'}>{t.scope === 'monthly' ? '월간' : '평생'}</small>
                      {owned && representative && representative.id === t.id && <small className="title-equipped-tag">대표</small>}
                      {owned
                        ? <small className="title-owned-badge"><Check size={10} aria-hidden="true"/>보유</small>
                        : <small className="title-unowned-badge">미보유</small>}
                    </div>
                  </div>
                </div>
                <div className="title-progress"><i><em style={{ width: t.progress + '%' }}/></i><b>{t.progress}%</b></div>
                <small className="title-hint">{t.hint}</small>
                {t.basis && <small className="title-basis">{t.basis}</small>}
              </button>
              <div className="title-card-foot">
                <RewardBadge title={t} settings={settings} titleRewards={titleRewards}/>
                <TitleClaimAction title={t} isSelf={isSelf} unlocked={t.unlocked} st={st}
                  pts={getTitleRewardPoints(t.id, t.rarity, settings, titleRewards)}
                  claimBusy={claimBusy} onClaimTitle={onClaimTitle} onOpenRewardInbox={onOpenRewardInbox}
                  previewable={previewableOf(t)} previewClaimed={previewClaimed.includes(PREVIEW_TITLE_KEY(t.id))}
                  excludedText="2026년까지 모은 칭호"/>
              </div>
            </div>
          );
        })}
      </div>
      {!visible.length && (filter === '달성임박'
        ? <p className="weekly-empty" data-near-empty="1">아직 달성임박 칭호가 없어요. 가까워지면 여기 모여요.</p>
        : <p className="weekly-empty">조건에 맞는 칭호가 없어요. 필터를 바꿔 보세요.</p>)}

      {detail && (
        <TitleDetailModal
          title={detail}
          isSelf={isSelf}
          representative={representative}
          onEquip={onEquip}
          onClose={() => setDetailId('')}
          pointsReady={pointsReady} settings={settings} titleRewards={titleRewards}
          claimedKeys={claimedKeys} baselineIds={baselineIds}
          selectedMonth={selectedMonth} todayMonth={todayMonth}
          onClaimTitle={onClaimTitle} claimBusy={claimBusy} onOpenRewardInbox={onOpenRewardInbox}
          previewClaimable={previewableOf(detail)}
          previewClaimed={previewClaimed.includes(PREVIEW_TITLE_KEY(detail.id))}
          variant="inline"
        />
      )}
    </div>
  );
}
