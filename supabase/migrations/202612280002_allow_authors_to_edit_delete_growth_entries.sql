revoke update on table public.growth_entries from authenticated;
grant update (content), delete on table public.growth_entries to authenticated;
drop policy if exists growth_entries_update_own on public.growth_entries;
create policy growth_entries_update_own
on public.growth_entries for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));
drop policy if exists growth_entries_delete_own on public.growth_entries;
create policy growth_entries_delete_own
on public.growth_entries for delete to authenticated
using (author_id = (select auth.uid()));