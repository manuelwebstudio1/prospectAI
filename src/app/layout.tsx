import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import { AppProviders } from "@/components/providers";
import { siteConfig } from "@/config/site";
import { CANONICAL_SITE_URL } from "@/config/seo";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  preload: true,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f1eb",
};

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_SITE_URL),
  title: {
    default: "ProspectAI – AI Business Discovery & Website Generation Platform",
    template: `%s · ${siteConfig.name}`,
  },
  description:
    "Discover businesses, generate professional websites, and find new clients with ProspectAI. Your AI-powered platform for business discovery and client acquisition.",
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.name, url: CANONICAL_SITE_URL }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  keywords: [
    "AI business discovery platform",
    "AI website builder",
    "business lead generation software",
    "find businesses without websites",
    "business prospecting software",
    "lead generation for web developers",
  ],
  alternates: { canonical: CANONICAL_SITE_URL },
  openGraph: {
    type: "website",
    locale: "en_GH",
    url: CANONICAL_SITE_URL,
    siteName: siteConfig.name,
    title: "ProspectAI – AI Business Discovery & Website Generation Platform",
    description:
      "Discover businesses, generate professional websites, and find new clients with ProspectAI. Your AI-powered platform for business discovery and client acquisition.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: siteConfig.tagline }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ProspectAI – AI Business Discovery & Website Generation Platform",
    description:
      "Discover businesses, generate professional websites, and find new clients with ProspectAI.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
  category: "technology",
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en-GH" className={`${plusJakarta.variable} ${instrumentSerif.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full bg-background font-sans text-foreground antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
