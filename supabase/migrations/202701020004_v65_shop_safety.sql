-- v65 포인트 스토어 안전·UX 패치
--  · 멱등(idempotent) 작성: 여러 번 실행해도 같은 결과
--  · shop_orders: 반려·취소·환불 기록 컬럼(cancel_reason/canceled_at/canceled_by/refunded_at/refund_amount) + 멱등키 request_id
--  · purchase_shop_item(p_request_id 포함 9인자): 같은 request_id 재호출 시 재차감 없이 기존 주문 반환, 배송지 없는 레거시 호출 차단,
--    휴대폰 형식 검증, 주소 120자 검증, 부족 잔액 문구 천단위 콤마
--  · admin_refund_order(p_order_id, p_reason): 관리자 전용 1회 환불(스냅샷 total_price) + 재고 복구 + point_ledger refund:<order_id>
--  · admin_fulfill_order: 취소·환불된 주문은 지급 상태로 되돌릴 수 없게 차단
--  · point_ledger kind 에 'refund' 추가

-- ---------------------------------------------------------------------------
-- 1) shop_orders 컬럼·제약·인덱스 (IF NOT EXISTS / 멱등)
-- ---------------------------------------------------------------------------
alter table public.shop_orders add column if not exists cancel_reason text;
alter table public.shop_orders add column if not exists canceled_at timestamptz;
alter table public.shop_orders add column if not exists canceled_by uuid;
alter table public.shop_orders add column if not exists refunded_at timestamptz;
alter table public.shop_orders add column if not exists refund_amount integer;
alter table public.shop_orders add column if not exists request_id uuid;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'shop_orders_canceled_by_fkey') then
    alter table public.shop_orders
      add constraint shop_orders_canceled_by_fkey foreign key (canceled_by) references public.profiles(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shop_orders_refund_amount_check') then
    alter table public.shop_orders
      add constraint shop_orders_refund_amount_check check (refund_amount is null or refund_amount >= 0);
  end if;
end $$;

-- 이중 주문 차단: 사용자별 request_id 유일(값이 있을 때만)
create unique index if not exists shop_orders_user_request_uidx
  on public.shop_orders (user_id, request_id)
  where request_id is not null;

-- 관리자 새 주문 배지 count(status='paid') 가볍게
create index if not exists shop_orders_paid_idx
  on public.shop_orders (created_at desc)
  where status = 'paid';

-- ---------------------------------------------------------------------------
-- 2) point_ledger kind 에 'refund' 추가 (제약 교체 · 멱등)
-- ---------------------------------------------------------------------------
alter table public.point_ledger drop constraint if exists point_ledger_kind_check;
alter table public.point_ledger add constraint point_ledger_kind_check
  check (kind = any (array['daily','task','kr','title','manual','purchase','adjust','refund']::text[]));

-- ---------------------------------------------------------------------------
-- 3) purchase_shop_item — 멱등키 + 배송 필수 검증 강화 + 입력 검증
--    기존 8인자 오버로드를 제거하고 9인자(p_request_id DEFAULT NULL) 하나만 남긴다.
-- ---------------------------------------------------------------------------
drop function if exists public.purchase_shop_item(uuid, integer, text, text, text, text, text, text);

