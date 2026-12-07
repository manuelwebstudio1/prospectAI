import type { Metadata } from "next";

export const CANONICAL_SITE_URL = "https://prospectai.live";

export const publicPages = [
  { path: "/", priority: 1, changeFrequency: "weekly" as const },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" as const },
  { path: "/how-it-works", priority: 0.9, changeFrequency: "monthly" as const },
  { path: "/pricing", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" as const },
  { path: "/blog", priority: 0.8, changeFrequency: "weekly" as const },
  { path: "/register", priority: 0.6, changeFrequency: "yearly" as const },
] as const;

const PRIVATE_PREFIXES = [
  "/dashboard",
  "/admin",
  "/api",
  "/onboarding",
  "/oauth",
  "/mcp",
  "/d/",
  "/login",
  "/forgot-password",
];

export function siteOrigin() {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (fromEnv && /^https:\/\//i.test(fromEnv) && !/localhost|127\.0\.0\.1|\.vercel\.app/i.test(fromEnv)) {
    return fromEnv;
  }
  return CANONICAL_SITE_URL;
}

export function absoluteUrl(path = "/") {
  const origin = siteOrigin();
  if (!path || path === "/") return origin;
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function isPrivatePath(path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return PRIVATE_PREFIXES.some((prefix) => {
    if (prefix.endsWith("/")) return normalized.startsWith(prefix);
    return normalized === prefix || normalized.startsWith(`${prefix}/`);
  });
}

const noIndexRobots = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: { index: false, follow: false, noimageindex: true },
} as const;

export const privateRobots: Metadata["robots"] = noIndexRobots;

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(input.path);
  const index = input.index !== false;
  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical: url },
    robots: index
      ? { index: true, follow: true, googleBot: { index: true, follow: true } }
      : noIndexRobots,
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: "ProspectAI",
      locale: "en_GH",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
    },
  };
}
