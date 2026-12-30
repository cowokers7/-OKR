-- ============================================================================
-- 202612300005_shop_shipping_and_scale.sql
-- 샵 업그레이드 ① 배송지·연락처·송장 주문 시스템 + ② 1만 개 대응 검색·페이지네이션
-- - 멱등(여러 번 실행해도 안전) · 테이블/컬럼/데이터 삭제 없음 · 개인 데이터 0건
-- - 순수 구조(스키마·인덱스·RPC·기존 상품 분류 백필)만 다룬다.
--   (기존 상품권류 삭제·실물 1,000개 추가는 별도 7_*.txt 파일에서 실행)
-- - 202612300002_points_and_shop.sql 이 먼저 적용된 DB를 전제로 한다.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. shop_items 확장 (1만 개 대응)
--    - category      : 카테고리 서버 필터용 (카페·간식 / 현장템 / 외식·배달 / 테크·생활 / 프리미엄 / 기타)
--    - delivery_type : 배송 유형 (gifticon | shipping) · 기본값은 실물 배송(shipping)
-- ----------------------------------------------------------------------------
alter table public.shop_items add column if not exists category text not null default '기타';
alter table public.shop_items add column if not exists delivery_type text not null default 'shipping';

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'shop_items_delivery_type_check'
       and conrelid = 'public.shop_items'::regclass
  ) then
    alter table public.shop_items
      add constraint shop_items_delivery_type_check
      check (delivery_type in ('gifticon', 'shipping'));
  end if;
end $$;

-- 기존 임시 상품(created_by is null)의 category 백필 — description·name 키워드 우선순위
-- (프론트 inferShopCategory 와 동일한 규칙 · 이미 지정된 카테고리는 건드리지 않는다)
update public.shop_items
   set category = case
     when (coalesce(description, '') || ' ' || coalesce(name, '')) ~ '(프리미엄|전설 ?보상)' then '프리미엄'
     when (coalesce(description, '') || ' ' || coalesce(name, '')) like '%현장템%' then '현장템'
     when (coalesce(description, '') || ' ' || coalesce(name, '')) ~ '(카페|편의점|간식|음료|생수)' then '카페·간식'
     when (coalesce(description, '') || ' ' || coalesce(name, '')) ~ '(외식|배달|치킨|피자|베이커리|디저트|문화)' then '외식·배달'
     when (coalesce(description, '') || ' ' || coalesce(name, '')) ~ '(테크|생활|건강|뷰티)' then '테크·생활'
     else category
   end
 where created_by is null
   and (category is null or btrim(category) = '' or category = '기타');

-- 기존 임시 상품의 delivery_type 백필 — 상품권·기프트카드·교환권·관람권·식사권·예매권류만 gifticon, 나머지 실물 배송
update public.shop_items
   set delivery_type = case
     when (coalesce(name, '') || ' ' || coalesce(description, ''))
          ~ '(상품권|기프트카드|교환권|관람권|식사권|금액권|예매권|모바일 ?카드|뷔페|원권)' then 'gifticon'
     else 'shipping'
   end
 where created_by is null
   and (delivery_type is null or delivery_type = 'shipping');

-- ----------------------------------------------------------------------------
-- 2. 검색·정렬·카테고리 필터용 인덱스 (서버 20개씩 페이지네이션 대응)
-- ----------------------------------------------------------------------------
create index if not exists shop_items_active_cat_price_idx on public.shop_items (active, category, price, id);
create index if not exists shop_items_active_price_idx on public.shop_items (active, price, id);
create index if not exists shop_items_active_sort_idx2 on public.shop_items (active, sort_order, id);
create index if not exists shop_items_name_lower_idx on public.shop_items (lower(name));

-- pg_trgm 확장이 허용된 DB면 상품명 ilike '%검색어%' 가속용 GIN 인덱스도 시도(실패해도 전체 마이그레이션은 계속)
do $$
begin
  begin
    create extension if not exists pg_trgm;
  exception when others then
    null;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    begin
      execute 'create index if not exists shop_items_name_trgm_idx on public.shop_items using gin (name gin_trgm_ops)';
    exception when others then
      null;
    end;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. shop_orders 확장 (배송지·연락처·배송메모·택배사·송장번호)
