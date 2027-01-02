-- ============================================================================
-- Champions OKR · 💎 v68 — 전 보상 포인트 50% + 다이아 전환 통일 (DB)
-- 2027-01-02 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전 · 기존 보상 행 불변)
--
-- 원칙 (사용자 지시: "모든 보상을 포인트 다이아 나눠서 지급해")
--  · v67 일간 미션(평일 275P·💎35 / 주말 225P·💎35)은 이미 완료 → 이 마이그레이션은 건드리지 않는다.
--  · 나머지 모든 보상: 포인트를 약 50% 로 줄이고, 줄어든 포인트분을 💎 다이아로 전환(10P = 1💎).
--  · 다이아 지급 경로는 기존 보상함(reward_inbox)의 diamonds 컬럼 그대로다.
--      reward_type 'bundle' (points>0 & diamonds>0) → claim_reward_inbox 수령 시
--      point_ledger(P) + claimed row.diamonds(💎) → private.diamond_earned_total / get_reward_inbox_summary 합산.
--      → claim_reward_inbox · diamond_earned_total · 클레임 UI 는 변경 없이 100% 호환된다.
--  · 과거 reward_inbox(36행) · point_ledger(26행) · title_earn_history · daily_performance_reports 등
--    기존 행은 일절 UPDATE/DELETE 하지 않는다. (소급 지급 없음)
--
-- ┌ 항목별 Before(v67) → After(v68) ───────────────────────────────────────────┐
-- │ 주간 마일스톤 25%   │  50P        │  25P · 💎5                            │
-- │               50%   │ 100P        │  50P · 💎5                            │
-- │               75%   │ 150P        │  75P · 💎10                           │
-- │              100%   │ 300P · 💎10 │ 150P · 💎25   (주당 600P·10 → 300P·45)  │
-- │ 월간 마일스톤 25%   │ 150P        │  75P · 💎10                           │
-- │               50%   │ 250P        │ 125P · 💎15                           │
-- │               75%   │ 350P        │ 175P · 💎20                           │
-- │              100%   │ 500P · 💎20 │ 250P · 💎45                           │
-- │              120%   │ 400P · 💎30 │ 200P · 💎50   (월간 1,650P·50 → 825P·140)│
-- │ KR 100% 완료        │ 3,000P      │ 1,500P · 💎150                        │
-- │ 실행 과제 완료      │  500P       │  250P · 💎25                          │
-- │ 튜토리얼 8단계      │ 800P · 💎70 │ 400P · 💎110 (단계 50P·💎5, 3단계 💎25, 올클리어 💎50) │
-- │ 칭호 75종           │ 813,800P 합 │ 406,900P 합 + 💎40,690 (각 칭호 포인트 50% · 10P=1💎)│
-- │ point_settings 기본 │ init 500 /  │ init 250 / kr 1,500 /                 │
-- │                     │ kr 3,000 /  │ title N 250 · R 750 · E 2,000 · L 5,000│
-- │                     │ N500·R1500·E4000·L10000 │                       │
-- └──────────────────────────────────────────────────────────────────────────┘
--  · v53 반복 월간 칭호 25% 규칙: 포인트가 절반이 됐으므로 재도전 보너스 하한도 250P → 125P 로 절반
--    (point_title_repeat_amount · 프론트 titleRepeatPoints 동일). 반복 달 다이아도 기본값의 25%,
--    최소 5💎, 5💎 단위 반올림(상한 = 기본값).
--  · 칭호 다이아 필드 신설: public.point_title_rewards.reward_diamonds (기본 0).
--    기존 등급별 자동 다이아(DIAMOND_RULES.titleRarity 100/250/500/1000)는 그대로 두고,
--    전환 다이아(reward_diamonds)를 보상함 bundle 로 '합산' 지급한다 = 기존 다이아에 합산.
--  · reward_inbox_sync 는 칭호·KR·실행 과제 후보의 포인트·다이아를 서버가 다시 계산한다
--    (클라이언트 값 신뢰 금지). 이미 있는 reward_inbox 행은 ON CONFLICT DO NOTHING 으로 불변.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) point_settings 기본값 절반 (1회성 · 멱등: 옛 값일 때만)
-- ---------------------------------------------------------------------------
update public.point_settings set initiative_points = 250   where id = 1 and initiative_points = 500;
update public.point_settings set kr_points = 1500          where id = 1 and kr_points = 3000;
update public.point_settings set title_normal_points = 250 where id = 1 and title_normal_points = 500;
update public.point_settings set title_rare_points = 750   where id = 1 and title_rare_points = 1500;
update public.point_settings set title_epic_points = 2000  where id = 1 and title_epic_points = 4000;
update public.point_settings set title_legend_points = 5000 where id = 1 and title_legend_points = 10000;

-- ---------------------------------------------------------------------------
-- 2) point_title_rewards.reward_diamonds 신설 + 75종 배점 50% / 다이아 전환
--    · reward_points = round(old * 0.5)  (75종 전부 100 단위로 떨어짐)
--    · reward_diamonds = reward_points / 10  (10P = 1💎 · 최소 10💎 · 5/10 단위)
--    · 멱등: (title_id, pts, dia) 값이 이미 같으면 UPDATE 없음
-- ---------------------------------------------------------------------------
alter table public.point_title_rewards
  add column if not exists reward_diamonds integer not null default 0;

