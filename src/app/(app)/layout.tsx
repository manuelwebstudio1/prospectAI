import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { privateRobots } from "@/config/seo";
import { isPlatformAdmin } from "@/lib/auth/roles";
import { getSidebarPlan } from "@/services/dashboard/get-overview";
import { isUserSuspended } from "@/services/admin/store";
import { listUserNotifications } from "@/services/billing/notifications";
import { AppSidebar } from "@/components/layouts/app-sidebar";
import { AppHeader } from "@/components/layouts/app-header";
import { SubscriptionGate } from "@/components/billing/subscription-required";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: privateRobots,
  referrer: "no-referrer",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.organizationId && !user.onboardingCompleted) redirect("/onboarding");
  if ((await isUserSuspended(user.id)) && !isPlatformAdmin(user)) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-bold">Workspace suspended</h1>
        <p className="text-sm text-muted-foreground">
          This account has been suspended by a platform administrator. Sign out or contact support.
        </p>
      </div>
    );
  }

  const [plan, notifications] = await Promise.all([
    getSidebarPlan(user),
    listUserNotifications(user.id),
  ]);
  const admin = isPlatformAdmin(user);

  return (
    <div className="flex min-h-screen overflow-x-clip bg-background">
      <div className="hidden lg:block">
        <div className="sticky top-0 h-screen">
          <AppSidebar user={user} plan={plan} />
        </div>
      </div>
      <div className="flex min-w-0 w-full max-w-full flex-1 flex-col overflow-x-clip">
        <AppHeader user={user} plan={plan} notifications={notifications} />
        <main className="min-w-0 flex-1 overflow-x-clip px-4 py-5 sm:px-6">
          <SubscriptionGate plan={plan} isAdmin={admin}>
            {children}
          </SubscriptionGate>
        </main>
      </div>
    </div>
  );
}
