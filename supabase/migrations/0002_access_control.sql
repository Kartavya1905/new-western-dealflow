-- Read access: Row Level Security. Write access: none, except through 0003.

-- Runs as its owner so the profiles policy can look up the caller's role
-- without recursing into itself. It reveals only the caller's own role.
create function private.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'manager'
  );
$$;

alter table public.profiles enable row level security;
alter table public.deals enable row level security;
alter table public.deal_activities enable row level security;
alter table private.stage_transitions enable row level security;

create policy "read own profile, managers read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_manager()));

create policy "agents read own deals, managers read all" on public.deals
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_manager()));

-- The subquery is itself filtered by the deals policy above.
create policy "read history of visible deals" on public.deal_activities
  for select to authenticated
  using (exists (select 1 from public.deals d where d.id = deal_id));

-- Supabase grants ALL on new public tables to API roles by default. Undo that:
-- signed-in users may only SELECT, anonymous users get nothing.
revoke all on public.profiles, public.deals, public.deal_activities from public, anon, authenticated;
revoke all on private.stage_transitions from public, anon, authenticated;
grant select on public.profiles, public.deals, public.deal_activities to authenticated;

revoke all on function private.is_manager() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_manager() to authenticated;
