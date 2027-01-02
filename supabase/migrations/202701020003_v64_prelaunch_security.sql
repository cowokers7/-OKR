-- v64 오픈 전 필수 보안 패치 (R-2 ~ R-5 + R-7)
--  · 멱등(idempotent) 작성: 여러 번 실행해도 같은 결과
--  · daily_performance_reports / objectives / key_results / initiatives RLS 축소
--  · team_growth_monthly_reports · team_growth_ai_reports 관리자·매니저 전용
--  · get_title_monthly_leaderboard(): 일반 멤버에게 금액 마스킹 + 순위만 제공 (관리자는 금액 유지)
--  · get_branch_goal_board(): 지점 전광판용 최소 필드(공통 KR + 본인 KR)만 반환하는 SECURITY DEFINER RPC

-- ---------------------------------------------------------------------------
-- 1) 팀 관리 범위(본인 팀 + 하위 팀, 관리자는 전체) 1회 계산 헬퍼
--    RLS 정책에서 행마다 재귀 CTE를 돌리지 않도록 no-arg STABLE 함수로 계산
-- ---------------------------------------------------------------------------
create or replace function private.manageable_team_ids()
returns uuid[]
language sql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
  select case
    when not public.is_approved() then array[]::uuid[]
    when public.is_admin() then coalesce((select array_agg(t.id) from public.teams t), array[]::uuid[])
    when exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.system_role = 'team_leader'
        and p.status = 'approved'
    ) then (
      with recursive team_scope(id) as (
        select private.current_user_team_id() where private.current_user_team_id() is not null
        union all
        select t.id from public.teams t join team_scope s on t.parent_team_id = s.id
      )
      select coalesce(array_agg(distinct id), array[]::uuid[]) from team_scope
    )
    else array[]::uuid[]
  end;
$$;
revoke all on function private.manageable_team_ids() from public;
grant execute on function private.manageable_team_ids() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2) R-2 / R-7: daily_performance_reports SELECT 정책 축소
--    기존: author_id = auth.uid() OR private.can_view_team(team_id) OR is_admin()  (팀 조상 전체 허용 → 동료 실적 노출 + 재귀 CTE 2,897회)
--    변경: 본인 행 OR 관리자 OR 팀 관리 범위(팀장 이상)
-- ---------------------------------------------------------------------------
drop policy if exists daily_performance_select_team on public.daily_performance_reports;
create policy daily_performance_select_team on public.daily_performance_reports
for select to authenticated
using (
  (author_id = (select auth.uid()))
  or (select public.is_admin())
  or (team_id in (select unnest(private.manageable_team_ids())))
);

-- ---------------------------------------------------------------------------
-- 3) R-3: objectives / key_results / initiatives 지점 전체 열람 정책 제거
-- ---------------------------------------------------------------------------
drop policy if exists objectives_read_branch on public.objectives;
drop policy if exists objectives_read on public.objectives;
create policy objectives_read on public.objectives
for select to authenticated
using (
  public.is_approved()
  and (
    (owner_id = (select auth.uid()))
    or (select public.is_admin())
    or (team_id in (select unnest(private.manageable_team_ids())))
  )
);

drop policy if exists kr_read_branch on public.key_results;
drop policy if exists initiatives_read_branch on public.initiatives;