create or replace function public.purchase_shop_item(
  p_item_id uuid,
  p_quantity integer default 1,
  p_recipient_name text default null,
  p_phone text default null,
  p_postal_code text default null,
  p_address_main text default null,
  p_address_detail text default null,
  p_delivery_memo text default null,
  p_request_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  v_phone_digits text;
  v_postal text := nullif(btrim(coalesce(p_postal_code, '')), '');
  v_addr_main text := nullif(btrim(coalesce(p_address_main, '')), '');
  v_addr_detail text := nullif(btrim(coalesce(p_address_detail, '')), '');
  v_memo text := nullif(btrim(coalesce(p_delivery_memo, '')), '');
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 구매할 수 있습니다.';
  end if;
  if v_qty < 1 or v_qty > 99 then
    raise exception '수량이 올바르지 않습니다.';
  end if;

  -- 사용자 단위 직렬화: 서로 다른 상품 동시 구매로 인한 이중 차감 방지
  perform 1 from public.profiles where id = v_uid for update;

  -- v65 멱등키: 같은 request_id로 이미 만든 주문이 있으면 재차감·중복 생성 없이 기존 주문을 돌려준다
  if p_request_id is not null then
    select * into v_order from public.shop_orders
     where user_id = v_uid and request_id = p_request_id
     limit 1;
    if found then
      return jsonb_build_object('ok', true, 'deduplicated', true, 'request_id', p_request_id,
        'order_id', v_order.id, 'item_id', v_order.item_id, 'item_name', v_order.item_name,
        'item_image_url', v_order.item_image_url, 'unit_price', v_order.unit_price, 'quantity', v_order.quantity,
        'total_price', v_order.total_price, 'balance', public.point_balance_of(v_uid),
        'event_key', 'order:' || v_order.id::text, 'created_at', v_order.created_at,
        'delivery_type', v_order.delivery_type, 'recipient_name', v_order.recipient_name, 'phone', v_order.phone,
        'postal_code', v_order.postal_code, 'address_main', v_order.address_main,
        'address_detail', v_order.address_detail, 'delivery_memo', v_order.delivery_memo);
    end if;
  end if;

  -- 상품 행 잠금: 재고 동시 차감 방지
  select * into v_item from public.shop_items where id = p_item_id for update;
  if not found then
    raise exception '상품을 찾을 수 없습니다.';
  end if;
  if not coalesce(v_item.active, true) then
    raise exception '지금은 구매할 수 없는 상품이에요.';
  end if;
  if v_item.stock is not null and v_item.stock < v_qty then
    raise exception '재고가 부족합니다.';
  end if;

  v_delivery_type := case when v_item.delivery_type = 'gifticon' then 'gifticon' else 'shipping' end;

  -- v65: 배송 정보가 하나도 없는 레거시(2인자) 호출도 차단한다.
  --      배송 유형과 무관하게 받는 분·연락처 필수, 실물 배송은 기본 주소까지 필수.
  if v_recipient is null then raise exception '받는 분 이름을 입력해 주세요.'; end if;
  if v_phone is null then raise exception '연락처를 입력해 주세요.'; end if;
  v_phone_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
  if v_phone_digits !~ '^01[016789][0-9]{7,8}$' then
    raise exception '휴대폰 번호를 정확히 입력해 주세요. (예: 010-0000-0000)';
  end if;
  if v_delivery_type = 'shipping' and v_addr_main is null then
    raise exception '기본 주소를 입력해 주세요.';
  end if;
  if char_length(v_addr_main) > 120 then
    raise exception '기본 주소는 120자 이내로 입력해 주세요.';
  end if;

  v_total := v_item.price * v_qty;
  v_balance := public.point_balance_of(v_uid);
  if v_balance < v_total then
    raise exception '포인트가 부족합니다. (보유 %P · 필요 %P)',
      to_char(v_balance::numeric, 'FM999,999,999'), to_char(v_total::numeric, 'FM999,999,999');
  end if;

  begin
    insert into public.shop_orders (
      user_id, item_id, item_name, unit_price, quantity, total_price, item_image_url,
      delivery_type, recipient_name, phone, postal_code, address_main, address_detail, delivery_memo, request_id
    )
    values (
      v_uid, v_item.id, v_item.name, v_item.price, v_qty, v_total, v_item.image_url,
      v_delivery_type, left(v_recipient, 40), left(v_phone, 30), left(v_postal, 10),
      left(v_addr_main, 120), left(v_addr_detail, 120), left(v_memo, 200), p_request_id
    )
    returning * into v_order;
  exception when unique_violation then
    -- 동시 재시도 경합: 먼저 커밋된 같은 request_id 주문을 반환(재차감 없음)
    if p_request_id is not null then
      select * into v_order from public.shop_orders
       where user_id = v_uid and request_id = p_request_id
       limit 1;
      if found then
        return jsonb_build_object('ok', true, 'deduplicated', true, 'request_id', p_request_id,
          'order_id', v_order.id, 'item_id', v_order.item_id, 'item_name', v_order.item_name,
          'item_image_url', v_order.item_image_url, 'unit_price', v_order.unit_price, 'quantity', v_order.quantity,
          'total_price', v_order.total_price, 'balance', public.point_balance_of(v_uid),
          'event_key', 'order:' || v_order.id::text, 'created_at', v_order.created_at,
          'delivery_type', v_order.delivery_type, 'recipient_name', v_order.recipient_name, 'phone', v_order.phone,
          'postal_code', v_order.postal_code, 'address_main', v_order.address_main,
          'address_detail', v_order.address_detail, 'delivery_memo', v_order.delivery_memo);
      end if;
    end if;
    raise;
  end;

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
  return jsonb_build_object('ok', true, 'deduplicated', false, 'request_id', p_request_id,
    'order_id', v_order.id, 'item_id', v_item.id, 'item_name', v_item.name,
    'item_image_url', v_item.image_url, 'unit_price', v_item.price, 'quantity', v_qty, 'total_price', v_total,
    'balance', v_balance, 'event_key', v_key, 'created_at', v_order.created_at,
    'delivery_type', v_order.delivery_type, 'recipient_name', v_order.recipient_name, 'phone', v_order.phone,
    'postal_code', v_order.postal_code, 'address_main', v_order.address_main,
    'address_detail', v_order.address_detail, 'delivery_memo', v_order.delivery_memo);
end $function$;

revoke all on function public.purchase_shop_item(uuid, integer, text, text, text, text, text, text, uuid) from public;
grant execute on function public.purchase_shop_item(uuid, integer, text, text, text, text, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4) admin_fulfill_order — 취소·환불된 주문 부활 차단 + 행 락
-- ---------------------------------------------------------------------------
create or replace function public.admin_fulfill_order(p_order_id uuid, p_fulfilled boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v public.shop_orders;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  select * into v from public.shop_orders where id = p_order_id for update;
  if not found then
    raise exception '주문을 찾을 수 없습니다.';
  end if;
  if v.status = 'canceled' then
    raise exception '취소·환불된 주문은 지급 상태로 바꿀 수 없습니다.';
  end if;
  update public.shop_orders
     set status = case when coalesce(p_fulfilled, false) then 'fulfilled' else 'paid' end,
         fulfilled_at = case when coalesce(p_fulfilled, false) then coalesce(v.fulfilled_at, now()) else null end,
         fulfilled_by = case when coalesce(p_fulfilled, false) then coalesce(v.fulfilled_by, auth.uid()) else null end
   where id = p_order_id
  returning * into v;
  return to_jsonb(v);
end $function$;

revoke all on function public.admin_fulfill_order(uuid, boolean) from public;
grant execute on function public.admin_fulfill_order(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) admin_refund_order — 관리자 전용 1회 환불 (스냅샷 total_price 기준)
--    · 행 락(FOR UPDATE)으로 동시 중복 환불 원천 차단
--    · canceled/refunded 상태면 즉시 에러
--    · point_ledger event_key = 'refund:' || order_id (UNIQUE(user_id,event_key) 2차 방어)
--    · 상품 재고·sold_count 복구(상품이 삭제된 주문은 item_id NULL → 건너뛰고 환불만 완료)
-- ---------------------------------------------------------------------------
create or replace function public.admin_refund_order(p_order_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_order public.shop_orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_ledger_id uuid;
  v_balance bigint;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if v_reason is null then
    raise exception '반려·환불 사유를 입력해 주세요.';
  end if;
  if p_order_id is null then
    raise exception '주문을 찾을 수 없습니다.';
  end if;

  select * into v_order from public.shop_orders where id = p_order_id for update;
  if not found then
    raise exception '주문을 찾을 수 없습니다.';
  end if;
  if v_order.status = 'canceled' or v_order.refunded_at is not null or v_order.canceled_at is not null then
    raise exception '이미 취소·환불된 주문입니다.';
  end if;

  -- 스냅샷 total_price 로 정확히 1회 환불(요청 금액 인자 없음 — 가격 변경 후에도 주문 당시 금액 기준)
  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_order.user_id, v_order.total_price, 'refund', 'refund:' || v_order.id::text,
          '주문 취소 환불 · ' || v_order.item_name,
          jsonb_build_object('order_id', v_order.id, 'item_id', v_order.item_id, 'item_name', v_order.item_name,
                             'unit_price', v_order.unit_price, 'quantity', v_order.quantity,
                             'total_price', v_order.total_price, 'reason', left(v_reason, 200)), v_uid)
  returning id into v_ledger_id;

  -- 재고 복구: 상품이 이미 삭제된 주문(item_id NULL)이어도 에러 없이 환불만 완료
  if v_order.item_id is not null then
    update public.shop_items
       set stock = case when stock is null then null else stock + v_order.quantity end,
           sold_count = greatest(0, coalesce(sold_count, 0) - v_order.quantity),
           updated_at = now()
     where id = v_order.item_id;
  end if;

  update public.shop_orders
     set status = 'canceled',
         cancel_reason = left(v_reason, 200),
         canceled_at = now(),
         canceled_by = v_uid,
         refunded_at = now(),
         refund_amount = v_order.total_price
   where id = v_order.id
  returning * into v_order;

  v_balance := public.point_balance_of(v_order.user_id);
  return to_jsonb(v_order) || jsonb_build_object(
    'ok', true, 'order_id', v_order.id, 'refund_amount', v_order.refund_amount,
    'refund_ledger_id', v_ledger_id, 'refund_event_key', 'refund:' || v_order.id::text, 'balance', v_balance);
end $function$;

revoke all on function public.admin_refund_order(uuid, text) from public;
grant execute on function public.admin_refund_order(uuid, text) to authenticated;
