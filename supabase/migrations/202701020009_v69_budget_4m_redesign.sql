-- ============================================================================
-- Champions OKR · 💰 v69 — 연 400만 원 예산 재설계 (마일스톤 ×2.5 · KR ×2 · 칭호 ×1.35)
-- 2027-01-02 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전 · 기존 보상 행 불변 · 소급 0원)
--
-- 확정 스펙 (박동혁님 승인)
--  · 다이아 스토어 가격(129,750💎) · 일간 미션(v67/v68) · 튜토리얼 · 실행 과제 · 오버레벨 · 다이아(💎) 보상: 현행 유지 (건드리지 않음)
--  · 포인트(P) 보상만 성과 중심으로 상향 (모두 5 · 10 · 25 단위 깔끔한 정수)
-- ┌ 항목별 Before(v68) → After(v69) ───────────────────────────────────────────────┐
-- │ 주간 마일스톤 25%   │   25P · 💎5 │   65P · 💎5                                  │
-- │               50%   │   50P · 💎5 │  125P · 💎5                                  │
-- │               75%   │   75P · 💎10│  190P · 💎10                                 │
-- │              100%   │  150P · 💎25│  375P · 💎25   (주간 풀 300P·💎45 → 755P·💎45) │
-- │ 월간 마일스톤 25%   │   75P · 💎10│  190P · 💎10                                 │
-- │               50%   │  125P · 💎15│  315P · 💎15                                 │
-- │               75%   │  175P · 💎20│  440P · 💎20                                 │
-- │              100%   │  250P · 💎45│  625P · 💎45                                 │
-- │              120%   │  200P · 💎50│  500P · 💎50   (월간 풀 825P·💎140 → 2,070P·💎140)│
-- │ KR 100% 완료        │ 1,500P·💎150│ 3,000P · 💎150 (×2.0 · 다이아 유지)           │
-- │ 칭호 75종 합계      │ 406,900P    │ 549,375P (×1.35 · 5P 단위 반올림 · 💎40,690 유지)│
-- │ 칭호 반복 25% 하한  │  125P       │  170P (×1.35 · 25% 결과도 5P 단위 반올림)      │
-- │ point_settings      │ kr 1,500 ·  │ kr 3,000 ·                                    │
-- │  (제목 등급 기본값) │ N250/R750/  │ N340 / R1,015 / E2,700 / L6,750               │
-- │                     │ E2,000/L5,000│                                              │
-- │ 일간 미션·튜토리얼· │ 현행 유지   │ 현행 유지 (이 마이그레이션에서 건드리지 않음)  │
-- │ 실행 과제·오버레벨· │             │                                              │
-- │ 다이아 스토어       │             │                                              │
-- └────────────────────────────────────────────────────────────────────────────────┘
--  · 칭호 75종 포인트 = round(v68 points × 1.35 / 5) × 5 (반올림) · reward_diamonds 는 건드리지 않는다.
--  · point_title_rewards.reward_diamonds · reward_inbox · point_ledger · title_earn_history ·
--    baseline_unlocked_titles · daily_performance_reports · shop_orders · point_balances 는 일절 변경하지 않는다.
--    (기존 28행 지급 완료 보상·원장 26행·관리자 잔액 100,009,200P 그대로 · 소급 0원)
--  · 2027-01 월간 칭호 1/4 집계 제한(private.branch_member_titles · private.v52_branch_report_days ·
--    reward_inbox_sync 가드)은 v68+ 008 그대로 유지한다 (아래 reward_inbox_sync 는 008 이후 실 DB 정의가 정본).
--  · MAINTENANCE_LOCK_NON_ADMIN=true 점검 모드 ON 유지(프론트 상수 · DB 무관).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) point_settings — KR 100% 1,500P → 3,000P · 제목 등급 기본값 ×1.35 (1회성 · 멱등: 옛 값일 때만)
-- ---------------------------------------------------------------------------
update public.point_settings set kr_points = 3000            where id = 1 and kr_points = 1500;
update public.point_settings set title_normal_points = 340   where id = 1 and title_normal_points = 250;
update public.point_settings set title_rare_points = 1015    where id = 1 and title_rare_points = 750;
update public.point_settings set title_epic_points = 2700    where id = 1 and title_epic_points = 2000;
update public.point_settings set title_legend_points = 6750  where id = 1 and title_legend_points = 5000;

