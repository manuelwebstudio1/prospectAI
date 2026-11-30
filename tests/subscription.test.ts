import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  crossedUsageThreshold,
  daysUntil,
  evaluateSubscription,
  SUBSCRIPTION_EXPIRED_CODE,
  subscriptionDeniedPayload,
  summarizeCredits,
} from "@/services/billing/entitlement";
import { starterTrialBuckets } from "@/services/billing/grant-trial";
import { classifyLifecycleAction, summarizeLifecycleActions } from "@/services/billing/lifecycle";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";
import type { CreditBucketMap } from "@/services/workspace/billing-store";

const buckets = (usedDiscovery = 0): CreditBucketMap => ({
  discovery: { remaining: 250 - usedDiscovery, allocated: 250 },
  research: { remaining: 50, allocated: 50 },
  website_generation: { remaining: 10, allocated: 10 },
  outreach: { remaining: 20, allocated: 20 },
});

function trial(overrides: Partial<LocalSubscriptionRecord> = {}): LocalSubscriptionRecord {
  const start = "2026-11-20T00:00:00.000Z";
  return {
    organization_id: "org_1",
    plan_slug: "starter",
    status: "trialing",
    billing_interval: "monthly",
    current_period_start: start,
    current_period_end: "2026-11-27T00:00:00.000Z",
    trial_starts_at: start,
    trial_ends_at: "2026-11-27T00:00:00.000Z",
    last_external_ref: null,
    updated_at: start,
    ...overrides,
  };
}

describe("trial window", () => {
  it("is seven 24-hour days from the server timestamp", () => {
    const start = new Date("2026-11-20T08:00:00.000Z");
    expect(addDaysIso(start, 7)).toBe("2026-11-27T08:00:00.000Z");
  });

  it("gives new workspaces Starter credits for the free trial", () => {
    const buckets = starterTrialBuckets();
    expect(buckets.discovery.remaining).toBe(250);
    expect(buckets.research.remaining).toBe(100);
    expect(buckets.website_generation.remaining).toBe(10);
    expect(buckets.outreach.remaining).toBe(50);
  });
});

describe("evaluateSubscription", () => {
  it("allows an in-window trial", () => {
    const now = new Date("2026-11-22T00:00:00.000Z");
    const result = evaluateSubscription(trial(), buckets(), now);
    expect(result.allowed).toBe(true);
    expect(result.isTrial).toBe(true);
    expect(result.daysLeft).toBe(5);
  });

  it("blocks an expired trial without wiping credit totals", () => {
    const now = new Date("2026-11-28T00:00:00.000Z");
    const result = evaluateSubscription(trial(), buckets(10), now);
    expect(result.allowed).toBe(false);
    expect(result.expired).toBe(true);
    expect(result.isTrial).toBe(true);
    expect(result.status).toBe("expired");
    expect(result.reason).toMatch(/free trial has ended/i);
    expect(result.creditsUsed).toBe(10);
    expect(result.creditsTotal).toBe(330);
    expect(subscriptionDeniedPayload(result)).toMatchObject({
      code: SUBSCRIPTION_EXPIRED_CODE,
      expired: true,
      isTrial: true,
    });
  });

  it("blocks a paid subscription the moment current_period_end has passed", () => {
    const now = new Date("2026-12-21T00:00:00.000Z");
    const result = evaluateSubscription(
      trial({
        status: "active",
        current_period_end: "2026-12-20T00:00:00.000Z",
        trial_ends_at: "2026-11-27T00:00:00.000Z",
      }),
      buckets(4),
      now,
    );
    expect(result.allowed).toBe(false);
    expect(result.expired).toBe(true);
    expect(result.isTrial).toBe(false);
    expect(result.reason).toMatch(/subscription has expired/i);
    expect(result.creditsUsed).toBe(4);
  });

  it("blocks paused subscriptions even before the period ends", () => {
    const result = evaluateSubscription(trial({ status: "paused" }), buckets(), new Date("2026-11-22T00:00:00.000Z"));
    expect(result.allowed).toBe(false);
    expect(result.expired).toBe(false);
  });

  it("allows a paid active period", () => {
    const result = evaluateSubscription(
      trial({
        status: "active",
        current_period_end: "2026-12-20T00:00:00.000Z",
        trial_ends_at: "2026-11-27T00:00:00.000Z",
      }),
      buckets(),
      new Date("2026-12-01T00:00:00.000Z"),
    );
    expect(result.allowed).toBe(true);
    expect(result.isTrial).toBe(false);
  });
});

describe("usage thresholds", () => {
  it("never reports negative remaining credits", () => {
    const summary = summarizeCredits({
      discovery: { remaining: -4, allocated: 10 },
      research: { remaining: 0, allocated: 0 },
      website_generation: { remaining: -1, allocated: -1 },
      outreach: { remaining: 5, allocated: 5 },
    });
    expect(summary.creditsRemaining).toBeGreaterThanOrEqual(0);
    expect(summary.creditsUsed).toBeGreaterThanOrEqual(0);
  });

  it("fires 75, 90 and 100 once as usage crosses each mark", () => {
    expect(crossedUsageThreshold(10, 80)).toEqual([75]);
    expect(crossedUsageThreshold(75, 90)).toEqual([90]);
    expect(crossedUsageThreshold(89, 100)).toEqual([90, 100]);
    expect(crossedUsageThreshold(100, 100)).toEqual([]);
  });
});

describe("daysUntil", () => {
  it("counts remaining calendar days using server time", () => {
    expect(daysUntil("2026-11-27T00:00:00.000Z", new Date("2026-11-26T00:00:00.000Z"))).toBe(1);
  });
});

describe("subscription cron classification", () => {
  it("flags trials 3 days and 1 day from expiry, and expires past-due rows", () => {
    expect(classifyLifecycleAction("trialing", 3)).toBe("trial_3d");
    expect(classifyLifecycleAction("trialing", 2)).toBe("trial_3d");
    expect(classifyLifecycleAction("trialing", 1)).toBe("trial_1d");
    expect(classifyLifecycleAction("trialing", 0)).toBe("trial_expired");
    expect(classifyLifecycleAction("trialing", -1)).toBe("trial_expired");
    expect(classifyLifecycleAction("active", 0)).toBe("subscription_expired");
    expect(classifyLifecycleAction("active", 12)).toBe("ok");
  });

  it("counts expired trials, expiring trials, paid expiries, and notifications", () => {
    expect(
      summarizeLifecycleActions([
        { action: "trial_expired", created: 2 },
        { action: "trial_3d", created: 1 },
        { action: "trial_1d", created: 0 },
        { action: "subscription_expired", created: 3 },
        { action: "ok", created: 0 },
      ]),
    ).toEqual({
      expiredTrials: 1,
      expiringTrials: 2,
      expiredSubscriptions: 1,
      notificationsCreated: 6,
    });
  });
});
