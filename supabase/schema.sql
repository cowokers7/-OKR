-- Team OKR: Supabase SQL Editor에서 전체 실행
create extension if not exists pgcrypto;
create table if not exists public.teams (
 id uuid primary key default gen_random_uuid(), name text not null unique,
 created_at timestamptz not null default now()
);
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text, email text, system_role text not null default 'member' check(system_role in ('admin','member')),
 role_label text, status text not null default 'pending' check(status in ('pending','approved','rejected')),
 team_id uuid references public.teams(id) on delete set null,
 created_at timestamptz not null default now()
);
create table if not exists public.objectives (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 team_id uuid references public.teams(id) on delete set null, title text not null, description text default '',
 period text not null default '2027-Q1', created_at timestamptz not null default now()
);
create table if not exists public.key_results (
 id uuid primary key default gen_random_uuid(), objective_id uuid not null references public.objectives(id) on delete cascade,
 title text not null, target_value numeric not null default 1, current_value numeric not null default 0,
 unit text not null default '건', created_at timestamptz not null default now()
);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and system_role='admin' and status='approved');
$$;
create or replace function public.is_approved() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and status='approved');
$$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,full_name,email,status) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,'pending'); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.admin_set_member_status(member_id uuid,new_status text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception '관리자 권한이 필요합니다.'; end if;
 if new_status not in ('approved','rejected') then raise exception '잘못된 상태값입니다.'; end if;
 update public.profiles set status=new_status where id=member_id;
end; $$;
grant execute on function public.admin_set_member_status(uuid,text) to authenticated;
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.objectives enable row level security;
alter table public.key_results enable row level security;
drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated using(public.is_approved());
drop policy if exists teams_admin_all on public.teams;
create policy teams_admin_all on public.teams for all to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists objectives_read on public.objectives;
create policy objectives_read on public.objectives for select to authenticated using(public.is_admin() or (public.is_approved() and (owner_id=auth.uid() or team_id=(select team_id from public.profiles where id=auth.uid()))));
drop policy if exists objectives_insert on public.objectives;
create policy objectives_insert on public.objectives for insert to authenticated with check(public.is_approved() and owner_id=auth.uid());
drop policy if exists objectives_update on public.objectives;
create policy objectives_update on public.objectives for update to authenticated using(public.is_admin() or owner_id=auth.uid()) with check(public.is_admin() or owner_id=auth.uid());
drop policy if exists objectives_delete on public.objectives;
create policy objectives_delete on public.objectives for delete to authenticated using(public.is_admin() or owner_id=auth.uid());
drop policy if exists kr_read on public.key_results;
create policy kr_read on public.key_results for select to authenticated using(exists(select 1 from public.objectives o where o.id=objective_id));
drop policy if exists kr_insert on public.key_results;
create policy kr_insert on public.key_results for insert to authenticated with check(exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin())));
drop policy if exists kr_update on public.key_results;
create policy kr_update on public.key_results for update to authenticated using(exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin()))) with check(exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin())));
drop policy if exists kr_delete on public.key_results;
create policy kr_delete on public.key_results for delete to authenticated using(exists(select 1 from public.objectives o where o.id=objective_id and (o.owner_id=auth.uid() or public.is_admin())));
-- 첫 계정 가입 및 관리자 승격 후 운영을 시작하세요.
-- update public.profiles set system_role='admin', status='approved', role_label='관리자' where email='YOUR_EMAIL';
