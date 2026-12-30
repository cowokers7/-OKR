import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Coins, Receipt, PackageCheck, Pencil, Trash2 } from 'lucide-react';
import { formatPoints, pointErrorMessage, shopItemState } from '../lib/points';

export const SHOP_CATEGORIES = ['카페·간식', '현장템', '외식·배달', '테크·생활', '프리미엄', '기타'];
const SHOP_CATEGORY_RULES = [
  ['프리미엄', ['프리미엄', '전설 보상', '전설보상']],
  ['현장템', ['현장템']],
  ['카페·간식', ['카페', '편의점', '간식', '음료', '생수']],
  ['외식·배달', ['외식', '배달', '치킨', '피자', '베이커리', '디저트', '문화']],
  ['테크·생활', ['테크', '생활', '건강', '뷰티']],
];

/** 상품 카테고리 자동 분류: item.category 우선, 없으면 description·name 키워드로 매핑 */
export function inferShopCategory(item) {
  const raw = String(item?.category || '').trim();
  if (raw) {
    if (SHOP_CATEGORIES.includes(raw)) return raw;
    for (const [label, words] of SHOP_CATEGORY_RULES) if (words.some(w => raw.includes(w))) return label;
  }
  const text = `${item?.description || ''} ${item?.name || ''}`;
  for (const [label, words] of SHOP_CATEGORY_RULES) if (words.some(w => text.includes(w))) return label;
  return '기타';
}

/** 고른 카테고리를 설명 앞머리에 자연스럽게 반영(이미 같은 카테고리로 시작하면 그대로 둠) */
export function applyShopCategoryToDescription(description, category) {
  const desc = String(description || '').trim();
  const cat = String(category || '').trim();
  const rule = SHOP_CATEGORY_RULES.find(([label]) => label === cat);
  if (!rule) return desc;
  if (!desc) return cat;
  const head = desc.replace(/^\[[^\]]*\]\s*/, '').replace(/^[\s·:|-]+/, '');
  if (rule[1].some(w => head.startsWith(w))) return desc;
  return `${cat} · ${desc}`;
}

const SHOP_CATEGORY_THEMES = {
  '카페·간식': { bg: 'linear-gradient(135deg, #FFF3E0, #FDE2B8)', glow: 'rgba(245,158,11,.24)', ink: '#7C3A0B', pillBg: 'rgba(255,255,255,.72)', pillInk: '#92400E' },
  '현장템': { bg: 'linear-gradient(135deg, #E0F2FE, #BAE6FD)', glow: 'rgba(14,165,233,.24)', ink: '#0C4A6E', pillBg: 'rgba(255,255,255,.72)', pillInk: '#0369A1' },
  '외식·배달': { bg: 'linear-gradient(135deg, #FFE4E6, #FED7AA)', glow: 'rgba(251,113,133,.24)', ink: '#9F1239', pillBg: 'rgba(255,255,255,.72)', pillInk: '#BE123C' },
  '테크·생활': { bg: 'linear-gradient(135deg, #E0E7FF, #CBD5E1)', glow: 'rgba(99,102,241,.24)', ink: '#312E81', pillBg: 'rgba(255,255,255,.72)', pillInk: '#3730A3' },
  '프리미엄': { bg: 'linear-gradient(135deg, #0F1E36, #1E3A5F)', glow: 'rgba(251,191,36,.30)', ink: '#FDE68A', pillBg: 'rgba(251,191,36,.16)', pillInk: '#FDE68A', dark: true },
  '기타': { bg: 'linear-gradient(135deg, #F1F5F9, #E2E8F0)', glow: 'rgba(100,116,139,.20)', ink: '#334155', pillBg: 'rgba(255,255,255,.75)', pillInk: '#475569' },
};

