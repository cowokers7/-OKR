-- KR 담당자 연결: 기존 레코드는 NULL로 유지하며 삭제/초기화하지 않습니다.
alter table public.key_results
  add column if not exists owner_id uuid
  references public.profiles(id) on delete set null;

create index if not exists key_results_owner_id_idx
  on public.key_results(owner_id);

comment on column public.key_results.owner_id is
  '핵심 결과 담당자. NULL이면 미지정이며 기존 레코드와 호환됩니다.';

-- ROLLBACK (필요할 때만 수동 실행):
-- drop index if exists public.key_results_owner_id_idx;
-- alter table public.key_results drop column if exists owner_id;