-- key_results / initiatives / checkins / reactions 가 공유하는 열람 판정 함수도 같은 기준으로 축소
create or replace function public.can_view_objective(target_objective_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
  select public.is_approved()
    and exists (
      select 1 from public.objectives o
      where o.id = target_objective_id
        and (
          o.owner_id = (select auth.uid())
          or public.is_admin()
          or o.team_id = any (private.manageable_team_ids())
        )
    );
$$;

create or replace function public.can_view_branch_objective(target_objective_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'private'
as $$
  select public.is_approved()
    and exists (
      select 1 from public.objectives o
      where o.id = target_objective_id
        and (
          public.is_admin()
          or o.team_id = any (private.manageable_team_ids())
        )
    );
$$;

-- ---------------------------------------------------------------------------
-- 4) R-5: AI 월간 리포트 — can_view_team 상속 제거 → 관리자·매니저만
-- ---------------------------------------------------------------------------
drop policy if exists team_growth_monthly_reports_select on public.team_growth_monthly_reports;
create policy team_growth_monthly_reports_select on public.team_growth_monthly_reports
for select to authenticated
using (private.can_manage_team(team_id));

drop policy if exists team_growth_monthly_reports_insert on public.team_growth_monthly_reports;
create policy team_growth_monthly_reports_insert on public.team_growth_monthly_reports
for insert to authenticated
with check (private.can_manage_team(team_id));

drop policy if exists team_growth_monthly_reports_update on public.team_growth_monthly_reports;
create policy team_growth_monthly_reports_update on public.team_growth_monthly_reports
for update to authenticated
using (private.can_manage_team(team_id))
with check (private.can_manage_team(team_id));

drop policy if exists team_growth_ai_reports_select on public.team_growth_ai_reports;
create policy team_growth_ai_reports_select on public.team_growth_ai_reports
for select to authenticated
using (private.can_manage_team(team_id));
drop policy if exists team_growth_ai_reports_insert on public.team_growth_ai_reports;
create policy team_growth_ai_reports_insert on public.team_growth_ai_reports
for insert to authenticated
with check (private.can_manage_team(team_id));
drop policy if exists team_growth_ai_reports_update on public.team_growth_ai_reports;
create policy team_growth_ai_reports_update on public.team_growth_ai_reports
for update to authenticated
using (private.can_manage_team(team_id))
with check (private.can_manage_team(team_id));

-- ---------------------------------------------------------------------------
-- 5) R-4: get_title_monthly_leaderboard() — 일반 멤버 금액 마스킹 + 순위 제공
--    · 관리자: 모든 행의 금액 포함(기존과 동일) + sales_rank / field_rank
--    · 일반 멤버: 본인 행만 금액 노출, 타인 행 sales/development_amount/field_hours = null (masked=true)
--      칭호 판정에 필요한 순위(sales_rank: 세일즈→개발액→시간→id, field_rank: 필드시간)와 report_days만 제공
-- ---------------------------------------------------------------------------
drop function if exists public.get_title_monthly_leaderboard();
create function public.get_title_monthly_leaderboard()
returns table(
  user_id uuid,
  ym text,
  sales bigint,
  development_amount numeric,
  field_hours numeric,
  report_days integer,
  sales_rank integer,
  field_rank integer,
  masked boolean
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_admin boolean := public.is_admin();
  v_uid uuid := (select auth.uid());
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  return query
  with base as (
    select r.author_id as uid,
           to_char(r.report_date, 'YYYY-MM')::text as ym_key,
           coalesce(sum(r.sales), 0)::bigint as sales_v,
           coalesce(sum(case when r.development_amount is not null and r.development_amount < 100 then r.development_amount else 0 end), 0)::numeric as dev_v,
           coalesce(sum(r.field_hours), 0)::numeric as hours_v,
           count(distinct r.report_date)::integer as days_v
      from public.daily_performance_reports r
      join public.profiles p on p.id = r.author_id and p.status = 'approved'
     group by r.author_id, to_char(r.report_date, 'YYYY-MM')
  ), ranked as (
    select b.*,
           row_number() over (
             partition by b.ym_key
             order by b.sales_v desc, b.dev_v desc, b.hours_v desc, b.uid asc
           )::integer as sales_rank_v,
           rank() over (
             partition by b.ym_key
             order by b.hours_v desc
           )::integer as field_rank_v
      from base b
  )
  select rk.uid,
         rk.ym_key,
         case when v_admin or rk.uid = v_uid then rk.sales_v else null::bigint end,
         case when v_admin or rk.uid = v_uid then rk.dev_v else null::numeric end,
         case when v_admin or rk.uid = v_uid then rk.hours_v else null::numeric end,
         rk.days_v,
         rk.sales_rank_v,
         rk.field_rank_v,
         (not v_admin and rk.uid is distinct from v_uid)
    from ranked rk;
end;
$$;
revoke all on function public.get_title_monthly_leaderboard() from public;
grant execute on function public.get_title_monthly_leaderboard() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6) R-3 대응: 지점 전광판(GoalBoard)용 최소 필드 RPC
--    · 지점(루트 팀) objectives 의 설명(내부 단가·비고율 설명 포함)은 빈 문자열로 제거
--    · key_results 는 지점 공통(shared) KR + 본인 소유 KR 만
--    · 이니셔티브는 본인 KR 전체 / 공통 KR 중 본인에게 배정·생성된 것만
-- ---------------------------------------------------------------------------
create or replace function public.get_branch_goal_board()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private'
as $$
declare
  v_uid uuid := (select auth.uid());
  v_result jsonb;
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id,
      'title', o.title,
      'description', '',
      'period', o.period,
      'start_date', o.start_date,
      'end_date', o.end_date,
      'objective_status', o.objective_status,
      'created_at', o.created_at,
      'team_id', o.team_id,
      'owner_id', o.owner_id,
      'teams', jsonb_build_object('name', t.name),
      'key_results', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', k.id,
          'objective_id', k.objective_id,
          'title', k.title,
          'target_value', k.target_value,
          'current_value', k.current_value,
          'unit', k.unit,
          'created_at', k.created_at,
          'start_date', k.start_date,
          'end_date', k.end_date,
          'measurement_direction', k.measurement_direction,
          'baseline_value', k.baseline_value,
          'display_average', k.display_average,
          'owner_id', k.owner_id,
          'confidence', k.confidence,
          'is_shared', k.is_shared,
          'reward_points', k.reward_points,
          'initiatives', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', i.id,
              'key_result_id', i.key_result_id,
              'title', i.title,
              'description', i.description,
              'assigned_to', i.assigned_to,
              'created_by', i.created_by,
              'start_date', i.start_date,
              'due_date', i.due_date,
              'status', i.status,
              'created_at', i.created_at
            ) order by i.created_at)
            from public.initiatives i
            where i.key_result_id = k.id
              and (
                k.owner_id = v_uid
                or i.assigned_to = v_uid
                or i.created_by = v_uid
              )
          ), '[]'::jsonb)
        ) order by k.created_at)
        from public.key_results k
        where k.objective_id = o.id
          and (
            k.owner_id = v_uid
            or coalesce(k.is_shared, false) = true
          )
      ), '[]'::jsonb)
    ) order by o.created_at desc), '[]'::jsonb)
  into v_result
  from public.objectives o
  join public.teams t on t.id = o.team_id
  where t.parent_team_id is null;

  return v_result;