--    - 모두 nullable 허용 → 기존 주문 100% 호환
-- ----------------------------------------------------------------------------
alter table public.shop_orders add column if not exists delivery_type text default 'shipping';
alter table public.shop_orders add column if not exists recipient_name text;
alter table public.shop_orders add column if not exists phone text;
alter table public.shop_orders add column if not exists postal_code text;
alter table public.shop_orders add column if not exists address_main text;
alter table public.shop_orders add column if not exists address_detail text;
alter table public.shop_orders add column if not exists delivery_memo text;
alter table public.shop_orders add column if not exists carrier text;
alter table public.shop_orders add column if not exists tracking_number text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'shop_orders_delivery_type_check'
       and conrelid = 'public.shop_orders'::regclass
  ) then
    alter table public.shop_orders
      add constraint shop_orders_delivery_type_check
      check (delivery_type is null or delivery_type in ('gifticon', 'shipping'));
  end if;
end $$;

create index if not exists shop_orders_status_created_idx on public.shop_orders (status, created_at desc);
create index if not exists shop_orders_tracking_idx on public.shop_orders (tracking_number);

-- ----------------------------------------------------------------------------
-- 4. purchase_shop_item RPC 확장
--    - 기존 (uuid, integer) 시그니처는 제거하고, 새 인자 6개에 기본값 null 을 둔
--      단일 함수로 교체 → 예전 2인자 호출도 그대로 성공(하위 호환).
--    - shop_items.delivery_type 을 주문에 스냅샷 저장.
--    - 배송 정보 인자를 하나라도 넘긴 호출은 수령인·연락처(·실물은 기본 주소) 필수 검증.
-- ----------------------------------------------------------------------------
drop function if exists public.purchase_shop_item(uuid, integer);

