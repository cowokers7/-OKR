// v65 — 포인트 스토어 안전·UX 패치 회귀 테스트
//  · 반려·취소·환불 RPC(admin_refund_order) + 관리자 fulfill 부활 차단
//  · 이중 주문 차단(멱등키 request_id) + 배송지 없는 레거시 호출 차단
//  · 품절 상품 카드 정상 노출(품절 배지) · canceled 상태 해석 · 새 주문 빨간 배지
//  · 입력 검증(휴대폰·주소 120자) · 천단위 콤마 · sw team-okr-v75 · 점검 모드 유지
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const main = read('src/main.jsx');
const shop = read('src/components/ShopTab.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const points = read('src/lib/points.ts');
const css65 = read('src/style-v65.css');
const sw = read('public/sw.js');
const pkg = read('package.json');
const mig = fs.existsSync('supabase/migrations/202701020004_v65_shop_safety.sql')
  ? read('supabase/migrations/202701020004_v65_shop_safety.sql') : '';
const dist = fs.existsSync('dist/assets') ? fs.readdirSync('dist/assets').map(f => read('dist/assets/' + f)).join('\n') : '';

// 0) 불변 조건 — 점검 모드 ON 유지 · v65 캐시
assert.ok(sw.includes("const CACHE_NAME = 'team-okr-v75';"), 'sw.js team-okr-v75');
assert.ok(!sw.includes('team-okr-v64'), 'sw.js v64 제거');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), 'v65: 점검 모드 ON 유지');
assert.ok(main.includes("import './style-v65.css';"), 'main.jsx: style-v65.css import');

// 1) 마이그레이션: 컬럼·멱등키·환불 RPC·fulfill 가드
for (const needle of [
  "add column if not exists cancel_reason text",
  "add column if not exists canceled_at timestamptz",
  "add column if not exists canceled_by uuid",
  "add column if not exists refunded_at timestamptz",
  "add column if not exists refund_amount integer",
  "add column if not exists request_id uuid",
  "create unique index if not exists shop_orders_user_request_uidx",
  "where request_id is not null",
  "'refund'",
  "drop function if exists public.purchase_shop_item(uuid, integer, text, text, text, text, text, text);",
  "p_request_id uuid default null",
  "create or replace function public.purchase_shop_item(",
  "'deduplicated', true",
  "exception when unique_violation then",
  "v_phone_digits !~ '^01[016789][0-9]{7,8}$'",
  "char_length(v_addr_main) > 120",
  "to_char(v_total::numeric, 'FM999,999,999')",
  "create or replace function public.admin_fulfill_order(p_order_id uuid, p_fulfilled boolean)",
  "if v.status = 'canceled' then",
  "취소·환불된 주문은 지급 상태로 바꿀 수 없습니다.",
  "create or replace function public.admin_refund_order(p_order_id uuid, p_reason text)",
  "if not public.is_admin() then",
  "for update;",
  "이미 취소·환불된 주문입니다.",
  "v_order.total_price, 'refund', 'refund:' || v_order.id::text",
  "sold_count = greatest(0, coalesce(sold_count, 0) - v_order.quantity)",
  "if v_order.item_id is not null then",
  "status = 'canceled'",
  "refund_amount = v_order.total_price",
  "grant execute on function public.admin_refund_order(uuid, text) to authenticated;",
]) assert.ok(mig.includes(needle), 'migration: ' + needle.slice(0, 70));
// 마이그레이션은 멱등: add column if not exists / create ... if not exists / create or replace / drop ... if exists
const migLines = mig.split('\n').filter(l => l.trim() && !l.trim().startsWith('--'));
assert.ok(!migLines.some(l => /^\s*create table\b/i.test(l)), 'migration: 새 테이블 없음(멱등)');

// 2) ShopTab — 반려·환불 UI + 모달(confirm 금지) + canceled 해석
assert.ok(shop.includes("db.rpc('admin_refund_order'"), 'ShopTab: admin_refund_order 호출');
assert.ok(shop.includes('반려·환불'), 'ShopTab: 반려·환불 버튼/모달');
assert.ok(shop.includes('role="dialog" aria-modal="true" aria-label="반려·환불 확인"'), 'ShopTab: 반려·환불 확인 모달');
assert.ok(shop.includes('반려·환불 사유') && shop.includes('maxLength={200}'), 'ShopTab: 사유 입력 + 200자');
assert.ok(shop.includes('취소·환불됨') && shop.includes('취소·환불 완료'), 'ShopTab: canceled 배지 라벨(관리자/회원)');
assert.ok(shop.includes('환불 {formatPoints(refundAmt)}P') && shop.includes('사유: {o.cancel_reason'), 'ShopTab: 회원 화면 환불 포인트·반려 사유 표시');
assert.ok(shop.includes('shopOrderStatusInfo') && shop.includes("key: 'canceled'"), 'ShopTab: canceled 상태 매핑');
assert.ok(shop.includes('{admin && !canceled && (') && shop.includes('!canceled && ('), 'ShopTab: 취소 주문은 지급·송장·반려 버튼 숨김');
assert.ok(shop.includes('if (order.status === \'canceled\') { notify('), 'ShopTab: toggleFulfill/saveTracking canceled 가드');
// 환불은 사유 모달(자체 확인 UI)로만 — window.confirm 사용 안 함
const refundFn = shop.slice(shop.indexOf('async function submitRefund'), shop.indexOf('async function saveTracking'));
assert.ok(refundFn.length > 100 && !refundFn.includes('window.confirm'), 'ShopTab: 환불에 window.confirm 미사용');

