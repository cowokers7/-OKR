import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIAMOND_ITEMS, DIAMOND_SLOT_LABEL, DIAMOND_SLOT_ORDER, DIAMOND_RARITY_LABEL, DIAMOND_STORE_TABS,
  SKIN_STORE_ITEMS, STORE_ITEM_MAP, formatDiamonds, equippedDiamondsOf, isDiamondOwned, diamondSpentOf,
  userDiamondStore, equippedSkinIdFor,
} from '../lib/diamonds';
import { SKIN_SPECIES, isSpeciesUnlocked } from '../lib/skins';
import { getAvatar } from '../lib/avatars';
import { avatarFit, skinFit, fitVars } from '../lib/charScale';
import DiamondConfirmModal from './DiamondConfirmModal';
import BuyEquipModal from './BuyEquipModal';
import AmbientWeatherLayer from './AmbientWeatherLayer';
import { TapFxPreview } from './TapFxOverlay';
import Nameplate from './Nameplate';
import Bubble, { BUBBLE_ART_FALLBACK } from './Bubble';
import BgLiveFx from './BgLiveFx';

const visualIdOf = (item) => item.slot + '-' + (item.art || item.id);

/** 스토어 카드·확인팝업 공용 아이템 미리보기 (v60: 배경 사진 썸네일 · 날씨효과 미니 라이브 · 탭이펙트 미니 프리뷰 · v74: 명패 아트) */
export function ItemPreview({ item, avatar, nameplateText = '', nameplateFallback = '' }) {
  const avFit = fitVars(avatarFit(avatar.id).front);
  if (item.slot === 'skin') {
    return (
      <div className={'dp dp-skin dp-skin-' + item.species} aria-hidden="true">
        <img className="dp-skin-art char-norm" style={fitVars(skinFit(item.id)?.thumb)} src={item.thumb} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
      </div>
    );
  }
  if (item.slot === 'tap_fx') return <TapFxPreview item={item} avatar={avatar}/>;
  const rar = String(item.rarity || 'COMMON').toLowerCase();
  if (item.slot === 'nameplate') {
    return (
      <div className={'dp dp-nameplate-preview np-prev-' + (item.art || 'white_acrylic') + ' np-prev-' + rar} aria-hidden="true">
        <span className="np-prev-glow"/>
        <Nameplate item={item} text={nameplateText} fallback={nameplateFallback || '챔피언 지점'} variant="card"/>
      </div>
    );
  }
  // v76: 말풍선 디자인 미리보기 — 카드·보관함·확인/장착 모달 공용
  if (item.slot === 'bubble') {
    return (
      <div className={'dp dp-bubble-preview bq-prev-' + (item.art || BUBBLE_ART_FALLBACK) + ' bq-prev-' + rar} aria-hidden="true">
        <span className="bq-prev-glow"/>
        <Bubble item={item} variant="card"/>
      </div>
    );
  }
  if (item.slot === 'ambient') {
    return (
      <div className={'dp dp-ambient-preview art-' + (item.art || 'soft_dust') + ' tier-' + rar + ' avatar-' + avatar.id} aria-hidden="true">
        <AmbientWeatherLayer item={item} variant="preview" part="back" />
        <img className="dp-char dp-amb-char char-norm" style={avFit} src={avatar.frontUrl} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
        <AmbientWeatherLayer item={item} variant="preview" part="front" />
      </div>
    );
  }
  // 배경: 실제 사진 썸네일 + 그 바닥에 선 캐릭터 + 접지 그림자
  const hasArt = !!item.image;
  const live = item.id === 'bg_award_stage' ? 'award' : (item.id === 'bg_paris_terrace' ? 'paris' : '');
  return (
    <div className={'dp dp-bgcard dp-' + visualIdOf(item) + ' slot-bg' + (hasArt ? ' has-art' : '') + (live ? ' bg-live bg-live-' + live : '') + ' avatar-' + avatar.id} aria-hidden="true">
      {hasArt && <img className="dp-bg-art" src={item.image} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>}
      {live && <BgLiveFx live={live} variant="card" />}
      {!hasArt && <i className="dp-bg-glow"/>}
      <img className="dp-char is-on-art char-norm" style={avFit} src={avatar.frontUrl} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
      <span className="dp-contact" aria-hidden="true"/>
    </div>
  );
}

