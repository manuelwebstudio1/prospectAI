import type { Metadata } from "next";
import Link from "next/link";
import { CtaLink } from "@/components/marketing/cta-link";
import { FreeTrialBar } from "@/components/marketing/free-trial-bar";
import { PageIntro } from "@/components/marketing/page-intro";
import { JsonLd } from "@/components/seo/json-ld";
import { getRuntimePlans } from "@/services/admin/store";
import { formatCurrency } from "@/lib/utils";
import { pageMetadata } from "@/config/seo";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: "Pricing – Ghana Cedi Plans for ProspectAI",
  description:
    "ProspectAI plans in Ghana Cedis. Start a 7-day trial, then pay monthly for business discovery, AI research, and website generation credits. Checkout through Moolre.",
  path: "/pricing",
});

export default async function PricingPage() {
  const plans = await getRuntimePlans();
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ]),
        }}
      />
      <PageIntro
        eyebrow="Pricing"
        title={
          <>
            Pricing that matches how agencies actually <em className="italic">work</em>
          </>
        }
        description="Every new workspace includes a 7-day free trial. Credits are consumed only when work is done. Ghana checkout is processed by Moolre."
      />
      <div className="mt-14 space-y-5">
        <FreeTrialBar />
        <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.slug}
            className={`marketing-card relative z-0 flex flex-col p-6 transition duration-300 ease-out hover:z-10 hover:-translate-y-4 hover:scale-[1.04] hover:shadow-xl ${plan.highlighted ? "ring-1 ring-[#e85a2a]/35" : ""}`}
          >
            {plan.highlighted ? (
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#e85a2a]">Most popular</p>
            ) : null}
            <h2 className="mt-2 font-display text-3xl text-[#1c1917]">{plan.name}</h2>
            <p className="mt-1 text-sm text-[#6f6a64]">{plan.tagline}</p>
            <p className="mt-6 font-display text-4xl text-[#1c1917]">{formatCurrency(plan.monthlyGhs)}</p>
            <p className="text-sm text-[#6f6a64]">per month · {formatCurrency(plan.annualGhs)} billed annually</p>
            <ul className="mt-6 flex-1 space-y-2 text-sm text-[#3f3a36]">
              {plan.features.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
            <div className="mt-8">
              <CtaLink href="/register" variant={plan.highlighted ? "orange" : "dark"}>
                Start with {plan.name}
              </CtaLink>
            </div>
          </article>
        ))}
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-[#6f6a64]">
        Questions about credits or Ghana checkout?{" "}
        <Link href="/contact" className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
          Contact us
        </Link>{" "}
        or read{" "}
        <Link href="/how-it-works" className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
          how campaigns use credits
        </Link>
        .
      </p>
    </section>
  );
}