// 3) 이중 주문 차단(멱등키) + 광클 동기 가드
assert.ok(shop.includes('crypto.randomUUID') && shop.includes('newShopRequestId()'), 'ShopTab: crypto.randomUUID 멱등키');
assert.ok(shop.includes('requestIdRef.current = newShopRequestId();'), 'ShopTab: 구매 모달 열 때 request_id 1회 생성');
assert.ok(shop.includes('p_request_id: requestId'), 'ShopTab: 구매 RPC에 p_request_id 전달');
assert.ok(shop.includes('submitInFlightRef.current') && shop.includes('if (!item || busy || submitInFlightRef.current) return;'), 'ShopTab: submitInFlightRef 동기 가드');
assert.ok(shop.includes("disabled={busy === 'buy' || !!busy || !st.canBuy}"), 'ShopTab: 구매 버튼 disabled');
assert.ok(!shop.includes("purchase_shop_item', { p_item_id: item.id, p_quantity: 1 }"), 'ShopTab: 배송지 없는 2인자 레거시 호출 제거');

// 4) 품절 상품 카드 정상 노출
assert.ok(!shop.includes('if (st.soldOut) return null;'), 'ShopTab: 품절 return null 제거');
assert.ok(shop.includes('<span className="shop-soldout" aria-label="품절">품절</span>'), 'ShopTab: 품절 배지');
assert.ok(shop.includes("{st.soldOut ? '품절' : st.canBuy ? '구매' : formatPoints(st.short) + ' P 더'}"), 'ShopTab: 품절 버튼 비활성 라벨');
assert.ok(css65.includes('.shop-card.is-soldout .shop-photo img{filter:grayscale'), 'style-v65: 품절 회색 톤');
assert.ok(shop.includes("' is-soldout' : ''"), 'ShopTab: is-soldout 클래스');

// 5) 새 주문 알림 배지(관리자 전용)
assert.ok(main.includes('const [pendingOrderCount,setPendingOrderCount]=useState(0);'), 'main: pendingOrderCount 상태');
assert.ok(main.includes("db.from('shop_orders').select('id',{count:'exact',head:true}).eq('status','paid')"), 'main: 관리자만 status=paid 가벼운 count(head) 조회');
assert.ok(main.includes("storeOrderBadge={admin?pendingOrderCount:0}"), 'main: CharacterTab 로비 스토어 배지 prop');
assert.ok(main.includes("pendingCount={admin?pendingOrderCount:0}"), 'main: ShopTab 배지 prop');
assert.ok(main.includes('store-seg-badge'), 'main: 스토어 포인트 탭 배지');
assert.ok(charTab.includes('storeOrderBadge = 0') && charTab.includes('data-store-order-badge'), 'CharacterTab: 로비 스토어 배지');
assert.ok(charTab.includes('storeOrderBadge > 0 && <i className="lobby-rail-badge"'), 'CharacterTab: 빨간 배지 렌더');
assert.ok(shop.includes('className="shop-orders-badge"'), 'ShopTab: 구매 내역/주문 관리 버튼 배지');
assert.ok(css65.includes('.shop-orders-badge{') && css65.includes('.store-seg-badge{'), 'style-v65: 배지 스타일(#EF4444 톤)');

// 6) 입력 검증 + 천단위 콤마
assert.ok(shop.includes('export const SHOP_PHONE_RE = /^01[016789][0-9]{7,8}$/;') && shop.includes('export function isValidShopPhone'), 'ShopTab: 휴대폰 형식 검증');
assert.ok(shop.includes("if (!isValidShopPhone(phone)) { notify('휴대폰 번호를 정확히 넣어 주세요. (예: 010-0000-0000)'); return; }"), 'ShopTab: buy() 휴대폰 검증');
assert.ok(shop.includes('maxLength={120}\n                        autoComplete="street-address"') && !shop.includes('maxLength={160}'), 'ShopTab: 기본 주소 maxLength 120 (DB 제한과 일치)');
assert.ok(points.includes("refund: '주문 취소 환불'"), 'points.ts: refund 원장 라벨');
assert.ok(!dist.includes('필요 1500P'), '번들: 부족 잔액 콤마 통일(레거시 문구 0)');

// 7) 패키지 test 체인에 v65 추가
assert.ok(pkg.includes('node scripts/test-v65.mjs'), 'package.json: test-v65 체인 등록');
console.log('v65 회귀 테스트 통과');
