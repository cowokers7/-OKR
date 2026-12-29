-- 핵심 결과의 달성 예상값을 저장합니다.
alter table public.key_results
  add column if not exists confidence text
  check (confidence is null or confidence in ('high','medium','low'));

-- 담당자는 체크인 값만 변경할 수 있도록 전용 함수를 제공합니다.
-- 기존 kr_update RLS 정책(목표 소유자/관리자 권한)은 변경하지 않습니다.
create or replace function public.update_key_result_checkin(
  target_kr_id uuid,
  new_current_value numeric
)
returns table(id uuid, current_value numeric)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_approved() then
    raise exception '승인된 회원만 체크인할 수 있습니다.';
  end if;
  if new_current_value is null or new_current_value < 0 then
    raise exception '현재값은 0 이상의 숫자여야 합니다.';
  end if;
  if not exists (
    select 1
    from public.key_results k
    join public.objectives o on o.id = k.objective_id
    where k.id = target_kr_id
      and (
        public.is_admin()
        or o.owner_id = auth.uid()
        or k.owner_id = auth.uid()
        or exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.status = 'approved'
            and p.system_role = 'team_leader'
            and p.team_id = o.team_id
        )
      )
  ) then
    raise exception '해당 핵심 결과를 수정할 권한이 없습니다.';
  end if;

  update public.key_results k
     set current_value = new_current_value
   where k.id = target_kr_id;

  return query
    select k.id, k.current_value
      from public.key_results k
     where k.id = target_kr_id;
end;
$$;

create or replace function public.update_key_result_confidence(
  target_kr_id uuid,
  new_confidence text
)
returns table(id uuid, confidence text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_approved() then
    raise exception '승인된 회원만 달성 예상을 저장할 수 있습니다.';
  end if;
  if new_confidence not in ('high','medium','low') then
    raise exception '달성 예상 값이 올바르지 않습니다.';
  end if;
  if not exists (
    select 1
    from public.key_results k
    join public.objectives o on o.id = k.objective_id
    where k.id = target_kr_id
      and (
        public.is_admin()
        or o.owner_id = auth.uid()
        or k.owner_id = auth.uid()
        or exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.status = 'approved'
            and p.system_role = 'team_leader'
            and p.team_id = o.team_id
        )
      )
  ) then
    raise exception '해당 핵심 결과를 수정할 권한이 없습니다.';
  end if;

  update public.key_results k
     set confidence = new_confidence
   where k.id = target_kr_id;

  return query
    select k.id, k.confidence
      from public.key_results k
     where k.id = target_kr_id;
end;
$$;

revoke all on function public.update_key_result_checkin(uuid,numeric) from public;
revoke all on function public.update_key_result_confidence(uuid,text) from public;
grant execute on function public.update_key_result_checkin(uuid,numeric) to authenticated;
grant execute on function public.update_key_result_confidence(uuid,text) to authenticated;

-- ROLLBACK (필요할 때만 수동 실행):
-- revoke execute on function public.update_key_result_checkin(uuid,numeric) from authenticated;
-- revoke execute on function public.update_key_result_confidence(uuid,text) from authenticated;
-- drop function if exists public.update_key_result_checkin(uuid,numeric);
-- drop function if exists public.update_key_result_confidence(uuid,text);
-- alter table public.key_results drop column if exists confidence;
