-- Privileged billing helpers must not be callable through PostgREST.
-- RLS helper functions stay executable for authenticated members.

revoke all on function public.consume_org_credit(uuid, public.credit_type, uuid, text) from public, anon, authenticated;
grant execute on function public.consume_org_credit(uuid, public.credit_type, uuid, text) to service_role;

revoke all on function public.bump_usage_counter(uuid, date, text, integer) from public, anon, authenticated;
grant execute on function public.bump_usage_counter(uuid, date, text, integer) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable' and p.pronargs = 0
  ) then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

revoke execute on function public.is_org_member(uuid) from anon, public;
revoke execute on function public.is_platform_admin() from anon, public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
