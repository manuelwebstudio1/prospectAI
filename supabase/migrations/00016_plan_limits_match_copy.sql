-- Keep advertised plan copy and enforced credit limits in sync.

update public.subscription_plans
set
  name = 'Starter',
  price_monthly_ghs = 50,
  price_annual_ghs = 500,
  discovery_credits = 250,
  research_credits = 100,
  website_generation_credits = 10,
  outreach_credits = 50,
  max_team_members = 1,
  features = '["250 business discoveries / month","Website detection","AI business research","10 demo websites","Basic lead management","Email support"]'::jsonb,
  updated_at = timezone('utc', now())
where slug = 'starter';

update public.subscription_plans
set
  name = 'Professional',
  price_monthly_ghs = 150,
  price_annual_ghs = 1500,
  discovery_credits = 10000,
  research_credits = 2000,
  website_generation_credits = -1,
  outreach_credits = 1000,
  max_team_members = 5,
  features = '["10,000 business discoveries / month","Unlimited AI website generation","Advanced AI research","AI outreach assistance","Campaign management","Demo website management","Analytics dashboard","Up to 5 team members"]'::jsonb,
  updated_at = timezone('utc', now())
where slug = 'professional';

update public.subscription_plans
set
  name = 'Agency',
  price_monthly_ghs = 350,
  price_annual_ghs = 3500,
  discovery_credits = 40000,
  research_credits = 8000,
  website_generation_credits = -1,
  outreach_credits = 5000,
  max_team_members = 25,
  features = '["40,000 business discoveries / month","Unlimited AI website generation","Priority processing","Advanced campaign management","Team collaboration","Advanced analytics","Increased AI usage","Priority support"]'::jsonb,
  updated_at = timezone('utc', now())
where slug = 'agency';
