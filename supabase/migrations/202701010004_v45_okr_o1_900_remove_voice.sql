-- ============================================================================
-- v45 (2027-01-01) — 목표(우리 지점 전광판)·미션(내 퀘스트 2안) 전면 개편 DB
--
--  1) 보이스 목표(즐거운 분위기의 팀이 되자, 0681065a…) 삭제
--      · 하위 key_results 3개 · initiatives 7개 포함 (ON DELETE CASCADE)
--      · point_ledger / reward_inbox 에 삭제 대상 id 참조가 있으면 삭제하지 않고 보존(notice)
--      · 사전 읽기 전용 확인 결과 참조 0건 (2027-01-01)
--  2) O1 · 매출 체급 올리기 (1b51c5b1…) — 900만원 분산안으로 재정비
--      · 지점 공통 KR: '월 누적 원금 개발 900만 원' (target_value=900, unit='만원', is_shared=true)
--      · 개인 KR 10명 (전부 unit='만원', 월 개발액 자동 집계 dev_sum):
--          박민석 145 · 김수현 115 · 이수진 110 · 김동환 110 · 정재원 105
--          이도건 85 · 박준서 75 · 김지웅 70 · 전석재 45 · 정건영 40  (합계 900)
--      · 기존 건수 기반 개인 KR 은 실행 과제를 새 개인 KR 로 옮긴 뒤 삭제(참조 있으면 보존)
--      · O1 에 있던 지점 제로율 KR(40331307…)은 삭제하지 않고 O2 품질 목표로 소속만 이동
--  3) O2 · O3 기존 데이터는 삭제하지 않고 그대로 보존
--  4) 신규 RPC public.get_branch_o1_progress_pct() — 팀원 10명 O1 개인 % 진행률만 반환
--      · SECURITY DEFINER · 승인 팀원만 · 반환 컬럼은 {user_id, pct} 뿐 (금액·건수 절대 제외)
--
--  불변: point_ledger · point_balances · reward_inbox · shop_* 는 일절 수정하지 않는다.
--  멱등: create or replace / on conflict / 조건부 insert·delete 로 반복 실행 안전.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) 보이스 목표 삭제 — 원장·보상함 참조 0 확인 시에만
-- ---------------------------------------------------------------------------
do $$
declare
  v_obj uuid := '0681065a-45f1-4241-ada9-0136ff1d37d9';
  v_refs integer := 0;
begin
  select count(*) into v_refs
    from public.point_ledger pl
   where exists (
           select 1 from public.key_results k
            where k.objective_id = v_obj
              and position(k.id::text in coalesce(pl.event_key, '')) > 0
           union all
           select 1 from public.initiatives i
             join public.key_results k2 on k2.id = i.key_result_id
            where k2.objective_id = v_obj
              and position(i.id::text in coalesce(pl.event_key, '')) > 0
         );
  select v_refs + count(*) into v_refs
    from public.reward_inbox ri
   where exists (
           select 1 from public.key_results k
            where k.objective_id = v_obj
              and position(k.id::text in coalesce(ri.event_key, '')) > 0
           union all
           select 1 from public.initiatives i
             join public.key_results k2 on k2.id = i.key_result_id
            where k2.objective_id = v_obj
              and position(i.id::text in coalesce(ri.event_key, '')) > 0
         );
  if v_refs = 0 then
    delete from public.objectives where id = v_obj;
  else
    raise notice 'v45: voice objective kept (% ledger/inbox refs)', v_refs;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2) O1 · 매출 체급 올리기 — 900만원 분산안
-- ---------------------------------------------------------------------------
do $$
declare
  v_o1 uuid := '1b51c5b1-bb85-4f5f-b36f-d946c3018be3';
  v_o2 uuid := 'f1947a9c-118a-4af6-8789-9b2de4437e6d';
  v_common uuid := 'd62afb45-01c9-4547-bcd7-7943fafe6701';
  v_zero uuid := '40331307-a8df-4b4f-8fcd-d587e3dbe400';
  v_owner uuid;
  v_kr uuid;
  v_cnt integer := 0;
  v_sum numeric := 0;
  r record;
