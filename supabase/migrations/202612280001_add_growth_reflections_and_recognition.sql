-- Growth reflections and manager recognition feed.
create table if not exists public.growth_entries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete cascade,
  objective_id uuid references public.objectives(id) on delete cascade,
  entry_type text not null check (entry_type in ('reflection','recognition')),
  content text not null check (char_length(trim(content)) between 3 and 1000),
  created_at timestamptz not null default now(),
  constraint growth_entry_target_check check (
    (entry_type = 'reflection' and target_user_id is null)
    or (entry_type = 'recognition' and target_user_id is not null)
  )
);
alter table public.growth_entries enable row level security;
revoke all on table public.growth_entries from anon, authenticated;
grant select, insert on table public.growth_entries to authenticated;
create policy growth_entries_select on public.growth_entries
for select to authenticated
using (
  author_id = (select auth.uid())
  or target_user_id = (select auth.uid())
  or (objective_id is not null and public.can_view_objective(objective_id))
  or (
    entry_type = 'recognition'
    and exists (
      select 1 from public.profiles p
      where p.id = target_user_id
        and private.can_view_team(p.team_id)
    )
  )
);
create policy growth_entries_insert on public.growth_entries
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and (
    (entry_type = 'reflection' and target_user_id is null)
    or (
      entry_type = 'recognition'
      and target_user_id is not null
      and exists (
        select 1 from public.profiles p
        where p.id = target_user_id
          and p.status = 'approved'
          and (
            public.is_admin()
            or private.can_manage_team(p.team_id)
          )
      )
    )
  )
);
create index if not exists growth_entries_created_at_idx on public.growth_entries(created_at desc);
create index if not exists growth_entries_target_user_idx on public.growth_entries(target_user_id, created_at desc);