-- ---------------------------------------------------------------------------
-- 2) point_title_rewards — 75종 포인트 ×1.35 (5P 단위 반올림) · reward_diamonds 는 유지
--    합계 406,900P → 549,375P (×1.3501)
--    멱등: (title_id, pts) 값이 이미 같으면 UPDATE 없음
-- ---------------------------------------------------------------------------
update public.point_title_rewards t
   set reward_points = m.pts
  from (values
    ('sales_1000', 101250),
    ('sales_900', 81000),
    ('sales_800', 60750),
    ('sales_700', 47250),
    ('sales_600', 37125),
    ('sales_500', 28350),
    ('sales_400', 20250),
    ('hours_1000', 14850),
    ('sales_300', 14850),
    ('legend_200', 10125),
    ('alley_captain', 8100),
    ('hundred_battles', 8100),
    ('contact_10k', 6750),
    ('half_year_runner', 6750),
    ('phoenix', 6750),
    ('centurion', 5400),
    ('map_master', 5400),
    ('hours_300', 4725),
    ('three_million_club', 4725),
    ('four_seasons', 4050),
    ('half_hundred_days', 4050),
    ('ace', 3375),
    ('contact_monster', 3375),
    ('local_boss', 3375),
    ('half_century', 3040),
    ('overachiever', 3040),
    ('month_hours_150', 2700),
    ('nomad', 2700),
    ('veteran', 2700),
    ('weekend_champion', 2700),
    ('amount_sniper', 2365),
    ('month_dev_100', 2365),
    ('monthly_finisher', 2025),
    ('rising_curve', 2025),
    ('iron_stamina', 1690),
    ('million_field', 1690),
    ('month_sales_30', 1690),
    ('rookie_grad', 1690),
    ('weekend_artisan', 1690),
    ('field_king', 1350),
    ('first_harvest', 1350),
    ('focus_king', 1350),
    ('multikill_artisan', 1350),
    ('month_dev_60', 1215),
    ('perfect_attendance', 1215),
    ('clean_finisher', 1015),
    ('month_sales_20', 1015),
    ('sharpshooter', 1015),
    ('town_explorer', 1015),
    ('weekend_pioneer', 1015),
    ('club_100h', 810),
    ('one_shot', 810),
    ('contact_collector', 675),
    ('first_step', 675),
    ('handshake_god', 675),
    ('rocket_start', 675),
    ('sniper', 675),
    ('weekend_warrior', 675),
    ('month_dev_30', 540),
    ('month_hours_50', 540),
    ('month_sales_10', 540),
    ('month_regions_5', 475),
    ('no_zero_week', 405),
    ('openrun_killer', 405),
    ('bulldozer', 340),
    ('iron_streak', 340),
    ('machine_gun', 340),
    ('thousand_contacts', 340),
    ('time_wizard', 340),
    ('zero_breaker', 340),
    ('hat_trick', 270),
    ('closing_lover', 205),
    ('month_contact_500', 205),
    ('talk_rookie', 205),
    ('closing_master', 135)
  ) as m(title_id, pts)
 where t.title_id = m.title_id
   and t.reward_points is distinct from m.pts;

-- ---------------------------------------------------------------------------
-- 3) point_title_amount — 등급 폴백 기본값도 ×1.35 (N 340 · R 1,015 · E 2,700 · L 6,750)
-- ---------------------------------------------------------------------------
create or replace function public.point_title_amount(p_title_id text)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    -- v69: 칭호 포인트 ×1.35 (5P 단위 반올림) — NORMAL 340 · RARE 1,015 · EPIC 2,700 · LEGEND 6,750
    return case v_rarity when 'LEGEND' then 6750 when 'EPIC' then 2700 when 'RARE' then 1015 else 340 end;
  end if;
  return case v_rarity
    when 'LEGEND' then s.title_legend_points
    when 'EPIC' then s.title_epic_points
    when 'RARE' then s.title_rare_points
    else s.title_normal_points end;
end $function$;

-- ---------------------------------------------------------------------------
-- 4) point_title_repeat_amount — 반복 월간 칭호 재도전 보너스
--    v69: 기본값의 25% (5P 단위 반올림), 최소 170P (v68 125P × 1.35 = 168.75 → 170), 기본값 상한.
--    JS titleRepeatPoints 와 1:1 동일.
-- ---------------------------------------------------------------------------
create or replace function public.point_title_repeat_amount(p_base integer)
returns integer
language sql immutable set search_path = public as $$
  -- v69: 반복 월간 칭호 재도전 보너스 — 기본값의 25%, 5P 단위 반올림, 최소 170P (v68 125P 의 ×1.35 = 168.75 → 170), 기본값 상한
  select least(greatest(coalesce(p_base, 0), 0),
               greatest(170, round(coalesce(p_base, 0) * 0.25 / 5.0)::int * 5))
$$;

