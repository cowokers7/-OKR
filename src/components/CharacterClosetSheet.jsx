import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check, ShoppingBag, Lock } from 'lucide-react';
import AvatarTurntable from './AvatarTurntable';
import { AvatarPickerBody } from './AvatarPickerModal';
import AmbientWeatherLayer from './AmbientWeatherLayer';
import TapFxOverlay from './TapFxOverlay';
import Nameplate from './Nameplate';
import BgLiveFx from './BgLiveFx';
import { ItemPreview } from './DiamondStorePanel';
import { getAvatar, avatarHeadUrl } from '../lib/avatars';
import { avatarFit, skinFit, fitVars } from '../lib/charScale';
import { DIAMOND_ITEMS, SKIN_STORE_ITEMS, DIAMOND_SLOT_LABEL, equippedSkinIdFor, isDiamondOwned, NAMEPLATE_MAX_LEN, sanitizeNameplateText } from '../lib/diamonds';

// v62: 캐릭터 시트 = [캐릭터](10종 선택) + [보관함](옷장 — 내가 가진 아이템만 갈아입는 곳)
//   · 보관함 4탭: 스킨 · 배경 · 날씨효과 · 탭이펙트 (보유 중인 아이템만 · 무료 기본 포함)
//   · 상단 실시간 캐릭터 프리뷰 — v61 키·발바닥 기준선(charScale) 그대로
//   · 원터치 장착/해제 · 보유 아이템이 0개인 슬롯은 안내 + [스토어 구경하기]
// v73: 로비 '보관함' 버튼 → 이 시트 하나로 통합. 상단 세그먼트 5탭 = 캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트
//   · 캐릭터 탭 = 기존 10종 캐릭터 선택·장착(AvatarPickerBody) 그대로
//   · 나머지 4탭 = 옷장(보유 아이템만 갈아입기) · 기본 진입 탭은 'skin'
// v74: '명패' 탭 추가 → 6탭(캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패) + 명패 문구 직접 입력·저장·실시간 미리보기
// v76: '말풍선' 탭 추가 → 7탭 횡스크롤(캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선)
const WARDROBE_TABS = [
  { slot: 'skin', label: '스킨' },
  { slot: 'bg', label: '배경' },
  { slot: 'ambient', label: '날씨효과' },
  { slot: 'tap_fx', label: '탭이펙트' },
  { slot: 'nameplate', label: '명패' },
  { slot: 'bubble', label: '말풍선' },
];
const CLOSET_TABS = [
  { slot: 'character', label: '캐릭터' },
  ...WARDROBE_TABS,
];

const BG_LIVE = { bg_award_stage: 'award', bg_paris_terrace: 'paris' };