create or replace function public.purchase_shop_item(
  p_item_id uuid,
  p_quantity integer default 1,
  p_recipient_name text default null,
  p_phone text default null,
  p_postal_code text default null,
  p_address_main text default null,
  p_address_detail text default null,
  p_delivery_memo text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item public.shop_items;
  v_qty integer := coalesce(p_quantity, 1);
  v_total integer;
  v_balance bigint;
  v_order public.shop_orders;
  v_key text;
  v_delivery_type text;
  v_recipient text := nullif(btrim(coalesce(p_recipient_name, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_postal text := nullif(btrim(coalesce(p_postal_code, '')), '');
  v_addr_main text := nullif(btrim(coalesce(p_address_main, '')), '');
  v_addr_detail text := nullif(btrim(coalesce(p_address_detail, '')), '');
  v_memo text := nullif(btrim(coalesce(p_delivery_memo, '')), '');
  v_has_delivery boolean;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 구매할 수 있습니다.';
  end if;
  if v_qty < 1 or v_qty > 99 then
    raise exception '수량이 올바르지 않습니다.';
  end if;

  -- 사용자 단위 직렬화: 서로 다른 상품 동시 구매로 인한 이중 차감 방지
  perform 1 from public.profiles where id = v_uid for update;
  -- 상품 행 잠금: 재고 동시 차감 방지
  select * into v_item from public.shop_items where id = p_item_id for update;
  if not found then
    raise exception '상품을 찾을 수 없습니다.';
  end if;
  if not coalesce(v_item.active, true) then
    raise exception '판매가 종료된 상품입니다.';
  end if;
  if v_item.stock is not null and v_item.stock < v_qty then
    raise exception '재고가 부족합니다.';
  end if;

  v_delivery_type := case when v_item.delivery_type = 'gifticon' then 'gifticon' else 'shipping' end;

  -- 배송 정보가 하나라도 들어온 호출(신규 UI)은 필수값 검증. (예전 2인자 호출은 검증 생략)
  v_has_delivery := v_recipient is not null or v_phone is not null or v_postal is not null
                    or v_addr_main is not null or v_addr_detail is not null or v_memo is not null;
  if v_has_delivery then
    if v_recipient is null then raise exception '받는 분 이름을 입력해 주세요.'; end if;
    if v_phone is null then raise exception '연락처를 입력해 주세요.'; end if;
    if v_delivery_type = 'shipping' and v_addr_main is null then raise exception '기본 주소를 입력해 주세요.'; end if;
  end if;

  v_total := v_item.price * v_qty;
  v_balance := public.point_balance_of(v_uid);
  if v_balance < v_total then
    raise exception '포인트가 부족합니다. (보유 %P · 필요 %P)', v_balance, v_total;
  end if;

  insert into public.shop_orders (
    user_id, item_id, item_name, unit_price, quantity, total_price, item_image_url,
    delivery_type, recipient_name, phone, postal_code, address_main, address_detail, delivery_memo
  )
  values (
    v_uid, v_item.id, v_item.name, v_item.price, v_qty, v_total, v_item.image_url,
    v_delivery_type, left(v_recipient, 40), left(v_phone, 30), left(v_postal, 10),
    left(v_addr_main, 120), left(v_addr_detail, 120), left(v_memo, 200)
  )
  returning * into v_order;

  v_key := 'order:' || v_order.id::text;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, -v_total, 'purchase', v_key, '샵 구매 · ' || v_item.name,
          jsonb_build_object('order_id', v_order.id, 'item_id', v_item.id, 'item_name', v_item.name,
                             'unit_price', v_item.price, 'quantity', v_qty, 'total_price', v_total,
                             'item_image_url', v_item.image_url, 'delivery_type', v_delivery_type), v_uid);

  update public.shop_items
     set stock = case when stock is null then null else stock - v_qty end,
         sold_count = coalesce(sold_count, 0) + v_qty,
         updated_at = now()
   where id = v_item.id;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'order_id', v_order.id, 'item_id', v_item.id, 'item_name', v_item.name,
    'item_image_url', v_item.image_url, 'unit_price', v_item.price, 'quantity', v_qty, 'total_price', v_total,
    'balance', v_balance, 'event_key', v_key, 'created_at', v_order.created_at,
    'delivery_type', v_order.delivery_type, 'recipient_name', v_order.recipient_name, 'phone', v_order.phone,
    'postal_code', v_order.postal_code, 'address_main', v_order.address_main,
    'address_detail', v_order.address_detail, 'delivery_memo', v_order.delivery_memo);
end $$;

-- ----------------------------------------------------------------------------
-- 5. 관리자 전용: 택배사·송장번호 저장 RPC
-- ----------------------------------------------------------------------------
create or replace function public.admin_update_order_tracking(
  p_order_id uuid,
  p_carrier text,
  p_tracking_number text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v public.shop_orders;
  v_carrier text := nullif(btrim(coalesce(p_carrier, '')), '');
  v_tracking text := nullif(btrim(coalesce(p_tracking_number, '')), '');
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  update public.shop_orders
     set carrier = left(v_carrier, 40),
         tracking_number = left(v_tracking, 60)
   where id = p_order_id
  returning * into v;
  if not found then
    raise exception '주문을 찾을 수 없습니다.';
  end if;
  return to_jsonb(v);
end $$;

-- ----------------------------------------------------------------------------
-- 6. 실행 권한 (authenticated 만)
-- ----------------------------------------------------------------------------
revoke all on function public.purchase_shop_item(uuid, integer, text, text, text, text, text, text) from public, anon;
revoke all on function public.admin_update_order_tracking(uuid, text, text) from public, anon;

grant execute on function public.purchase_shop_item(uuid, integer, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_update_order_tracking(uuid, text, text) to authenticated;

-- PostgREST 스키마 캐시 즉시 갱신
notify pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- 요약
-- - tables altered : shop_items (+category, +delivery_type)
--                    shop_orders (+delivery_type, recipient_name, phone, postal_code,
--                                 address_main, address_detail, delivery_memo, carrier, tracking_number)
-- - indexes added  : shop_items_active_cat_price_idx, shop_items_active_price_idx,
--                    shop_items_active_sort_idx2, shop_items_name_lower_idx,
--                    (가능 시) shop_items_name_trgm_idx, shop_orders_status_created_idx,
--                    shop_orders_tracking_idx
-- - functions      : purchase_shop_item(8 args, 구 2인자 호환),
--                    admin_update_order_tracking(uuid, text, text)
-- ----------------------------------------------------------------------------