begin
  if not exists (select 1 from public.objectives where id = v_o1) then
    raise notice 'v45: O1 objective missing — skip O1 rebalance';
    return;
  end if;

  update public.objectives
     set title = '매출 체급 올리기',
         description = '월 누적 원금 개발 900만 원 · 10명 개인 목표 합계 900만 원',
         start_date = date '2027-01-01',
         end_date = date '2027-03-31'
   where id = v_o1;

  -- 지점 공통 KR (고정 id 재사용 · 없으면 생성) — 자동 집계 지표 branch_monthly_dev
  insert into public.key_results
    (id, objective_id, title, target_value, current_value, unit, start_date, end_date,
     measurement_direction, baseline_value, display_average, is_shared, owner_id)
  values
    (v_common, v_o1, '월 누적 원금 개발 900만 원', 900, 0, '만원', date '2027-01-01', date '2027-03-31',
     'higher', null, false, true, 'fe24a969-08d2-4b4d-bc8d-53ff15ba59e7')
  on conflict (id) do update set
    objective_id = excluded.objective_id,
    title = excluded.title,
    target_value = excluded.target_value,
    current_value = excluded.current_value,
    unit = excluded.unit,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    measurement_direction = excluded.measurement_direction,
    baseline_value = excluded.baseline_value,
    display_average = excluded.display_average,
    is_shared = excluded.is_shared,
    owner_id = excluded.owner_id;

  -- O1 에 있던 지점 제로율 KR 은 삭제하지 않고 O2(품질)로 소속만 이동해 보존
  if exists (select 1 from public.key_results where id = v_zero)
     and exists (select 1 from public.objectives where id = v_o2) then
    update public.key_results set objective_id = v_o2 where id = v_zero and objective_id = v_o1;
  end if;

  -- 개인 KR 10명 (합계 900) — unit='만원' · 제목 '[이름] 월 개발 N만원' → dev_sum 자동 집계
  for r in
    select * from (values
      ('박민석', 145), ('김수현', 115), ('이수진', 110), ('김동환', 110), ('정재원', 105),
      ('이도건', 85), ('박준서', 75), ('김지웅', 70), ('전석재', 45), ('정건영', 40)
    ) as t(nm, tgt)
  loop
    v_owner := null;
    select p.id into v_owner
      from public.profiles p
     where btrim(coalesce(p.full_name, '')) = r.nm
       and p.status = 'approved'
     order by p.created_at
     limit 1;
    if v_owner is null then
      raise notice 'v45: no approved profile for %', r.nm;
      continue;
    end if;

    -- 이미 이관된 개인 개발 KR 이 있으면 재사용(멱등)
    v_kr := null;
    select k.id into v_kr
      from public.key_results k
     where k.objective_id = v_o1
       and k.owner_id = v_owner
       and coalesce(k.is_shared, false) = false
       and k.unit = '만원'
       and k.title ~ '월\s*개발'
     order by k.created_at
     limit 1;

    if v_kr is null then
      insert into public.key_results
        (objective_id, title, target_value, current_value, unit, start_date, end_date,
         measurement_direction, baseline_value, display_average, is_shared, owner_id)
      values
        (v_o1, '[' || r.nm || '] 월 개발 ' || r.tgt || '만원', r.tgt, 0, '만원',
         date '2027-01-01', date '2027-03-31', 'higher', null, false, false, v_owner)
      returning id into v_kr;
    else
      update public.key_results
         set title = '[' || r.nm || '] 월 개발 ' || r.tgt || '만원',
             target_value = r.tgt,
             current_value = 0,
             unit = '만원',
             start_date = date '2027-01-01',
             end_date = date '2027-03-31',
             measurement_direction = 'higher',
             baseline_value = null,
             display_average = false,
             is_shared = false
       where id = v_kr;
    end if;

    -- 기존 건수 기반 개인 KR 의 실행 과제는 새 개인 개발 KR 로 옮겨 보존
    update public.initiatives i
       set key_result_id = v_kr
      from public.key_results k
     where i.key_result_id = k.id
       and k.objective_id = v_o1
       and k.owner_id = v_owner
       and k.id <> v_kr
       and coalesce(k.is_shared, false) = false;
  end loop;

  -- 남은 O1 구 KR(건수 기반 등) 은 원장·보상함 참조가 없을 때만 삭제
  for r in
    select k.id
      from public.key_results k
     where k.objective_id = v_o1
       and k.id <> v_common
       and not (coalesce(k.is_shared, false) = false and k.unit = '만원' and k.title ~ '월\s*개발')
  loop
    if exists (select 1 from public.point_ledger pl where position(r.id::text in coalesce(pl.event_key, '')) > 0)
       or exists (select 1 from public.reward_inbox ri where position(r.id::text in coalesce(ri.event_key, '')) > 0) then
      raise notice 'v45: O1 KR % kept (ledger/inbox ref)', r.id;
    else
      delete from public.key_results where id = r.id;
    end if;
  end loop;

  -- 검증: 10명 개인 만원 KR 합계 = 900
  select count(*), coalesce(sum(k.target_value), 0)
    into v_cnt, v_sum
    from public.key_results k
    join public.profiles p on p.id = k.owner_id
   where k.objective_id = v_o1
     and coalesce(k.is_shared, false) = false
     and k.unit = '만원'
     and k.title ~ '월\s*개발'
     and btrim(coalesce(p.full_name, '')) in
         ('박민석','김수현','이수진','김동환','정재원','이도건','박준서','김지웅','전석재','정건영');
  if v_cnt <> 10 or v_sum <> 900 then
    raise exception 'v45 O1 personal KR check failed: count=%, sum=%', v_cnt, v_sum;
  end if;

  -- 검증: 지점 공통 900만 KR
  if not exists (
    select 1 from public.key_results k
     where k.id = v_common and k.objective_id = v_o1 and k.is_shared = true
       and k.target_value = 900 and k.unit = '만원'
  ) then
    raise exception 'v45 O1 common KR check failed';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3) 신규 RPC — 팀원 10명 O1 개인 진행률(%)만 반환 (금액·건수·포인트 절대 제외)
