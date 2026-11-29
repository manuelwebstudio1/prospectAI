"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { PlanUsage } from "@/types";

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
  if (pathname.startsWith("/dashboard/billing")) return children;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Subscription required</p>
      <h1 className="text-2xl font-bold tracking-tight">
        {plan.isTrial ? "Your free trial has ended" : "Your subscription has expired"}
      </h1>
      <p className="text-sm text-muted-foreground">
        Discovered businesses, research, and generated websites are still in your workspace. Restricted AI operations
        stay paused until you choose a plan.
      </p>
      <Button asChild>
        <Link href="/dashboard/billing">Upgrade subscription</Link>
      </Button>
    </div>
  );
}