-- ---------------------------------------------------------------------------
-- 5) claim_kr_point — 폴백 1,500 → 3,000 (실제 금액은 point_settings.kr_points = 3,000)
--    다이아 150💎 은 보상함 bundle 행(reward_inbox.diamonds)으로 지급된다 (변경 없음).
-- ---------------------------------------------------------------------------
create or replace function public.claim_kr_point(p_kr_id uuid, p_period text DEFAULT NULL::text, p_current numeric DEFAULT NULL::numeric)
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
  v_delta := coalesce(v_kr.reward_points, v_settings.kr_points, 3000);  -- v69: KR 100% 3,000P · 💎150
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
-- 6) reward_inbox_sync — KR 서버 단가 폴백 1,500 → 3,000 (다이아 150 유지 · 과제 250P·💎25 유지)
--    v68+ 008 의 2027-01 월간 칭호 1/4 가드 · 평생 baseline 가드 포함 실 DB 정의 그대로.
-- ---------------------------------------------------------------------------
create or replace function public.reward_inbox_sync(p_items jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_kr_diamonds constant integer := 150;   -- v69: KR 100% 완료 💎150 (다이아 현행 유지)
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
        --   · 포인트 = point_title_amount_for(v69 ×1.35 배점 · 반복 25% 최소 170P)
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
            -- v68: 2027-01 월간 칭호는 1/4(월)부터 집계 — 2027-01-04 이전에는 2027-01 월간 칭호를 자동 적립하지 않는다
            --      (1/1~1/3 보고서는 2027-01 월간 칭호 판정에서 제외 · 2027-02 이후 달은 기존대로)
            if v_period_key = '2027-01' and public.point_kst_today() < date '2027-01-04' then
              continue;
            end if;
            -- v68: 2026-12-31 기준 이미 보유한 평생 칭호(baseline)는 보상함에 넣지 않는다 (보유 상태 유지 · 수령 없음)
            if v_period_key = 'lifetime'
               and exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = v_tid) then
              continue;
            end if;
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
          -- v69: KR · 실행 과제도 서버 단가로 덮어쓴다 (v69: KR 3,000P·💎150 / 과제 250P·💎25)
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
            select coalesce(k.reward_points, (select s.kr_points from public.point_settings s where s.id = 1), 3000)
              into v_pts
              from public.key_results k
             where k.id::text = coalesce(nullif(v_meta->>'kr_id', ''), substring(v_event from '^kr:[^:]+:(.+)$'))
               and k.owner_id = v_uid;
            if v_pts is null then
              v_pts := coalesce((select s.kr_points from public.point_settings s where s.id = 1), 3000);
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
-- 7) evaluate_goal_milestones — 주간·월간 마일스톤 포인트 배점 v69 (다이아 배점은 v68 그대로)
--    주간: 25% 65P·💎5 / 50% 125P·💎5 / 75% 190P·💎10 / 100% 375P·💎25  (주간 풀 755P·💎45)
--    월간: 25% 190P·💎10 / 50% 315P·💎15 / 75% 440P·💎20 / 100% 625P·💎45 / 120% 500P·💎50
--          (월간 풀 2,070P·💎140)
-- ---------------------------------------------------------------------------
create or replace function public.evaluate_goal_milestones(p_date date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  -- 5) 주간 단계 — 25/50/75/100% (v69: +65P·💎5 · +125P·💎5 · +190P·💎10 · +375P·💎25 · 풀 755P·💎45)
  for v_t in
    select * from (values (25, 65, 5), (50, 125, 5), (75, 190, 10), (100, 375, 25)) as t(tier, pts, dia)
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

  -- 6) 월간 단계 — 25/50/75/100/120% (v69: +190P·💎10 · +315P·💎15 · +440P·💎20 · +625P·💎45 · +500P·💎50 · 풀 2,070P·💎140)
  for v_t in
    select * from (values (25, 190, 10), (50, 315, 15), (75, 440, 20), (100, 625, 45), (120, 500, 50)) as t(tier, pts, dia)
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
end $function$;

revoke all on function public.evaluate_goal_milestones(date) from public, anon;
grant execute on function public.evaluate_goal_milestones(date) to authenticated;
grant execute on function public.evaluate_goal_milestones(date) to service_role;

-- 끝. 적용 후 확인:
--   point_title_rewards → 75종 합 549,375P (×1.35 · 5P 단위) · 💎40,690 유지
--   point_settings      → kr 3,000 (daily 50 · initiative 250 유지) · title N340 / R1,015 / E2,700 / L6,750
--   point_title_repeat_amount → 675→170 · 810→205 · 1015→255 · 3375→845 · 6750→1690 · 101250→25315
--   evaluate_goal_milestones → 주간 (25,65,5)/(50,125,5)/(75,190,10)/(100,375,25) · 월간 (25,190,10)/(50,315,15)/(75,440,20)/(100,625,45)/(120,500,50)
--   reward_inbox_sync(kr) → 3,000P·💎150 · 실행 과제 250P·💎25 유지
--   기존 reward_inbox 28행 · point_ledger 26행 · title_earn_history 2행 · baseline 238행 · shop_orders 0 · 일지 2,897행 불변
-- ============================================================================
