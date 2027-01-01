-- ============================================================================
-- 202701010002_v42_baseline_20261231.sql
-- [v42 #57] baseline_unlocked_titles 를 2026-12-31 23:59(KST) 최종 상태로 재적용한다.
--   · 기존 기준선(218행)은 2026-12-30 스냅샷이라 12-31 에 달성한 평생 칭호가 빠져 있었고,
--     그 결과 2027-01-01 보상함 후보에 '평생 칭호 신규 해금' 과지급 후보가 잡혔다(이도건 4건 +12,000P).
--   · 서버 private.branch_member_titles 의 평생 칭호 판정과 동일한 규칙을 쓰되,
--     데이터를 report_date <= 2026-12-31 로 잘라 '2026-12-31 23:59 기준'을 결정적으로 재계산한다.
--   · 2027-01-01 이후 업무일지가 쌓여도 이 마이그레이션은 항상 2026-12-31 시점만 계산하므로 재실행해도 안전(멱등).
--   · 기존 행 중 2026-12-31 시점에 실제로 해금되지 않은 평생 칭호 행(스냅샷 오류)만 제거하고,
--     누락된 2026 달성 평생 칭호만 추가한다. 2027-01-01 이후 달성분은 절대 건드리지 않는다(추가하지도, 지우지도 않음).
--   · point_ledger · point_balances · reward_inbox 는 전혀 건드리지 않는다.
--   · 쓰기 RLS 정책 변경 없음. baseline 테이블은 읽기 RLS(본인/관리자) 그대로.
-- 멱등: 여러 번 실행해도 동일 결과.
-- ============================================================================

with cut as (select date '2026-12-31' as d),
approved as (select id as uid, full_name from public.profiles where status='approved'),
day as (
  select a.uid, bd.report_date, bd.sales, bd.contacts, bd.closes, bd.hours, bd.dev, bd.outlier, bd.locations
  from approved a
  cross join lateral private.branch_day_rows(a.uid, null, (select d from cut)) bd
),
agg as (
  select a.uid, a.full_name,
    coalesce(count(d.report_date),0) as l_days,
    coalesce(sum(d.sales),0) as l_sales,
    coalesce(sum(d.contacts),0) as l_contacts,
    coalesce(sum(d.closes),0) as l_closes,
    coalesce(sum(d.hours),0) as l_hours,
    coalesce(sum(d.dev),0) as l_dev,
    coalesce(count(*) filter (where extract(dow from d.report_date) in (0,6)),0) as l_weekend,
    coalesce(count(distinct to_char(d.report_date,'YYYY-MM')),0) as l_months,
    coalesce(count(*) filter (where d.sales >= 3),0) as l_multikill,
    coalesce(count(*) filter (where d.hours >= 8),0) as l_longdays
  from approved a left join day d on d.uid = a.uid
  group by a.uid, a.full_name
),
loc as (
  select uid, count(*) as l_loc_count, max(c) as l_max_loc_days
  from (select uid, loc, count(*) c from (select uid, unnest(locations) loc from day) u group by 1,2) g
  group by uid
),
months as (
  select uid, to_char(report_date,'YYYY-MM') as ym, count(*) as d, bool_or(outlier) as outl
  from day group by 1,2
),
pairs as (
  select b.uid,
    private.branch_ovr5(b.uid, (b.ym||'-01')::date, ((b.ym||'-01')::date + interval '1 month - 1 day')::date)
    - private.branch_ovr5(a.uid, (a.ym||'-01')::date, ((a.ym||'-01')::date + interval '1 month - 1 day')::date) as delta
  from months a join months b
    on b.uid = a.uid
   and to_char(((b.ym||'-01')::date - interval '1 month'),'YYYY-MM') = a.ym
  where a.d >= 3 and b.d >= 3 and not coalesce(a.outl,false) and not coalesce(b.outl,false)
    and private.branch_ovr5(a.uid, (a.ym||'-01')::date, ((a.ym||'-01')::date + interval '1 month - 1 day')::date) is not null
    and private.branch_ovr5(b.uid, (b.ym||'-01')::date, ((b.ym||'-01')::date + interval '1 month - 1 day')::date) is not null
),
phyl as (select uid, coalesce(max(delta),0) as v_best_delta from pairs group by uid),
cur as (
  select g.uid, g.full_name, t.title_id, t.name
  from agg g
  left join loc l using (uid)
  left join phyl p using (uid)
  cross join lateral (values
    ('first_step', g.l_days >= 1, '첫 발걸음'),
    ('veteran', g.l_days >= 30, '베테랑 캠페이너'),
    ('hundred_battles', g.l_days >= 100, '백전노장'),
    ('contact_collector', g.l_contacts >= 1000, '컨택 수집가'),
    ('contact_monster', g.l_contacts >= 5000, '컨택 괴물'),
    ('half_century', g.l_sales >= 50, '하프 센추리'),
    ('centurion', g.l_sales >= 100, '센추리온'),
    ('nomad', coalesce(l.l_loc_count,0) >= 10, '전국 유랑단'),
    ('local_boss', coalesce(l.l_max_loc_days,0) >= 15, '터줏대감'),
    ('phoenix', coalesce(p.v_best_delta,0) >= 10, '불사조'),
    ('rookie_grad', g.l_days >= 10, '루키 졸업'),
    ('half_hundred_days', g.l_days >= 50, '반백의 필드'),
    ('hours_300', g.l_hours >= 300, '300시간 전설'),
    ('hours_1000', g.l_hours >= 1000, '1000시간 마스터'),
    ('talk_rookie', g.l_contacts >= 500, '수다쟁이 입문'),
    ('contact_10k', g.l_contacts >= 10000, '만인의 친구'),
    ('closing_lover', g.l_closes >= 100, '클로징 러버'),
    ('handshake_god', g.l_closes >= 500, '악수의 신'),
    ('first_harvest', g.l_sales >= 10, '첫 수확'),
    ('legend_200', g.l_sales >= 200, '레전드 200'),
    ('sales_300', g.l_sales >= 300, '스파르타'),
    ('sales_400', g.l_sales >= 400, '도장깨기 장인'),
    ('sales_500', g.l_sales >= 500, '하프 밀레니엄'),
    ('sales_600', g.l_sales >= 600, '고지 정복자'),
    ('sales_700', g.l_sales >= 700, '잭팟 메이커'),
    ('sales_800', g.l_sales >= 800, '필드의 제왕'),
    ('sales_900', g.l_sales >= 900, '아홉수 파괴자'),
    ('sales_1000', g.l_sales >= 1000, '밀레니엄 킹'),
    ('million_field', g.l_dev >= 100, '백만장자 필드'),
    ('three_million_club', g.l_dev >= 300, '삼백클럽'),
    ('town_explorer', coalesce(l.l_loc_count,0) >= 5, '동네 탐색꾼'),
    ('map_master', coalesce(l.l_loc_count,0) >= 20, '대동여지도'),
    ('alley_captain', coalesce(l.l_max_loc_days,0) >= 30, '골목 대장'),
    ('weekend_artisan', g.l_weekend >= 10, '주말 누적 장인'),
    ('four_seasons', g.l_months >= 4, '사계절 러너'),
    ('half_year_runner', g.l_months >= 6, '반년 개근러'),
    ('multikill_artisan', g.l_multikill >= 5, '멀티킬 장인'),
    ('iron_stamina', g.l_longdays >= 10, '무쇠 체력')
  ) as t(title_id, ok, name)
  where t.ok
)
, ins as (
  insert into public.baseline_unlocked_titles (user_id, title_id, scope, captured_at)
  select c.uid, c.title_id, 'lifetime', date '2026-12-31'
  from cur c
  on conflict (user_id, title_id) do nothing
  returning 1
)
, del as (
  -- 2026-12-31 시점에 해금되지 않은 평생 칭호 기준선 행(잘못된 스냅샷)만 정리한다.
  -- 2027-01-01 이후에 기준선에 새로 들어온 행이 생기더라도 captured_at 조건으로 보호된다.
  delete from public.baseline_unlocked_titles b
  where b.scope = 'lifetime'
    and b.captured_at <= date '2026-12-31'
    and not exists (select 1 from cur c where c.uid = b.user_id and c.title_id = b.title_id)
  returning 1
)
select (select count(*) from ins) as inserted_rows,
       (select count(*) from del) as deleted_rows;
