import { getPlan } from "@/config/plans";
import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/lib/supabase/server";
import { getPlatformSettings } from "@/services/admin/store";
import { notifyOnce } from "@/services/billing/notifications";
import type { CreditBucketMap } from "@/services/workspace/billing-store";

const DEFAULT_TRIAL_DAYS = 7;

function addDaysIso(from: Date, days: number) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

async function resolveTrialDays() {
  try {
    const settings = await getPlatformSettings();
    if (Number.isFinite(settings.trial_days) && settings.trial_days > 0) return settings.trial_days;
  } catch {
    /* use default */
  }
  return DEFAULT_TRIAL_DAYS;
}

export function starterTrialBuckets(): CreditBucketMap {
  const plan = getPlan("starter");
  return {
    discovery: { remaining: plan.discoveryCredits, allocated: plan.discoveryCredits },
    research: { remaining: plan.researchCredits, allocated: plan.researchCredits },
    website_generation: { remaining: plan.websiteCredits, allocated: plan.websiteCredits },
    outreach: { remaining: plan.outreachCredits, allocated: plan.outreachCredits },
  };
}

function zeroedBuckets(allocated: CreditBucketMap): CreditBucketMap {
  return {
    discovery: { remaining: allocated.discovery.allocated < 0 ? allocated.discovery.allocated : 0, allocated: allocated.discovery.allocated },
    research: { remaining: allocated.research.allocated < 0 ? allocated.research.allocated : 0, allocated: allocated.research.allocated },
    website_generation: {
      remaining: allocated.website_generation.allocated < 0 ? allocated.website_generation.allocated : 0,
      allocated: allocated.website_generation.allocated,
    },
    outreach: { remaining: allocated.outreach.allocated < 0 ? allocated.outreach.allocated : 0, allocated: allocated.outreach.allocated },
  };
}

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

async function ensureLocalTrial(organizationId: string, email?: string | null, userId?: string) {
  const claimed = (await readLocalWorkspace()).trialClaims ?? {};
  const key = (email ?? "local").trim().toLowerCase();
  const existing = claimed[key];
  const now = new Date();
  const days = await resolveTrialDays().catch(() => DEFAULT_TRIAL_DAYS);
  const buckets = starterTrialBuckets();
  let granted = false;

  await mutateLocalWorkspace((workspace) => {
    workspace.trialClaims ??= {};
    if (workspace.subscription) return;
    if (existing) {
      workspace.subscription = {
        organization_id: organizationId,
        plan_slug: "starter",
        status: "expired",
        billing_interval: "monthly",
        current_period_start: existing.claimedAt,
        current_period_end: existing.claimedAt,
        trial_starts_at: existing.claimedAt,
        trial_ends_at: existing.claimedAt,
        last_external_ref: null,
        updated_at: now.toISOString(),
      };
      workspace.credits = zeroedBuckets(buckets);
      return;
    }
    const start = now.toISOString();
    const end = addDaysIso(now, days);
    workspace.subscription = {
      organization_id: organizationId,
      plan_slug: "starter",
      status: "trialing",
      billing_interval: "monthly",
      current_period_start: start,
      current_period_end: end,
      trial_starts_at: start,
      trial_ends_at: end,
      last_external_ref: null,
      updated_at: start,
    };
    workspace.credits = buckets;
    workspace.trialClaims[key] = {
      userId: userId ?? "local",
      organizationId,
      claimedAt: start,
    };
    granted = true;
  });

  if (granted) {
    await notifyOnce({
      organizationId,
      type: "trial_started",
      dedupeKey: `trial_started:${organizationId}`,
      email,
    });
  }
}

async function seedCredits(
  supabase: NonNullable<Awaited<ReturnType<typeof billingClient>>>,
  organizationId: string,
  buckets: CreditBucketMap,
) {
  const rows = (Object.entries(buckets) as Array<[keyof CreditBucketMap, CreditBucketMap[keyof CreditBucketMap]]>).map(
    ([credit_type, bucket]) => ({
      organization_id: organizationId,
      credit_type,
      remaining: bucket.remaining,
      allocated: bucket.allocated,
    }),
  );
  await supabase.from("credit_balances").upsert(rows, { onConflict: "organization_id,credit_type", ignoreDuplicates: true });
}

