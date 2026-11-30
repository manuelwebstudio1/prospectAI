import { getPlan } from "@/config/plans";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";
import {
  getSubscription,
  listCreditBalances,
  persistExpiredSubscription,
  type CreditBucketMap,
} from "@/services/workspace/billing-store";
import { getPlatformSettings } from "@/services/admin/store";
import { ensureWorkspaceTrial } from "@/services/billing/grant-trial";

export const DEFAULT_TRIAL_DAYS = 7;
export const USAGE_WARNING_THRESHOLDS = [75, 90, 100] as const;

const USABLE_STATUSES = new Set(["trialing", "active"]);

export const SUBSCRIPTION_EXPIRED_CODE = "subscription_expired" as const;

export type CreditKind = "discovery" | "research" | "website_generation" | "outreach" | "export";

export type Entitlement = {
  allowed: boolean;
  reason: string;
  status: LocalSubscriptionRecord["status"] | "none";
  planSlug: string;
  planName: string;
  isTrial: boolean;
  expired: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  periodEnd: string | null;
  daysLeft: number | null;
  creditsUsed: number;
  creditsTotal: number;
  creditsRemaining: number;
  usagePercent: number;
};

export class SubscriptionExpiredError extends Error {
  readonly code = SUBSCRIPTION_EXPIRED_CODE;
  constructor(
    message: string,
    readonly entitlement: Entitlement,
  ) {
    super(message);
    this.name = "SubscriptionExpiredError";
  }
}

export function isSubscriptionExpiredError(error: unknown): error is SubscriptionExpiredError {
  return error instanceof SubscriptionExpiredError;
}

export function subscriptionDeniedPayload(entitlement: Entitlement) {
  return {
    error: entitlement.reason,
    code: SUBSCRIPTION_EXPIRED_CODE,
    expired: true as const,
    isTrial: entitlement.isTrial,
  };
}

export function addDaysIso(from: Date, days: number) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function daysUntil(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

export function accessExpiresAt(subscription: LocalSubscriptionRecord) {
  if (subscription.status === "trialing") {
    return subscription.trial_ends_at ?? subscription.current_period_end;
  }
  return subscription.current_period_end;
}

export function summarizeCredits(buckets: CreditBucketMap) {
  let used = 0;
  let total = 0;
  for (const bucket of Object.values(buckets)) {
    if (bucket.allocated < 0) continue;
    total += bucket.allocated;
    used += Math.max(0, bucket.allocated - Math.max(0, bucket.remaining));
  }
  const remaining = Math.max(0, total - used);
  const usagePercent = total <= 0 ? 0 : Math.min(100, Math.round((used / total) * 100));
  return { creditsUsed: used, creditsTotal: total, creditsRemaining: remaining, usagePercent };
}

export function evaluateSubscription(
  subscription: LocalSubscriptionRecord | null,
  buckets: CreditBucketMap,
  now = new Date(),
): Entitlement {
  const credits = summarizeCredits(buckets);
  const catalog = getPlan((subscription?.plan_slug as "starter" | "professional" | "agency") || "starter");
  if (!subscription) {
    return {
      allowed: false,
      reason: "No subscription is attached to this workspace.",
      status: "none",
      planSlug: catalog.slug,
      planName: catalog.name,
      isTrial: false,
      expired: true,
      trialStartsAt: null,
      trialEndsAt: null,
      periodEnd: null,
      daysLeft: null,
      ...credits,
    };
  }

  const expiresAt = accessExpiresAt(subscription);
  const daysLeft = daysUntil(expiresAt, now);
  const isTrial = subscription.status === "trialing";
  const expiredByTime = Boolean(expiresAt && new Date(expiresAt).getTime() <= now.getTime());
  const expiredByStatus = subscription.status === "expired" || subscription.status === "cancelled";
  const expired = expiredByTime || expiredByStatus;

  if (subscription.status === "paused") {
    return {
      allowed: false,
      reason: "This subscription is paused. An administrator must restore access.",
      status: subscription.status,
      planSlug: catalog.slug,
      planName: catalog.name,
      isTrial,
      expired: false,
      trialStartsAt: subscription.trial_starts_at,
      trialEndsAt: subscription.trial_ends_at,
      periodEnd: subscription.current_period_end,
      daysLeft,
      ...credits,
    };
  }

  if (!USABLE_STATUSES.has(subscription.status) || expired) {
    return {
      allowed: false,
      reason: isTrial
        ? "Your free trial has ended. Upgrade to keep prospecting, research, and demo generation."
        : expiredByStatus || expiredByTime
          ? "Your subscription has expired. Upgrade to restore prospecting, research, and demo generation."
          : "This subscription is not active.",
      status: expiredByTime && USABLE_STATUSES.has(subscription.status) ? "expired" : subscription.status,
      planSlug: catalog.slug,
      planName: isTrial ? `${catalog.name} trial` : catalog.name,
      isTrial,
      expired: true,
      trialStartsAt: subscription.trial_starts_at,
      trialEndsAt: subscription.trial_ends_at,
      periodEnd: subscription.current_period_end,
      daysLeft: daysLeft !== null ? Math.min(daysLeft, 0) : 0,
      ...credits,
    };
  }

  return {
    allowed: true,
    reason: "",
    status: subscription.status,
    planSlug: catalog.slug,
    planName: isTrial ? `${catalog.name} trial` : catalog.name,
    isTrial,
    expired: false,
    trialStartsAt: subscription.trial_starts_at,
    trialEndsAt: subscription.trial_ends_at,
    periodEnd: subscription.current_period_end,
    daysLeft,
    ...credits,
  };
}

export function crossedUsageThreshold(previousPercent: number, nextPercent: number) {
  return USAGE_WARNING_THRESHOLDS.filter((mark) => previousPercent < mark && nextPercent >= mark);
}

export async function resolveTrialDays() {
  try {
    const settings = await getPlatformSettings();
    if (Number.isFinite(settings.trial_days) && settings.trial_days > 0) return settings.trial_days;
  } catch {
    /* use default */
  }
  return DEFAULT_TRIAL_DAYS;
}

export async function getEntitlement(
  organizationId: string,
  email?: string | null,
  userId?: string,
): Promise<Entitlement> {
  await ensureWorkspaceTrial({ organizationId, email, userId });
  const [subscription, buckets] = await Promise.all([
    getSubscription(organizationId),
    listCreditBalances(organizationId),
  ]);
  const entitlement = evaluateSubscription(subscription, buckets);
  if (
    entitlement.expired &&
    subscription &&
    (subscription.status === "trialing" || subscription.status === "active")
  ) {
    void persistExpiredSubscription(organizationId, subscription).catch(() => undefined);
  }
  return entitlement;
}

export async function requireActiveSubscription(organizationId: string): Promise<Entitlement> {
  const entitlement = await getEntitlement(organizationId);
  if (!entitlement.allowed) {
    throw new SubscriptionExpiredError(entitlement.reason, entitlement);
  }
  return entitlement;
}

export async function assertCanRunRestricted(
  organizationId: string,
  kind: CreditKind,
): Promise<Entitlement> {
  const entitlement = await requireActiveSubscription(organizationId);
  if (kind !== "export" && entitlement.usagePercent >= 100 && entitlement.creditsTotal > 0) {
    throw new Error("Monthly usage is at 100%. Upgrade or wait for the next billing period.");
  }
  return entitlement;
}