update public.point_title_rewards t
   set reward_points = m.pts,
       reward_diamonds = m.dia
  from (values
    ('sales_1000', 75000, 7500),
    ('sales_900', 60000, 6000),
    ('sales_800', 45000, 4500),
    ('sales_700', 35000, 3500),
    ('sales_600', 27500, 2750),
    ('sales_500', 21000, 2100),
    ('sales_400', 15000, 1500),
    ('hours_1000', 11000, 1100),
    ('sales_300', 11000, 1100),
    ('legend_200', 7500, 750),
    ('alley_captain', 6000, 600),
    ('hundred_battles', 6000, 600),
    ('contact_10k', 5000, 500),
    ('half_year_runner', 5000, 500),
    ('phoenix', 5000, 500),
    ('centurion', 4000, 400),
    ('map_master', 4000, 400),
    ('hours_300', 3500, 350),
    ('three_million_club', 3500, 350),
    ('four_seasons', 3000, 300),
    ('half_hundred_days', 3000, 300),
    ('contact_monster', 2500, 250),
    ('local_boss', 2500, 250),
    ('half_century', 2250, 225),
    ('nomad', 2000, 200),
    ('veteran', 2000, 200),
    ('weekend_champion', 2000, 200),
    ('iron_stamina', 1250, 125),
    ('million_field', 1250, 125),
    ('rookie_grad', 1250, 125),
    ('weekend_artisan', 1250, 125),
    ('first_harvest', 1000, 100),
    ('multikill_artisan', 1000, 100),
    ('town_explorer', 750, 75),
    ('weekend_pioneer', 750, 75),
    ('contact_collector', 500, 50),
    ('first_step', 500, 50),
    ('handshake_god', 500, 50),
    ('closing_lover', 150, 15),
    ('talk_rookie', 150, 15),
    ('ace', 2500, 250),
    ('overachiever', 2250, 225),
    ('month_hours_150', 2000, 200),
    ('amount_sniper', 1750, 175),
    ('month_dev_100', 1750, 175),
    ('monthly_finisher', 1500, 150),
    ('rising_curve', 1500, 150),
    ('month_sales_30', 1250, 125),
    ('field_king', 1000, 100),
    ('focus_king', 1000, 100),
    ('month_dev_60', 900, 90),
    ('perfect_attendance', 900, 90),
    ('clean_finisher', 750, 75),
    ('month_sales_20', 750, 75),
    ('sharpshooter', 750, 75),
    ('club_100h', 600, 60),
    ('one_shot', 600, 60),
    ('rocket_start', 500, 50),
    ('sniper', 500, 50),
    ('weekend_warrior', 500, 50),
    ('month_dev_30', 400, 40),
    ('month_hours_50', 400, 40),
    ('month_sales_10', 400, 40),
    ('month_regions_5', 350, 35),
    ('no_zero_week', 300, 30),
    ('openrun_killer', 300, 30),
    ('bulldozer', 250, 25),
    ('iron_streak', 250, 25),
    ('machine_gun', 250, 25),
    ('thousand_contacts', 250, 25),
    ('time_wizard', 250, 25),
    ('zero_breaker', 250, 25),
    ('hat_trick', 200, 20),
    ('month_contact_500', 150, 15),
    ('closing_master', 100, 10)
  ) as m(title_id, pts, dia)
 where t.title_id = m.title_id
   and (t.reward_points is distinct from m.pts or t.reward_diamonds is distinct from m.dia);

-- ---------------------------------------------------------------------------
-- 3) point_title_amount — 등급 폴백 기본값도 절반 (N 250 · R 750 · E 2,000 · L 5,000)
-- ---------------------------------------------------------------------------
create or replace function public.point_title_amount(p_title_id text)
returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_points integer;
  v_rarity text;
  s public.point_settings;
begin
  select t.reward_points, t.rarity into v_points, v_rarity
    from public.point_title_rewards t where t.title_id = p_title_id;
  if found and v_points is not null then
    return v_points;
  end if;
  if v_rarity is null then v_rarity := upper(coalesce(p_title_id, 'NORMAL')); end if;
  select * into s from public.point_settings where id = 1;
  if not found then
    -- v68: 포인트 절반(등급 기본값) — NORMAL 250 · RARE 750 · EPIC 2,000 · LEGEND 5,000
    return case v_rarity when 'LEGEND' then 5000 when 'EPIC' then 2000 when 'RARE' then 750 else 250 end;
  end if;
  return case v_rarity
    when 'LEGEND' then s.title_legend_points
    when 'EPIC' then s.title_epic_points
    when 'RARE' then s.title_rare_points
    else s.title_normal_points end;
end $$;

-- ---------------------------------------------------------------------------
-- 4) v53 반복 월간 칭호 재도전 보너스 — 신규 포인트 기준 하한 125P (옛 250P 의 50%)
--    기본값의 25%, 최소 125P, 기본값 상한.
-- ---------------------------------------------------------------------------
create or replace function public.point_title_repeat_amount(p_base integer)
returns integer
language sql immutable set search_path = public as $$
  select least(greatest(coalesce(p_base, 0), 0),
               greatest(125, round(coalesce(p_base, 0) * 0.25)::int))
$$;

-- ---------------------------------------------------------------------------
-- 5) 칭호 다이아 단가/재도전 규칙 (v68 신설)
--    · point_title_diamond_amount(title) = reward_diamonds (폴백: 포인트/10, 최소 10💎)
--    · point_title_diamonds_for(title, uid, period) = 최초 100% / 반복 달 25%(최소 5💎 · 5💎 단위 · 상한)
-- ---------------------------------------------------------------------------
create or replace function public.point_title_diamond_amount(p_title_id text)
returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_dia integer;
begin
  select t.reward_diamonds into v_dia from public.point_title_rewards t where t.title_id = p_title_id;
  if found and v_dia is not null then
    return greatest(0, v_dia);
  end if;
  return greatest(10, round(public.point_title_amount(p_title_id) / 10.0)::int);
