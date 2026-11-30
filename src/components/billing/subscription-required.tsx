"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { PlanUsage } from "@/types";

const ALLOWED_WHEN_EXPIRED = ["/dashboard/billing", "/dashboard/settings"];

export function SubscriptionGate({
  plan,
  isAdmin,
  children,
}: {
  plan: PlanUsage;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (!plan.expired || isAdmin) return children;
  if (ALLOWED_WHEN_EXPIRED.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return children;
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#e85a2a]">Subscription expired</p>
      <h1 className="text-2xl font-bold tracking-tight">
        {plan.isTrial ? "Your free trial has ended" : "Your subscription has expired"}
      </h1>
      <p className="text-sm text-muted-foreground">
        Saved businesses, research, and generated websites stay in this workspace. Prospecting, Grok tools, research,
        demo generation, and restricted exports stay paused until you upgrade.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/dashboard/billing">Upgrade subscription</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/pricing">View pricing</Link>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        You can still open{" "}
        <Link href="/dashboard/settings" className="font-medium underline-offset-4 hover:underline">
          account settings
        </Link>{" "}
        and billing.
      </p>
    </div>
  );
}
