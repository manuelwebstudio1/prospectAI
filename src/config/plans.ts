export type PlanSlug = "starter" | "professional" | "agency";

export type SubscriptionPlan = {
  slug: PlanSlug;
  name: string;
  tagline: string;
  monthlyGhs: number;
  annualGhs: number;
  highlighted?: boolean;
  discoveryCredits: number;
  researchCredits: number;
  websiteCredits: number;
  outreachCredits: number;
  maxTeamMembers: number;
  features: string[];
};

type PlanLimits = Omit<SubscriptionPlan, "features">;

export function creditBucketsForPlan(plan: Pick<SubscriptionPlan, "discoveryCredits" | "researchCredits" | "websiteCredits" | "outreachCredits">) {
  return {
    discovery: { remaining: plan.discoveryCredits, allocated: plan.discoveryCredits },
    research: { remaining: plan.researchCredits, allocated: plan.researchCredits },
    website_generation: { remaining: plan.websiteCredits, allocated: plan.websiteCredits },
    outreach: { remaining: plan.outreachCredits, allocated: plan.outreachCredits },
  };
}

export function planQueuePriority(slug: string): number {
  if (slug === "agency") return 0;
  if (slug === "professional") return 1;
  return 2;
}

export function planFeaturesFromLimits(plan: PlanLimits): string[] {
  const discovery = `${plan.discoveryCredits.toLocaleString("en-US")} business discoveries / month`;
  const websites =
    plan.websiteCredits < 0 ? "Unlimited AI website generation" : `${plan.websiteCredits} demo websites`;
  if (plan.slug === "starter") {
    return [discovery, "Website detection", "AI business research", websites, "Basic lead management", "Email support"];
  }
  if (plan.slug === "professional") {
    return [
      discovery,
      websites,
      "Advanced AI research",
      "AI outreach assistance",
      "Campaign management",
      "Demo website management",
      "Analytics dashboard",
      `Up to ${plan.maxTeamMembers} team members`,
    ];
  }
  return [
    discovery,
    websites,
    "Priority processing",
    "Advanced campaign management",
    "Team collaboration",
    "Advanced analytics",
    "Increased AI usage",
    "Priority support",
  ];
}

function definePlan(plan: PlanLimits): SubscriptionPlan {
  return { ...plan, features: planFeaturesFromLimits(plan) };
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  definePlan({
    slug: "starter",
    name: "Starter",
    tagline: "For independent freelancers getting their first pipeline.",
    monthlyGhs: 50,
    annualGhs: 500,
    discoveryCredits: 250,
    researchCredits: 100,
    websiteCredits: 10,
    outreachCredits: 50,
    maxTeamMembers: 1,
  }),
  definePlan({
    slug: "professional",
    name: "Professional",
    tagline: "For growing agencies that run campaigns every week.",
    monthlyGhs: 150,
    annualGhs: 1500,
    highlighted: true,
    discoveryCredits: 10000,
    researchCredits: 2000,
    websiteCredits: -1,
    outreachCredits: 1000,
    maxTeamMembers: 5,
  }),
  definePlan({
    slug: "agency",
    name: "Agency",
    tagline: "For established studios that need scale and control.",
    monthlyGhs: 350,
    annualGhs: 3500,
    discoveryCredits: 40000,
    researchCredits: 8000,
    websiteCredits: -1,
    outreachCredits: 5000,
    maxTeamMembers: 25,
  }),
];

export function getPlan(slug: PlanSlug): SubscriptionPlan {
  const plan = SUBSCRIPTION_PLANS.find((item) => item.slug === slug);
  if (!plan) throw new Error(`Unknown plan: ${slug}`);
  return plan;
}
