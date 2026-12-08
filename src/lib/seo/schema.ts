import { siteConfig } from "@/config/site";
import { absoluteUrl, siteOrigin } from "@/config/seo";
import { SUBSCRIPTION_PLANS } from "@/config/plans";

export function organizationSchema() {
  return {
    "@type": "Organization",
    "@id": `${siteOrigin()}/#organization`,
    name: siteConfig.name,
    url: siteOrigin(),
    email: siteConfig.supportEmail,
    description: siteConfig.description,
    slogan: siteConfig.tagline,
    logo: `${siteOrigin()}/icon`,
    areaServed: ["GH", "NG", "KE"],
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": `${siteOrigin()}/#website`,
    name: siteConfig.name,
    url: siteOrigin(),
    description: siteConfig.description,
    inLanguage: "en-GH",
    publisher: { "@id": `${siteOrigin()}/#organization` },
  };
}

export function softwareApplicationSchema() {
  return {
    "@type": "SoftwareApplication",
    name: siteConfig.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: siteOrigin(),
    description: siteConfig.description,
    offers: SUBSCRIPTION_PLANS.map((plan) => ({
      "@type": "Offer",
      name: `${plan.name} plan`,
      price: plan.monthlyGhs.toFixed(2),
      priceCurrency: "GHS",
      description: plan.tagline,
    })),
  };
}

export function breadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function marketingGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationSchema(), websiteSchema()],
  };
}

export function articleSchema(input: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    datePublished: input.datePublished,
    dateModified: input.datePublished,
    mainEntityOfPage: absoluteUrl(input.path),
    author: { "@id": `${siteOrigin()}/#organization` },
    publisher: { "@id": `${siteOrigin()}/#organization` },
  };
}
