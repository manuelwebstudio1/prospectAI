import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/marketing/page-intro";
import { ContactForm } from "@/components/marketing/contact-form";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/config/seo";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: "Contact ProspectAI",
  description:
    "Contact ProspectAI for product questions, partnerships, or support. Email hello@prospectai.com or send a message from this page.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Contact", path: "/contact" },
          ]),
        }}
      />
      <PageIntro
        eyebrow="Contact"
        title={
          <>
            Let’s start a <em className="italic">project</em>
          </>
        }
        description="Partnerships, support, or a walkthrough of ProspectAI — send a note. You can also email us directly."
      />
      <p className="mt-6 text-center text-sm text-[#6f6a64]">
        <a href={`mailto:${siteConfig.supportEmail}`} className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
          {siteConfig.supportEmail}
        </a>
      </p>
      <ContactForm />
      <p className="mt-8 text-center text-sm text-[#6f6a64]">
        New here?{" "}
        <Link href="/how-it-works" className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
          See how it works
        </Link>{" "}
        or{" "}
        <Link href="/register" className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
          create a workspace
        </Link>
        .
      </p>
    </section>
  );
}
