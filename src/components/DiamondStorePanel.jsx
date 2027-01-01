import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIAMOND_ITEMS, DIAMOND_SLOT_LABEL, DIAMOND_SLOT_ORDER, DIAMOND_RARITY_LABEL, DIAMOND_STORE_TABS,
  SKIN_STORE_ITEMS, STORE_ITEM_MAP, formatDiamonds, equippedDiamondsOf, isDiamondOwned, diamondSpentOf,
  userDiamondStore, equippedSkinIdFor,
} from '../lib/diamonds';
import { SKIN_SPECIES, isSpeciesUnlocked } from '../lib/skins';
import { getAvatar } from '../lib/avatars';
import FrameCorners from './FrameCorners';
import DiamondConfirmModal from './DiamondConfirmModal';
import RewardRevealModal from './RewardRevealModal';

const visualIdOf = (item) => item.slot + '-' + String(item.id).replace(/^(bg|aura|frame|particle)_/, '');

/** 스토어 카드·확인팝업 공용 아이템 미리보기 */
export function ItemPreview({ item, avatar }) {
  if (item.slot === 'skin') {
    return (
      <div className={'dp dp-skin dp-skin-' + item.species} aria-hidden="true">
        <img className="dp-skin-art" src={item.thumb} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
      </div>
    );
  }
  const visual = visualIdOf(item);
  const hasArt = !!item.image;
  const showChar = ['bg', 'frame', 'aura', 'particle'].includes(item.slot);
  return (
    <div className={'dp dp-' + visual + (hasArt ? ' has-art' : '') + ' avatar-' + avatar.id} aria-hidden="true">
      {item.slot === 'bg' && hasArt && <img className="dp-bg-art" src={item.image} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {showChar && <img className={'dp-char' + (item.slot === 'bg' && hasArt ? ' is-on-art' : '')} src={avatar.frontUrl} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {item.slot === 'aura' && <i className="dp-aura"/>}
      {item.slot === 'particle' && <i className="dp-particles"><b/><b/><b/><b/><b/><b/></i>}
      {item.slot === 'frame' && <i className={'dp-frame dp-frame-' + String(item.id).replace(/^frame_/, '')}><FrameCorners/></i>}
      {item.slot === 'bg' && !hasArt && <i className="dp-bg-glow"/>}
    </div>
  );
}

/**
 * 💎 다이아 (꾸미기) 스킨샵 — 밝은 로열 블루/화이트
 * - 탭: 스킨(100벌) · 배경 · 프레임 · 오라
 * - 스킨 탭: 동물 필터 칩(전체 + 해금 동물 / 미해금 동물은 🔒 Lv.X 회색 잠금 칩)
 * - 미해금 동물 스킨 카드: 🔒 Lv.XX 해금 필요 오버레이 + 구매 버튼 잠금 (일반 팀원은 maxLevelEver 기준)
 * - v40: 관리자(isAdmin)는 테스트용으로 10종·100벌 전체 해금(effectiveUnlockLevel=100) — 칩·카드·구매/장착 모두 열림, 일반 팀원 로직은 그대로
 * - 구매·장착 버튼 클릭 시 확인 팝업(DiamondConfirmModal)을 거쳐 처리
 */
export default function DiamondStorePanel({
  state, uid, avatarId, earnings, balance, onBuy, onToggle, onEquip, isAdmin = false, seasonLevel = 1, maxLevelEver = 1,
  freeItemIds = [],
}) {
  const [cat, setCat] = useState('skin');
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [confirm, setConfirm] = useState(null); // { kind: 'buy' | 'equip', itemId }
  const [fx, setFx] = useState(null); // { id, kind: 'buy' | 'equip' | 'off', key }
  const [revealEntry, setRevealEntry] = useState(null); // ✨ v30 구매 완료 풀스크린 연출
  const fxKeyRef = useRef(0);
  const fxTimerRef = useRef(null);
  useEffect(() => () => { if (fxTimerRef.current) clearTimeout(fxTimerRef.current); }, []);

  // v40: 관리자 테스트 계정은 10종(최고 Lv.100) 전체 해금 — 일반 팀원은 기존 maxLevelEver 그대로
  const effectiveUnlockLevel = isAdmin ? 100 : maxLevelEver;

  const avatar = getAvatar(avatarId);
  const equipped = useMemo(() => equippedDiamondsOf(state, uid), [state, uid]);
  const spent = useMemo(() => diamondSpentOf(state, uid, freeItemIds), [state, uid, freeItemIds]);
  const store = useMemo(() => userDiamondStore(state, uid), [state, uid]);

  const skins = useMemo(() => (
    speciesFilter === 'all' ? SKIN_STORE_ITEMS : SKIN_STORE_ITEMS.filter((it) => it.species === speciesFilter)
  ), [speciesFilter]);
  const items = useMemo(() => {
    if (cat === 'skin') return skins;
    if (cat === 'aura') return DIAMOND_ITEMS.filter((it) => it.slot === 'aura' || it.slot === 'particle');
    return DIAMOND_ITEMS.filter((it) => it.slot === cat);
  }, [cat, skins]);

  function playFx(id, kind) {
    fxKeyRef.current += 1;
    setFx({ id, kind, key: fxKeyRef.current });
    if (fxTimerRef.current) clearTimeout(fxTimerRef.current);
    fxTimerRef.current = setTimeout(() => setFx(null), kind === 'buy' ? 680 : 320);
  }

  const equippedIdsBySlot = DIAMOND_SLOT_ORDER.reduce((acc, slot) => {
    acc[slot] = equipped[slot] ? equipped[slot].id : '';
    return acc;
  }, {});
  const equippedCount = DIAMOND_SLOT_ORDER.filter((slot) => equippedIdsBySlot[slot] && equipped[slot].price > 0).length
    + Object.keys(store.equippedSkinsBySpecies || {}).length;

  function requestAction(item, mode) {
    if (mode === 'buy') { setConfirm({ kind: 'buy', itemId: item.id }); return; }
    if (mode === 'equip') { setConfirm({ kind: 'equip', itemId: item.id }); return; }
    if (mode === 'equipped') {
      // 장착 중인 유료 아이템을 다시 누르면 기본으로 되돌리기 (확인 없이 즉시)
      const res = onToggle(item.id);
      if (res && res.ok && res.changed) playFx(item.id, res.reverted ? 'off' : 'equip');
    }
  }

  function buildPurchaseReveal(item) {
    const isSkin = item.slot === 'skin';
    return {
      id: 'buy:' + item.id + ':' + Date.now(),
      kind: 'purchase',
      itemId: item.id,
      itemName: item.name,
      slotLabel: isSkin ? (item.speciesName || '스킨') : (DIAMOND_SLOT_LABEL[item.slot] || '아이템'),
      rarity: item.rarity,
      rarityLabel: DIAMOND_RARITY_LABEL[item.rarity] || item.rarity,
      price: item.price,
      imageUrl: isSkin ? (item.image || item.thumb || '') : '',
      preview: isSkin ? null : <ItemPreview item={item} avatar={avatar}/>,
      title: '구매 완료!',
      points: 0, diamonds: 0,
    };
  }

  function confirmAction() {
    if (!confirm) return;
    const itemId = confirm.itemId;
    const kind = confirm.kind;
    setConfirm(null);
    if (kind === 'buy') {
      const res = onBuy(itemId);
      if (res && res.ok) {
        playFx(itemId, 'buy');
        // ✨ v30: 구매 확정 직후 같은 풀스크린 연출로 구매 완료! (+ 바로 장착)
        setRevealEntry(buildPurchaseReveal(STORE_ITEM_MAP[itemId] || res.item));
      }
    } else {
      const res = onToggle(itemId);
      if (res && res.ok && res.changed) playFx(itemId, res.reverted ? 'off' : 'equip');
    }
  }

  const confirmItem = confirm ? STORE_ITEM_MAP[confirm.itemId] || null : null;
  const confirmPreview = confirmItem
    ? (confirmItem.slot === 'skin'
      ? <img src={confirmItem.thumb || confirmItem.image} alt="" loading="lazy" decoding="async" draggable="false"/>
      : <ItemPreview item={confirmItem} avatar={avatar}/>)
    : null;

  return (
    <div className="diamond-store" data-equipped-count={equippedCount} data-store-tab={cat}>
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
            ? '관리자 테스트 계정 · 테스트용 전체 해금 중(10종·100벌) · 캐릭터를 꾸미는 전용 재화예요'
            : '2027-01-01부터 본인 업무일지·신규 칭호·시즌 레벨 실적으로 자동 적립돼요 · 캐릭터를 꾸미는 전용 재화예요'}
        </p>
      </section>

      <div className="diamond-chips diamond-store-tabs" role="tablist" aria-label="꾸미기 카테고리">
        {DIAMOND_STORE_TABS.map((c) => (
          <button type="button" key={c.slot} role="tab" aria-selected={cat === c.slot} className={cat === c.slot ? 'active' : ''} onClick={() => setCat(c.slot)}>{c.label}</button>
        ))}
      </div>

      {cat === 'skin' && (
        <div className="skin-species-chips" role="tablist" aria-label="동물 필터">
          <button type="button" role="tab" aria-selected={speciesFilter === 'all'} className={speciesFilter === 'all' ? 'active' : ''} onClick={() => setSpeciesFilter('all')}>전체</button>
          {SKIN_SPECIES.map((sp) => {
            const unlocked = isSpeciesUnlocked(sp.id, effectiveUnlockLevel);
            if (!unlocked) {
              return (
                <button
                  type="button"
                  key={sp.id}
                  className="is-locked"
                  disabled
                  aria-disabled="true"
                  data-species={sp.id}
                  data-unlocked="false"
                  title={sp.name + ' 캐릭터 Lv.' + sp.unlockLevel + ' 해금 필요'}
                >{sp.name} <em>🔒 Lv.{sp.unlockLevel}</em></button>
              );
            }
            return (
              <button
                type="button"
                key={sp.id}
                role="tab"
                aria-selected={speciesFilter === sp.id}
                className={speciesFilter === sp.id ? 'active' : ''}
                data-species={sp.id}
                data-unlocked="true"
                onClick={() => setSpeciesFilter(sp.id)}
              >{sp.name}</button>
            );
          })}
        </div>
      )}

      <div className={'diamond-grid' + (cat === 'skin' ? ' is-skin-grid' : '')} data-list="store-items">
        {items.map((item) => {
          const owned = isDiamondOwned(state, uid, item.id);
          const isSkin = item.slot === 'skin';
          const skinLocked = isSkin && !isSpeciesUnlocked(item.species || '', effectiveUnlockLevel);
          const isEquipped = isSkin
            ? equippedSkinIdFor(state, uid, item.species) === item.id
            : equippedIdsBySlot[item.slot] === item.id;
          const isDefault = item.price === 0;
          const affordable = balance >= item.price;
          const rarity = String(item.rarity || 'COMMON').toLowerCase();
          let label;
          let mode;
          if (skinLocked) { label = '🔒 Lv.' + item.unlockLevel + ' 해금 필요'; mode = 'unlock-locked'; }
          else if (isEquipped) { label = '장착 중'; mode = 'equipped'; }
          else if (owned) { label = '장착'; mode = 'equip'; }
          else { label = '구매 (' + formatDiamonds(item.price) + '💎)'; mode = affordable ? 'buy' : 'locked'; }
          const disabled = mode === 'unlock-locked' || mode === 'locked' || (mode === 'equipped' && isDefault);
          const fxKind = fx && fx.id === item.id ? fx.kind : '';
          const skinName = isSkin && item.speciesName && item.name.startsWith(item.speciesName + ' · ')
            ? item.name.slice(item.speciesName.length + 3) : item.name;
          return (
            <article
              key={item.id}
              className={
                'diamond-card rarity-' + rarity
                + (isSkin ? ' skin-card' : ' dp-card-' + visualIdOf(item))
                + (isEquipped ? ' is-equipped' : '')
                + (owned ? ' is-owned' : '')
                + (skinLocked ? ' is-unlock-locked' : '')
                + (mode === 'locked' ? ' is-locked' : '')
                + (fxKind ? ' fx-' + fxKind : '')
              }
              data-item-id={item.id}
              data-slot={item.slot}
              data-species={item.species || undefined}
              data-rarity={item.rarity}
              data-locked={skinLocked ? 'true' : undefined}
              data-equip-state={isEquipped ? 'equipped' : owned ? 'owned' : 'unowned'}
              data-sheet360={item.hasSheet360 ? 'true' : undefined}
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
              {isSkin ? (
                <div className="skin-thumb">
                  <img className="skin-thumb-img" src={item.thumb} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
                  {skinLocked && <span className="skin-lock-overlay">🔒 Lv.{item.unlockLevel} 해금 필요</span>}
                  {isEquipped && <span className="skin-eq-ribbon">장착 중</span>}
                  {item.hasSheet360 && <span className="skin-360-badge" title="360° 회전 스킨" aria-label="360° 회전 스킨">360°</span>}
                </div>
              ) : (
                <ItemPreview item={item} avatar={avatar}/>
              )}
              <div className="diamond-card-info">
                <div className="diamond-card-slotrow">
                  <span className={'diamond-slot-badge slot-' + item.slot}>{isSkin ? item.speciesName : DIAMOND_SLOT_LABEL[item.slot]}</span>
                  <em className={'diamond-rarity-tag rarity-' + rarity}>{DIAMOND_RARITY_LABEL[item.rarity]}</em>
                  {isDefault ? <em className="diamond-free-tag">무료</em> : null}
                  {isEquipped ? <em className="diamond-equipped-tag">장착 중</em> : null}
                </div>
                <b>{skinName}</b>
                <em>{item.desc}</em>
              </div>
              <button
                type="button"
                className={'diamond-card-btn is-' + mode}
                disabled={disabled}
                title={mode === 'locked' ? '다이아 ' + formatDiamonds(item.price - balance) + '💎 부족' : mode === 'unlock-locked' ? item.speciesName + ' 캐릭터 Lv.' + item.unlockLevel + ' 해금 필요' : undefined}
                onClick={() => requestAction(item, mode)}
              >
                {label}
              </button>
            </article>
          );
        })}
      </div>
      <p className="diamond-store-foot">스킨은 동물마다 1벌씩 따로 기억돼요 · 배경·프레임·오라·이펙트는 슬롯마다 정확히 1개씩만 장착돼요 · 장착 중인 유료 아이템을 다시 누르면 기본으로 돌아갑니다.</p>

      <DiamondConfirmModal
        open={!!confirm}
        kind={confirm ? confirm.kind : 'buy'}
        item={confirmItem}
        balance={balance}
        preview={confirmPreview}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      />

      {revealEntry && (
        <RewardRevealModal
          entries={[revealEntry]}
          onClose={() => setRevealEntry(null)}
          onEquip={onEquip ? (entry) => { const id = entry && entry.itemId; setRevealEntry(null); if (id) onEquip(id); } : undefined}
        />
      )}
    </div>
  );
}
