-- 핵심 결과의 달성 예상값을 저장하고, 담당자가 자신의 KR 체크인을 할 수 있도록 합니다.
alter table public.key_results
  add column if not exists confidence text
  check (confidence is null or confidence in ('high','medium','low'));

-- 기존 목표 소유자/관리자 권한은 유지하고, KR에 지정된 담당자에게 해당 KR 수정 권한을 추가합니다.
drop policy if exists kr_update on public.key_results;
create policy kr_update on public.key_results
for update to authenticated
using (
  exists (
    select 1
    from public.objectives o
    where o.id = objective_id
      and (
        public.is_admin()
        or o.owner_id = auth.uid()
        or key_results.owner_id = auth.uid()
      )
  )
)
with check (
  exists (
    select 1
    from public.objectives o
    where o.id = objective_id
      and (
        public.is_admin()
        or o.owner_id = auth.uid()
        or key_results.owner_id = auth.uid()
      )
  )
);

-- ROLLBACK (필요할 때만 수동 실행):
-- drop policy if exists kr_update on public.key_results;
-- create policy kr_update on public.key_results for update to authenticated
-- using (exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin())))
-- with check (exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin())));
-- alter table public.key_results drop column if exists confidence;
