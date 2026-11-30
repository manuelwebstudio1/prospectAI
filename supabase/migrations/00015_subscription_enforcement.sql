-- Enforce expiry inside credit consumption, and keep subscription writes off the authenticated role.

create or replace function public.subscription_is_usable(org_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  sub public.subscriptions;
  expires_at timestamptz;
begin
  select * into sub
  from public.subscriptions
  where organization_id = org_id;

  if not found then
    return false;
  end if;

  if sub.status not in ('trialing', 'active') then
    return false;
  end if;

  if sub.status = 'trialing' then
    expires_at := coalesce(sub.trial_ends_at, sub.current_period_end);
  else
    expires_at := sub.current_period_end;
  end if;

  if expires_at is not null and expires_at <= timezone('utc', now()) then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.subscription_is_usable(uuid) from public, anon, authenticated;
grant execute on function public.subscription_is_usable(uuid) to service_role;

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
  if not public.subscription_is_usable(org_id) then
    return jsonb_build_object('ok', false, 'remaining', 0, 'allocated', 0, 'reason', 'subscription_expired');
  end if;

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

revoke all on function public.consume_org_credit(uuid, public.credit_type, uuid, text) from public, anon, authenticated;
grant execute on function public.consume_org_credit(uuid, public.credit_type, uuid, text) to service_role;

drop policy if exists "org_update_subscriptions" on public.subscriptions;
drop policy if exists "org_insert_subscriptions" on public.subscriptions;
drop policy if exists "org_delete_subscriptions" on public.subscriptions;

revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke insert, update, delete on public.credit_balances from anon, authenticated;
revoke insert, update, delete on public.trial_claims from anon, authenticated;
