import type { Metadata } from "next";
import Link from "next/link";
import { CtaLink } from "@/components/marketing/cta-link";
import { PageIntro } from "@/components/marketing/page-intro";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/config/seo";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: "How ProspectAI Works – From Discovery to Demo Website",
  description:
    "Follow the ProspectAI workflow: campaign-based business discovery, website inspection, AI research, and unofficial demo website generation for client acquisition.",
  path: "/how-it-works",
});

const flow = [
  { title: "Register a workspace", body: "Create an account, name your agency, and complete a short onboarding." },
  { title: "Configure a campaign", body: "Pick Ghana (or another supported country), a city, an industry and a discovery limit based on your plan." },
  { title: "Agents go to work", body: "The hunter finds businesses from authorized sources. The inspector checks websites. The researcher writes a structured report." },
  { title: "Generate a demo", body: "The architect chooses a structure. The generator produces a personalized, unofficial preview site." },
  { title: "Track the lead", body: "Move the prospect through the pipeline until they become a paying client." },
];

export default function HowItWorksPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "How it works", path: "/how-it-works" },
          ]),
        }}
      />
      <PageIntro
        eyebrow="How it works"
        title={
          <>
            How ProspectAI <em className="italic">works</em>
          </>
        }
        description="A complete client acquisition workflow for web developers — from the first Ghana campaign to a researched demo you can present."
      />
      <ol className="mt-14 space-y-5">
        {flow.map((step, index) => (
          <li key={step.title} className="marketing-card relative z-0 p-6 transition duration-300 ease-out hover:z-10 hover:-translate-y-4 hover:scale-[1.04] hover:shadow-xl">
            <p className="font-display text-2xl text-[#e85a2a]">{String(index + 1).padStart(2, "0")}</p>
            <h2 className="mt-2 text-xl font-semibold text-[#1c1917]">{step.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#6f6a64]">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <CtaLink href="/register" size="lg">
          Get Started
        </CtaLink>
        <Link href="/features" className="text-sm font-medium text-[#3f3a36] underline-offset-4 hover:underline">
          Browse features
        </Link>
      </div>
    </section>
  );
}
