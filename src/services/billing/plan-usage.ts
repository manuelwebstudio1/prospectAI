import type { PlanSlug } from "@/config/plans";
import { getRuntimePlan } from "@/services/admin/store";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";
import type { CreditBucketMap } from "@/services/workspace/billing-store";
import type { PlanUsage } from "@/types";
import { evaluateSubscription, type Entitlement } from "@/services/billing/entitlement";

function asPlanSlug(value: string | null | undefined): PlanSlug {
  if (value === "professional" || value === "agency" || value === "starter") return value;
  return "starter";
}

function isBucketMap(value: CreditBucketMap | { remaining: number; allocated: number }): value is CreditBucketMap {
  return "discovery" in value;
}

export function planUsageFromEntitlement(entitlement: Entitlement, extras: { monthlyGhs: number; features: string[] }): PlanUsage {
  return {
    planName: entitlement.planName,
    planSlug: entitlement.planSlug,
    monthlyGhs: extras.monthlyGhs,
    renewsOn: entitlement.periodEnd?.slice(0, 10) ?? entitlement.trialEndsAt?.slice(0, 10) ?? null,
    creditsUsed: entitlement.creditsUsed,
    creditsTotal: entitlement.creditsTotal,
    creditsRemaining: entitlement.creditsRemaining,
    features: extras.features,
    status: entitlement.status,
    isTrial: entitlement.isTrial,
    expired: entitlement.expired,
    trialEndsAt: entitlement.trialEndsAt,
    trialDaysLeft: entitlement.daysLeft,
    usagePercent: entitlement.usagePercent,
  };
}

export async function planUsageFromSubscription(
  subscription: LocalSubscriptionRecord | null,
  credits: CreditBucketMap | { remaining: number; allocated: number },
): Promise<PlanUsage> {
  const catalog = await getRuntimePlan(asPlanSlug(subscription?.plan_slug));
  const buckets: CreditBucketMap = isBucketMap(credits)
    ? credits
    : {
        discovery: credits,
        research: { remaining: 0, allocated: 0 },
        website_generation: { remaining: 0, allocated: 0 },
        outreach: { remaining: 0, allocated: 0 },
      };
  return planUsageFromEntitlement(evaluateSubscription(subscription, buckets), {
    monthlyGhs: catalog.monthlyGhs,
    features: catalog.features.slice(0, 4),
  });
}