/**
 * 💎 다이아 (꾸미기) 스킨샵 — 밝은 로열 블루/화이트
 * - 탭: 스킨(100벌) · 배경 · 오라 (v57: 프레임 삭제)
 * - 스킨 탭: 동물 필터 칩(전체 + 해금 동물 / 미해금 동물은 🔒 Lv.X 회색 잠금 칩)
 * - 미해금 동물 스킨 카드: 🔒 Lv.XX 해금 필요 오버레이 + 구매 버튼 잠금 (일반 팀원은 maxLevelEver 기준)
 * - v40: 관리자(isAdmin)는 테스트용으로 10종·100벌 전체 해금(effectiveUnlockLevel=100) — 칩·카드·구매/장착 모두 열림, 일반 팀원 로직은 그대로
 * - 구매·장착 버튼 클릭 시 확인 팝업(DiamondConfirmModal)을 거쳐 처리
 */
export default function DiamondStorePanel({
  state, uid, avatarId, earnings, balance, onBuy, onToggle, onEquip, onSkipEquip, isAdmin = false, seasonLevel = 1, maxLevelEver = 1,
  freeItemIds = [], initialCat = '', nameplateText = '', nameplateFallback = '',
}) {
  const [cat, setCat] = useState('skin');
  const storeTabsRef = useRef(null);
  // v62: 보관함에서 [스토어 구경하기] 로 들어오면 그 슬롯 탭(배경·날씨효과·탭이펙트)을 바로 열어 준다
  useEffect(() => {
    if (initialCat && DIAMOND_STORE_TABS.some((t) => t.slot === initialCat)) setCat(initialCat);
  }, [initialCat]);
  // v76: 6탭 횡스크롤 — 선택한 탭이 항상 화면 가운데로 부드럽게 정렬
  useEffect(() => {
    const box = storeTabsRef.current;
    const el = box && box.querySelector('button.active');
    if (el && typeof el.scrollIntoView === 'function') {
      try { el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch { /* noop */ }
    }
  }, [cat]);
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [confirm, setConfirm] = useState(null); // { kind: 'buy' | 'equip', itemId }
  const [fx, setFx] = useState(null); // { id, kind: 'buy' | 'equip' | 'off', key }
  const [buyEquip, setBuyEquip] = useState(null); // v59 구매 직후 "지금 바로 장착할까요?" 모달 { itemId, prevId }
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
  const equippedCount = DIAMOND_SLOT_ORDER.filter((slot) => equipped[slot] && equipped[slot].price > 0).length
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

  function buildBuyPreview(item) {
    if (item.slot === 'skin') {
      return <img className="beq-skin-img char-norm" style={fitVars(skinFit(item.id)?.thumb)} src={item.thumb || item.image} alt="" loading="lazy" decoding="async" draggable="false"/>;
    }
    return <ItemPreview item={item} avatar={avatar} nameplateText={nameplateText} nameplateFallback={nameplateFallback}/>;
  }

  async function confirmAction() {
    if (!confirm) return;
    const itemId = confirm.itemId;
    const kind = confirm.kind;
    setConfirm(null);
    if (kind === 'buy') {
      // v59: 구매 직전 장착 상태를 기억해 두고, "나중에" 선택 시 그 상태로 되돌린다
      const buyItem = STORE_ITEM_MAP[itemId];
      const prevId = buyItem
        ? (buyItem.slot === 'skin'
          ? equippedSkinIdFor(state, uid, buyItem.species)
          : ((equipped[buyItem.slot] && equipped[buyItem.slot].id) || ''))
        : '';
      const res = await Promise.resolve(onBuy(itemId));
      if (res && res.ok) {
        playFx(itemId, 'buy');
        // v59: 구매 완료 직후 "지금 바로 장착할까요?" 모달 ([나중에] / [바로 장착])
        setBuyEquip({ itemId, prevId: prevId || '' });
      }
    } else {
      const res = onToggle(itemId);
      if (res && res.ok && res.changed) playFx(itemId, res.reverted ? 'off' : 'equip');
    }
  }

  function handleBuyEquipLater() {
    const be = buyEquip;
    setBuyEquip(null);
    if (be && onSkipEquip) onSkipEquip(be.itemId, be.prevId || '');
  }

  function handleBuyEquipNow() {
    const be = buyEquip;
    setBuyEquip(null);
    if (!be) return;
    playFx(be.itemId, 'equip');
    if (onEquip) onEquip(be.itemId);
  }

  const confirmItem = confirm ? STORE_ITEM_MAP[confirm.itemId] || null : null;
  const confirmPreview = confirmItem
    ? (confirmItem.slot === 'skin'
      ? <img className="char-norm" style={fitVars(skinFit(confirmItem.id)?.thumb)} src={confirmItem.thumb || confirmItem.image} alt="" loading="lazy" decoding="async" draggable="false"/>
      : <ItemPreview item={confirmItem} avatar={avatar} nameplateText={nameplateText} nameplateFallback={nameplateFallback}/>)
    : null;
  const buyEquipItem = buyEquip ? STORE_ITEM_MAP[buyEquip.itemId] || null : null;
  const buyEquipPreview = buyEquipItem ? buildBuyPreview(buyEquipItem) : null;

  return (
    <div className="diamond-store" data-equipped-count={equippedCount} data-store-tab={cat}>
      <section className="diamond-balance-card" aria-label="보유 다이아와 적립 내역">
        <span className="diamond-shop-kicker">CHAMPIONS · STYLE SHOP</span>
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
            ? '관리자 전체 미리보기 · 10종·100벌 모두 선택 가능'
            : '일지·칭호·시즌 레벨 실적에 따라 다이아가 쌓여요. 캐릭터 꾸미는 데 써요.'}
        </p>
      </section>

      <div className="diamond-chips diamond-store-tabs" role="tablist" aria-label="꾸미기 카테고리 (6탭: 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선)" data-tab-count={DIAMOND_STORE_TABS.length} ref={storeTabsRef}>
        {DIAMOND_STORE_TABS.map((c) => (
          <button
            type="button" key={c.slot} role="tab" aria-selected={cat === c.slot}
            className={cat === c.slot ? 'active' : ''} data-store-seg={c.slot}
            onClick={(e) => {
              setCat(c.slot);
              if (e.currentTarget && typeof e.currentTarget.scrollIntoView === 'function') {
                try { e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch { /* noop */ }
              }
            }}
          >{c.label}</button>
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
                  title={sp.name + ' 캐릭터는 Lv.' + sp.unlockLevel + '에서 열려요'}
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
          if (skinLocked) { label = '🔒 Lv.' + item.unlockLevel + ' 해금'; mode = 'unlock-locked'; }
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
                  <img className="skin-thumb-img char-norm" style={fitVars(skinFit(item.id)?.thumb)} src={item.thumb} alt="" loading="lazy" decoding="async" fetchpriority="low" draggable="false"/>
                  {skinLocked && <span className="skin-lock-overlay">🔒 Lv.{item.unlockLevel} 해금</span>}
                  {isEquipped && <span className="skin-eq-ribbon">장착 중</span>}
                  {item.hasSheet360 && <span className="skin-360-badge" title="360° 회전 스킨" aria-label="360° 회전 스킨">360°</span>}
                </div>
              ) : (
                <ItemPreview item={item} avatar={avatar} nameplateText={nameplateText} nameplateFallback={nameplateFallback}/>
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
                title={mode === 'locked' ? formatDiamonds(item.price - balance) + '💎 더 있으면 살 수 있어요' : mode === 'unlock-locked' ? item.speciesName + ' 캐릭터는 Lv.' + item.unlockLevel + '에서 열려요' : undefined}
                onClick={() => requestAction(item, mode)}
              >
                {label}
              </button>
            </article>
          );
        })}
      </div>
      <p className="diamond-store-foot">스킨은 동물마다 한 벌씩 따로 장착돼요. 배경·날씨효과·탭이펙트·명패·말풍선은 종류마다 하나씩 장착돼요. 장착 중인 유료 아이템을 한 번 더 누르면 기본으로 돌아가요.</p>

      <DiamondConfirmModal
        open={!!confirm}
        kind={confirm ? confirm.kind : 'buy'}
        item={confirmItem}
        balance={balance}
        preview={confirmPreview}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      />

      {buyEquipItem && (
        <BuyEquipModal
          open={!!buyEquip}
          item={buyEquipItem}
          preview={buyEquipPreview}
          balance={balance}
          onLater={handleBuyEquipLater}
          onEquipNow={handleBuyEquipNow}
        />
      )}
    </div>
  );
}