end;
$$;
revoke all on function public.get_branch_goal_board() from public;
grant execute on function public.get_branch_goal_board() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7) G-11: 잔여 '판매' 표현 정리 + O1 목표명 '매출' → '개발' + 공개 피드 칭호 문구 통일(Y-20)
-- ---------------------------------------------------------------------------

-- public.buy_cosmetic_item(text,integer)
CREATE OR REPLACE FUNCTION public.buy_cosmetic_item(p_item_id text, p_earned_hint integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_item public.cosmetic_items;
  v_row public.user_cosmetic_store;
  v_owned text[];
  v_eq jsonb := '{}'::jsonb;
  v_sk jsonb := '{}'::jsonb;
  v_claimed text[];
  v_spent integer := 0;
  v_earned integer;
  v_balance integer;
  v_is_admin boolean := false;
  v_max_lv integer := 1;
  v_new_eq jsonb;
  v_new_sk jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 꾸미기를 구매할 수 있습니다.';
  end if;
  select * into v_item from public.cosmetic_items where id = p_item_id;
  if not found then
    raise exception '알 수 없는 꾸미기 아이템입니다.' using errcode = 'PT404';
  end if;
  if coalesce(v_item.active, true) = false then
    raise exception '지금은 구할 수 없는 아이템이에요.' using errcode = 'PT400';
  end if;
  if v_item.slot not in ('skin', 'bg', 'ambient', 'tap_fx') then
    raise exception '지금은 구할 수 없는 아이템이에요.' using errcode = 'PT400';
  end if;
  if v_item.price <= 0 then
    raise exception '기본 아이템은 무료로 장착할 수 있어요.' using errcode = 'PT400';
  end if;
  select * into v_row from public.user_cosmetic_store where user_id = v_uid for update;
  v_owned := coalesce(v_row.owned, array[]::text[]);
  v_eq := coalesce(v_row.equipped, '{}'::jsonb);
  v_sk := coalesce(v_row.equipped_skins, '{}'::jsonb);
  v_claimed := private.cosmetic_claimed_items(v_uid);
  if p_item_id = any(v_owned) or p_item_id = any(v_claimed) then
    raise exception '이미 보유한 아이템이에요.' using errcode = 'PT409';
  end if;
  v_is_admin := public.is_admin();
  if not v_is_admin and v_item.slot = 'skin' and v_item.unlock_level > 1 then
    v_max_lv := private.member_max_level_ever(v_uid);
    if v_item.unlock_level > v_max_lv then
      raise exception 'Lv.%에서 여는 스킨이에요.', v_item.unlock_level using errcode = 'PT403';
    end if;
  end if;
  v_earned := private.diamond_earned_total(v_uid);
  if v_is_admin and p_earned_hint is not null then
    v_earned := greatest(v_earned, least(coalesce(p_earned_hint, 0), 1000000000));
  end if;
  select coalesce(sum(ci.price), 0) into v_spent
    from (select distinct x from unnest(v_owned) x where x <> all(v_claimed)) o
    join public.cosmetic_items ci on ci.id = o.x;
  v_balance := greatest(0, v_earned - v_spent);
  if v_item.price > v_balance then
    raise exception '다이아가 부족해요. 보유 %다이아 · 필요 %다이아', v_balance, v_item.price using errcode = 'PT402';
  end if;
  v_owned := array_append(v_owned, p_item_id);
  v_new_eq := v_eq;
  v_new_sk := v_sk;
  if v_item.slot = 'skin' and coalesce(v_item.species, '') <> '' then
    v_new_sk := jsonb_set(v_sk, array[v_item.species], to_jsonb(p_item_id), true);
    v_new_eq := v_eq || jsonb_build_object('skin', p_item_id);
  else
    v_new_eq := v_eq || jsonb_build_object(v_item.slot, p_item_id);
  end if;
  insert into public.user_cosmetic_store (user_id, owned, equipped, equipped_skins, migrated_from_local, updated_at)
  values (v_uid, v_owned, v_new_eq, v_new_sk, false, now())
  on conflict (user_id) do update
    set owned = excluded.owned, equipped = excluded.equipped, equipped_skins = excluded.equipped_skins, updated_at = now();
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'item_id', p_item_id,
    'balance', v_balance - v_item.price, 'spent', v_spent + v_item.price, 'earned', v_earned);
