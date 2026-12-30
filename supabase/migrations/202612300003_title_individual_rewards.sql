-- ============================================================================
-- 73종 칭호 개별 보상 포인트 (2026-12-30 확정)
-- 원칙: 등급(NORMAL/RARE/EPIC/LEGEND)과 무관하게 '달성에 걸리는 시간'이 길수록 계단식으로 크게 지급.
--   - 신입·입문(첫 주~첫 달, 평생 1회): 1,000~2,500P
--   - 월간 기본·입문(매월 1회): 400~5,000P (전체 1위 이달의 에이스 5,000P)
--   - 평생 2~6개월 누적: 4,000~15,000P
--   - 평생 6~12개월 누적: 22,000~55,000P
--   - 평생 1.5~3년+ 마스터: 70,000~150,000P (밀레니엄 킹 1,000건 = 150,000P)
-- 선행: supabase/migrations/202612300002_points_and_shop.sql 적용 완료
-- 멱등: 여러 번 실행해도 같은 결과. 개인 데이터 없음.
-- ============================================================================

alter table public.point_title_rewards
  add column if not exists reward_points integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'point_title_rewards_reward_points_nonnegative') then
    alter table public.point_title_rewards
      add constraint point_title_rewards_reward_points_nonnegative
      check (reward_points is null or reward_points >= 0);
  end if;
end $$;

update public.point_title_rewards t
set reward_points = v.reward_points
from (values
  ('ace', 5000),
  ('amount_sniper', 3500),
  ('clean_finisher', 1500),
  ('closing_master', 700),
  ('openrun_killer', 600),
  ('rocket_start', 1000),
  ('rising_curve', 3000),
  ('field_king', 2000),
  ('bulldozer', 500),
  ('zero_breaker', 500),
  ('perfect_attendance', 1800),
  ('iron_streak', 500),
  ('weekend_warrior', 1000),
  ('club_100h', 1200),
  ('no_zero_week', 600),
  ('sniper', 1000),
  ('machine_gun', 4000),
  ('thousand_contacts', 4500),
  ('sharpshooter', 1500),
  ('time_wizard', 2500),
  ('one_shot', 1200),
  ('hat_trick', 400),
  ('focus_king', 2000),
  ('monthly_finisher', 3000),
  ('overachiever', 4500),
  ('first_step', 1000),
  ('veteran', 4000),
  ('hundred_battles', 12000),
  ('contact_collector', 4000),
  ('contact_monster', 35000),
  ('half_century', 4500),
  ('centurion', 8000),
  ('nomad', 4000),
  ('local_boss', 5000),
  ('phoenix', 10000),
  ('rookie_grad', 2500),
  ('half_hundred_days', 6000),
  ('hours_300', 7000),
  ('hours_1000', 22000),
  ('talk_rookie', 2000),
  ('contact_10k', 100000),
  ('closing_lover', 2000),
  ('handshake_god', 5000),
  ('first_harvest', 2000),
  ('legend_200', 15000),
  ('sales_300', 22000),
  ('sales_400', 30000),
  ('sales_500', 42000),
  ('sales_600', 55000),
  ('sales_700', 70000),
  ('sales_800', 90000),
  ('sales_900', 120000),
  ('sales_1000', 150000),
  ('million_field', 2500),
  ('three_million_club', 7000),
  ('town_explorer', 1500),
  ('map_master', 8000),
  ('alley_captain', 12000),
  ('weekend_artisan', 2500),
  ('four_seasons', 6000),
  ('half_year_runner', 10000),
  ('multikill_artisan', 2000),
  ('iron_stamina', 2500),
  ('month_sales_10', 800),
  ('month_sales_20', 1500),
  ('month_sales_30', 2500),
  ('month_dev_30', 800),
  ('month_dev_60', 1800),
  ('month_dev_100', 3500),
  ('month_hours_50', 800),
  ('month_hours_150', 4000),
  ('month_regions_5', 700),
  ('month_contact_500', 1500)
) as v(title_id, reward_points)
where t.title_id = v.title_id;