export default function CharacterClosetSheet({
  open, initialTab = 'skin', onClose,
  avatarId, memberName, seasonStats, maxLevelEver, isAdmin = false, shortLabel,
  onPickAvatar, diamondStore, uid, equipped, onToggle, onGoStore,
  nameplateText = '', teamName = '', onSaveNameplateText,
  // v75.1: 로비 명패 위치가 옮겨진 상태와 '기본 위치로' 되돌리기 핸들러
  nameplatePos = null, onSaveNameplatePos,
}) {
  const [tab, setTab] = useState(initialTab || 'skin');
  const closetTabsRef = useRef(null);
  // v76: 보관함 7탭 횡스크롤 — 선택한 탭이 항상 화면 가운데로 부드럽게 정렬
  useEffect(() => {
    if (!open) return;
    const box = closetTabsRef.current;
    const el = box && box.querySelector('button.active');
    if (el && typeof el.scrollIntoView === 'function') {
      try { el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch { /* noop */ }
    }
  }, [tab, open]);
  const cat = tab === 'character' ? 'skin' : tab;
  const [busyId, setBusyId] = useState('');
  const [flash, setFlash] = useState(null);
  const flashTimerRef = useRef(0);
  const [tapFx, setTapFx] = useState(null);
  const tapSeqRef = useRef(0);
  const [npDraft, setNpDraft] = useState('');
  const [npBusy, setNpBusy] = useState(false);
  const [npPosBusy, setNpPosBusy] = useState(false);

  useEffect(() => { if (open) { setTab(initialTab || 'skin'); setFlash(null); setBusyId(''); setNpBusy(false); setNpPosBusy(false); } }, [open, initialTab]);
  // v74: 문구 저장 후 nameplateText 가 갱신돼도 탭을 초기화하지 않는다 — 입력값만 저장된 값으로 동기화
  useEffect(() => { if (open) setNpDraft(sanitizeNameplateText(nameplateText)); }, [open, nameplateText]);
  useEffect(() => () => { if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current); }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const avatar = getAvatar(avatarId);
  const species = avatar.id;
  const st = useMemo(() => equipped || {}, [equipped]);
  const bgItem = st.bg || null;
  const ambientItem = st.ambient || null;
  const tapFxItem = st.tap_fx || null;
  const nameplateItem = st.nameplate || null;
  const skin = st.skin || null;
  const npFallback = teamName || memberName || 'CHAMPIONS';
  const bgImage = bgItem && bgItem.image ? bgItem.image : '';
  const bgLive = bgItem && BG_LIVE[bgItem.id] ? BG_LIVE[bgItem.id] : '';
  const skinSheet360 = skin && skin.hasSheet360 && skin.sheetUrl ? skin.sheetUrl : '';
  const arrowSkinId = equippedSkinIdFor(diamondStore, uid, species) || '';

  const ownedSkins = useMemo(
    () => SKIN_STORE_ITEMS.filter((it) => it.species === species && isDiamondOwned(diamondStore, uid, it.id)),
    [diamondStore, uid, species],
  );
  const otherOwnedSkins = useMemo(
    () => SKIN_STORE_ITEMS.filter((it) => it.species !== species && isDiamondOwned(diamondStore, uid, it.id)).length,
    [diamondStore, uid, species],
  );
  const ownedItems = useMemo(() => {
    if (cat === 'skin') return ownedSkins;
    return DIAMOND_ITEMS.filter((it) => it.slot === cat && isDiamondOwned(diamondStore, uid, it.id));
  }, [cat, diamondStore, uid, ownedSkins]);

  const equippedIdOf = (slot) => {
    if (slot === 'skin') return arrowSkinId;
    return st[slot] ? st[slot].id : '';
  };
  const eqId = equippedIdOf(cat);

  const showFlash = (text, ok = true) => {
    setFlash({ text, ok });
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(null), 1900);
  };

  const runToggle = async (itemId, label) => {
    if (!itemId || busyId) return;
    setBusyId(itemId);
    try {
      const res = await Promise.resolve(onToggle ? onToggle(itemId) : null);
      if (res && res.ok === false) { showFlash((res && res.message) || '지금은 바꿀 수 없어요', false); return; }
      if (res && res.changed === false) { showFlash('이미 장착 중이에요', true); return; }
      showFlash(res && res.reverted ? label + ' 해제했어요' : label + ' 장착했어요', true);
    } catch (e) {
      showFlash('잠시 문제가 생겼어요. 다시 시도해 주세요.', false);
    } finally {
      setBusyId('');
    }
  };

  const fireTapFx = (e) => {
    if (!tapFxItem || !e) return;
    tapSeqRef.current += 1;
    setTapFx({ key: tapSeqRef.current, x: e.clientX, y: e.clientY, item: tapFxItem });
  };

  const saveNameplateText = async () => {
    if (npBusy) return;
    const clean = sanitizeNameplateText(npDraft);
    setNpDraft(clean);
    setNpBusy(true);
    try {
      const res = await Promise.resolve(onSaveNameplateText ? onSaveNameplateText(clean) : null);
      if (res && res.ok === false) { showFlash((res && res.message) || '저장할 수 없어요', false); return; }
      showFlash(clean ? '명패 문구를 저장했어요' : '명패 문구를 비웠어요 · 팀명이 보여요', true);
    } catch (e) {
      showFlash('잠시 문제가 생겼어요. 다시 시도해 주세요.', false);
    } finally {
      setNpBusy(false);
    }
  };

  // v75.1: 로비에서 명패를 옮겨 둔 상태면 '기본 위치로' 로 언제든 하단 중앙 기본 자리로 되돌린다
  const npHasCustomPos = !!(nameplatePos && nameplatePos.x != null && nameplatePos.y != null);
  const resetNameplatePos = async () => {
    if (npPosBusy) return;
    setNpPosBusy(true);
    try {
      const res = await Promise.resolve(onSaveNameplatePos ? onSaveNameplatePos(null, null) : null);
      if (res && res.ok === false) { showFlash((res && res.message) || '기본 위치로 되돌리지 못했어요', false); return; }
      showFlash('명패를 기본 위치로 되돌렸어요', true);
    } catch (e) {
      showFlash('잠시 문제가 생겼어요. 다시 시도해 주세요.', false);
    } finally {
      setNpPosBusy(false);
    }
  };

  if (!open) return null;

  const totalOwned = ownedSkins.length + DIAMOND_ITEMS.filter((it) => (it.slot === 'bg' || it.slot === 'ambient' || it.slot === 'tap_fx' || it.slot === 'nameplate' || it.slot === 'bubble') && isDiamondOwned(diamondStore, uid, it.id)).length;

  const preview = (
    <section
      className={'closet-preview' + (bgImage ? ' has-bg' : '') + (bgLive ? ' bg-live bg-live-' + bgLive : '')}
      data-preview-bg={bgItem ? bgItem.id : ''}
      style={bgImage ? { backgroundImage: 'url(' + bgImage + ')' } : undefined}
      aria-label={memberName ? memberName + ' 캐릭터 미리보기' : '캐릭터 미리보기'}
    >
      {bgLive && <BgLiveFx live={bgLive} variant="preview" />}
      <AmbientWeatherLayer item={ambientItem} variant="preview" part="back" />
      <div
        className={'closet-char-wrap avatar-' + avatar.id + (skin ? (skinSheet360 ? ' has-skin-360' : ' has-skin') : '')}
        onClick={fireTapFx}
        role="presentation"
      >
        {skin && skinSheet360 ? (
          <AvatarTurntable
            key={skin.id}
            avatarId={avatar.id}
            skinId={skin.id}
            sheetSrc={skinSheet360}
            frontSrc={skin.image}
            label={(memberName || avatar.name) + ' ' + skin.name + ' 스킨'}
            interactive={false}
            showHint={false}
          />
        ) : skin ? (
          <img className="closet-skin-img char-norm" style={fitVars(skinFit(skin.id)?.front)} src={skin.image} alt="" draggable="false" decoding="async" />
        ) : (
          <AvatarTurntable key={'av-' + avatar.id} avatarId={avatar.id} label={(memberName || avatar.name) + ' 캐릭터'} interactive={false} showHint={false} />
        )}
        <span className="closet-contact-shadow" aria-hidden="true" />
      </div>
      <AmbientWeatherLayer item={ambientItem} variant="preview" part="front" />
      <TapFxOverlay burst={tapFx} onDone={(k) => setTapFx((prev) => (prev && prev.key === k ? null : prev))} />
      {nameplateItem && (
        <div className="closet-nameplate-layer">
          <Nameplate item={nameplateItem} text={npDraft || nameplateText} fallback={npFallback} variant="preview" />
        </div>
      )}
      <div className="closet-preview-chips" aria-hidden="true">
        <span>{bgItem ? bgItem.name : '기본 배경'}</span>
        {ambientItem && <span>{ambientItem.name}</span>}
        {skin && <span>{skin.name}</span>}
      </div>
    </section>
  );

  const wardrobe = (
    <div className="closet-wardrobe" data-closet-tab={cat}>
      {preview}
      <div className="closet-wardrobe-head">
        <div>
          <b>내 보관함 <small>옷장</small></b>
          <span>가진 아이템 {totalOwned}개 · 눌러서 바로 갈아입어요</span>
        </div>
        <button type="button" className="closet-store-link" onClick={() => onGoStore && onGoStore(cat === 'skin' ? 'skins' : cat)}>
          <ShoppingBag size={14} aria-hidden="true"/><span>스토어</span>
        </button>
      </div>
      {flash && <div className={'closet-flash' + (flash.ok ? '' : ' is-error')} role="status">{flash.text}</div>}

      {cat === 'nameplate' && (
        <section className="np-editor" data-np-editor="1" aria-label="명패 문구 직접 입력">
          <div className="np-editor-head">
            <b>명패 문구</b>
            <span><em>{npDraft.length}</em>/{NAMEPLATE_MAX_LEN}자 · 비워 두면 팀명이 보여요</span>
          </div>
          <div className="np-editor-preview">
            <Nameplate item={nameplateItem} text={npDraft} fallback={npFallback} variant="editor" />
          </div>
          <div className="np-editor-row">
            <input
              className="np-editor-input"
              type="text"
              value={npDraft}
              maxLength={NAMEPLATE_MAX_LEN}
              onChange={(e) => setNpDraft(e.target.value.replace(/[\r\n\t]/g, ' ').slice(0, NAMEPLATE_MAX_LEN))}
              placeholder={npFallback}
              aria-label="명패 문구 입력 (최대 12자)"
              autoComplete="off"
              spellCheck="false"
            />
            <button
              type="button"
              className="np-editor-save"
              disabled={npBusy || sanitizeNameplateText(npDraft) === sanitizeNameplateText(nameplateText)}
              onClick={saveNameplateText}
            >{npBusy ? '저장 중' : '저장'}</button>
          </div>
          {npHasCustomPos && (
            <div className="np-editor-pos" data-np-pos-reset="1">
              <span>지금은 로비에서 옮긴 위치에 있어요</span>
              <button type="button" className="np-editor-pos-reset" disabled={npPosBusy} onClick={resetNameplatePos}>{npPosBusy ? '되돌리는 중' : '기본 위치로'}</button>
            </div>
          )}
        </section>
      )}

      {cat === 'skin' && (
        <div className="closet-grid" data-closet-list="skin">
          <article className={'closet-card closet-card-base' + (eqId === '' ? ' is-equipped' : '')} data-item-id="" data-equip-state={eqId === '' ? 'equipped' : 'owned'}>
            <div className="closet-thumb closet-thumb-base">
              <img className="closet-base-img char-norm" style={fitVars(avatarFit(avatar.id).front)} src={avatar.frontUrl} alt="" loading="lazy" decoding="async" draggable="false"/>
            </div>
            <div className="closet-card-info">
              <b>기본 모습</b>
              <em>무료 · {avatar.name} 본연의 모습</em>
            </div>
            <button
              type="button"
              className={'closet-card-btn' + (eqId === '' ? ' is-equipped' : '')}
              disabled={eqId === '' || !!busyId}
              onClick={() => runToggle(eqId, '스킨')}
            >{eqId === '' ? '장착 중' : '장착'}</button>
          </article>
          {ownedSkins.map((item) => {
            const isEquipped = eqId === item.id;
            return (
              <article key={item.id} className={'closet-card' + (isEquipped ? ' is-equipped' : '')} data-item-id={item.id} data-equip-state={isEquipped ? 'equipped' : 'owned'}>
                <div className="closet-thumb">
                  <img className="closet-skin-img char-norm" style={fitVars(skinFit(item.id)?.front)} src={item.image} alt="" loading="lazy" decoding="async" draggable="false"/>
                  {isEquipped && <span className="closet-ribbon">장착 중</span>}
                </div>
                <div className="closet-card-info">
                  <span className={'closet-rarity tag-' + String(item.rarity || '').toLowerCase()}>{item.rarity}</span>
                  <b>{item.name}</b>
                  <em>{item.desc}</em>
                </div>
                <button
                  type="button"
                  className={'closet-card-btn' + (isEquipped ? ' is-equipped' : '')}
                  disabled={!!busyId}
                  onClick={() => runToggle(item.id, item.name)}
                >{isEquipped ? '해제' : '장착'}</button>
              </article>
            );
          })}
          {otherOwnedSkins > 0 && (
            <p className="closet-note">다른 동물 스킨 {otherOwnedSkins}벌은 위 <b>캐릭터</b> 탭에서 동물을 바꾸면 바로 갈아입을 수 있어요.</p>
          )}
        </div>
      )}

      {cat !== 'skin' && ownedItems.length > 0 && (
        <div className="closet-grid" data-closet-list={cat}>
          {ownedItems.map((item) => {
            const isEquipped = eqId === item.id;
            const isDefault = item.price === 0;
            const rar = String(item.rarity || 'COMMON').toLowerCase();
            const label = isEquipped ? (isDefault ? '장착 중' : '해제') : '장착';
            return (
              <article key={item.id} className={'closet-card' + (isEquipped ? ' is-equipped' : '') + (isDefault ? ' is-default' : '')} data-item-id={item.id} data-equip-state={isEquipped ? 'equipped' : 'owned'}>
                <ItemPreview item={item} avatar={avatar} nameplateText={npDraft || nameplateText} nameplateFallback={npFallback}/>
                <div className="closet-card-info">
                  <span className={'closet-rarity tag-' + rar}>{DIAMOND_SLOT_LABEL[item.slot]}</span>
                  <b>{item.name}</b>
                  <em>{item.desc}</em>
                </div>
                <button
                  type="button"
                  className={'closet-card-btn' + (isEquipped ? ' is-equipped' : '')}
                  disabled={(isEquipped && isDefault) || !!busyId}
                  onClick={() => runToggle(item.id, item.name)}
                >{label}</button>
              </article>
            );
          })}
        </div>
      )}

      {cat !== 'skin' && ownedItems.length === 0 && cat !== 'nameplate' && (
        <div className="closet-empty" role="status">
          <span className="closet-empty-ico" aria-hidden="true"><Lock size={20}/></span>
          <b>아직 보유한 아이템이 없어요</b>
          <p>{WARDROBE_TABS.find((t) => t.slot === cat).label}는 스토어에서 살 수 있어요. 일지를 남기면 다이아가 쌓여요.</p>
          <button type="button" className="primary closet-empty-btn" onClick={() => onGoStore && onGoStore(cat)}>
            <ShoppingBag size={15} aria-hidden="true"/><span>스토어 구경하기</span>
          </button>
        </div>
      )}

      <p className="closet-foot">
        스킨은 동물마다 한 벌씩, 배경·날씨효과·탭이펙트·명패·말풍선은 종류마다 하나씩 장착돼요. 새 아이템은 <b>스토어</b>에서 사고, 여기서는 가진 아이템만 갈아입어요.
      </p>
    </div>
  );

  const sheet = (
    <div className="v3-sheet-bg closet-sheet-bg" role="presentation" onClick={onClose}>
      <section className="v3-fullsheet closet-sheet" role="dialog" aria-modal="true" aria-label="보관함" onClick={(e) => e.stopPropagation()}>
        <header className="v3-sheet-head closet-sheet-head">
          <div className="v3-sheet-title">
            <span className="v3-sheet-icon closet-head-avatar" aria-hidden="true"><img src={avatarHeadUrl(avatar.id)} alt="" draggable="false" decoding="async"/></span>
            <div>
              <span className="v3-kicker">CHAMPIONS · LOCKER</span>
              <h2>보관함</h2>
            </div>
          </div>
          <button type="button" className="v3-sheet-close" onClick={onClose} aria-label="닫기"><X size={26}/></button>
        </header>
        <div className="closet-segment closet-segment-7" role="tablist" aria-label="보관함 7탭: 캐릭터 · 스킨 · 배경 · 날씨효과 · 탭이펙트 · 명패 · 말풍선" ref={closetTabsRef}>
          {CLOSET_TABS.map((t) => (
            <button
              type="button" key={t.slot} role="tab" aria-selected={tab === t.slot}
              className={'closet-seg-btn' + (tab === t.slot ? ' active' : '')}
              data-closet-seg={t.slot}
              onClick={(e) => {
                setTab(t.slot);
                if (e.currentTarget && typeof e.currentTarget.scrollIntoView === 'function') {
                  try { e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch { /* noop */ }
                }
              }}
            >{t.label}</button>
          ))}
        </div>
        <div className="v3-sheet-body closet-sheet-body">
          {tab === 'character' ? (
            <div className="closet-picker" data-closet-tab="character">
              <AvatarPickerBody
                currentId={avatar.id}
                onPick={(id) => { if (onPickAvatar) onPickAvatar(id); }}
                memberName={memberName}
                seasonStats={seasonStats}
                maxLevelEver={maxLevelEver}
                isAdmin={isAdmin}
                shortLabel={shortLabel}
              />
            </div>
          ) : wardrobe}
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
