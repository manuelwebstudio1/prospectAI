-- 7-day trial, usage counters, notification dedupe, atomic credit consume, tighter billing RLS.

alter type public.subscription_status add value if not exists 'expired';

alter table public.subscriptions
  add column if not exists trial_starts_at timestamptz;

comment on column public.subscriptions.trial_starts_at is
  'Server timestamp when the unique 7-day trial began. Never reset on logout or profile updates.';

alter table public.notifications
  add column if not exists dedupe_key text;

create unique index if not exists notifications_dedupe_idx
  on public.notifications (user_id, type, dedupe_key)
  where dedupe_key is not null;

create table if not exists public.trial_claims (
  email_normalized text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  claimed_at timestamptz not null default timezone('utc', now())
);

alter table public.trial_claims enable row level security;

create table if not exists public.usage_counters (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  period_start date not null,
  businesses_discovered integer not null default 0,
  research_operations integer not null default 0,
  website_generations integer not null default 0,
  export_operations integer not null default 0,
  credits_consumed integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (organization_id, period_start)
);

alter table public.usage_counters enable row level security;

drop policy if exists "org_select_usage_counters" on public.usage_counters;
create policy "org_select_usage_counters" on public.usage_counters
  for select using (public.is_org_member(organization_id) or public.is_platform_admin());

alter table public.credit_balances
  drop constraint if exists credit_balances_remaining_non_negative;
alter table public.credit_balances
  add constraint credit_balances_remaining_non_negative
  check (allocated = -1 or remaining >= 0);

-- Members may read billing data. Status, credits and payments change only via service role.
drop policy if exists "org_update_subscriptions" on public.subscriptions;
drop policy if exists "org_insert_subscriptions" on public.subscriptions;
drop policy if exists "org_upsert_credits" on public.credit_balances;
drop policy if exists "org_insert_payments" on public.payment_transactions;
drop policy if exists "org_update_payments" on public.payment_transactions;

drop policy if exists "notifications_self" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select using (user_id = auth.uid() or public.is_platform_admin());
create policy "notifications_update_own" on public.notifications
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

insert into public.system_settings (key, value)
values ('trial_days', '7'::jsonb)
on conflict (key) do update set value = '7'::jsonb;

create or replace function public.consume_org_credit(
  org_id uuid,
  kind public.credit_type,
  actor_id uuid default null,
  reason text default 'restricted_operation'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  row public.credit_balances;
  next_remaining integer;
begin
  select * into row
  from public.credit_balances
  where organization_id = org_id and credit_type = kind
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'remaining', 0, 'allocated', 0, 'reason', 'no_balance');
  end if;

  if row.allocated = -1 then
    return jsonb_build_object('ok', true, 'remaining', -1, 'allocated', -1, 'unlimited', true);
  end if;

  if row.remaining <= 0 then
    return jsonb_build_object('ok', false, 'remaining', 0, 'allocated', row.allocated, 'reason', 'exhausted');
  end if;

  next_remaining := row.remaining - 1;

  update public.credit_balances
  set remaining = next_remaining
  where id = row.id and remaining > 0 and remaining = row.remaining;

  if not found then
    return jsonb_build_object('ok', false, 'remaining', row.remaining, 'allocated', row.allocated, 'reason', 'race');
  end if;

  insert into public.credit_transactions (organization_id, user_id, credit_type, amount, reason)
  values (org_id, actor_id, kind, -1, reason);

  return jsonb_build_object(
    'ok', true,
    'remaining', next_remaining,
    'allocated', row.allocated,
    'unlimited', false
  );
end;
$$;

revoke all on function public.consume_org_credit(uuid, public.credit_type, uuid, text) from public;
grant execute on function public.consume_org_credit(uuid, public.credit_type, uuid, text) to service_role;

create or replace function public.bump_usage_counter(
  org_id uuid,
  period date,
  field text,
  credit_delta integer default 0
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usage_counters (organization_id, period_start)
  values (org_id, period)
  on conflict (organization_id, period_start) do nothing;

  if field = 'businesses_discovered' then
    update public.usage_counters
    set businesses_discovered = businesses_discovered + 1,
        credits_consumed = credits_consumed + credit_delta,
        updated_at = timezone('utc', now())
    where organization_id = org_id and period_start = period;
  elsif field = 'research_operations' then
    update public.usage_counters
    set research_operations = research_operations + 1,
        credits_consumed = credits_consumed + credit_delta,
        updated_at = timezone('utc', now())
    where organization_id = org_id and period_start = period;
  elsif field = 'website_generations' then
    update public.usage_counters
    set website_generations = website_generations + 1,
        credits_consumed = credits_consumed + credit_delta,
        updated_at = timezone('utc', now())
    where organization_id = org_id and period_start = period;
  elsif field = 'export_operations' then
    update public.usage_counters
    set export_operations = export_operations + 1,
        credits_consumed = credits_consumed + credit_delta,
        updated_at = timezone('utc', now())
    where organization_id = org_id and period_start = period;
  elsif credit_delta <> 0 then
    update public.usage_counters
    set credits_consumed = credits_consumed + credit_delta,
        updated_at = timezone('utc', now())
    where organization_id = org_id and period_start = period;
  end if;
end;
$$;

revoke all on function public.bump_usage_counter(uuid, date, text, integer) from public;
grant execute on function public.bump_usage_counter(uuid, date, text, integer) to service_role;
