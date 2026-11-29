-- Member policies must not run for anonymous visitors. is_org_member() is not
-- executable by anon, so the FOR ALL org policy made public demo SELECT fail
-- (HTTP 404 on /d/[demoId]) even though public_unofficial_demo_read exists.

drop policy if exists "org_all_websites" on public.generated_websites;
create policy "org_all_websites" on public.generated_websites
  for all
  to authenticated
  using (public.is_org_member(organization_id) or public.is_platform_admin())
  with check (public.is_org_member(organization_id));