const SHOP_EMOJI_RULES = [
  [/호텔|뷔페|조식/, '🍽️'],
  [/캐리어|여행/, '🧳'],
  [/15만|150,?000|전설|밀레니엄|제왕|아홉수/, '👑'],
  [/면도/, '🪒'],
  [/정수기/, '🚰'],
  [/청소기/, '🧹'],
  [/이불|베개|침구/, '🛏️'],
  [/체중계/, '⚖️'],
  [/칫솔/, '🪥'],
  [/마사지/, '💆'],
  [/가습기/, '💧'],
  [/스피커/, '🔊'],
  [/이어폰|헤드폰|에어팟/, '🎧'],
  [/마우스/, '🖱️'],
  [/핫팩|손난로/, '🔥'],
  [/보조배터리|충전기|케이블/, '🔋'],
  [/양말|깔창|슬라이드|러닝화|운동화|신발/, '👟'],
  [/장갑|넥워머|목도리/, '🧤'],
  [/우산/, '☂️'],
  [/텀블러|보온병/, '🥤'],
  [/파스/, '🩹'],
  [/립밤|핸드크림/, '🧴'],
  [/박카스|비타\s?500|에너지/, '⚡'],
  [/비타민|유산균|영양제/, '💊'],
  [/맥도날드|롯데리아|빅맥|와퍼|싸이버거|버거|햄버거/, '🍔'],
  [/치킨/, '🍗'],
  [/피자/, '🍕'],
  [/베스킨라빈스|배스킨|아이스크림/, '🍦'],
  [/디저트|설빙|빙수/, '🍧'],
  [/영화|문화/, '🎬'],
  [/배달/, '🛵'],
  [/생수/, '💧'],
  [/커피|라떼|아메리카노|카페/, '☕'],
  [/편의점/, '🏪'],
  [/백화점/, '🎁'],
  [/상품권|기프트카드|기프트|포인트|페이/, '🎫'],
  [/간식|과자|초콜릿|사탕/, '🍪'],
  [/음료|주스|탄산/, '🥤'],
  [/외식|도시락|점심/, '🍱'],
];

/** 상품명·설명 키워드로 기본 아트워크 이모지를 고른다 */
export function shopItemEmoji(item) {
  const text = `${item?.name || ''} ${item?.description || ''}`;
  for (const [re, emoji] of SHOP_EMOJI_RULES) if (re.test(text)) return emoji;
  return '✨';
}

/** image_url 이 없을 때 쓰는 카테고리별 기본 아트워크(그라데이션·장식 원·이모지·카테고리 pill) */
export function shopItemArtwork(item) {
  const category = inferShopCategory(item);
  const theme = SHOP_CATEGORY_THEMES[category] || SHOP_CATEGORY_THEMES['기타'];
  const text = `${item?.name || ''} ${item?.description || ''}`;
  const royal = category === '프리미엄' && (Number(item?.price || 0) >= 150000 || /15만|150,?000|전설|밀레니엄|황금/.test(text));
  return { category, theme, emoji: shopItemEmoji(item), royal };
}

const VISIBLE_STEP = 20;
const MAX_IMAGE_DIM = 600;
const MAX_IMAGE_BYTES = 50 * 1024;

function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다.')); };
    img.src = url;
  });
}

