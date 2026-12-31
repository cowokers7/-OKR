import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DIAMOND_ITEMS, DIAMOND_SLOT_LABEL, DIAMOND_SLOT_ORDER, DIAMOND_RARITY_LABEL, formatDiamonds, equippedDiamondsOf, isDiamondOwned, diamondSpentOf } from '../lib/diamonds';
import { getAvatar, badgeCssVars } from '../lib/avatars';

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
  const hasArt = !!item.image;
  const showChar = ['bg', 'frame', 'aura', 'particle'].includes(item.slot) || (item.slot === 'badge' && hasArt);
  const badgeClass = item.slot === 'badge' && hasArt ? ' dp-badge-art badge-' + String(item.id).replace(/^badge_/, '') : '';
  return (
    <div className={'dp dp-' + visual + (hasArt ? ' has-art' : '') + badgeClass + ' avatar-' + avatar.id} style={badgeCssVars(avatar.id)} aria-hidden="true">
      {item.slot === 'bg' && hasArt && <img className="dp-bg-art" src={item.image} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {showChar && <img className={'dp-char' + (item.slot === 'bg' && hasArt ? ' is-on-art' : '')} src={avatar.frontUrl} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {item.slot === 'aura' && <i className="dp-aura"/>}
      {item.slot === 'particle' && <i className="dp-particles"><b/><b/><b/><b/><b/><b/></i>}
      {item.slot === 'frame' && <i className="dp-frame"/>}
      {item.slot === 'badge' && hasArt && <img className={'dp-badge-3d badge-' + String(item.id).replace(/^badge_/, '')} src={item.image} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {item.slot === 'badge' && !hasArt && <span className="dp-badge-glyph is-none">—</span>}
      {item.slot === 'bg' && !hasArt && <i className="dp-bg-glow"/>}
    </div>
  );
}

/**
 * 💎 다이아 (꾸미기) 스킨샵 — 다크 네이비 글래스 네온 샵
 * 23종 카탈로그(3D 아레나 배경 10 · 오라 3 · 프레임 3 · 이펙트 3 · 3D 메탈릭 배지 4) · 등급별 네온/골드 홀로그램 카드
 * 구매(N💎) → 장착 → 장착 중 원클릭 토글. 구매 즉시 캐릭터 탭에 실시간 반영.
 * 슬롯(배경·오라·프레임·이펙트·배지)마다 정확히 1개만 장착되며, 슬롯별 색상 배지로 구분한다.
 */
export default function DiamondStorePanel({ state, uid, avatarId, earnings, balance, onBuy, onToggle, isAdmin = false, seasonLevel = 1 }) {
  const [cat, setCat] = useState('all');
  const [fx, setFx] = useState(null); // { id, kind: 'buy' | 'equip' | 'off', key }
  const fxKeyRef = useRef(0);
  const fxTimerRef = useRef(null);
  useEffect(() => () => { if (fxTimerRef.current) clearTimeout(fxTimerRef.current); }, []);

  const avatar = getAvatar(avatarId);
  const equipped = useMemo(() => equippedDiamondsOf(state, uid), [state, uid]);
  const spent = useMemo(() => diamondSpentOf(state, uid), [state, uid]);
  const items = useMemo(() => (cat === 'all' ? DIAMOND_ITEMS : DIAMOND_ITEMS.filter((it) => it.slot === cat)), [cat]);

  function playFx(id, kind) {
    fxKeyRef.current += 1;
    setFx({ id, kind, key: fxKeyRef.current });
    if (fxTimerRef.current) clearTimeout(fxTimerRef.current);
    fxTimerRef.current = setTimeout(() => setFx(null), kind === 'buy' ? 680 : 320);
  }

  // 슬롯별 장착된 id (항상 슬롯당 1개) — 중복 장착 감지용
  const equippedIdsBySlot = DIAMOND_SLOT_ORDER.reduce((acc, slot) => {
    acc[slot] = equipped[slot] ? equipped[slot].id : '';
    return acc;
  }, {});
  const equippedCount = DIAMOND_SLOT_ORDER.filter((slot) => equippedIdsBySlot[slot] && equipped[slot].price > 0).length;

  return (
    <div className="diamond-store" data-equipped-count={equippedCount}>
      <section className="diamond-balance-card" aria-label="보유 다이아와 적립 내역">
        <span className="diamond-shop-kicker">CHAMPIONS · SKIN SHOP</span>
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
          <span>시즌 Lv.{seasonLevel} <b>+{formatDiamonds(earnings.seasonDiamonds || 0)}</b></span>
        </div>
        <p className="diamond-balance-note">
          {isAdmin
            ? '관리자 테스트 계정 · 기존 합산 다이아 잔액을 그대로 유지해요 · 캐릭터를 꾸미는 전용 재화예요'
            : '2027-01-01부터 본인 업무일지·신규 칭호·시즌 레벨 실적으로 자동 적립돼요 · 캐릭터를 꾸미는 전용 재화예요'}
        </p>
      </section>

      <div className="diamond-chips" role="tablist" aria-label="꾸미기 카테고리">
        {CHIPS.map((c) => (
          <button type="button" key={c.slot} role="tab" aria-selected={cat === c.slot} className={cat === c.slot ? 'active' : ''} onClick={() => setCat(c.slot)}>{c.label}</button>
        ))}
      </div>

      <div className="diamond-grid">
        {items.map((item) => {
          const owned = isDiamondOwned(state, uid, item.id);
          // 정규화된 equipped[slot] 1개와 비교 — 같은 슬롯에 다른 아이템이 동시에 '장착 중'이 될 수 없다
          const isEquipped = equippedIdsBySlot[item.slot] === item.id;
          const isDefault = item.price === 0;
          const affordable = balance >= item.price;
          const rarity = String(item.rarity || 'COMMON').toLowerCase();
          let label;
          let mode;
          if (isEquipped) { label = '장착 중'; mode = 'equipped'; }
          else if (owned) { label = '장착'; mode = 'equip'; }
          else { label = '구매 (' + formatDiamonds(item.price) + '💎)'; mode = affordable ? 'buy' : 'locked'; }
          const disabled = mode === 'locked' || (mode === 'equipped' && isDefault);
          const fxKind = fx && fx.id === item.id ? fx.kind : '';
          return (
            <article
              key={item.id}
              className={'diamond-card rarity-' + rarity + ' dp-card-' + visualIdOf(item) + (isEquipped ? ' is-equipped' : '') + (owned ? ' is-owned' : '') + (mode === 'locked' ? ' is-locked' : '') + (fxKind ? ' fx-' + fxKind : '')}
              data-slot={item.slot}
              data-rarity={item.rarity}
              data-equip-state={isEquipped ? 'equipped' : owned ? 'owned' : 'unowned'}
            >
              {fxKind === 'buy' && (
                <span key={fx.key} className="dp-fx-burst" aria-hidden="true">
                  {Array.from({ length: 8 }).map((_, i) => {
                    const rad = ((i * 45 - 90) * Math.PI) / 180;
                    const dx = Math.round(Math.cos(rad) * 46);
                    const dy = Math.round(Math.sin(rad) * 46);
                    return <i key={i} style={{ '--fx-dx': dx + 'px', '--fx-dy': dy + 'px' }}>💎</i>;
                  })}
                </span>
              )}
              {fxKind === 'equip' && <span key={fx.key} className="dp-fx-glow" aria-hidden="true" />}
              <ItemPreview item={item} avatar={avatar}/>
              <div className="diamond-card-info">
                <div className="diamond-card-slotrow">
                  <span className={'diamond-slot-badge slot-' + item.slot}>{DIAMOND_SLOT_LABEL[item.slot]}</span>
                  <em className={'diamond-rarity-tag rarity-' + rarity}>{DIAMOND_RARITY_LABEL[item.rarity]}</em>
                  {isDefault ? <em className="diamond-free-tag">무료</em> : null}
                  {isEquipped ? <em className="diamond-equipped-tag">장착 중</em> : null}
                </div>
                <b>{item.name}</b>
                <em>{item.desc}</em>
              </div>
              <button
                type="button"
                className={'diamond-card-btn is-' + mode}
                disabled={disabled}
                title={mode === 'locked' ? '다이아 ' + formatDiamonds(item.price - balance) + '💎 부족' : undefined}
                onClick={() => {
                  if (mode === 'buy') {
                    const res = onBuy(item.id);
                    if (res && res.ok) playFx(item.id, 'buy');
                  } else if (mode === 'equip' || mode === 'equipped') {
                    const res = onToggle(item.id);
                    if (res && res.ok && res.changed) playFx(item.id, res.reverted ? 'off' : 'equip');
                  }
                }}
              >
                {label}
              </button>
            </article>
          );
        })}
      </div>
      <p className="diamond-store-foot">슬롯(배경·오라·프레임·이펙트·배지)마다 정확히 1개씩만 장착돼요 · 장착 중인 유료 아이템을 다시 누르면 기본으로 돌아갑니다.</p>
    </div>
  );
}
