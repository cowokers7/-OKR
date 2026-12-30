import React, { useMemo, useState } from 'react';
import { X, Coins, Check } from 'lucide-react';
import { formatPoints, getTitleRewardPoints, titleRewardState } from '../lib/points';

const RARITY_RANK = { LEGEND: 4, EPIC: 3, RARE: 2, NORMAL: 1 };
const FILTERS = ['전체', '월간', '평생', '획득', '미획득'];

export default function TitleBookPanel({
  members, canBrowse, memberId, onSelectMember, memberName, titles, selectedMonth, todayMonth,
  isSelf, equippedId, onEquip, pointsReady, pointsReason, settings, titleRewards, claimedKeys, baselineIds,
  onClaimTitle, claimBusy,
}) {
  const [filter, setFilter] = useState('전체');
  const [detailId, setDetailId] = useState('');
  const list = titles || [];
  const detail = list.find(t => t.id === detailId) || null;

  const visible = useMemo(() => ([...list]
    .filter(t => filter === '전체' || (filter === '월간' && t.scope === 'monthly') || (filter === '평생' && t.scope === 'lifetime') || (filter === '획득' && t.unlocked) || (filter === '미획득' && !t.unlocked))
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || (!a.unlocked ? b.progress - a.progress : 0) || a.name.localeCompare(b.name, 'ko'))), [list, filter]);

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
        {visible.map(t => {
          const st = stateOf(t);
          return (
            <div className={'title-book-card ' + (t.unlocked ? 'unlocked' : 'locked') + ' rarity-card-' + t.rarity.toLowerCase()} key={t.id}>
              <button type="button" className="title-card-hit" onClick={() => setDetailId(t.id)} aria-haspopup="dialog" aria-label={t.name + ' 칭호 자세히 보기'}>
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
              </button>
              <div className="title-card-foot">
                <RewardBadge title={t} settings={settings} titleRewards={titleRewards}/>
                {t.unlocked && isSelf && (() => {
                  const pts = getTitleRewardPoints(t.id, t.rarity, settings, titleRewards);
                  if (st.claimed) return <span className="title-claim-state done"><Check size={12}/> 수령 완료</span>;
                  if (st.excluded) return <span className="title-claim-state muted">2026-12-31 기보유</span>;
                  if (st.canClaim) return <button type="button" className="title-claim-btn reward-claim-btn" disabled={claimBusy === st.eventKey} onClick={e => onClaimTitle(t, e)}>{claimBusy === st.eventKey ? '처리 중…' : <>보상 받기 <b>+{formatPoints(pts)}P</b></>}</button>;
                  return <span className="title-claim-state muted">{st.reason || '대기'}</span>;
                })()}
              </div>
            </div>
          );
        })}
      </div>
      {!visible.length && <p className="weekly-empty">조건에 맞는 칭호가 없습니다.</p>}

      {detail && (
        <div className="title-inline-detail-bg" onClick={() => setDetailId('')}>
          <div className={'title-detail-sheet title-inline-detail' + (detail.rarity === 'LEGEND' ? ' legend' : '')} role="dialog" aria-modal="true" aria-label={detail.name + ' 칭호 상세'} onClick={e => e.stopPropagation()}>
            <div className="title-detail-head">
              <span className={'title-detail-emoji ' + (detail.unlocked ? detail.tier : '')}>{detail.icon}</span>
              <div className="title-detail-title">
                <b>{detail.name}</b>
                <div className="title-book-tags">
                  <small className={'rarity-' + detail.rarity.toLowerCase()}>{detail.rarity}</small>
                  <small className={detail.scope === 'lifetime' ? 'scope-life' : 'scope-month'}>{detail.scope === 'monthly' ? '월간' : '평생'}</small>
                  <small className={detail.unlocked ? 'title-state-unlocked' : 'title-state-locked'}>{detail.unlocked ? '획득 완료' : '도전 중'}</small>
                </div>
              </div>
              <button type="button" className="title-detail-x" onClick={() => setDetailId('')} aria-label="상세 닫기"><X size={18}/></button>
            </div>
            <p className="title-detail-flavor">{detail.flavor}</p>
            <div className="title-detail-condition"><small>달성 조건</small><b>{detail.condition}</b></div>
            <div className="title-detail-progress">
              <div className="title-progress"><i><em style={{ width: detail.progress + '%' }}/></i><b>{detail.progress}%</b></div>
              <small className="title-hint">{detail.hint}</small>
            </div>
            <div className="title-detail-reward">
              <RewardBadge title={detail} settings={settings} titleRewards={titleRewards}/>
              {detail.unlocked && isSelf && (() => {
                const st = stateOf(detail);
                if (st.claimed) return <span className="title-claim-state done"><Check size={12}/> 수령 완료</span>;
                if (st.excluded) return <span className="title-claim-state muted">2026-12-31 기준 이미 보유</span>;
                if (st.canClaim) { const pts = getTitleRewardPoints(detail.id, detail.rarity, settings, titleRewards); return <button type="button" className="title-claim-btn reward-claim-btn" disabled={claimBusy === st.eventKey} onClick={e => onClaimTitle(detail, e)}>{claimBusy === st.eventKey ? '처리 중…' : <>보상 받기 <b>+{formatPoints(pts)}P</b></>}</button>; }
                return <span className="title-claim-state muted">{st.reason || '대기'}</span>;
              })()}
            </div>
            {detail.unlocked && isSelf && (
              <button type="button" className="title-equip-btn title-detail-equip" onClick={() => onEquip(detail.id)}>{representative && representative.id === detail.id ? '대표 칭호 장착됨' : '대표 칭호로 장착'}</button>
            )}
            <button type="button" className="title-detail-close-btn" onClick={() => setDetailId('')}>닫기</button>
          </div>
        </div>
      )}
    </div>
  );
}

function RewardBadge({ title, settings, titleRewards }) {
  const pts = getTitleRewardPoints(title?.id, title?.rarity, settings, titleRewards);
  return (
    <span className={'title-reward-badge r-' + String(title?.rarity || 'NORMAL').toLowerCase()} title={'해금 보상 ' + formatPoints(pts) + 'P'}>
      <Coins size={11}/> +{formatPoints(pts)}P
    </span>
  );
}
