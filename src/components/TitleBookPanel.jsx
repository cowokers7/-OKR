import React, { useMemo, useState } from 'react';
import { getTitleRewardPoints, titleRewardState } from '../lib/points';
import TitleDetailModal, { RewardBadge, TitleClaimAction, PREVIEW_TITLE_KEY } from './TitleDetailModal';

const RARITY_RANK = { LEGEND: 4, EPIC: 3, RARE: 2, NORMAL: 1 };
const FILTERS = ['전체', '월간', '평생', '획득', '미획득'];

export default function TitleBookPanel({
  members, canBrowse, memberId, onSelectMember, memberName, titles, selectedMonth, todayMonth,
  isSelf, equippedId, onEquip, pointsReady, pointsReason, settings, titleRewards, claimedKeys, baselineIds,
  onClaimTitle, claimBusy, onOpenRewardInbox,
  previewMode = false, previewIds = [], previewClaimed = [],
}) {
  const [filter, setFilter] = useState('전체');
  const [detailId, setDetailId] = useState('');
  const list = titles || [];
  const detail = list.find(t => t.id === detailId) || null;

  const previewableOf = t => previewMode && isSelf && previewIds.includes(t.id);
  const previewActive = t => previewableOf(t) && !previewClaimed.includes(PREVIEW_TITLE_KEY(t.id));

  const visible = useMemo(() => ([...list]
    .filter(t => filter === '전체' || (filter === '월간' && t.scope === 'monthly') || (filter === '평생' && t.scope === 'lifetime') || (filter === '획득' && t.unlocked) || (filter === '미획득' && !t.unlocked))
    .sort((a, b) => Number(previewActive(b)) - Number(previewActive(a)) || Number(b.unlocked) - Number(a.unlocked) || RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || (!a.unlocked ? b.progress - a.progress : 0) || a.name.localeCompare(b.name, 'ko'))), [list, filter, previewMode, isSelf, previewIds, previewClaimed]);

  const unlocked = list.filter(t => t.unlocked).length;
  const monthlyAll = list.filter(t => t.scope === 'monthly');
  const lifeAll = list.filter(t => t.scope === 'lifetime');
  const representative = list.find(t => t.id === equippedId && t.unlocked) || null;

  const stateOf = t => titleRewardState({ title: t, month: selectedMonth, todayMonth, epochOk: pointsReady && todayMonth >= '2027-01', claimedKeys, baselineTitleIds: baselineIds, isSelf });

  return (
    <div className="title-panel">
      <div className="title-panel-head">
        <div>
          <h3>{memberName || '현장'} 님의 현장 칭호</h3>
          <p>해금 <b>{unlocked}</b> / {list.length} · 월간 {monthlyAll.filter(t => t.unlocked).length}/{monthlyAll.length} · 평생 {lifeAll.filter(t => t.unlocked).length}/{lifeAll.length}</p>
        </div>
        {canBrowse && (
          <label className="title-panel-member">
            <span>팀원</span>
            <select value={memberId || ''} onChange={e => { setDetailId(''); onSelectMember(e.target.value); }} aria-label="칭호 도감 팀원 선택">
              {(members || []).map(m => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="title-book-filters">
        {FILTERS.map(f => <button type="button" key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {!pointsReady && (
        <div className="points-setup-banner compact" role="status">
          <b>포인트·샵 DB 준비 중입니다 (마이그레이션 적용 필요)</b>
          <span>{pointsReason || '칭호 보상 적립은 마이그레이션 적용 후 열립니다.'}</span>
        </div>
      )}
      <div className="title-book-grid title-panel-grid">
        {visible.map((t, idx) => {
          const st = stateOf(t);
          return (
            <div className={'title-book-card ' + (t.unlocked ? 'unlocked' : 'locked') + ' rarity-card-' + t.rarity.toLowerCase()} key={t.id}>
              <button type="button" className="title-card-hit" data-v47-guide={idx === 0 ? 'titles' : undefined} onClick={() => setDetailId(t.id)} aria-haspopup="dialog" aria-label={t.name + ' 칭호 자세히 보기'}>
                <div className="title-book-card-head">
                  <span className={'title-book-emoji ' + (t.unlocked ? t.tier : '')}>{t.icon}</span>
                  <div>
                    <b>{t.name}</b>
                    <div className="title-book-tags">
                      <small className={'rarity-' + t.rarity.toLowerCase()}>{t.rarity}</small>
                      <small className={t.scope === 'lifetime' ? 'scope-life' : 'scope-month'}>{t.scope === 'monthly' ? '월간' : '평생'}</small>
                      {t.unlocked && isSelf && representative && representative.id === t.id && <small className="title-equipped-tag">대표</small>}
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
                  excludedText="2026-12-31 기보유"/>
              </div>
            </div>
          );
        })}
      </div>
      {!visible.length && <p className="weekly-empty">조건에 맞는 칭호가 없습니다.</p>}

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
