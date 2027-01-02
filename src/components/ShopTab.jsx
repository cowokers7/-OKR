import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Receipt, PackageCheck, Pencil, Trash2, Search, Copy, Download, Truck, RotateCcw } from 'lucide-react';
import {
  formatPoints, pointErrorMessage, shopItemState, shopCategoryOf, normalizeDeliveryType,
  SHOP_DELIVERY_LABEL, fetchShopItemsPage, SHOP_PAGE_SIZE, SHOP_CATEGORY_LIST, kstDateString,
} from '../lib/points';
import RewardRevealModal from './RewardRevealModal';

export const SHOP_CATEGORIES = SHOP_CATEGORY_LIST;

const SHOP_CATEGORY_RULES = [
  ['프리미엄', ['프리미엄', '전설 보상', '전설보상']],
  ['현장템', ['현장템']],
  ['카페·간식', ['카페', '편의점', '간식', '음료', '생수']],
  ['외식·배달', ['외식', '배달', '치킨', '피자', '베이커리', '디저트', '문화']],
  ['테크·생활', ['테크', '생활', '건강', '뷰티']],
];

/** 상품 카테고리 자동 분류: item.category 우선, 없으면 description·name 키워드로 매핑 */
export function inferShopCategory(item) {
  return shopCategoryOf(item);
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
  [/15만|150,?000|100만|1,000,?000|전설|밀레니엄|제왕|아홉수|드림/, '👑'],
  [/면도/, '🪒'],
  [/정수기/, '🚰'],
  [/청소기/, '🧹'],
  [/이불|베개|침구/, '🛏️'],
  [/체중계/, '⚖️'],
  [/칫솔/, '🪥'],
  [/마사지/, '💆'],
  [/가습기/, '💧'],
  [/스피커/, '🔊'],
  [/이어폰|헤드폰|에어팟|버즈/, '🎧'],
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
  [/라면|간편식|즉석|냉동|식품/, '🍜'],
  [/화장지|휴지|세제|물티슈/, '🧻'],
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
  const royal = category === '프리미엄' && (Number(item?.price || 0) >= 150000 || /15만|150,?000|100만|1,000,?000|전설|밀레니엄|황금|드림/.test(text));
  return { category, theme, emoji: shopItemEmoji(item), royal };
}

const MAX_IMAGE_DIM = 600;
const MAX_IMAGE_BYTES = 50 * 1024;
const DELIVERY_STORE_KEY = 'champions-shop-delivery-v1';
const EMPTY_SHIP = { recipient_name: '', phone: '', postal_code: '', address_main: '', address_detail: '', delivery_memo: '' };
const CSV_HEADERS = ['주문일시', '주문자', '상품명', '가격', '유형', '수령인', '연락처', '우편번호', '주소', '상세주소', '메모'];

function readSavedDelivery() {
  try { return JSON.parse(localStorage.getItem(DELIVERY_STORE_KEY) || '{}') || {}; } catch { return {}; }
}
function writeSavedDelivery(v) {
  try { localStorage.setItem(DELIVERY_STORE_KEY, JSON.stringify(v)); } catch { /* 저장 불가 무시 */ }
}
function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽지 못했어요.')); };
    img.src = url;
  });
}

// 브라우저 Canvas 자동 리사이즈·압축: 최대 600px, WebP(미지원 시 JPEG), ~50KB 이하 목표
async function compressShopImage(file) {
  const img = await loadImageFile(file);
  if (!img.width || !img.height) throw new Error('이미지 크기를 확인하지 못했어요.');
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
  if (!lastBlob) throw new Error('이미지를 압축하지 못했어요.');
  return { blob: lastBlob, ext: mime === 'image/webp' ? 'webp' : 'jpg', contentType: mime };
}