// 브라우저 Canvas 자동 리사이즈·압축: 최대 600px, WebP(미지원 시 JPEG), ~50KB 이하 목표
async function compressShopImage(file) {
  const img = await loadImageFile(file);
  if (!img.width || !img.height) throw new Error('이미지 크기를 확인할 수 없습니다.');
  let maxDim = MAX_IMAGE_DIM;
  let lastBlob = null;
  let mime = 'image/webp';
  for (let attempt = 0; attempt < 3; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    if (attempt === 0) {
      try { mime = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'; } catch { mime = 'image/jpeg'; }
    }
    let q = mime === 'image/webp' ? 0.82 : 0.8;
    let blob = await new Promise(res => canvas.toBlob(res, mime, q));
    while (blob && blob.size > MAX_IMAGE_BYTES && q > 0.32) {
      q = Math.round((q - 0.12) * 100) / 100;
      blob = await new Promise(res => canvas.toBlob(res, mime, q));
    }
    lastBlob = blob;
    if (blob && blob.size <= MAX_IMAGE_BYTES) break;
    maxDim = Math.round(maxDim * 0.7);
  }
  if (!lastBlob) throw new Error('이미지 압축에 실패했습니다.');
  return { blob: lastBlob, ext: mime === 'image/webp' ? 'webp' : 'jpg', contentType: mime };
}

function dateText(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function ShopTab({ db, session, admin, loading, ready, reason, items, orders, balance, members, onRefresh, notify }) {
  const [confirmItem, setConfirmItem] = useState(null);
  const [busy, setBusy] = useState('');
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersScope, setOrdersScope] = useState('mine');
  const [itemModal, setItemModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ name: '', price: '', stock: '10', unlimited: false, description: '', image_url: '', category: '' });
  const [category, setCategory] = useState('전체');
  const [sortMode, setSortMode] = useState('default');
  const [onlyBuyable, setOnlyBuyable] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(VISIBLE_STEP);
  const fileRef = useRef(null);
  const moreRef = useRef(null);

  const myId = session?.user?.id;
  const itemList = useMemo(() => (items || []).filter(it => it && (it.active || admin)), [items, admin]);
  const categorizedItems = useMemo(() => itemList.map(it => ({ item: it, category: inferShopCategory(it) })), [itemList]);
  const categoryTabs = useMemo(() => {
    const base = ['전체', '카페·간식', '현장템', '외식·배달', '테크·생활', '프리미엄'];
    if (categorizedItems.some(x => x.category === '기타')) base.push('기타');
    return base;
  }, [categorizedItems]);
  const visibleItems = useMemo(() => {
    let list = categorizedItems.filter(x => category === '전체' || x.category === category);
    if (onlyBuyable) list = list.filter(x => shopItemState(x.item, balance).canBuy);
    const out = list.map(x => x.item);
    if (sortMode === 'low') out.sort((a, b) => Number(a.price || 0) - Number(b.price || 0) || String(a.name || '').localeCompare(String(b.name || ''), 'ko'));
    else if (sortMode === 'high') out.sort((a, b) => Number(b.price || 0) - Number(a.price || 0) || String(a.name || '').localeCompare(String(b.name || ''), 'ko'));
    return out;
  }, [categorizedItems, category, onlyBuyable, sortMode, balance]);
  const shownItems = useMemo(() => visibleItems.slice(0, visibleCount), [visibleItems, visibleCount]);
  const hasMoreItems = visibleCount < visibleItems.length;

  // 카테고리·정렬·필터가 바뀌면 첫 20개부터 다시 보여 준다
  useEffect(() => { setVisibleCount(VISIBLE_STEP); }, [category, onlyBuyable, sortMode]);

  // 하단 ‘더 보기’ 영역이 화면에 가까워지면 20개씩 자동으로 붙인다
  useEffect(() => {
    if (!hasMoreItems) return undefined;
    const el = moreRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) setVisibleCount(c => Math.min(c + VISIBLE_STEP, visibleItems.length));
    }, { rootMargin: '200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMoreItems, visibleItems.length, visibleCount]);

  const myOrders = useMemo(() => (orders || []).filter(o => o.user_id === myId), [orders, myId]);
  const shownOrders = admin && ordersScope === 'all' ? (orders || []) : myOrders;
  const memberName = id => {
    if (id === myId) return '나';
    return (members || []).find(m => m.id === id)?.full_name || '팀원';
  };

  function openCreate() {
    setEditItem(null);
    setForm({ name: '', price: '', stock: '10', unlimited: false, description: '', image_url: '', category: '' });
    setImagePreview('');
    setItemModal(true);
  }
  function openEdit(item) {
    setEditItem(item);
    setForm({
      name: item.name || '', price: String(item.price ?? ''), stock: item.stock === null || item.stock === undefined ? '' : String(item.stock),
      unlimited: item.stock === null || item.stock === undefined, description: item.description || '', image_url: item.image_url || '',
      category: SHOP_CATEGORIES.includes(inferShopCategory(item)) ? inferShopCategory(item) : '',
    });
    setImagePreview(item.image_url || '');
    setItemModal(true);
  }

  async function onPickImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { notify('이미지 파일만 업로드할 수 있습니다.'); e.target.value = ''; return; }
    setUploading(true);
    try {
      const { blob, ext, contentType } = await compressShopImage(file);
      const path = `items/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await db.storage.from('shop-images').upload(path, blob, { contentType, upsert: false, cacheControl: '31536000' });
      if (upErr) throw upErr;
      const { data: pub } = db.storage.from('shop-images').getPublicUrl(path);
      setForm(f => ({ ...f, image_url: pub?.publicUrl || '' }));
      setImagePreview(pub?.publicUrl || URL.createObjectURL(blob));
      notify(`사진 압축 완료 · ${Math.max(1, Math.round(blob.size / 1024))}KB`);
    } catch (err) {
      notify('사진 업로드 실패: ' + pointErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function saveItem(e) {
    e.preventDefault();
    if (!admin) return;
    const name = form.name.trim();
    const price = Number(form.price);
    const stock = form.unlimited ? null : Number(form.stock);
    if (!name) { notify('상품명을 입력해 주세요.'); return; }
    if (!Number.isFinite(price) || price <= 0 || Math.floor(price) !== price) { notify('가격은 1P 이상의 정수로 입력해 주세요.'); return; }
    if (!form.unlimited && (!Number.isFinite(stock) || stock < 0 || Math.floor(stock) !== stock)) { notify('재고는 0 이상의 정수로 입력해 주세요.'); return; }
    setBusy('item');
    try {
      const payload = { name, description: applyShopCategoryToDescription(form.description, form.category), price, stock, image_url: form.image_url || null, active: true, updated_at: new Date().toISOString() };
      const q = editItem ? db.from('shop_items').update(payload).eq('id', editItem.id) : db.from('shop_items').insert({ ...payload, created_by: myId });
      const { error } = await q;
      if (error) throw error;
      notify(editItem ? '상품을 수정했습니다.' : '상품을 등록했습니다.');
      setItemModal(false);
      setEditItem(null);
      await onRefresh();
    } catch (err) {
      notify('상품 저장 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  async function removeItem(item) {
    if (!window.confirm(`“${item.name}” 상품을 삭제할까요? 이미 구매된 주문 내역은 그대로 남습니다.`)) return;
    setBusy('item-' + item.id);
    try {
      const { error } = await db.from('shop_items').delete().eq('id', item.id);
      if (error) throw error;
      notify('상품을 삭제했습니다.');
      await onRefresh();
    } catch (err) {
      notify('상품 삭제 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  async function buy(item) {
    if (!item || busy) return;
    setBusy('buy');
    try {
      const { data, error } = await db.rpc('purchase_shop_item', { p_item_id: item.id, p_quantity: 1 });
      if (error) throw error;
      const paid = Number(data?.total_price ?? item.price);
      const after = Number(data?.balance ?? (balance - paid));
      notify(`🛒 ${item.name} 구매 완료! -${formatPoints(paid)}P · 잔액 ${formatPoints(after)}P`);
      setConfirmItem(null);
      await onRefresh();
    } catch (err) {
      notify('구매 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  async function toggleFulfill(order) {
    if (!admin) return;
    const next = order.status !== 'fulfilled';
    setBusy('order-' + order.id);
    try {
      const { error } = await db.rpc('admin_fulfill_order', { p_order_id: order.id, p_fulfilled: next });
      if (error) throw error;
      notify(next ? `지급 완료로 표시했습니다 · ${order.item_name}` : `지급 대기로 되돌렸습니다 · ${order.item_name}`);
      await onRefresh();
    } catch (err) {
      notify('주문 처리 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  return (
    <div className="shop-tab">
      <section className="shop-top">
        <div className="shop-balance">
          <span>보유 포인트</span>
          <b>🪙 {loading ? '…' : ready ? formatPoints(balance) : '—'}<small>P</small></b>
        </div>
        <div className="shop-top-actions">
          <button type="button" className="secondary shop-orders-btn" onClick={() => { setOrdersScope('mine'); setOrdersOpen(true); }}><Receipt size={15}/> 구매 내역</button>
          {admin && <button type="button" className="secondary shop-orders-btn" onClick={() => { setOrdersScope('all'); setOrdersOpen(true); }}><PackageCheck size={15}/> 전체 주문 관리</button>}
        </div>
      </section>

      {loading && <div className="points-loading">샵 정보 불러오는 중…</div>}
      {!loading && !ready && (
        <div className="points-setup-banner" role="status">
          <b>포인트·샵 DB 준비 중입니다 (마이그레이션 적용 필요)</b>
          <span>{reason || 'Supabase SQL Editor에서 supabase/migrations/202612300002_points_and_shop.sql 을 실행하면 샵이 열립니다.'}</span>
        </div>
      )}

      {!loading && ready && (
        <>
          {admin && (
            <button type="button" className="shop-add-btn" onClick={openCreate}><Plus size={16}/> 상품 등록</button>
          )}
          {!itemList.length ? (
            <div className="shop-empty">
              <b>{admin ? '아직 등록된 상품이 없어요.' : '아직 준비 중인 상품이 없어요.'}</b>
              <span>{admin ? '위 “+ 상품 등록”으로 사진·이름·가격·재고를 넣어 첫 상품을 올려 보세요.' : '포인트를 모아 두면 관리자가 상품을 올리는 대로 살 수 있어요.'}</span>
            </div>
          ) : (
            <>
              <div className="shop-filter-bar">
                <div className="shop-cat-chips" role="tablist" aria-label="상품 카테고리">
                  {categoryTabs.map(c => <button type="button" role="tab" aria-selected={category === c} key={c} className={'shop-cat-chip' + (category === c ? ' active' : '')} onClick={() => { setCategory(c); setVisibleCount(VISIBLE_STEP); }}>{c}</button>)}
                </div>
                <div className="shop-sort-chips" role="group" aria-label="정렬과 구매 가능 필터">
                  <button type="button" className={'shop-sort-chip' + (sortMode === 'low' ? ' active' : '')} aria-pressed={sortMode === 'low'} onClick={() => { setSortMode(v => v === 'low' ? 'default' : 'low'); setVisibleCount(VISIBLE_STEP); }}>낮은 가격순</button>
                  <button type="button" className={'shop-sort-chip' + (sortMode === 'high' ? ' active' : '')} aria-pressed={sortMode === 'high'} onClick={() => { setSortMode(v => v === 'high' ? 'default' : 'high'); setVisibleCount(VISIBLE_STEP); }}>높은 가격순</button>
                  <button type="button" className={'shop-sort-chip' + (onlyBuyable ? ' active' : '')} aria-pressed={onlyBuyable} onClick={() => { setOnlyBuyable(v => !v); setVisibleCount(VISIBLE_STEP); }}>구매 가능만</button>
                </div>
              </div>
              {!visibleItems.length ? (
                <div className="shop-empty">
                  <b>이 조건에 맞는 상품이 없어요.</b>
                  <span>카테고리나 ‘구매 가능만’ 필터를 바꿔 보세요.</span>
                </div>
              ) : (
            <div className="shop-grid">
              {shownItems.map(item => {
                const st = shopItemState(item, balance);
                const btnLabel = st.soldOut ? '품절' : st.canBuy ? `${formatPoints(st.price)}P 구매` : `${formatPoints(st.short)}P 부족`;
                return (
                  <article className={'shop-card' + (st.soldOut ? ' is-soldout' : '') + (item.active === false ? ' is-hidden' : '')} key={item.id}>
                    <div className="shop-photo">
                      {item.image_url
                        ? <img src={item.image_url} alt={item.name} loading="lazy" decoding="async"/>
                        : (() => {
                          const art = shopItemArtwork(item);
                          return (
                            <div className={'shop-art' + (art.theme.dark ? ' is-dark' : '') + (art.royal ? ' is-royal' : '')} style={{ background: art.theme.bg, '--art-glow': art.theme.glow }} aria-hidden="true">
                              <span className="shop-art-ring r1"/><span className="shop-art-ring r2"/><span className="shop-art-ring r3"/>
                              <span className="shop-art-emoji" style={{ color: art.theme.ink }}>{art.emoji}</span>
                              <span className="shop-art-cat" style={{ background: art.theme.pillBg, color: art.theme.pillInk }}>{art.category}</span>
                            </div>
                          );
                        })()}
                      {st.soldOut && <em className="shop-soldout">품절</em>}
                    </div>
                    <div className="shop-card-body">
                      <b className="shop-name" title={item.name}>{item.name}</b>
                      <button type="button" className={'shop-buy' + (st.canBuy ? '' : ' is-off')} disabled={!st.canBuy || !!busy} onClick={() => st.canBuy && setConfirmItem(item)}>
                        {btnLabel}
                      </button>
                      {item.description && <small className="shop-card-desc" title={item.description}>{item.description}</small>}
                      {admin && (
                        <div className="shop-admin-row">
                          <button type="button" onClick={() => openEdit(item)} disabled={!!busy}><Pencil size={12}/> 수정</button>
                          <button type="button" className="danger-text" onClick={() => removeItem(item)} disabled={!!busy}><Trash2 size={12}/> 삭제</button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
              )}
              {visibleItems.length > 0 && hasMoreItems && (
                <div className="shop-more-wrap" ref={moreRef}>
                  <button type="button" className="shop-more-btn" onClick={() => setVisibleCount(c => Math.min(c + VISIBLE_STEP, visibleItems.length))}>
                    더 보기 <span>({shownItems.length} / {visibleItems.length}개)</span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {confirmItem && (() => {
        const price = Number(confirmItem.price || 0);
        const after = Math.max(0, balance - price);
        const st = shopItemState(confirmItem, balance);
        return (
          <div className="modal-bg" onClick={() => setConfirmItem(null)}>
            <div className="modal shop-confirm-modal" role="dialog" aria-modal="true" aria-label="구매 확인" onClick={e => e.stopPropagation()}>
              <div className="modal-head"><h3>구매 확인</h3><button type="button" onClick={() => setConfirmItem(null)} aria-label="닫기"><X size={18}/></button></div>
              <div className="shop-confirm-item">
                <div className="shop-confirm-photo">{confirmItem.image_url ? <img src={confirmItem.image_url} alt={confirmItem.name}/> : (() => { const art = shopItemArtwork(confirmItem); return <span className="shop-art-mini" style={{ background: art.theme.bg }}>{art.emoji}</span>; })()}</div>
                <div><b>{confirmItem.name}</b><small>{formatPoints(price)}P · 1개</small></div>
              </div>
              <div className="shop-confirm-balance">
                <div><small>차감 전</small><b>{formatPoints(balance)}P</b></div>
                <span aria-hidden="true">→</span>
                <div><small>구매 후 잔액</small><b className="after">{formatPoints(after)}P</b></div>
              </div>
              <p className="shop-confirm-note">즉시 구매하면 포인트가 바로 차감되고 주문이 기록됩니다. 취소·환불은 관리자에게 문의해 주세요.</p>
              <button type="button" className="primary wide shop-confirm-btn" disabled={busy === 'buy' || !st.canBuy} onClick={() => buy(confirmItem)}>
                {busy === 'buy' ? '구매 처리 중…' : `즉시 구매 · -${formatPoints(price)}P`}
              </button>
            </div>
          </div>
        );
      })()}

      {ordersOpen && (
        <div className="modal-bg" onClick={() => setOrdersOpen(false)}>
          <div className="modal shop-orders-modal" role="dialog" aria-modal="true" aria-label="구매 내역" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <h3><Receipt size={17}/> {ordersScope === 'all' && admin ? '전체 주문 관리' : admin ? '내 구매 내역' : '구매 내역'}</h3>
              <button type="button" onClick={() => setOrdersOpen(false)} aria-label="닫기"><X size={18}/></button>
            </div>
            {admin && (
              <div className="shop-orders-scope">
                <button type="button" className={ordersScope === 'mine' ? 'active' : ''} onClick={() => setOrdersScope('mine')}>내 주문</button>
                <button type="button" className={ordersScope === 'all' ? 'active' : ''} onClick={() => setOrdersScope('all')}>전체 주문</button>
              </div>
            )}
            {!shownOrders.length ? (
              <p className="coin-empty">아직 주문 내역이 없습니다.</p>
            ) : (
              <div className="shop-order-list">
                {shownOrders.map(o => (
                  <div className={'shop-order-row' + (o.status === 'fulfilled' ? ' is-fulfilled' : '')} key={o.id}>
                    <div className="shop-order-thumb">{o.item_image_url ? <img src={o.item_image_url} alt="" loading="lazy"/> : <span>{shopItemEmoji({ name: o.item_name })}</span>}</div>
                    <div className="shop-order-main">
                      <b>{o.item_name}</b>
                      <small>{dateText(o.created_at)} · {formatPoints(o.unit_price)}P × {o.quantity} = <strong>{formatPoints(o.total_price)}P</strong>{ordersScope === 'all' && admin ? ' · ' + memberName(o.user_id) : ''}</small>
                    </div>
                    <div className="shop-order-side">
                      <span className={'shop-order-status ' + (o.status === 'fulfilled' ? 'done' : 'wait')}>{o.status === 'fulfilled' ? '지급 완료' : '지급 대기'}</span>
                      {admin && (
                        <button type="button" className="small-btn" disabled={busy === 'order-' + o.id} onClick={() => toggleFulfill(o)}>
                          {busy === 'order-' + o.id ? '처리 중…' : o.status === 'fulfilled' ? '지급 대기로' : '지급 완료'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {itemModal && admin && (
        <div className="modal-bg" onClick={() => setItemModal(false)}>
          <div className="modal shop-item-modal" role="dialog" aria-modal="true" aria-label="상품 등록" onClick={e => e.stopPropagation()}>
            <div className="modal-head"><h3>{editItem ? '상품 수정' : '상품 등록'}</h3><button type="button" onClick={() => setItemModal(false)} aria-label="닫기"><X size={18}/></button></div>
            <form onSubmit={saveItem} className="shop-item-form">
              <label>사진
                <div className="shop-upload-box">
                  {imagePreview ? <img src={imagePreview} alt="상품 사진 미리보기"/> : <span>사진 없음</span>}
                  <input ref={fileRef} type="file" accept="image/*" onChange={onPickImage} aria-label="상품 사진 선택"/>
                </div>
                <small className="shop-upload-hint">자동으로 최대 600px · WebP/JPEG · 약 50KB 이하로 압축해 업로드합니다.</small>
              </label>
              <label>상품명<input required maxLength={40} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="예: 스타벅스 아메리카노 기프티콘"/></label>
              <div className="shop-form-row">
                <label>가격(P)<input required type="number" min="1" step="1" inputMode="numeric" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="4500"/></label>
                <label>재고
                  <input type="number" min="0" step="1" inputMode="numeric" value={form.stock} disabled={form.unlimited} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="10"/>
                  <span className="shop-unlimited-check"><input type="checkbox" checked={form.unlimited} onChange={e => setForm(f => ({ ...f, unlimited: e.target.checked }))}/> 무제한</span>
                </label>
              </div>
              <label>카테고리
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} aria-label="상품 카테고리">
                  <option value="">자동 분류 (설명·상품명 기준)</option>
                  {SHOP_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <small className="shop-upload-hint">고른 카테고리는 설명 앞머리에 붙습니다. 비워 두면 설명·상품명 키워드로 자동 분류합니다.</small>
              </label>
              <label>설명(선택)<textarea rows="2" maxLength={120} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="예: 카페 · 스타벅스 아메리카노 기프티콘"/></label>
              <button className="primary wide" disabled={busy === 'item' || uploading}>{busy === 'item' ? '저장 중…' : uploading ? '사진 업로드 중…' : editItem ? '변경사항 저장' : '상품 등록'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