-- ---------------------------------------------------------------------------
create or replace function public.get_branch_o1_progress_pct()
returns table (user_id uuid, pct integer)
language plpgsql
stable
security definer
set search_path = public, private
as $$
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  return query
  select x.uid, x.pct_v
    from (
      select e.id as uid,
             e.full_name,
             case
               when m.target_value is null or m.target_value <= 0 then 0
               else least(greatest(round(coalesce(d.dev, 0) / m.target_value * 100), 0), 999)::integer
             end as pct_v
        from (
          select p.id, btrim(coalesce(p.full_name, '팀원')) as full_name
            from public.profiles p
           where p.status = 'approved'
             and p.system_role is distinct from 'admin'
             and p.team_id is not null
             and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')
        ) e
        left join lateral (
          select k.target_value, k.start_date, k.end_date
            from public.key_results k
           where k.objective_id = '1b51c5b1-bb85-4f5f-b36f-d946c3018be3'
             and k.owner_id = e.id
             and coalesce(k.is_shared, false) = false
             and k.unit = '만원'
             and private.kr_auto_detect(k.title, k.unit, k.is_shared, k.owner_id) = 'dev_sum'
           order by k.created_at
           limit 1
        ) m on true
        left join lateral (
          select case
                   when to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM') < coalesce(to_char(m.start_date, 'YYYY-MM'), '2027-01')
                     then coalesce(to_char(m.start_date, 'YYYY-MM'), '2027-01')
                   when to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM') > coalesce(to_char(m.end_date, 'YYYY-MM'), '2027-03')
                     then coalesce(to_char(m.end_date, 'YYYY-MM'), '2027-03')
                   else to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM')
                 end as ym
        ) mm on true
        left join lateral (
          select sum(case when r.development_amount > 0 and r.development_amount < 100
                          then r.development_amount else 0 end) as dev
            from public.daily_performance_reports r
           where r.author_id = e.id
             and to_char(r.report_date, 'YYYY-MM') = mm.ym
        ) d on true
    ) x
   order by x.pct_v desc, x.full_name;
end $$;

revoke all on function public.get_branch_o1_progress_pct() from public, anon;
grant execute on function public.get_branch_o1_progress_pct() to authenticated;
