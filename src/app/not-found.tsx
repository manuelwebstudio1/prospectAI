import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/logo";
import { pageMetadata } from "@/config/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Page not found",
    description: "That ProspectAI page does not exist. Return home, browse features, or open your workspace.",
    path: "/404",
    index: false,
  }),
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <Link href="/" aria-label="ProspectAI home">
        <BrandLogo />
      </Link>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        That route does not exist. Head back to the marketing site or your workspace.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/features">Features</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/blog">Resources</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
