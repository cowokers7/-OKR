import React, { useMemo, useState } from 'react';
import { DIAMOND_ITEMS, DIAMOND_SLOT_LABEL, DIAMOND_SLOT_ORDER, formatDiamonds, equippedDiamondsOf, isDiamondOwned, diamondSpentOf } from '../lib/diamonds';
import { getAvatar } from '../lib/avatars';

const CHIPS = [
  { label: '전체', slot: 'all' },
  { label: '배경', slot: 'bg' },
  { label: '오라', slot: 'aura' },
  { label: '프레임', slot: 'frame' },
  { label: '이펙트', slot: 'particle' },
  { label: '배지', slot: 'badge' },
];

const visualIdOf = (item) => item.slot + '-' + String(item.id).replace(/^(bg|aura|frame|particle|badge)_/, '');

function ItemPreview({ item, avatar }) {
  const visual = visualIdOf(item);
  const showChar = ['bg', 'frame', 'aura', 'particle'].includes(item.slot);
  return (
    <div className={'dp dp-' + visual} aria-hidden="true">
      {showChar && <img className="dp-char" src={avatar.frontUrl} alt="" loading="lazy" decoding="async" draggable="false"/>}
      {item.slot === 'aura' && <i className="dp-aura"/>}
      {item.slot === 'particle' && <i className="dp-particles"><b/><b/><b/><b/><b/><b/></i>}
      {item.slot === 'frame' && <i className="dp-frame"/>}
      {item.slot === 'badge' && <span className={'dp-badge-glyph' + (item.icon ? '' : ' is-none')}>{item.icon || '—'}</span>}
      {item.slot === 'bg' && <i className="dp-bg-glow"/>}
    </div>
  );
}

/**
 * 💎 다이아 (꾸미기) 샵 — 16종 카탈로그 · 2열 프리뷰 카드
 * 구매(N💎) → 장착 → 장착 중 원클릭 토글. 구매 즉시 캐릭터 탭에 실시간 반영.
 */
export default function DiamondStorePanel({ state, uid, avatarId, earnings, balance, onBuy, onToggle }) {
  const [cat, setCat] = useState('all');
  const avatar = getAvatar(avatarId);
  const equipped = useMemo(() => equippedDiamondsOf(state, uid), [state, uid]);
  const spent = useMemo(() => diamondSpentOf(state, uid), [state, uid]);
  const items = useMemo(() => (cat === 'all' ? DIAMOND_ITEMS : DIAMOND_ITEMS.filter((it) => it.slot === cat)), [cat]);

  return (
    <div className="diamond-store">
      <section className="diamond-balance-card" aria-label="보유 다이아와 적립 내역">
        <div className="diamond-balance-top">
          <div>
            <span>보유 다이아</span>
            <strong><i aria-hidden="true">💎</i>{formatDiamonds(balance)}</strong>
          </div>
          <div className="diamond-balance-meta">
            <small>적립 {formatDiamonds(earnings.total)}💎</small>
            <small>사용 {formatDiamonds(spent)}💎</small>
          </div>
        </div>
        <div className="diamond-earn-grid">
          <span>출근 {earnings.reportDays}일 <b>+{formatDiamonds(earnings.dayDiamonds)}</b></span>
          <span>컨택 {earnings.contacts.toLocaleString('ko-KR')}명 <b>+{formatDiamonds(earnings.contactDiamonds)}</b></span>
          <span>클로즈 {earnings.closes.toLocaleString('ko-KR')}건 <b>+{formatDiamonds(earnings.closeDiamonds)}</b></span>
          <span>칭호 {earnings.titleCount}개 <b>+{formatDiamonds(earnings.titleDiamonds)}</b></span>
        </div>
        <p className="diamond-balance-note">챔피언 지점 업무일지·칭호 실적에서 자동 적립되는 인게임 재화예요 · 회사 비용 0원</p>
      </section>

      <div className="diamond-chips" role="tablist" aria-label="꾸미기 카테고리">
        {CHIPS.map((c) => (
          <button type="button" key={c.slot} role="tab" aria-selected={cat === c.slot} className={cat === c.slot ? 'active' : ''} onClick={() => setCat(c.slot)}>{c.label}</button>
        ))}
      </div>

      <div className="diamond-grid">
        {items.map((item) => {
          const owned = isDiamondOwned(state, uid, item.id);
          const isEquipped = equipped[item.slot] && equipped[item.slot].id === item.id;
          const isDefault = item.price === 0;
          const affordable = balance >= item.price;
          let label;
          let mode;
          if (isEquipped) { label = '장착 중'; mode = 'equipped'; }
          else if (owned) { label = '장착'; mode = 'equip'; }
          else { label = '구매 (' + formatDiamonds(item.price) + '💎)'; mode = affordable ? 'buy' : 'locked'; }
          const disabled = mode === 'locked' || (mode === 'equipped' && isDefault);
          return (
            <article key={item.id} className={'diamond-card dp-card-' + visualIdOf(item) + (isEquipped ? ' is-equipped' : '') + (owned ? ' is-owned' : '') + (mode === 'locked' ? ' is-locked' : '')}>
              <ItemPreview item={item} avatar={avatar}/>
              <div className="diamond-card-info">
                <small>{DIAMOND_SLOT_LABEL[item.slot]}{isDefault ? ' · 무료' : ''}</small>
                <b>{item.name}</b>
                <em>{item.desc}</em>
              </div>
              <button
                type="button"
                className={'diamond-card-btn is-' + mode}
                disabled={disabled}
                title={mode === 'locked' ? '다이아 ' + formatDiamonds(item.price - balance) + '💎 부족' : undefined}
                onClick={() => { if (mode === 'buy') onBuy(item.id); else if (mode === 'equip' || mode === 'equipped') onToggle(item.id); }}
              >
                {label}
              </button>
            </article>
          );
        })}
      </div>
      <p className="diamond-store-foot">슬롯별로 하나씩 동시에 장착돼요 · 장착 중인 유료 아이템을 다시 누르면 기본으로 돌아갑니다.</p>
    </div>
  );
}