end $$;

create or replace function public.point_title_diamonds_for(p_title_id text, p_user_id uuid, p_period_key text default 'lifetime')
returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_base integer;
  v_pk text := coalesce(nullif(btrim(coalesce(p_period_key, '')), ''), 'lifetime');
  v_prior boolean := false;
begin
  v_base := public.point_title_diamond_amount(p_title_id);
  if v_pk = 'lifetime' or p_user_id is null then
    return v_base;
  end if;
  select exists (
    select 1 from public.title_earn_history h
     where h.user_id = p_user_id and h.title_id = p_title_id
       and h.period_key <> 'lifetime' and h.period_key < v_pk
  ) into v_prior;
  if v_prior then
    -- v68: 반복 달 재도전 보너스 — 기본값의 25%, 최소 5💎, 5💎 단위 반올림, 기본값 상한
    return least(v_base, greatest(5, round(v_base * 0.25 / 5.0)::int * 5));
  end if;
  return v_base;
end $$;

revoke all on function public.point_title_diamond_amount(text) from public, anon;
revoke all on function public.point_title_diamonds_for(text, uuid, text) from public, anon;
grant execute on function public.point_title_diamond_amount(text) to authenticated;
grant execute on function public.point_title_diamonds_for(text, uuid, text) to authenticated;
grant execute on function public.point_title_diamond_amount(text) to service_role;
grant execute on function public.point_title_diamonds_for(text, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 6) claim_kr_point — 폴백 3,000 → 1,500 (실제 금액은 point_settings.kr_points = 1,500)
--    다이아 150💎 은 보상함 bundle 행(reward_inbox.diamonds)으로 지급된다.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_kr_point(p_kr_id uuid, p_period text DEFAULT NULL::text, p_current numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_kr public.key_results;
  v_obj public.objectives;
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
  v_period text;
  v_current numeric;
  v_target numeric;
  v_lower boolean;
  v_achieved boolean := false;
  v_auto jsonb;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  select * into v_kr from public.key_results where id = p_kr_id;
  if not found then
    raise exception '핵심 결과를 찾을 수 없습니다.';
  end if;
  select * into v_obj from public.objectives where id = v_kr.objective_id;
  if v_kr.owner_id is distinct from v_uid then
    raise exception '이 핵심 결과의 담당자만 받을 수 있습니다.';
  end if;

  v_period := coalesce(nullif(btrim(coalesce(p_period, '')), ''), nullif(v_obj.period, ''), '2027-Q1');
  if v_period !~ '^[0-9]{4}-(Q[1-4]|[0-9]{2})$' then
    raise exception 'KR 기간 형식이 올바르지 않습니다.';
  end if;
  if v_period < '2027' then
    raise exception '2027년 이전 기간의 KR은 포인트 대상이 아닙니다.';
  end if;

  -- [v41 P0 #02] 클라이언트 p_current 는 절대 신뢰하지 않는다.
  --   자동 KR → 서버가 DB 업무일지로 계산한 값, 수동 KR → DB key_results.current_value
  v_auto := private.kr_auto_eval(p_kr_id);
  if (v_auto ->> 'metric') is not null then
    if coalesce((v_auto ->> 'pending')::boolean, false) then
      raise exception '아직 KR 집계 대기 중입니다. (% 업무일지가 쌓이면 자동 계산됩니다.)', coalesce(v_auto ->> 'month', '');
    end if;
    v_current := (v_auto ->> 'value')::numeric;
  else
    v_current := v_kr.current_value;
  end if;
  v_target := v_kr.target_value;
  if v_current is null or v_target is null then
    raise exception 'KR의 현재값과 목표값이 있어야 달성 여부를 확인할 수 있습니다.';
  end if;
  v_lower := (v_kr.measurement_direction = 'lower')
    or (v_kr.baseline_value is not null and v_target < v_kr.baseline_value);
  if v_lower then
    v_achieved := v_current <= v_target;
  else
    v_achieved := v_current >= v_target;
  end if;
  if not v_achieved then
    raise exception '아직 KR 100%%를 달성하지 않았습니다. (현재 % / 목표 %)', round(v_current, 2), v_target;
  end if;

  select * into v_settings from public.point_settings where id = 1;
  v_delta := coalesce(v_kr.reward_points, v_settings.kr_points, 1500);
  if v_delta <= 0 then
    raise exception '이 핵심 결과는 지급 포인트가 0P로 설정되어 있습니다.';
  end if;
  v_key := 'kr:' || v_period || ':' || p_kr_id::text;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'kr', v_key, 'KR 100% 달성 · ' || left(v_kr.title, 80),
          jsonb_build_object('key_result_id', p_kr_id, 'objective_id', v_kr.objective_id, 'period', v_period, 'current', v_current, 'target', v_target), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'kr', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $function$;


-- ---------------------------------------------------------------------------
-- 7) reward_inbox_sync — 칭호·KR·실행 과제 후보의 포인트·다이아를 서버가 다시 계산
--    · title: points = point_title_amount_for() · diamonds = point_title_diamonds_for()
--    · kr   : points = coalesce(kr.reward_points, kr_points=1,500) · diamonds = 150
--    · task : points = coalesce(initiative.reward_points, initiative_points=250) · diamonds = 25
--    · reward_type = bundle(P+💎) / diamonds / points · 이미 있는 행은 ON CONFLICT DO NOTHING
-- ---------------------------------------------------------------------------
create or replace function public.reward_inbox_sync(p_items jsonb DEFAULT '[]'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_rows int := 0;
  v_reconciled int := 0;
  v_item jsonb;
  v_cat text;
  v_event text;
  v_pts integer;
  v_dia integer;
  v_title text;
  v_desc text;
  v_icon text;
  v_item_id text;
  v_item_name text;
  v_meta jsonb;
  v_idx int := 0;
  v_tid text;
  v_tmonth text;
  v_period_key text;
  v_is_repeat boolean := false;
  v_kr_diamonds constant integer := 150;   -- v68: KR 100% 완료 💎150 (1,500P 의 50% 전환)
  v_task_diamonds constant integer := 25;  -- v68: 실행 과제 완료 💎25 (250P 의 50% 전환)
  v_type text;

  v_today date;
  v_season_year int;
  v_season_q int;
  v_season_key text;
  v_season_label text;
  v_season_start date;
  v_season_end date;
  v_cur_xp numeric;
  v_cur_lv int;
  v_max_lv int;
  v_ms record;
  v_av record;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 보상함을 사용할 수 있습니다.';
  end if;

  -- 2-1) 다른 경로(point_ledger)로 이미 지급된 이벤트 → 대기 행을 수령 완료로 정리 (중복 지급 방지)
  update public.reward_inbox r
     set status = 'claimed',
         claimed_at = coalesce(r.claimed_at, now()),
         meta = coalesce(r.meta, '{}'::jsonb) || jsonb_build_object('reconciled_from_ledger', true)
   where r.user_id = v_uid
     and r.status = 'pending'
     and exists (select 1 from public.point_ledger l where l.user_id = v_uid and l.event_key = r.event_key);
  get diagnostics v_reconciled = row_count;

  -- 2-2) 클라이언트가 계산한 칭호·KR·실행 과제 후보 적립 (최대 60건)
  if p_items is not null and jsonb_typeof(p_items) = 'array' then
    for v_item in
      select t.it from jsonb_array_elements(p_items) with ordinality as t(it, ord)
      order by ord
      limit 60
    loop
      begin
        v_cat := coalesce(v_item->>'category', '');
        if v_cat not in ('title', 'kr') then continue; end if;
        v_event := left(btrim(coalesce(v_item->>'event_key', '')), 140);
        if v_event = '' then continue; end if;
        if v_cat = 'title' and v_event !~ '^title:' then continue; end if;
        if v_cat = 'kr' and v_event !~ '^(kr|task):' then continue; end if;

        -- 이미 원장에 지급 완료된 이벤트는 적립하지 않는다
        if exists (select 1 from public.point_ledger l where l.user_id = v_uid and l.event_key = v_event) then
          continue;
        end if;

        v_pts := greatest(0, least(1000000, coalesce(nullif(v_item->>'points', '')::int, 0)));
        v_dia := 0;
        v_title := left(coalesce(nullif(btrim(v_item->>'title', ''), ''), '보상'), 120);
        v_desc := left(coalesce(v_item->>'description', ''), 240);
        v_icon := left(coalesce(nullif(v_item->>'icon', ''), '🎁'), 8);
        v_meta := case when jsonb_typeof(v_item->'meta') = 'object' then v_item->'meta' else '{}'::jsonb end;

        -- v52/v68: 칭호 후보는 서버가 다시 검증·계산한다.
        --   · 순위형 월간 칭호(ace · field_king)는 집계 중(월 마감 전 · 지점 보고일 10일 미만)이면 적립하지 않는다
        --   · 포인트 = point_title_amount_for(v68 절반 배점 · 반복 25% 최소 125P)
        --   · 다이아 = point_title_diamonds_for(v68 전환 다이아 · 반복 25% 최소 5💎)
        if v_cat = 'title' then
          v_tid := btrim(coalesce(v_meta->>'title_id', ''));
          if v_tid = '' and v_event ~ '^title:life:' then
            v_tid := substring(v_event from '^title:life:(.+)$');
          elsif v_tid = '' and v_event ~ '^title:[0-9]{4}-[0-9]{2}:' then
            v_tid := substring(v_event from '^title:[0-9]{4}-[0-9]{2}:(.+)$');
          end if;
          v_tmonth := null;
          if v_event ~ '^title:[0-9]{4}-[0-9]{2}:' then
            v_tmonth := substring(v_event from '^title:([0-9]{4}-[0-9]{2}):');
          elsif nullif(btrim(coalesce(v_meta->>'month', '')), '') is not null then
            v_tmonth := btrim(v_meta->>'month');
          end if;
          if v_tid in ('ace', 'field_king')
             and private.v52_rank_title_locked(v_tid, coalesce(v_tmonth, public.point_kst_month())) then
            continue;
          end if;
          if exists (select 1 from public.point_title_rewards t where t.title_id = v_tid) then
            -- v53 #4: 같은 월간 칭호의 반복 달은 재도전 보너스(25% · 최소 125P · 기본값 상한)로 서버 재계산 + 이력 기록
            v_period_key := case when coalesce(v_meta->>'scope', '') = 'lifetime' or v_event ~ '^title:life:' then 'lifetime'
                                 else coalesce(v_tmonth, public.point_kst_month()) end;
            v_is_repeat := (v_period_key <> 'lifetime' and exists (
              select 1 from public.title_earn_history h
               where h.user_id = v_uid and h.title_id = v_tid
                 and h.period_key <> 'lifetime' and h.period_key < v_period_key));
            v_pts := greatest(0, least(1000000, public.point_title_amount_for(v_tid, v_uid, v_period_key)));
            v_dia := greatest(0, least(1000000, public.point_title_diamonds_for(v_tid, v_uid, v_period_key)));
            v_meta := v_meta || jsonb_build_object('title_id', v_tid, 'server_points', v_pts, 'server_diamonds', v_dia,
                                                   'period_key', v_period_key, 'repeat', v_is_repeat);
            insert into public.title_earn_history (user_id, title_id, period_key, is_repeat, points_awarded, earned_at)
            values (v_uid, v_tid, v_period_key, v_is_repeat, v_pts, now())
            on conflict (user_id, title_id, period_key) do update
              set points_awarded = greatest(public.title_earn_history.points_awarded, excluded.points_awarded),
                  is_repeat = public.title_earn_history.is_repeat or excluded.is_repeat;
          end if;
        elsif v_cat = 'kr' then
          -- v68: KR · 실행 과제도 서버 단가로 덮어쓴다 (v68: KR 1,500P·💎150 / 과제 250P·💎25)
          if v_event ~ '^task:' then
            v_pts := null;
            select coalesce(i.reward_points, (select s.initiative_points from public.point_settings s where s.id = 1), 250)
              into v_pts
              from public.initiatives i
             where i.id::text = coalesce(nullif(v_meta->>'initiative_id', ''), substring(v_event from '^task:(.+)$'))
               and i.assigned_to = v_uid;
            if v_pts is null then
              v_pts := coalesce((select s.initiative_points from public.point_settings s where s.id = 1), 250);
            end if;
            v_dia := v_task_diamonds;
            v_meta := v_meta || jsonb_build_object('source', 'task', 'server_points', v_pts, 'server_diamonds', v_dia);
          else
            v_pts := null;
            select coalesce(k.reward_points, (select s.kr_points from public.point_settings s where s.id = 1), 1500)
              into v_pts
              from public.key_results k
             where k.id::text = coalesce(nullif(v_meta->>'kr_id', ''), substring(v_event from '^kr:[^:]+:(.+)$'))
               and k.owner_id = v_uid;
            if v_pts is null then
              v_pts := coalesce((select s.kr_points from public.point_settings s where s.id = 1), 1500);
            end if;
            v_dia := v_kr_diamonds;
            v_meta := v_meta || jsonb_build_object('source', 'kr', 'server_points', v_pts, 'server_diamonds', v_dia);
          end if;
        end if;

        v_pts := greatest(0, least(1000000, coalesce(v_pts, 0)));
        v_dia := greatest(0, least(1000000, coalesce(v_dia, 0)));
        v_type := case when v_pts > 0 and v_dia > 0 then 'bundle'
                       when v_dia > 0 then 'diamonds' else 'points' end;

        insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
        values (v_uid, v_cat, v_type, v_event, v_title, v_desc, v_icon, v_pts, v_dia, v_meta)
        on conflict (user_id, event_key) do nothing;
        if found then v_rows := v_rows + 1; end if;
      exception when others then
        -- 잘못된 후보 1건이 전체 적립을 막지 않도록 건너뛴다
        v_idx := v_idx + 1;
      end;
    end loop;
  end if;

  -- 2-3) 시즌 레벨업 보상 — 2027-01-01(KST) 이후 시즌부터 서버가 직접 계산
  v_today := public.point_kst_today();
  if v_today >= date '2027-01-01' then
    v_season_year := extract(year from v_today)::int;
    v_season_q := floor((extract(month from v_today)::int - 1) / 3.0)::int + 1;
    v_season_key := v_season_year::text || '-Q' || v_season_q::text;
    v_season_label := v_season_year::text || ' Q' || v_season_q::text;
    v_season_start := make_date(v_season_year, (v_season_q - 1) * 3 + 1, 1);
    v_season_end := (v_season_start + interval '3 months' - interval '1 day')::date;

    -- 현재 시즌 XP: 출근(일지 1일당) +100 · 세일즈 1건당 +30 · 개발액 1만원당 +10
    select coalesce(round(
             count(distinct r.report_date) * 100
             + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
             + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
           ), 0)
      into v_cur_xp
      from public.daily_performance_reports r
     where r.author_id = v_uid
       and r.report_date between v_season_start and v_season_end;
    v_cur_lv := least(100, 1 + floor(v_cur_xp / 140.0)::int);

    -- 2027-01-01 이후 분기별 최고 레벨(영구 소장 캐릭터 해금 기준)
    select coalesce(max(s.lv), 1)
      into v_max_lv
      from (
        select least(100, 1 + floor(round(
                 count(distinct r.report_date) * 100
                 + coalesce(sum(greatest(coalesce(r.sales, 0), 0)), 0) * 30
                 + coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0) * 10
               ) / 140.0)::int) as lv
          from public.daily_performance_reports r
         where r.author_id = v_uid
           and r.report_date >= date '2027-01-01'
         group by extract(year from r.report_date)::int,
                  (floor((extract(month from r.report_date)::int - 1) / 3.0)::int + 1)
      ) s;

    -- 시즌 레벨 마일스톤 보상 (다이아)
    for v_ms in
      select * from (values
        (10,  100, null::text,       null::text),
        (20,  100, null::text,       null::text),
        (30,  100, null::text,       null::text),
        (40,  100, null::text,       null::text),
        (45,  100, null::text,       null::text),
        (50,  100, null::text,       null::text), -- v57: 프레임 삭제로 아이템 보상 제거
        (60,  100, null::text,       null::text),
        (70,  100, null::text,       null::text),
        (75,  100, null::text,       null::text),
        (80,  100, null::text,       null::text),
        (88,  100, null::text,       null::text),
        (90,  100, null::text,       null::text),
        (100, 500, null::text,       null::text)  -- v57: 프레임 삭제로 아이템 보상 제거
      ) as t(level, diamonds, item_id, item_name)
      where t.level <= v_cur_lv
    loop
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, diamonds, item_id, item_name, meta)
      values (
        v_uid, 'levelup',
        case when v_ms.item_id is not null then 'bundle' else 'diamonds' end,
        'seasonlv:' || v_season_key || ':' || v_ms.level::text,
        'Lv.' || v_ms.level::text || ' 달성 보상',
        v_season_label || ' 시즌 Lv.' || v_ms.level::text || ' 달성'
          || case when v_ms.item_id is not null then ' · ' || v_ms.item_name || ' 해금' else '' end,
        '⚡',
        v_ms.diamonds, v_ms.item_id, v_ms.item_name,
        jsonb_build_object('season', v_season_key, 'level', v_ms.level)
      )
      on conflict (user_id, event_key) do nothing;
      if found then v_rows := v_rows + 1; end if;
    end loop;

    -- 캐릭터 해금 알림 (2027-01-01 이후 최고 레벨 기준 · 평생 1회)
    for v_av in
      select * from (values
        ('fox',     '여우',   10),
        ('wolf',    '늑대',   20),
        ('bear',    '곰',     30),
        ('cheetah', '치타',   45),
        ('owl',     '부엉이', 60),
        ('eagle',   '독수리', 75),
        ('tiger',   '호랑이', 88),
        ('lion',    '사자',  100)
      ) as t(id, name, lv)
      where t.lv <= v_max_lv
    loop
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, item_id, item_name, meta)
      values (
        v_uid, 'levelup', 'unlock',
        'unlock:' || v_av.id,
        '🔓 ' || v_av.name || ' 캐릭터 해금!',
        'Lv.' || v_av.lv::text || ' 달성 · 영구 소장',
        '🔓',
        v_av.id, v_av.name,
        jsonb_build_object('avatar_id', v_av.id, 'unlock_level', v_av.lv)
      )
      on conflict (user_id, event_key) do nothing;
      if found then v_rows := v_rows + 1; end if;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'inserted', v_rows, 'reconciled', v_reconciled);
