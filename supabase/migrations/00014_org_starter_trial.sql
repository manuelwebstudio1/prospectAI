-- Automatically start a 7-day Starter trial whenever a workspace is created.

create or replace function public.start_org_starter_trial(org_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  starter_id uuid;
  disc integer;
  research integer;
  sites integer;
  outreach integer;
  trial_days integer;
  start_at timestamptz := timezone('utc', now());
  end_at timestamptz;
begin
  if exists (select 1 from public.subscriptions where organization_id = org_id) then
    return;
  end if;

  select id, discovery_credits, research_credits, website_generation_credits, outreach_credits
    into starter_id, disc, research, sites, outreach
  from public.subscription_plans
  where slug = 'starter'
  limit 1;

  if starter_id is null then
    return;
  end if;

  select coalesce(nullif(trim(both '"' from value::text), '')::int, 7)
    into trial_days
  from public.system_settings
  where key = 'trial_days';

  if trial_days is null or trial_days < 1 then
    trial_days := 7;
  end if;

  end_at := start_at + make_interval(days => trial_days);

  insert into public.subscriptions (
    organization_id, plan_id, status, billing_interval,
    current_period_start, current_period_end, trial_starts_at, trial_ends_at
  ) values (
    org_id, starter_id, 'trialing', 'monthly',
    start_at, end_at, start_at, end_at
  )
  on conflict (organization_id) do nothing;

  insert into public.credit_balances (organization_id, credit_type, remaining, allocated)
  values
    (org_id, 'discovery', disc, disc),
    (org_id, 'research', research, research),
    (org_id, 'website_generation', sites, sites),
    (org_id, 'outreach', outreach, outreach)
  on conflict (organization_id, credit_type) do nothing;
end;
$$;

revoke all on function public.start_org_starter_trial(uuid) from public, anon, authenticated;
grant execute on function public.start_org_starter_trial(uuid) to service_role;

create or replace function public.organizations_after_insert_trial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.start_org_starter_trial(new.id);
  return new;
end;
$$;

drop trigger if exists organizations_grant_starter_trial on public.organizations;
create trigger organizations_grant_starter_trial
  after insert on public.organizations
  for each row execute function public.organizations_after_insert_trial();

select public.start_org_starter_trial(o.id)
from public.organizations o
where not exists (
  select 1 from public.subscriptions s where s.organization_id = o.id
);