end $function$;

-- public.purchase_shop_item(uuid,integer,text,text,text,text,text,text)
CREATE OR REPLACE FUNCTION public.purchase_shop_item(p_item_id uuid, p_quantity integer DEFAULT 1, p_recipient_name text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_postal_code text DEFAULT NULL::text, p_address_main text DEFAULT NULL::text, p_address_detail text DEFAULT NULL::text, p_delivery_memo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    raise exception '지금은 구매할 수 없는 상품이에요.';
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
end $function$;

-- public.get_branch_public_feed(integer)
CREATE OR REPLACE FUNCTION public.get_branch_public_feed(p_limit integer DEFAULT 20)
 RETURNS TABLE(kind text, user_id uuid, full_name text, avatar_id text, event_date date, title_name text, message text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare
  rec record;
  v_latest date; v_month text; v_unlocked text[]; v_rep_id text; v_rep_name text;
  v_t_uids uuid[] := array[]::uuid[]; v_t_dates date[] := array[]::date[]; v_t_names text[] := array[]::text[];
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  for rec in select p.id from public.profiles p where p.status = 'approved' loop
    select max(r.report_date) into v_latest from public.daily_performance_reports r where r.author_id = rec.id;
    if v_latest is not null then
      v_month := to_char(v_latest, 'YYYY-MM');
      v_unlocked := coalesce(private.branch_member_titles(rec.id, v_month), array[]::text[]);
      select d.title_id, d.name into v_rep_id, v_rep_name from private.branch_title_defs() d
        where d.title_id = any(v_unlocked)
        order by case d.rarity when 'LEGEND' then 4 when 'EPIC' then 3 when 'RARE' then 2 else 1 end desc, d.ord asc
        limit 1;
      if v_rep_id is not null then
        v_t_uids := array_append(v_t_uids, rec.id);
        v_t_dates := array_append(v_t_dates, v_latest);
        v_t_names := array_append(v_t_names, v_rep_name);
      end if;
    end if;
  end loop;

  return query
  with day as (
    select r.author_id as uid, r.report_date as d, sum(coalesce(r.sales, 0))::integer as sales
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    group by r.author_id, r.report_date
  ),
  bigday as (
    select 'sales_3plus'::text as kind, d.uid, d.d as event_date, null::text as title_name, '하루 3건 이상 대박!'::text as message
    from day d where d.sales >= 3
  ),
  mon as (
    select distinct on (r.author_id, to_char(r.report_date, 'YYYY-MM'))
      r.author_id as uid, r.report_date as d, r.monthly_actual as ma, r.monthly_target as mt
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    where r.monthly_target is not null and r.monthly_target > 0 and r.monthly_actual is not null and r.monthly_actual >= r.monthly_target
    order by r.author_id, to_char(r.report_date, 'YYYY-MM'), r.report_date desc
  ),
  monthly as (
    select 'monthly_goal_hit'::text as kind, m.uid, m.d as event_date, null::text as title_name,
      ('월간 목표 ' || least(999, round(m.ma / m.mt * 100))::integer || '% 돌파!')::text as message
    from mon m
  ),
  titles as (
    select 'title_unlocked'::text as kind, u.uid, u.d as event_date, u.nm as title_name,
      ('''' || u.nm || ''' 칭호를 받았어요')::text as message
    from unnest(v_t_uids, v_t_dates, v_t_names) as u(uid, d, nm)
  ),
  ev as (
    select * from bigday union all select * from monthly union all select * from titles
  )
  select ev.kind, ev.uid, coalesce(p.full_name, '팀원')::text, am.avatar_id, ev.event_date::date, ev.title_name, ev.message
  from ev
  join public.profiles p on p.id = ev.uid and p.status = 'approved'
  left join private.branch_avatar_map() am on am.uid = ev.uid
  order by ev.event_date desc, case ev.kind when 'sales_3plus' then 0 when 'monthly_goal_hit' then 1 else 2 end, ev.uid
  limit greatest(1, least(100, coalesce(p_limit, 20)));
end $function$;

-- O1 목표명: 남아 있던 '매출' 표현을 현장 용어('개발')로 정리 (멱등)
update public.objectives set title = '월 개발 체급 올리기' where title = '매출 체급 올리기';