export async function ensureWorkspaceTrial(input: {
  organizationId: string;
  userId?: string;
  email?: string | null;
}): Promise<void> {
  const { organizationId } = input;
  if (!organizationId) return;

  if (!isSupabaseConfigured()) {
    await ensureLocalTrial(organizationId, input.email, input.userId);
    return;
  }

  const supabase = await billingClient();
  if (!supabase) return;

  const emailKey = (input.email ?? "").trim().toLowerCase();
  const { data: existing } = await supabase
    .from("subscriptions")
    .select("organization_id, status, trial_starts_at")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (existing && existing.status !== "trialing" && existing.status !== "incomplete") {
    return;
  }

  const [{ data: claim }, { data: starter }] = await Promise.all([
    emailKey
      ? supabase.from("trial_claims").select("email_normalized, organization_id").eq("email_normalized", emailKey).maybeSingle()
      : Promise.resolve({ data: null }),
    existing
      ? Promise.resolve({ data: null })
      : supabase
          .from("subscription_plans")
          .select("id, discovery_credits, research_credits, website_generation_credits, outreach_credits")
          .eq("slug", "starter")
          .maybeSingle(),
  ]);

  const catalog = getPlan("starter");
  const planId = starter?.id;
  const buckets: CreditBucketMap = {
    discovery: {
      remaining: Number(starter?.discovery_credits ?? catalog.discoveryCredits),
      allocated: Number(starter?.discovery_credits ?? catalog.discoveryCredits),
    },
    research: {
      remaining: Number(starter?.research_credits ?? catalog.researchCredits),
      allocated: Number(starter?.research_credits ?? catalog.researchCredits),
    },
    website_generation: {
      remaining: Number(starter?.website_generation_credits ?? catalog.websiteCredits),
      allocated: Number(starter?.website_generation_credits ?? catalog.websiteCredits),
    },
    outreach: {
      remaining: Number(starter?.outreach_credits ?? catalog.outreachCredits),
      allocated: Number(starter?.outreach_credits ?? catalog.outreachCredits),
    },
  };

  const alreadyClaimedElsewhere = Boolean(claim && claim.organization_id !== organizationId);
  const eligibleForTrial = !alreadyClaimedElsewhere;

  if (existing) {
    if (alreadyClaimedElsewhere && existing.status === "trialing") {
      const nowIso = new Date().toISOString();
      await supabase
        .from("subscriptions")
        .update({
          status: "expired",
          trial_ends_at: nowIso,
          current_period_end: nowIso,
        })
        .eq("organization_id", organizationId);
      await supabase
        .from("credit_balances")
        .update({ remaining: 0 })
        .eq("organization_id", organizationId)
        .neq("allocated", -1);
      return;
    }
    if (existing.status === "trialing" && emailKey && input.userId && !claim) {
      await supabase.from("trial_claims").upsert(
        {
          email_normalized: emailKey,
          user_id: input.userId,
          organization_id: organizationId,
        },
        { onConflict: "email_normalized" },
      );
      await notifyOnce({
        organizationId,
        type: "trial_started",
        dedupeKey: `trial_started:${organizationId}`,
        email: input.email,
      });
    }
    return;
  }

  if (!planId) return;
  const now = new Date();
  const trialDays = eligibleForTrial ? await resolveTrialDays().catch(() => DEFAULT_TRIAL_DAYS) : 0;
  const startIso = now.toISOString();
  const endIso = trialDays > 0 ? addDaysIso(now, trialDays) : startIso;
  const { error } = await supabase.from("subscriptions").insert({
    organization_id: organizationId,
    plan_id: planId,
    status: trialDays > 0 ? "trialing" : "expired",
    trial_starts_at: startIso,
    trial_ends_at: endIso,
    current_period_start: startIso,
    current_period_end: endIso,
  });
  if (error && !/duplicate|unique/i.test(error.message)) {
    throw new Error(error.message);
  }
  await seedCredits(supabase, organizationId, trialDays > 0 ? buckets : zeroedBuckets(buckets));

  if (eligibleForTrial && trialDays > 0 && emailKey && input.userId) {
    await supabase.from("trial_claims").upsert(
      {
        email_normalized: emailKey,
        user_id: input.userId,
        organization_id: organizationId,
      },
      { onConflict: "email_normalized" },
    );
    await notifyOnce({
      organizationId,
      type: "trial_started",
      dedupeKey: `trial_started:${organizationId}`,
      email: input.email,
    });
  }
}
