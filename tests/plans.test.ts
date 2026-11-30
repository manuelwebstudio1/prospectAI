import { describe, expect, it } from "vitest";
import {
  creditBucketsForPlan,
  getPlan,
  planFeaturesFromLimits,
  planQueuePriority,
  SUBSCRIPTION_PLANS,
} from "@/config/plans";

describe("advertised plan limits", () => {
  it("prints the same discovery and website numbers that are enforced", () => {
    for (const plan of SUBSCRIPTION_PLANS) {
      const features = planFeaturesFromLimits(plan);
      expect(features[0]).toContain(plan.discoveryCredits.toLocaleString("en-US"));
      const buckets = creditBucketsForPlan(plan);
      expect(buckets.discovery.allocated).toBe(plan.discoveryCredits);
      expect(buckets.research.allocated).toBe(plan.researchCredits);
      expect(buckets.website_generation.allocated).toBe(plan.websiteCredits);
      expect(buckets.outreach.allocated).toBe(plan.outreachCredits);
      if (plan.websiteCredits < 0) {
        expect(features).toContain("Unlimited AI website generation");
      } else {
        expect(features).toContain(`${plan.websiteCredits} demo websites`);
      }
    }
  });

  it("matches the Starter, Professional and Agency cards", () => {
    expect(getPlan("starter").features.slice(0, 4)).toEqual([
      "250 business discoveries / month",
      "Website detection",
      "AI business research",
      "10 demo websites",
    ]);
    expect(getPlan("professional").features.slice(0, 4)).toEqual([
      "10,000 business discoveries / month",
      "Unlimited AI website generation",
      "Advanced AI research",
      "AI outreach assistance",
    ]);
    expect(getPlan("agency").features.slice(0, 4)).toEqual([
      "40,000 business discoveries / month",
      "Unlimited AI website generation",
      "Priority processing",
      "Advanced campaign management",
    ]);
  });

  it("processes Agency jobs ahead of Professional and Starter", () => {
    expect(planQueuePriority("agency")).toBeLessThan(planQueuePriority("professional"));
    expect(planQueuePriority("professional")).toBeLessThan(planQueuePriority("starter"));
  });
});