end $function$;

-- ---------------------------------------------------------------------------
-- 8) evaluate_goal_milestones — 주간·월간 마일스톤 배점 v68
--    주간: 25% 25P·💎5 / 50% 50P·💎5 / 75% 75P·💎10 / 100% 150P·💎25  (주당 300P·💎45)
--    월간: 25% 75P·💎10 / 50% 125P·💎15 / 75% 175P·💎20 / 100% 250P·💎45 / 120% 200P·💎50
--          (월간 825P·💎140)
-- ---------------------------------------------------------------------------
create or replace function public.evaluate_goal_milestones(p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
  v_date date;
  v_reason text := null;
  v_quarter text;
  v_week_start date;
  v_week_end date;
  v_week_from date;
  v_month_first date;
  v_ym text;
  v_target numeric;
  v_kr_id uuid;
  v_week_target numeric;
  v_week_actual numeric := 0;
  v_month_actual numeric := 0;
  v_week_pct int := 0;
  v_month_pct int := 0;
  v_ek text;
  v_thr numeric;
  v_reached boolean;
  v_status text;
  v_granted int := 0;
  v_new jsonb := '[]'::jsonb;
  v_wtiers jsonb := '[]'::jsonb;
  v_mtiers jsonb := '[]'::jsonb;
  v_t record;
  v_pts int;
  v_dia int;
  v_title text;
  v_desc text;
  v_icon text;
  v_type text;
  v_scope text;
  v_period_key text;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if not public.is_approved() then
    raise exception '승인된 팀원만 마일스톤 보상을 받을 수 있습니다.';
  end if;

  v_date := coalesce(p_date, v_today);

  -- 1) 날짜 가드 — 오늘(KST) · 2027-01-01 이후만 평가/지급
  if v_date < date '2027-01-01' then
    v_reason := 'before_start';
  elsif v_date <> v_today then
    v_reason := 'date_mismatch';
  end if;

  -- 2) 본인 O1 개인 월 목표 KR (SECURITY DEFINER 내부 — 본인 것만 조회)
  v_quarter := to_char(v_date, 'YYYY') || '-Q' || (floor((extract(month from v_date)::int - 1) / 3.0)::int + 1)::text;
  if v_reason is null then
    select k.id, k.target_value
      into v_kr_id, v_target
      from public.key_results k
      join public.objectives o on o.id = k.objective_id
     where k.owner_id = v_uid
       and coalesce(k.is_shared, false) = false
       and k.unit = '만원'
       and k.target_value is not null
       and k.target_value > 0
       and private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'dev_sum'
       and o.objective_status is distinct from 'completed'
       and (
         o.period = v_quarter
         or (o.start_date is not null and o.end_date is not null and v_date between o.start_date and o.end_date)
       )
     order by (o.period = v_quarter) desc, k.created_at asc
     limit 1;

    if v_target is null or v_target <= 0 then
      v_reason := 'no_target';
    end if;
  end if;

  -- 3) 막힌 경우: 아무것도 적립하지 않고 현재 상태(빈 단계)만 돌려준다
  if v_reason is not null then
    return jsonb_build_object(
      'ok', true, 'date', to_char(v_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'reason', v_reason, 'granted', 0, 'new_rewards', '[]'::jsonb,
      'weekly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb),
      'monthly', jsonb_build_object('enabled', false, 'period_key', null, 'target', null, 'actual', 0, 'pct', 0, 'tiers', '[]'::jsonb)
    );
  end if;

  -- 4) 기간 경계 (KST date 기준 · v52 getWeeklyPace 와 동일 규칙)
  --    · 주: 월요일 ~ 일요일, 이번 달에 속한 구간만 · 집계 상한은 오늘
  --    · 월: 1일 ~ 오늘 · 2027-01-01 이전은 절대 넣지 않는다
  v_month_first := date_trunc('month', v_date)::date;
  v_ym := to_char(v_date, 'YYYY-MM');
  v_week_start := v_date - (extract(isodow from v_date)::int - 1);
  v_week_end := v_week_start + 6;
  v_week_from := greatest(v_week_start, v_month_first, date '2027-01-01');

  select coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_week_actual
    from public.daily_performance_reports r
   where r.author_id = v_uid
     and r.report_date >= v_week_from
     and r.report_date <= least(v_date, v_week_end);

  select coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_month_actual
    from public.daily_performance_reports r
   where r.author_id = v_uid
     and r.report_date >= greatest(v_month_first, date '2027-01-01')
     and r.report_date <= v_date;

  -- 주간 목표 = 월 목표 ÷ 4 (최소 1만 · v45 getWeeklyPace 와 동일: Math.max(1, Math.round(target/4)))
  v_week_target := greatest(1, floor(v_target / 4.0 + 0.5));
  v_week_pct := round(v_week_actual / v_week_target * 100)::int;
  v_month_pct := round(v_month_actual / v_target * 100)::int;

  -- 5) 주간 단계 — 25/50/75/100% (+50P · +100P · +150P · +300P · 💎10)
  for v_t in
    select * from (values (25, 25, 5), (50, 50, 5), (75, 75, 10), (100, 150, 25)) as t(tier, pts, dia)
  loop
    v_thr := v_week_target * v_t.tier / 100.0;
    v_reached := (v_week_actual::numeric + 1e-9 >= v_thr);
    v_ek := 'milestone:week:' || to_char(v_week_start, 'YYYY-MM-DD') || ':' || v_uid::text || ':' || v_t.tier::text;
    v_pts := v_t.pts;
    v_dia := v_t.dia;
    v_title := '주간 ' || v_t.tier::text || '% 달성 보상';
    v_desc := '이번 주 페이스 ' || v_t.tier::text || '% 달성 · +' || v_pts::text || 'P'
              || case when v_dia > 0 then ' · 다이아 +' || v_dia::text else '' end;
    v_icon := 'target';
    v_type := case when v_dia > 0 then 'bundle' else 'points' end;

    if v_reached then
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
      values (
        v_uid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
        jsonb_build_object('source', 'goal_milestone', 'scope', 'week', 'period_key', to_char(v_week_start, 'YYYY-MM-DD'),
                           'tier', v_t.tier, 'target', v_week_target, 'threshold', round(v_thr, 4),
                           'actual', round(v_week_actual, 2), 'pct', v_week_pct)
      )
      on conflict (user_id, event_key) do nothing;
      if found then
        v_granted := v_granted + 1;
        v_new := v_new || jsonb_build_array(jsonb_build_object(
          'event_key', v_ek, 'scope', 'week', 'tier', v_t.tier, 'title', v_title,
          'points', v_pts, 'diamonds', v_dia));
      end if;
    end if;

    v_status := null;
    select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
    v_wtiers := v_wtiers || jsonb_build_array(jsonb_build_object(
      'tier', v_t.tier, 'points', v_pts, 'diamonds', v_dia,
      'threshold', round(v_thr, 2),
      'reached', v_reached,
      'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' else 'locked' end,
      'event_key', v_ek));
  end loop;

  -- 6) 월간 단계 — 25/50/75/100/120% (+150P · +250P · +350P · +500P·💎20 · +400P·💎30)
  for v_t in
    select * from (values (25, 75, 10), (50, 125, 15), (75, 175, 20), (100, 250, 45), (120, 200, 50)) as t(tier, pts, dia)
  loop
    v_thr := v_target * v_t.tier / 100.0;
    v_reached := (v_month_actual::numeric + 1e-9 >= v_thr);
    v_ek := 'milestone:month:' || v_ym || ':' || v_uid::text || ':' || v_t.tier::text;
    v_pts := v_t.pts;
    v_dia := v_t.dia;
    v_title := case when v_t.tier = 120 then '월간 120% 초과달성 보상' else '월간 ' || v_t.tier::text || '% 달성 보상' end;
    v_desc := '이번 달 목표 ' || v_t.tier::text || '% 달성 · +' || v_pts::text || 'P'
              || case when v_dia > 0 then ' · 다이아 +' || v_dia::text else '' end;
    v_icon := 'trophy';
    v_type := case when v_dia > 0 then 'bundle' else 'points' end;

    if v_reached then
      insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
      values (
        v_uid, 'special', v_type, v_ek, v_title, v_desc, v_icon, v_pts, v_dia,
        jsonb_build_object('source', 'goal_milestone', 'scope', 'month', 'period_key', v_ym,
                           'tier', v_t.tier, 'target', v_target, 'threshold', round(v_thr, 4),
                           'actual', round(v_month_actual, 2), 'pct', v_month_pct)
      )
      on conflict (user_id, event_key) do nothing;
      if found then
        v_granted := v_granted + 1;
        v_new := v_new || jsonb_build_array(jsonb_build_object(
          'event_key', v_ek, 'scope', 'month', 'tier', v_t.tier, 'title', v_title,
          'points', v_pts, 'diamonds', v_dia));
      end if;
    end if;

    v_status := null;
    select rb.status into v_status from public.reward_inbox rb where rb.user_id = v_uid and rb.event_key = v_ek limit 1;
    v_mtiers := v_mtiers || jsonb_build_array(jsonb_build_object(
      'tier', v_t.tier, 'points', v_pts, 'diamonds', v_dia,
      'threshold', round(v_thr, 2),
      'reached', v_reached,
      'status', case when v_status = 'claimed' then 'claimed' when v_status = 'pending' then 'reached' else 'locked' end,
      'event_key', v_ek));
  end loop;

  return jsonb_build_object(
    'ok', true,
    'date', to_char(v_date, 'YYYY-MM-DD'),
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'reason', null,
    'granted', v_granted,
    'new_rewards', v_new,
    'weekly', jsonb_build_object(
      'enabled', true,
      'week_start', to_char(v_week_start, 'YYYY-MM-DD'),
      'week_end', to_char(v_week_end, 'YYYY-MM-DD'),
      'from', to_char(v_week_from, 'YYYY-MM-DD'),
      'period_key', to_char(v_week_start, 'YYYY-MM-DD'),
      'target', v_week_target,
      'actual', round(v_week_actual, 2),
      'pct', v_week_pct,
      'tiers', v_wtiers
    ),
    'monthly', jsonb_build_object(
      'enabled', true,
      'ym', v_ym,
      'period_key', v_ym,
      'target', v_target,
      'actual', round(v_month_actual, 2),
      'pct', v_month_pct,
      'tiers', v_mtiers
    )
  );
