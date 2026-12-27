drop policy if exists growth_entries_select on public.growth_entries;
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
  or (
    entry_type = 'reflection'
    and exists (
      select 1 from public.profiles p
      where p.id = author_id
        and private.can_view_team(p.team_id)
    )
  )
);