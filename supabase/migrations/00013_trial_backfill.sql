update public.subscriptions
set trial_starts_at = coalesce(current_period_start, created_at)
where trial_starts_at is null;

insert into public.trial_claims (email_normalized, user_id, organization_id, claimed_at)
select lower(p.email), p.id, p.organization_id, coalesce(s.trial_starts_at, s.created_at, timezone('utc', now()))
from public.profiles p
join public.subscriptions s on s.organization_id = p.organization_id
where p.email is not null
  and length(trim(p.email)) > 0
  and p.organization_id is not null
on conflict (email_normalized) do nothing;
