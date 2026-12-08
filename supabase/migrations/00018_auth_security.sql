-- Freeze sensitive profile columns, stop arbitrary org self-join,
-- and restrict workspace updates to owners/admins.

create or replace function public.protect_profile_immutable_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  new.id := old.id;
  new.email := old.email;

  if old.organization_id is not null then
    new.organization_id := old.organization_id;
  end if;

  if not public.is_platform_admin() then
    new.platform_role := old.platform_role;
    new.suspended_at := old.suspended_at;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_immutable_fields on public.profiles;
create trigger protect_profile_immutable_fields
  before update on public.profiles
  for each row execute function public.protect_profile_immutable_fields();

revoke execute on function public.protect_profile_immutable_fields() from anon, public, authenticated;

drop policy if exists "members_insert" on public.organization_members;
create policy "members_insert_owner_admin_or_first" on public.organization_members
  for insert with check (
    public.is_platform_admin()
    or (
      user_id = auth.uid()
      and role = 'owner'
      and not exists (
        select 1 from public.organization_members existing
        where existing.user_id = auth.uid()
      )
      and not exists (
        select 1 from public.organization_members existing
        where existing.organization_id = organization_members.organization_id
      )
    )
    or exists (
      select 1 from public.organization_members existing
      where existing.organization_id = organization_members.organization_id
        and existing.user_id = auth.uid()
        and existing.role in ('owner', 'admin')
    )
  );

drop policy if exists "organizations_member_update" on public.organizations;
create policy "organizations_owner_admin_update" on public.organizations
  for update using (
    public.is_platform_admin()
    or exists (
      select 1 from public.organization_members m
      where m.organization_id = id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'admin')
    )
  )
  with check (
    public.is_platform_admin()
    or exists (
      select 1 from public.organization_members m
      where m.organization_id = id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'admin')
    )
  );
