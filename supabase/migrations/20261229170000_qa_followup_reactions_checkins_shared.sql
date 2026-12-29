alter table public.key_results add column if not exists is_shared boolean not null default false;
update public.key_results k
set is_shared = true
from public.objectives o
where o.id = k.objective_id
  and k.owner_id in (select id from public.profiles where system_role = 'admin')
  and o.team_id = (select team_id from public.profiles where system_role = 'admin' order by created_at limit 1);

create table if not exists public.key_result_reactions (
  id uuid primary key default gen_random_uuid(),
  key_result_id uuid not null references public.key_results(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('clap','fire')),
  created_at timestamptz not null default now(),
  unique (key_result_id, user_id, reaction)
);
alter table public.key_result_reactions enable row level security;
grant select, insert, delete on public.key_result_reactions to authenticated;
drop policy if exists key_result_reactions_read on public.key_result_reactions;
create policy key_result_reactions_read on public.key_result_reactions
for select to authenticated
using (exists (select 1 from public.key_results k where k.id = key_result_id and public.can_view_objective(k.objective_id)));
drop policy if exists key_result_reactions_insert on public.key_result_reactions;
create policy key_result_reactions_insert on public.key_result_reactions
for insert to authenticated
with check (user_id = (select auth.uid()) and public.is_approved()
  and exists (select 1 from public.key_results k where k.id = key_result_id and public.can_view_objective(k.objective_id)));
drop policy if exists key_result_reactions_delete on public.key_result_reactions;
create policy key_result_reactions_delete on public.key_result_reactions
for delete to authenticated
using (user_id = (select auth.uid()));

create table if not exists public.key_result_checkins (
  id uuid primary key default gen_random_uuid(),
  key_result_id uuid not null references public.key_results(id) on delete cascade,
  changed_by uuid references auth.users(id) on delete set null,
  previous_value numeric,
  current_value numeric not null,
  created_at timestamptz not null default now()
);
create index if not exists key_result_checkins_kr_created_idx on public.key_result_checkins(key_result_id, created_at desc);
alter table public.key_result_checkins enable row level security;
grant select on public.key_result_checkins to authenticated;
drop policy if exists key_result_checkins_read on public.key_result_checkins;
create policy key_result_checkins_read on public.key_result_checkins
for select to authenticated
using (exists (select 1 from public.key_results k where k.id = key_result_id and public.can_view_objective(k.objective_id)));

create or replace function private.record_key_result_checkin()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if old.current_value is distinct from new.current_value then
    insert into public.key_result_checkins(key_result_id, changed_by, previous_value, current_value)
    values (new.id, auth.uid(), old.current_value, new.current_value);
  end if;
  return new;
end;
$$;
revoke all on function private.record_key_result_checkin() from public, anon, authenticated;
drop trigger if exists record_key_result_checkin_after_update on public.key_results;
create trigger record_key_result_checkin_after_update
after update of current_value on public.key_results
for each row execute function private.record_key_result_checkin();