function dateText(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function dateFull(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const pick = t => parts.find(p => p.type === t)?.value || '';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`;
}

function isMissingFunctionError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return code === 'PGRST202' || code === '42883' || /Could not find the function|function .* does not exist/i.test(msg);
}
function isMissingColumnError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return code === '42703' || code === 'PGRST204' || /column .*does not exist|Could not find the '.*' column/i.test(msg);
}
function shopRpcError(err) {
  if (isMissingFunctionError(err)) return '지금 준비 중이에요. 잠시 뒤 다시 확인해 주세요.';
  return pointErrorMessage(err);
}
// ---------- 카카오(다음) 우편번호 — 주소 검색 버튼을 누를 때만 스크립트를 동적 로드(초기 로딩 0ms) ----------
// 2026-12-30 기준 다음 우편번호 안내: t1.daumcdn.net 주소는 2026-12-20 이후 t1.kakaocdn.net 으로 이전 권고(2027년부터 차단 예정).
// 같은 postcode.v2.js 스크립트가 새 호스트에서 그대로 내려온다.
const DAUM_POSTCODE_SRC = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
let daumPostcodePromise = null;
function loadDaumPostcode() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.reject(new Error('no-window'));
  if (window.daum && window.daum.Postcode) return Promise.resolve(window.daum);
  if (daumPostcodePromise) return daumPostcodePromise;
  daumPostcodePromise = new Promise((resolve, reject) => {
    let settled = false;
    const finish = ok => {
      if (settled) return;
      settled = true;
      if (ok && window.daum && window.daum.Postcode) resolve(window.daum);
      else { daumPostcodePromise = null; reject(new Error('postcode-load-failed')); }
    };
    let s = document.querySelector('script[data-daum-postcode="1"]');
    if (s && s.dataset.daumLoaded === '1') s = null; // 이미 로드 실패한 태그면 새로 붙인다
    if (!s) {
      s = document.createElement('script');
      s.src = DAUM_POSTCODE_SRC;
      s.async = true;
      s.dataset.daumPostcode = '1';
      document.head.appendChild(s);
    }
    s.addEventListener('load', () => { s.dataset.daumLoaded = '1'; finish(true); }, { once: true });
    s.addEventListener('error', () => { s.dataset.daumLoaded = '1'; finish(false); }, { once: true });
    window.setTimeout(() => finish(!!(window.daum && window.daum.Postcode)), 8000);
  });
  return daumPostcodePromise;
}

/** 다음 우편번호 검색 결과 → 우편번호·기본 주소 (참고항목: 법정동·건물명을 괄호로 깔끔히) */
export function formatDaumAddress(data) {
  const d = data || {};
  const zonecode = String(d.zonecode || d.postcode || '').trim();
  const road = String(d.roadAddress || d.autoRoadAddress || '').trim();
  const jibun = String(d.jibunAddress || d.autoJibunAddress || '').trim();
  const main = d.userSelectedType === 'J' ? (jibun || road) : (road || jibun);
  if (!main) return { postal_code: zonecode, address_main: '' };
  let extra = '';
  if (d.userSelectedType !== 'J' && road) {
    const bname = String(d.bname || '').trim();
    const building = String(d.buildingName || '').trim();
    const parts = [];
    if (bname && /[동로가]$/.test(bname)) parts.push(bname);
    if (building && building !== bname && !road.includes(building)) parts.push(building);
    if (parts.length) extra = ` (${parts.join(', ')})`;
  }
  return { postal_code: zonecode, address_main: main + extra };
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ---------- v65: 스토어 안전·UX 헬퍼 ----------
/** 휴대폰 번호(공백·하이픈 허용, 숫자만 남겨 01X + 7~8자리) */
export const SHOP_PHONE_RE = /^01[016789][0-9]{7,8}$/;
export function isValidShopPhone(value) {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  return SHOP_PHONE_RE.test(digits);
}
/** 구매 확인 모달을 열 때 1회 발급하는 멱등키 (같은 태스크 2연타·재시도에서도 주문 1건) */
export function newShopRequestId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* 아래 폴백 */ }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : ((r & 0x3) | 0x8);
    return v.toString(16);
  });
}
/** 주문 상태 배지: paid | fulfilled | canceled (v65 canceled 해석) */
export function shopOrderStatusInfo(order, isAdminView) {
  const status = String(order?.status || 'paid');
  if (status === 'canceled') return { key: 'canceled', label: isAdminView ? '취소·환불됨' : '취소·환불 완료', cls: 'canceled' };
  if (status === 'fulfilled') return { key: 'fulfilled', label: isAdminView ? '지급 완료' : '전달 완료', cls: 'done' };
  return { key: 'paid', label: isAdminView ? '지급 대기' : '확인 중', cls: 'wait' };
}
/** 환불 금액: 환불 기록이 있으면 그 값, 없으면 스냅샷 주문 금액 */
export function shopRefundAmountOf(order) {
  const refund = Number(order?.refund_amount);
  if (Number.isFinite(refund) && refund > 0) return refund;
  const total = Number(order?.total_price);
  return Number.isFinite(total) ? total : 0;
}

export default function ShopTab({ db, session, admin, loading, ready, reason, orders, balance, members, pendingCount = 0, onRefresh, notify }) {
  const [confirmItem, setConfirmItem] = useState(null);
  const [refundOrder, setRefundOrder] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const submitInFlightRef = useRef(false);
  const requestIdRef = useRef('');
  const [orderReveal, setOrderReveal] = useState(null); // ✨ v30 실물 상품 구매 완료 연출
  const [ship, setShip] = useState(EMPTY_SHIP);
  const [busy, setBusy] = useState('');
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersScope, setOrdersScope] = useState('mine');
  const [trackEdits, setTrackEdits] = useState({});
  const [ordersBusy, setOrdersBusy] = useState('');
  const [itemModal, setItemModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ name: '', price: '', stock: '10', unlimited: false, description: '', image_url: '', category: '', delivery_type: 'shipping' });
  const [imagePreview, setImagePreview] = useState('');
  const [uploading, setUploading] = useState(false);
  // 주소 검색(카카오/다음 우편번호 embed)
  const [addrOpen, setAddrOpen] = useState(false);
  const [addrStatus, setAddrStatus] = useState('idle'); // idle | loading | ready | failed
  const [addrDirect, setAddrDirect] = useState(false); // 스크립트 로드 실패 시에만 직접 입력 폴백
  const addrEmbedRef = useRef(null);
  const shipZipRef = useRef(null);
  const shipDetailRef = useRef(null);
  const focusDetailRef = useRef(false);

  // 서버 페이지 조회(20개씩)
  const [category, setCategory] = useState('전체');
  const [sortMode, setSortMode] = useState('default');
  const [onlyBuyable, setOnlyBuyable] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [listItems, setListItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [listPage, setListPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState('');
  const [hasOtherCategory, setHasOtherCategory] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const fileRef = useRef(null);
  const moreRef = useRef(null);
  const searchTimerRef = useRef(null);
  const listSeqRef = useRef(0);
  const loadMoreRef = useRef(() => {});

  const myId = session?.user?.id;
  const categoryTabs = useMemo(() => {
    const base = ['전체', '카페·간식', '현장템', '외식·배달', '테크·생활', '프리미엄'];
    if (hasOtherCategory || category === '기타') base.push('기타');
    return base;
  }, [hasOtherCategory, category]);

  // 검색 디바운스 250ms
  useEffect(() => {
    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    searchTimerRef.current = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => { if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current); };
  }, [searchInput]);

  function submitSearchNow(e) {
    if (e) e.preventDefault();
    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    const q = searchInput.trim();
    if (q === searchQuery) setReloadKey(k => k + 1);
    else setSearchQuery(q);
  }

  const affordableKey = onlyBuyable ? balance : -1;

  // 필터·검색·정렬·새로고침이 바뀌면 서버에서 첫 20개를 다시 받는다
  useEffect(() => {
    if (!ready || !db) { setListItems([]); setTotal(0); setHasMore(false); return undefined; }
    let cancelled = false;
    const seq = ++listSeqRef.current;
    setListLoading(true);
    setListError('');
    fetchShopItemsPage(db, {
      category, sort: sortMode, affordableOnly: onlyBuyable, balance, search: searchQuery, page: 0, pageSize: SHOP_PAGE_SIZE,
    }).then(res => {
      if (cancelled || seq !== listSeqRef.current) return;
      const rows = res.items || [];
      setListItems(rows);
      setTotal(res.total || 0);
      setHasMore(!!res.hasMore);
      setListPage(0);
      if (res.reason) setListError(res.reason);
      if (rows.some(it => shopCategoryOf(it) === '기타')) setHasOtherCategory(true);
    }).catch(err => {
      if (cancelled || seq !== listSeqRef.current) return;
      setListItems([]); setTotal(0); setHasMore(false);
      setListError(pointErrorMessage(err));
    }).finally(() => {
      if (!cancelled && seq === listSeqRef.current) setListLoading(false);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, ready, category, sortMode, onlyBuyable, affordableKey, searchQuery, reloadKey, orders, admin]);

  async function loadMore() {
    if (!db || loadingMore || listLoading || !hasMore) return;
    const seq = listSeqRef.current;
    const nextPage = listPage + 1;
    setLoadingMore(true);
    try {
      const res = await fetchShopItemsPage(db, {
        category, sort: sortMode, affordableOnly: onlyBuyable, balance, search: searchQuery, page: nextPage, pageSize: SHOP_PAGE_SIZE,
      });
      if (seq !== listSeqRef.current) return;
      if (res.reason) { setListError(res.reason); return; }
      setListItems(prev => {
        const seen = new Set(prev.map(x => x.id));
        return [...prev, ...(res.items || []).filter(x => !seen.has(x.id))];
      });
      setTotal(res.total ?? 0);
      setHasMore(!!res.hasMore);
      setListPage(nextPage);
    } catch (err) {
      setListError(pointErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }
  loadMoreRef.current = loadMore;

  // 하단 '더 보기'가 화면에 가까워지면 다음 20개를 자동으로 붙인다
  useEffect(() => {
    if (!hasMore || listLoading) return undefined;
    const el = moreRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) loadMoreRef.current();
    }, { rootMargin: '260px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, listLoading, listItems.length, listPage, category, sortMode, onlyBuyable, searchQuery]);

  const myOrders = useMemo(() => (orders || []).filter(o => o.user_id === myId), [orders, myId]);
  const shownOrders = admin && ordersScope === 'all' ? (orders || []) : myOrders;
  const pendingOrders = useMemo(() => shownOrders.filter(o => o.status !== 'fulfilled' && o.status !== 'canceled'), [shownOrders]);
  const ordererName = id => {
    const m = (members || []).find(x => x.id === id);
    if (m?.full_name) return m.full_name;
    return id === myId ? '나' : '팀원';
  };
  const memberName = id => (id === myId ? '나' : ordererName(id));

  function openCreate() {
    setEditItem(null);
    setForm({ name: '', price: '', stock: '10', unlimited: false, description: '', image_url: '', category: '', delivery_type: 'shipping' });
    setImagePreview('');
    setItemModal(true);
  }
  function openEdit(item) {
    const cat = inferShopCategory(item);
    setEditItem(item);
    setForm({
      name: item.name || '', price: String(item.price ?? ''), stock: item.stock === null || item.stock === undefined ? '' : String(item.stock),
      unlimited: item.stock === null || item.stock === undefined, description: item.description || '', image_url: item.image_url || '',
      category: SHOP_CATEGORIES.includes(cat) ? cat : '',
      delivery_type: normalizeDeliveryType(item),
    });
    setImagePreview(item.image_url || '');
    setItemModal(true);
  }

  async function onPickImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { notify('이미지 파일만 올릴 수 있어요.'); e.target.value = ''; return; }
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
      notify('사진을 올리지 못했어요. ' + pointErrorMessage(err));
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
    if (!name) { notify('상품명을 넣어 주세요.'); return; }
    if (!Number.isFinite(price) || price <= 0 || Math.floor(price) !== price) { notify('가격은 1P 이상의 정수로 넣어 주세요.'); return; }
    if (!form.unlimited && (!Number.isFinite(stock) || stock < 0 || Math.floor(stock) !== stock)) { notify('재고는 0 이상의 정수로 넣어 주세요.'); return; }
    setBusy('item');
    try {
      const description = applyShopCategoryToDescription(form.description, form.category);
      const inferredCategory = form.category || inferShopCategory({ name, description });
      const base = { name, description, price, stock, image_url: form.image_url || null, active: true, updated_at: new Date().toISOString() };
      const full = { ...base, category: inferredCategory, delivery_type: form.delivery_type === 'gifticon' ? 'gifticon' : 'shipping' };
      const run = payload => (editItem
        ? db.from('shop_items').update(payload).eq('id', editItem.id)
        : db.from('shop_items').insert({ ...payload, created_by: myId }));
      let { error } = await run(full);
      // 마이그레이션 전(category·delivery_type 컬럼 없음)이면 기존 컬럼만으로 다시 저장
      if (error && isMissingColumnError(error)) {
        ({ error } = await run(base));
      }
      if (error) throw error;
      notify(editItem ? '상품을 고쳤어요.' : '상품을 등록했어요.');
      setItemModal(false);
      setEditItem(null);
      setReloadKey(k => k + 1);
      await onRefresh();
    } catch (err) {
      console.error(err); notify('상품을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally { setBusy(''); }
  }

  async function removeItem(item) {
    if (!window.confirm(`“${item.name}” 상품을 지울까요? 이미 구매된 주문 내역은 그대로 남아요.`)) return;
    setBusy('item-' + item.id);
    try {
      const { error } = await db.from('shop_items').delete().eq('id', item.id);
      if (error) throw error;
      notify('상품을 지웠어요.');
      setReloadKey(k => k + 1);
      await onRefresh();
    } catch (err) {
      console.error(err); notify('상품을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally { setBusy(''); }
  }

  function openConfirm(item) {
    const saved = readSavedDelivery();
    requestIdRef.current = newShopRequestId();
    submitInFlightRef.current = false;
    setShip({
      recipient_name: saved.recipient_name || '',
      phone: saved.phone || '',
      postal_code: saved.postal_code || '',
      address_main: saved.address_main || '',
      address_detail: saved.address_detail || '',
      delivery_memo: saved.delivery_memo || '',
    });
    setAddrOpen(false); setAddrStatus('idle'); setAddrDirect(false);
    setConfirmItem(item);
  }

  function closeConfirm() {
    setAddrOpen(false); setAddrStatus('idle');
    requestIdRef.current = '';
    setConfirmItem(null);
  }

  function openAddressSearch() {
    setAddrStatus('loading');
    setAddrOpen(true);
    loadDaumPostcode().then(() => setAddrStatus('ready')).catch(() => setAddrStatus('failed'));
  }

  function applyAddressData(data) {
    const { postal_code, address_main } = formatDaumAddress(data);
    setShip(s => ({ ...s, postal_code: postal_code || s.postal_code, address_main: address_main || s.address_main }));
    focusDetailRef.current = true;
    setAddrOpen(false);
    setAddrStatus('idle');
  }

  // 인앱 모달 오버레이에 우편번호 embed — 팝업 차단 없이 모바일 PWA/크롬에서도 열린다
  useEffect(() => {
    if (!addrOpen || addrStatus !== 'ready') return undefined;
    const el = addrEmbedRef.current;
    if (!el || !(window.daum && window.daum.Postcode)) return undefined;
    el.innerHTML = '';
    const postcode = new window.daum.Postcode({
      width: '100%',
      height: '100%',
      oncomplete: data => applyAddressData(data),
    });
    postcode.embed(el);
    return () => { try { el.innerHTML = ''; } catch (e) { /* 정리 실패 무시 */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addrOpen, addrStatus]);

  // 주소 선택 후 상세 주소 칸으로 자동 포커스
  useEffect(() => {
    if (addrOpen || !focusDetailRef.current) return undefined;
    focusDetailRef.current = false;
    const t = window.setTimeout(() => { if (shipDetailRef.current) shipDetailRef.current.focus(); }, 80);
    return () => window.clearTimeout(t);
  }, [addrOpen]);

  async function buy(item) {
    // v65: 같은 태스크 2연타도 1회만 — state(busy) 반영 전에 ref 로 동기 차단
    if (!item || busy || submitInFlightRef.current) return;
    const dt = normalizeDeliveryType(item);
    const rec = ship.recipient_name.trim();
    const phone = ship.phone.trim();
    const mainAddr = ship.address_main.trim();
    if (!rec) { notify('받는 분 이름을 넣어 주세요.'); return; }
    if (!phone) { notify('휴대폰 번호를 넣어 주세요.'); return; }
    if (!isValidShopPhone(phone)) { notify('휴대폰 번호를 정확히 넣어 주세요. (예: 010-0000-0000)'); return; }
    if (dt === 'shipping' && !mainAddr) { notify('기본 주소를 넣어 주세요.'); return; }
    if (dt === 'shipping' && mainAddr.length > 120) { notify('기본 주소는 120자 이내로 넣어 주세요.'); return; }
    submitInFlightRef.current = true;
    if (!requestIdRef.current) requestIdRef.current = newShopRequestId();
    const requestId = requestIdRef.current;
    setBusy('buy');
    try {
      const fullPayload = {
        p_item_id: item.id,
        p_quantity: 1,
        p_recipient_name: rec,
        p_phone: phone,
        p_postal_code: ship.postal_code.trim() || null,
        p_address_main: dt === 'shipping' ? mainAddr : null,
        p_address_detail: dt === 'shipping' ? (ship.address_detail.trim() || null) : null,
        p_delivery_memo: dt === 'shipping' ? (ship.delivery_memo.trim() || null) : null,
        p_request_id: requestId,
      };
      let data = null;
      let { data: d1, error } = await db.rpc('purchase_shop_item', fullPayload);
      if (error && isMissingFunctionError(error)) {
        // 마이그레이션 전(9인자 RPC 없음) → 같은 배송 정보로 기존 RPC 구매(배송지 없는 2인자 호출은 하지 않는다)
        const { p_request_id: _omit, ...legacyPayload } = fullPayload;
        const legacy = await db.rpc('purchase_shop_item', legacyPayload);
        d1 = legacy.data; error = legacy.error;
      }
      if (error) throw error;
      data = d1;
      const paid = Number(data?.total_price ?? item.price);
      const after = Number(data?.balance ?? (balance - paid));
      writeSavedDelivery({
        recipient_name: rec, phone,
        postal_code: ship.postal_code.trim(), address_main: mainAddr,
        address_detail: ship.address_detail.trim(), delivery_memo: ship.delivery_memo.trim(),
      });
      notify(`🛒 ${item.name} 구매 완료! -${formatPoints(paid)}P · 잔액 ${formatPoints(after)}P`);
      requestIdRef.current = '';
      setConfirmItem(null);
      // ✨ v30: 구매 확정 직후 같은 풀스크린 연출로 신청 완료!
      setOrderReveal({
        id: 'order:' + item.id + ':' + Date.now(),
        kind: 'order',
        itemName: item.name,
        imageUrl: item.image_url || '',
        emoji: shopItemEmoji(item),
        price: paid,
        balanceAfter: after,
        title: '신청 완료',
        points: 0, diamonds: 0,
      });
      setReloadKey(k => k + 1);
      await onRefresh();
    } catch (err) {
      notify(pointErrorMessage(err));
    } finally { submitInFlightRef.current = false; setBusy(''); }
  }

  async function toggleFulfill(order) {
    if (!admin) return;
    if (order.status === 'canceled') { notify('취소·환불된 주문은 지급 상태로 바꿀 수 없어요.'); return; }
    const next = order.status !== 'fulfilled';
    setBusy('order-' + order.id);
    try {
      const { error } = await db.rpc('admin_fulfill_order', { p_order_id: order.id, p_fulfilled: next });
      if (error) throw error;
      notify(next ? `지급 완료로 표시했어요 · ${order.item_name}` : `지급 대기로 되돌렸어요 · ${order.item_name}`);
      await onRefresh();
    } catch (err) {
      notify(pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  function openRefund(order) {
    if (!admin || !order || order.status === 'canceled') return;
    setRefundOrder(order);
    setRefundReason('');
    setRefundBusy(false);
  }

  function closeRefund() {
    if (refundBusy) return;
    setRefundOrder(null);
    setRefundReason('');
  }

  async function submitRefund() {
    if (!admin || !refundOrder || refundBusy) return;
    const reason = refundReason.trim();
    if (!reason) { notify('반려·환불 사유를 넣어 주세요.'); return; }
    setRefundBusy(true);
    try {
      const { error } = await db.rpc('admin_refund_order', { p_order_id: refundOrder.id, p_reason: reason });
      if (error) throw error;
      const amount = shopRefundAmountOf(refundOrder);
      notify(`반려·환불 완료 · ${refundOrder.item_name} · ${formatPoints(amount)}P 환불`);
      setRefundOrder(null);
      setRefundReason('');
      await onRefresh();
    } catch (err) {
      notify(shopRpcError(err));
    } finally { setRefundBusy(false); }
  }

  async function saveTracking(order) {
    if (!admin) return;
    if (order.status === 'canceled') { notify('취소·환불된 주문은 송장을 저장할 수 없어요.'); return; }
    const edit = trackEdits[order.id] || {};
    const carrier = String(edit.carrier ?? order.carrier ?? '').trim();
    const tracking = String(edit.tracking_number ?? order.tracking_number ?? '').trim();
    if (!carrier && !tracking) { notify('택배사와 송장번호를 넣어 주세요.'); return; }
    setOrdersBusy(order.id);
    try {
      const { error } = await db.rpc('admin_update_order_tracking', {
        p_order_id: order.id, p_carrier: carrier || null, p_tracking_number: tracking || null,
      });
      if (error) throw error;
      notify(`송장 정보를 저장했어요 · ${order.item_name}`);
      setTrackEdits(prev => { const n = { ...prev }; delete n[order.id]; return n; });
      await onRefresh();
    } catch (err) {
      notify(shopRpcError(err));
    } finally { setOrdersBusy(''); }
  }

  function exportRows(list) {
    return list.map(o => {
      const dt = normalizeDeliveryType(o);
      return [
        dateFull(o.created_at), ordererName(o.user_id), o.item_name, String(o.total_price ?? ''),
        SHOP_DELIVERY_LABEL[dt], o.recipient_name || '', o.phone || '', o.postal_code || '',
        o.address_main || '', o.address_detail || '', o.delivery_memo || '',
      ];
    });
  }

  async function copyPendingOrders() {
    if (!pendingOrders.length) { notify('복사할 주문이 없어요.'); return; }
    const rows = exportRows(pendingOrders);
    const text = [CSV_HEADERS.join('\t'), ...rows.map(r => r.map(v => String(v).replace(/[\t\r\n]+/g, ' ')).join('\t'))].join('\n');
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      }
      notify(`미처리 주문 ${pendingOrders.length}건을 복사했어요. (표 붙여넣기 가능)`);
    } catch {
      notify('복사하지 못했어요. CSV 다운로드를 이용해 주세요.');
    }
  }

  function downloadPendingCsv() {
    if (!pendingOrders.length) { notify('다운로드할 주문이 없어요.'); return; }
    const rows = exportRows(pendingOrders);
    const csv = '\ufeff' + [CSV_HEADERS, ...rows].map(r => r.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shop_orders_pending_${kstDateString().replace(/-/g, '')}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify(`미처리 주문 ${pendingOrders.length}건 CSV를 내려받았어요.`);
  }

  const confirmDt = confirmItem ? normalizeDeliveryType(confirmItem) : 'shipping';

  return (
    <div className="shop-tab">
      {/* v63: 다이아 탭 히어로 카드(diamond-balance-card)와 톤·패딩·반경 통일 — 포인트 잔액 히어로 */}
      <section className="diamond-balance-card point-balance-card" aria-label="보유 포인트">
        <span className="diamond-shop-kicker">CHAMPIONS · POINT SHOP</span>
        <div className="diamond-balance-top">
          <div>
            <span>보유 포인트</span>
            <strong><i aria-hidden="true">🪙</i>{formatPoints(balance)}<em className="point-balance-unit">P</em></strong>
          </div>
          <div className="diamond-balance-meta">
            <small>1P = 1원</small>
          </div>
        </div>
        <p className="diamond-balance-note">일지·칭호·시즌 보상으로 모은 포인트로 스토어 상품을 구매해요.</p>
      </section>

      <section className="shop-top">
        <div className="shop-top-actions">
          <button type="button" className="secondary shop-orders-btn" onClick={() => { setOrdersScope('mine'); setOrdersOpen(true); }}>
            <Receipt size={13}/> 구매 내역
            {admin && pendingCount > 0 && <i className="shop-orders-badge" aria-label={`새 주문 ${pendingCount}건`}>{pendingCount > 99 ? '99+' : pendingCount}</i>}
          </button>
          {admin && <button type="button" className="secondary shop-orders-btn" onClick={() => { setOrdersScope('all'); setOrdersOpen(true); }}>
            <PackageCheck size={13}/> 주문 관리
            {pendingCount > 0 && <i className="shop-orders-badge" aria-label={`새 주문 ${pendingCount}건`}>{pendingCount > 99 ? '99+' : pendingCount}</i>}
          </button>}
          {admin && ready && <button type="button" className="primary shop-orders-btn shop-add-icon" onClick={openCreate}><Plus size={14}/> 등록</button>}
        </div>
      </section>

      {loading && <div className="points-loading">상품을 불러오고 있어요…</div>}
      {!loading && !ready && (
        <div className="points-setup-banner" role="status">
          <b>지금 준비 중이에요</b>
          <span>잠시 뒤 다시 확인해 주세요.</span>
        </div>
      )}

      {!loading && ready && (
        <>
          <form className="shop-search-row" role="search" onSubmit={submitSearchNow}>
            <div className="shop-search">
              <Search size={16} aria-hidden="true"/>
              <input
                type="search"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder="상품명 검색 (예: 생수, 이어폰)"
                aria-label="상품명 검색"
                enterKeyHint="search"
                autoComplete="off"
              />
              {searchInput && (
                <button type="button" className="shop-search-clear" aria-label="검색어 지우기" onClick={() => { setSearchInput(''); setSearchQuery(''); }}><X size={14}/></button>
              )}
            </div>
            <span className="shop-result-count">총 {formatPoints(total)}개</span>
          </form>

          <div className="shop-filter-bar">
            <div className="shop-cat-chips" role="tablist" aria-label="상품 카테고리">
              {categoryTabs.map(c => <button type="button" role="tab" aria-selected={category === c} key={c} className={'shop-cat-chip' + (category === c ? ' active' : '')} onClick={() => setCategory(c)}>{c}</button>)}
            </div>
            <div className="shop-sort-chips" role="group" aria-label="정렬과 구매 가능 필터">
              <button type="button" className={'shop-sort-chip' + (sortMode === 'low' ? ' active' : '')} aria-pressed={sortMode === 'low'} onClick={() => setSortMode(v => v === 'low' ? 'default' : 'low')}>낮은 가격순</button>
              <button type="button" className={'shop-sort-chip' + (sortMode === 'high' ? ' active' : '')} aria-pressed={sortMode === 'high'} onClick={() => setSortMode(v => v === 'high' ? 'default' : 'high')}>높은 가격순</button>
              <button type="button" className={'shop-sort-chip' + (onlyBuyable ? ' active' : '')} aria-pressed={onlyBuyable} onClick={() => setOnlyBuyable(v => !v)}>구매 가능만</button>
            </div>
          </div>

          {listError && <div className="shop-list-error" role="status">{listError}</div>}

          {listLoading && !listItems.length ? (
            <div className="shop-empty"><b>상품을 불러오고 있어요…</b><span>잠시만 기다려 주세요.</span></div>
          ) : !listItems.length ? (
            <div className="shop-empty">
              <b>{searchQuery ? `‘${searchQuery}’ 검색 결과가 없어요.` : category !== '전체' || onlyBuyable ? '이 조건에 맞는 상품이 없어요.' : admin ? '아직 등록된 상품이 없어요.' : '아직 준비 중인 상품이 없어요.'}</b>
              <span>{searchQuery ? '다른 검색어로 찾아보거나 검색어를 지워 보세요.' : category !== '전체' || onlyBuyable ? '카테고리나 ‘구매 가능만’ 필터를 바꿔 보세요.' : admin ? '오른쪽 위 “+ 등록”으로 사진·이름·가격·재고를 넣어 첫 상품을 올려 보세요.' : '새 상품이 올라오면 여기에 보여요.'}</span>
            </div>
          ) : (
            <div className="shop-grid">
              {listItems.map(item => {
                const st = shopItemState(item, balance);
                const dt = normalizeDeliveryType(item);
                // v65: 품절 상품도 카드에 '품절' 배지 + 회색 톤 + 구매 비활성으로 정상 노출(총 N개와 카드 수 일치)
                return (
                  <article className={'shop-card' + (st.soldOut ? ' is-soldout' : '')} key={item.id} data-sold-out={st.soldOut ? '1' : '0'}>
                    <div className="shop-photo">
                      {item.image_url
                        ? <img src={item.image_url} alt={item.name} loading="lazy" decoding="async"/>
                        : (() => {
                          const art = shopItemArtwork(item);
                          return (
                            <div className={'shop-art' + (art.theme.dark ? ' is-dark' : '') + (art.royal ? ' is-royal' : '')} style={{ background: art.theme.bg, '--art-glow': art.theme.glow }} aria-hidden="true">
                              <span className="shop-art-ring r1"/><span className="shop-art-ring r2"/><span className="shop-art-ring r3"/>
                              <span className="shop-art-emoji" style={{ color: art.theme.ink }}>{art.emoji}</span>
                            </div>
                          );
                        })()}
                      {st.soldOut && <span className="shop-soldout" aria-label="품절">품절</span>}
                      {dt === 'gifticon' && !st.soldOut && <span className="shop-delivery-badge">기프티콘</span>}
                      {admin && (
                        <div className="shop-card-admin">
                          <button type="button" aria-label="상품 수정" title="수정" onClick={() => openEdit(item)} disabled={!!busy}><Pencil size={12}/></button>
                          <button type="button" className="danger" aria-label="상품 삭제" title="삭제" onClick={() => removeItem(item)} disabled={!!busy}><Trash2 size={12}/></button>
                        </div>
                      )}
                    </div>
                    <div className="shop-card-body">
                      <b className="shop-name" title={item.name}>{item.name}</b>
                      <div className="shop-card-foot">
                        <b className="shop-price">{formatPoints(st.price)}<small>P</small></b>
                        <button type="button" className={'shop-buy' + (st.canBuy ? '' : ' is-off')} disabled={!st.canBuy || !!busy} onClick={() => st.canBuy && openConfirm(item)} title={st.soldOut ? '품절된 상품이에요' : st.canBuy ? `${formatPoints(st.price)}P로 구매` : `${formatPoints(st.short)}P만 더 있으면 살 수 있어요`}>
                          {st.soldOut ? '품절' : st.canBuy ? '구매' : formatPoints(st.short) + ' P 더'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {listItems.length > 0 && (
            <div className="shop-more-wrap" ref={moreRef}>
              {hasMore ? (
                <button type="button" className="shop-more-btn" disabled={loadingMore} onClick={() => loadMore()}>
                  {loadingMore ? '불러오고 있어요…' : <>더 보기 <span>({formatPoints(listItems.length)} / {formatPoints(total)}개)</span></>}
                </button>
              ) : (
                <span className="shop-end-note">전체 {formatPoints(total)}개 상품을 모두 봤어요</span>
              )}
            </div>
          )}
        </>
      )}

      {confirmItem && (() => {
        const price = Number(confirmItem.price || 0);
        const after = Math.max(0, balance - price);
        const st = shopItemState(confirmItem, balance);
        return (
          <>
          <div className="modal-bg" onClick={closeConfirm}>
            <div className="modal shop-confirm-modal" role="dialog" aria-modal="true" aria-label="구매 확인" onClick={e => e.stopPropagation()}>
              <div className="modal-head"><h3>구매 확인</h3><button type="button" onClick={closeConfirm} aria-label="닫기"><X size={18}/></button></div>
              <div className="shop-confirm-item">
                <div className="shop-confirm-photo">{confirmItem.image_url ? <img src={confirmItem.image_url} alt={confirmItem.name}/> : (() => { const art = shopItemArtwork(confirmItem); return <span className="shop-art-mini" style={{ background: art.theme.bg }}>{art.emoji}</span>; })()}</div>
                <div><b>{confirmItem.name}</b><small>{formatPoints(price)}P · 1개 · {SHOP_DELIVERY_LABEL[confirmDt]}</small></div>
              </div>
              <div className="shop-confirm-balance">
                <div><small>차감 전</small><b>{formatPoints(balance)}P</b></div>
                <span aria-hidden="true">→</span>
                <div><small>구매 후 잔액</small><b className="after">{formatPoints(after)}P</b></div>
              </div>

              <div className="shop-deliver-head">
                <b>{confirmDt === 'shipping' ? '배송지 · 연락처' : '받는 분 · 연락처'}</b>
                <small>* 필수 · 직전 입력값은 자동으로 채워집니다</small>
              </div>
              <div className="shop-deliver-form">
                <label>받는 분 이름 *<input value={ship.recipient_name} onChange={e => setShip(s => ({ ...s, recipient_name: e.target.value }))} placeholder="홍길동" maxLength={40} autoComplete="name"/></label>
                <label>휴대폰 번호 *<input value={ship.phone} onChange={e => setShip(s => ({ ...s, phone: e.target.value }))} placeholder="010-0000-0000" inputMode="tel" maxLength={30} autoComplete="tel"/></label>
                {confirmDt === 'shipping' && (
                  <>
                    <div className="wide shop-addr-block">
                      <div className="shop-addr-row">
                        <input
                          ref={shipZipRef}
                          className="shop-addr-zip"
                          aria-label="우편번호"
                          value={ship.postal_code}
                          onChange={e => setShip(s => ({ ...s, postal_code: e.target.value }))}
                          placeholder={addrDirect ? '우편번호 (직접 입력)' : '우편번호'}
                          inputMode="numeric"
                          maxLength={10}
                          autoComplete="postal-code"
                          readOnly={!addrDirect}
                          onClick={() => { if (!addrDirect) openAddressSearch(); }}
                        />
                        <button type="button" className="shop-addr-btn" onClick={openAddressSearch}><Search size={13} aria-hidden="true"/> 주소 검색</button>
                      </div>
                      <input
                        className="shop-addr-main"
                        aria-label="기본 주소"
                        value={ship.address_main}
                        onChange={e => setShip(s => ({ ...s, address_main: e.target.value }))}
                        placeholder={addrDirect ? '도로명 · 지번 주소를 직접 입력해 주세요' : '주소 검색을 누르면 자동으로 채워져요'}
                        maxLength={120}
                        autoComplete="street-address"
                        readOnly={!addrDirect}
                        onClick={() => { if (!addrDirect) openAddressSearch(); }}
                      />
                      {addrDirect && <small className="shop-addr-note">주소 검색을 불러오지 못해 직접 입력 모드로 열었어요.</small>}
                    </div>
                    <label className="wide">상세 주소<input ref={shipDetailRef} value={ship.address_detail} onChange={e => setShip(s => ({ ...s, address_detail: e.target.value }))} placeholder="동 · 호수 등 (선택)" maxLength={120} autoComplete="address-line2"/></label>
                    <label className="wide">배송 메모<input value={ship.delivery_memo} onChange={e => setShip(s => ({ ...s, delivery_memo: e.target.value }))} placeholder="예: 문 앞에 놓아 주세요 (선택)" maxLength={200}/></label>
                  </>
                )}
              </div>
              {confirmDt === 'gifticon' && <p className="shop-confirm-note">기프티콘은 받는 분 이름과 휴대폰 번호로 보내드려요.</p>}
              <p className="shop-confirm-note">구매하면 포인트가 바로 차감돼요. 취소·환불은 관리자에게 말씀해 주세요.</p>
              <button type="button" className="primary wide shop-confirm-btn" disabled={busy === 'buy' || !!busy || !st.canBuy} onClick={() => buy(confirmItem)}>
                {busy === 'buy' ? '구매 처리 중…' : `즉시 구매 · -${formatPoints(price)}P`}
              </button>
            </div>
          </div>
          {addrOpen && (
            <div className="modal-bg shop-addr-bg" onClick={() => { setAddrOpen(false); setAddrStatus('idle'); }}>
              <div className="modal shop-addr-modal" role="dialog" aria-modal="true" aria-label="주소 검색" onClick={e => e.stopPropagation()}>
                <div className="modal-head">
                  <h3>주소 검색</h3>
                  <button type="button" onClick={() => { setAddrOpen(false); setAddrStatus('idle'); }} aria-label="주소 검색 닫기"><X size={18}/></button>
                </div>
                {addrStatus === 'failed' ? (
                  <div className="shop-addr-fallback" role="status">
                    <b>주소 검색을 불러오지 못했어요.</b>
                    <span>네트워크 상태를 확인한 뒤 다시 시도하거나, 직접 입력으로 주소를 적어 주세요.</span>
                    <div className="shop-addr-fallback-actions">
                      <button type="button" className="secondary" onClick={() => {
                        setAddrDirect(true); setAddrOpen(false); setAddrStatus('idle');
                        window.setTimeout(() => { if (shipZipRef.current) shipZipRef.current.focus(); }, 80);
                      }}>직접 입력하기</button>
                      <button type="button" className="primary" onClick={() => {
                        setAddrStatus('loading');
                        loadDaumPostcode().then(() => setAddrStatus('ready')).catch(() => setAddrStatus('failed'));
                      }}>다시 시도</button>
                    </div>
                  </div>
                ) : (
                  <>
                    {addrStatus !== 'ready' && <div className="shop-addr-loading" role="status">주소 검색을 불러오는 중…</div>}
                    <div className="shop-addr-embed" ref={addrEmbedRef}/>
                  </>
                )}
              </div>
            </div>
          )}
          </>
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
            {admin && ordersScope === 'all' && (
              <div className="shop-orders-tools">
                <button type="button" className="shop-tool-btn" onClick={copyPendingOrders} disabled={!pendingOrders.length}><Copy size={13}/> 미처리 주문 일괄 복사</button>
                <button type="button" className="shop-tool-btn" onClick={downloadPendingCsv} disabled={!pendingOrders.length}><Download size={13}/> CSV 다운로드</button>
                <span className="shop-tools-count">미처리 {pendingOrders.length} / 전체 {shownOrders.length}</span>
              </div>
            )}
            {!shownOrders.length ? (
              <p className="coin-empty">아직 주문한 상품이 없어요. 포인트로 첫 상품을 골라 볼까요?</p>
            ) : (
              <div className="shop-order-list">
                {shownOrders.map(o => {
                  const dt = normalizeDeliveryType(o);
                  const edit = trackEdits[o.id] || { carrier: o.carrier || '', tracking_number: o.tracking_number || '' };
                  const hasDelivery = o.recipient_name || o.phone || o.address_main;
                  const canceled = o.status === 'canceled';
                  const isAdminView = !!(admin && ordersScope === 'all');
                  const stInfo = shopOrderStatusInfo(o, isAdminView);
                  const refundAmt = shopRefundAmountOf(o);
                  return (
                    <div className={'shop-order-row' + (o.status === 'fulfilled' ? ' is-fulfilled' : '') + (canceled ? ' is-canceled' : '')} key={o.id} data-order-status={o.status || 'paid'}>
                      <div className="shop-order-thumb">{o.item_image_url ? <img src={o.item_image_url} alt="" loading="lazy"/> : <span>{shopItemEmoji({ name: o.item_name })}</span>}</div>
                      <div className="shop-order-main">
                        <b>{o.item_name}</b>
                        <small>{dateText(o.created_at)} · {formatPoints(o.unit_price)}P × {o.quantity} = <strong>{formatPoints(o.total_price)}P</strong>{ordersScope === 'all' && admin ? ' · ' + memberName(o.user_id) : ''}</small>
                        <div className="shop-order-delivery">
                          <span className={'shop-order-type ' + dt}>{SHOP_DELIVERY_LABEL[dt]}</span>
                          {hasDelivery ? (
                            <>
                              <span>{o.recipient_name || '수령인 없음'} · {o.phone || '연락처 없음'}</span>
                              {o.address_main && <span>[{o.postal_code || ''}] {o.address_main}{o.address_detail ? ` ${o.address_detail}` : ''}</span>}
                              {o.delivery_memo && <span className="memo">메모: {o.delivery_memo}</span>}
                            </>
                          ) : <span className="muted">배송 정보 없음</span>}
                          {(o.carrier || o.tracking_number) && <span className="track"><Truck size={11}/> {o.carrier || '택배사'} {o.tracking_number || ''}</span>}
                          {canceled && (
                            <span className="shop-order-refund">
                              <b>환불 {formatPoints(refundAmt)}P</b> · 사유: {o.cancel_reason || '관리자 반려'}
                              {o.canceled_at ? ` · ${dateFull(o.canceled_at)}` : ''}
                            </span>
                          )}
                        </div>
                        {admin && !canceled && (
                          <form className="shop-track-form" onSubmit={e => { e.preventDefault(); saveTracking(o); }}>
                            <input aria-label="택배사" placeholder="택배사" value={edit.carrier} maxLength={40} onChange={e => setTrackEdits(p => ({ ...p, [o.id]: { ...edit, carrier: e.target.value } }))}/>
                            <input aria-label="송장번호" placeholder="송장번호" value={edit.tracking_number} maxLength={60} onChange={e => setTrackEdits(p => ({ ...p, [o.id]: { ...edit, tracking_number: e.target.value } }))}/>
                            <button type="submit" className="small-btn" disabled={ordersBusy === o.id}>{ordersBusy === o.id ? '저장 중…' : '저장'}</button>
                          </form>
                        )}
                      </div>
                      <div className="shop-order-side">
                        <span className={'shop-order-status ' + stInfo.cls}>{stInfo.label}</span>
                        {admin && !canceled && (
                          <>
                            <button type="button" className="small-btn" disabled={busy === 'order-' + o.id || ordersBusy === o.id} onClick={() => toggleFulfill(o)}>
                              {busy === 'order-' + o.id ? '처리 중…' : o.status === 'fulfilled' ? '지급 대기로' : '지급 완료'}
                            </button>
                            <button type="button" className="small-btn shop-refund-btn" disabled={busy === 'order-' + o.id || ordersBusy === o.id} onClick={() => openRefund(o)}>
                              <RotateCcw size={11} aria-hidden="true"/> 반려·환불
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {refundOrder && (
        <div className="modal-bg shop-refund-bg" onClick={closeRefund}>
          <div className="modal shop-refund-modal" role="dialog" aria-modal="true" aria-label="반려·환불 확인" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <h3><RotateCcw size={17}/> 반려·환불 확인</h3>
              <button type="button" onClick={closeRefund} aria-label="닫기" disabled={refundBusy}><X size={18}/></button>
            </div>
            <div className="shop-refund-summary">
              <b>{refundOrder.item_name}</b>
              <small>{ordererName(refundOrder.user_id)} · {formatPoints(refundOrder.unit_price)}P × {refundOrder.quantity} = {formatPoints(refundOrder.total_price)}P</small>
              {refundOrder.recipient_name && <small>{refundOrder.recipient_name} · {refundOrder.phone || '연락처 없음'}</small>}
            </div>
            <div className="shop-refund-info" role="note">
              <p>주문 금액 <b>{formatPoints(shopRefundAmountOf(refundOrder))}P</b>를 주문자에게 되돌리고, 재고 <b>{refundOrder.quantity}개</b>를 복구해요.</p>
              <p>주문 상태는 <b>취소·환불됨</b>으로 바뀌고 되돌릴 수 없어요.</p>
            </div>
            <label className="shop-refund-reason">반려·환불 사유 *
              <textarea value={refundReason} onChange={e => setRefundReason(e.target.value)} maxLength={200} rows={3} placeholder="예: 상품 품절로 인한 주문 취소" disabled={refundBusy}/>
            </label>
            <div className="shop-refund-count">{refundReason.length} / 200</div>
            <div className="shop-refund-actions">
              <button type="button" className="secondary" onClick={closeRefund} disabled={refundBusy}>닫기</button>
              <button type="button" className="primary shop-refund-submit" onClick={submitRefund} disabled={refundBusy || !refundReason.trim()}>
                {refundBusy ? '환불 처리 중…' : `반려·환불 · +${formatPoints(shopRefundAmountOf(refundOrder))}P`}
              </button>
            </div>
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
                <small className="shop-upload-hint">자동으로 최대 600px · WebP/JPEG · 약 50KB 이하로 압축해 올려요.</small>
              </label>
              <label>상품명<input required maxLength={60} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="예: 스타벅스 아메리카노 기프티콘"/></label>
              <div className="shop-form-row">
                <label>가격(P)<input required type="number" min="1" step="1" inputMode="numeric" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="4500"/></label>
                <label>재고
                  <input type="number" min="0" step="1" inputMode="numeric" value={form.stock} disabled={form.unlimited} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="10"/>
                  <span className="shop-unlimited-check"><input type="checkbox" checked={form.unlimited} onChange={e => setForm(f => ({ ...f, unlimited: e.target.checked }))}/> 무제한</span>
                </label>
              </div>
              <div className="shop-form-row">
                <label>배송 유형
                  <select value={form.delivery_type} onChange={e => setForm(f => ({ ...f, delivery_type: e.target.value }))} aria-label="배송 유형">
                    <option value="shipping">실물 배송</option>
                    <option value="gifticon">기프티콘</option>
                  </select>
                </label>
                <label>카테고리
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} aria-label="상품 카테고리">
                    <option value="">자동 분류</option>
                    {SHOP_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              </div>
              <small className="shop-upload-hint">실물 배송은 구매할 때 받는 분·연락처·주소를 받아요. 카테고리는 설명·상품명 키워드로 자동 분류해요.</small>
              <label>설명(선택)<textarea rows="2" maxLength={120} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="예: 카페 · 스타벅스 아메리카노 기프티콘"/></label>
              <button className="primary wide" disabled={busy === 'item' || uploading}>{busy === 'item' ? '저장 중…' : uploading ? '사진 업로드 중…' : editItem ? '변경사항 저장' : '상품 등록'}</button>
            </form>
          </div>
        </div>
      )}
      {orderReveal && (
        <RewardRevealModal
          entries={[orderReveal]}
          onClose={() => setOrderReveal(null)}
        />
      )}
    </div>
  );
}