end $$;

revoke all on function public.evaluate_goal_milestones(date) from public, anon;
grant execute on function public.evaluate_goal_milestones(date) to authenticated;
grant execute on function public.evaluate_goal_milestones(date) to service_role;

-- ---------------------------------------------------------------------------
-- 9) 튜토리얼 8단계 + 올클리어 — 800P·💎70 → 400P·💎110
--    단계마다 100P → 50P·💎5 (3단계 tut_reward_box 는 기존 💎20 + 💎5 = 💎25)
--    올클리어 보너스 💎50 유지 · 합계 8×50P = 400P / 💎(5×7 + 25 + 50) = 💎110
-- ---------------------------------------------------------------------------
create or replace function private.v46_tutorial_spec(p_key text)
returns table(mission_key text, points integer, diamonds integer, title text, description text, icon text)
language sql immutable as $$
  select * from (values
    ('tut_character',   50,  5, '캐릭터 360° 돌려보기',            '캐릭터 화면에서 내 캐릭터를 좌우로 돌려 보세요',                'unlock'),
    ('tut_goal',        50,  5, '목표 열어 O1 보드 확인',          '목표 화면에서 우리 지점 O1 목표와 팀원 보드를 확인해 보세요',     'target'),
    ('tut_reward_box',  50, 25, '보상함 열어 첫 보상 확인',        '보상함을 열어 오늘 받을 보상을 확인해 보세요',                    'gift'),
    ('tut_stats',       50,  5, '스탯 열어 강점·보완 팁 확인',     '캐릭터 화면에서 스탯을 열어 강점과 보완 팁을 확인해 보세요',       'bolt'),
    ('tut_store',       50,  5, '스토어 구경 · 포인트·다이아 확인', '스토어에서 포인트와 다이아로 받을 수 있는 보상을 둘러보세요',     'coin'),
    ('tut_titles',      50,  5, '도감 열어 다음 칭호 1개 확인',    '칭호 도감을 열어 다음에 받을 칭호를 확인해 보세요',               'trophy'),
    ('tut_quotes',      50,  5, '로비 말풍선 3번 탭해 팁 보기',    '로비 말풍선을 세 번 탭해 오늘의 팁을 확인해 보세요',              'sparkle'),
    ('tut_upload',      50,  5, '+ 일지 창 열어 작성법 미리 보기', '+ 일지 버튼을 눌러 업무일지 작성 창을 열어 보세요',              'check'),
    ('tut_all_clear',    0, 50, '튜토리얼 올클리어 보너스',        '8개 튜토리얼을 모두 완료하면 자동으로 쌓여요',                    'diamond')
  ) as t(mission_key, points, diamonds, title, description, icon)
  where t.mission_key = p_key;
$$;

-- 끝. 적용 후 확인:
--   point_title_rewards → 75종 합 406,900P · 💎40,690 (각 포인트 절반 · 10P=1💎)
--   point_settings → initiative 250 · kr 1500 · title N250 / R750 / E2000 / L5000
--   point_title_repeat_amount → 600→150(25%) · 1000→250 · 300→125(하한) · 100→100(상한)
--   evaluate_goal_milestones → 주간 (25,5)/(50,5)/(75,10)/(150,25) · 월간 (75,10)/(125,15)/(175,20)/(250,45)/(200,50)
--   private.v46_tutorial_spec → 8단계 50P·💎5(3단계 💎25) + 올클리어 💎50 = 400P·💎110
--   reward_inbox_sync(title/kr/task) → reward_type 'bundle' · KR 1,500P·💎150 / 과제 250P·💎25 / 칭호 reward_diamonds
--   기존 reward_inbox 36행 · point_ledger 26행 불변
-- ============================================================================