-- 누락·공백 확인 (하나라도 있으면 예외 → 트랜잭션 롤백)
do $$
declare v_null integer; v_total integer;
begin
  select count(*) filter (where reward_points is null), count(*) into v_null, v_total from public.point_title_rewards;
  if v_total < 73 then
    raise exception '칭호 보상 행이 부족합니다: %행 (73행 필요)', v_total;
  end if;
  if v_null > 0 then
    raise exception 'reward_points 가 비어 있는 칭호가 %건 있습니다.', v_null;
  end if;
end $$;

-- 칭호별 보상 포인트: title_id의 point_title_rewards.reward_points 우선 → 없으면 등급 단가 폴백
drop function if exists public.point_title_amount(text);
create or replace function public.point_title_amount(p_title_id text)
returns integer language plpgsql stable security definer set search_path = public as $$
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
    return case v_rarity when 'LEGEND' then 10000 when 'EPIC' then 4000 when 'RARE' then 1500 else 500 end;
  end if;
  return case v_rarity
    when 'LEGEND' then s.title_legend_points
    when 'EPIC' then s.title_epic_points
    when 'RARE' then s.title_rare_points
    else s.title_normal_points end;
end $$;

revoke all on function public.point_title_amount(text) from public, anon;
grant execute on function public.point_title_amount(text) to authenticated;

-- 칭호 해금 보상 RPC 재정의: 이제 칭호 ID의 개별 배정 포인트를 지급한다.
create or replace function public.claim_title_point(p_title_id text, p_month text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_title public.point_title_rewards;
  v_settings public.point_settings;
  v_delta integer;
  v_key text;
  v_id uuid;
  v_balance bigint;
  v_month text;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 포인트를 받을 수 있습니다.';
  end if;
  if public.point_kst_today() < public.point_epoch_date() then
    raise exception '포인트 적립은 2027-01-01 00:00(KST)부터 시작됩니다.';
  end if;
  select * into v_title from public.point_title_rewards where title_id = p_title_id;
  if not found then
    raise exception '등록되지 않은 칭호입니다.';
  end if;

  if v_title.scope = 'monthly' then
    v_month := coalesce(nullif(btrim(coalesce(p_month, '')), ''), public.point_kst_month());
    if v_month !~ '^[0-9]{4}-[0-9]{2}$' then
      raise exception '월 형식이 올바르지 않습니다.';
    end if;
    if v_month < '2027-01' then
      raise exception '월간 칭호 포인트는 2027-01부터 적립됩니다.';
    end if;
    if v_month > public.point_kst_month() then
      raise exception '아직 지나지 않은 달의 칭호입니다.';
    end if;
    v_key := 'title:' || v_month || ':' || p_title_id;
  else
    if exists (select 1 from public.baseline_unlocked_titles b where b.user_id = v_uid and b.title_id = p_title_id) then
      raise exception '2026-12-31 시점 이미 보유한 평생 칭호는 포인트 대상이 아닙니다.';
    end if;
    v_month := null;
    v_key := 'title:life:' || p_title_id;
  end if;

  v_delta := public.point_title_amount(v_title.title_id);
  if v_delta <= 0 then
    raise exception '이 칭호는 지급 포인트가 0P로 설정되어 있습니다.';
  end if;

  insert into public.point_ledger (user_id, delta, kind, event_key, title, meta, created_by)
  values (v_uid, v_delta, 'title', v_key,
          '칭호 해금 · ' || v_title.name || case when v_title.scope = 'monthly' then ' (' || v_month || ')' else ' (평생)' end,
          jsonb_build_object('title_id', p_title_id, 'scope', v_title.scope, 'rarity', v_title.rarity, 'month', v_month), v_uid)
  on conflict (user_id, event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception '이미 받은 포인트입니다.' using errcode = 'PT409';
  end if;

  v_balance := public.point_balance_of(v_uid);
  return jsonb_build_object('ok', true, 'kind', 'title', 'event_key', v_key, 'delta', v_delta, 'balance', v_balance, 'ledger_id', v_id);
end $$;
