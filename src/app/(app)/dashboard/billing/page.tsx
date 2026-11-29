import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatCurrency } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth/session";
import { getSubscription, listCreditBalances, listPayments } from "@/services/workspace/billing-store";
import { getPaymentProviderStatus } from "@/lib/payments/provider";
import { planUsageFromSubscription } from "@/services/billing/plan-usage";
import { getUsageCounters } from "@/services/billing/usage";
import { getRuntimePlans } from "@/services/admin/store";
import { CheckoutPlans } from "@/components/billing/checkout-plans";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [subscription, payments, credits, provider, plans, usage] = await Promise.all([
    user.organizationId ? getSubscription(user.organizationId) : Promise.resolve(null),
    user.organizationId ? listPayments(user.organizationId) : Promise.resolve([]),
    user.organizationId ? listCreditBalances(user.organizationId) : Promise.resolve(null),
    Promise.resolve(getPaymentProviderStatus()),
    getRuntimePlans(),
    user.organizationId
      ? getUsageCounters(user.organizationId)
      : Promise.resolve({
          businessesDiscovered: 0,
          researchOperations: 0,
          websiteGenerations: 0,
          exportOperations: 0,
          creditsConsumed: 0,
        }),
  ]);
  const plan = await planUsageFromSubscription(
    subscription,
    credits ?? {
      discovery: { remaining: 0, allocated: 0 },
      research: { remaining: 0, allocated: 0 },
      website_generation: { remaining: 0, allocated: 0 },
      outreach: { remaining: 0, allocated: 0 },
    },
  );
  const expiresOn = plan.trialEndsAt?.slice(0, 10) ?? plan.renewsOn;

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & plans</h1>
        <p className="text-sm text-muted-foreground">
          Ghana checkout uses Moolre hosted payment links. Paid plans are applied only after a signed webhook or a Payment Status check — never from the return URL.
        </p>
      </div>

      {plan.expired ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {plan.isTrial ? "Your free trial has ended." : "Your subscription has expired."} Choose a plan below to restore prospecting, research, and website generation. Existing workspace data is kept.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-6">
          <p className="text-sm text-muted-foreground">Current plan</p>
          <p className="mt-1 text-2xl font-bold">{plan.planName}</p>
          <p className="text-sm text-muted-foreground">
            {formatCurrency(plan.monthlyGhs)} / month
            {expiresOn ? ` · ${plan.isTrial ? "trial ends" : "renews"} ${expiresOn}` : ""}
            {plan.status ? ` · ${plan.status}` : ""}
          </p>
          {plan.isTrial && plan.trialDaysLeft !== null ? (
            <p className="mt-3 text-sm font-medium">
              {plan.trialDaysLeft > 0
                ? `${plan.trialDaysLeft} day${plan.trialDaysLeft === 1 ? "" : "s"} left on your free trial`
                : "Trial ended"}
            </p>
          ) : null}
          <Link
            href="#plans"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Upgrade subscription
          </Link>
        </div>
        <div className="surface-card p-6">
          <p className="text-sm text-muted-foreground">Monthly credits</p>
          <p className="mt-1 text-2xl font-bold tabular">
            {plan.creditsRemaining.toLocaleString()} remaining
          </p>
          <p className="text-sm text-muted-foreground">
            {plan.creditsUsed.toLocaleString()} used of {plan.creditsTotal.toLocaleString()} total
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${plan.usagePercent}%` }} />
          </div>
          <p className="mt-1 text-right text-xs text-muted-foreground">{plan.usagePercent}% used</p>
        </div>
      </div>

      <section className="surface-card p-6">
        <h2 className="font-semibold">This period</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Businesses discovered</dt>
            <dd className="font-semibold tabular">{usage.businessesDiscovered}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">AI research</dt>
            <dd className="font-semibold tabular">{usage.researchOperations}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Website demos</dt>
            <dd className="font-semibold tabular">{usage.websiteGenerations}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Exports</dt>
            <dd className="font-semibold tabular">{usage.exportOperations}</dd>
          </div>
        </dl>
      </section>

      <div id="plans">
        <CheckoutPlans
          plans={plans}
          currentSlug={plan.planSlug}
          currentStatus={subscription?.status ?? null}
          configured={provider.moolre.configured}
          reason={provider.moolre.reason}
        />
      </div>
      <section className="surface-card p-6">
        <h2 className="font-semibold">Invoices</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No Moolre invoices yet.</p>
        ) : (
          <ul className="mt-3 divide-y">
            {payments.slice(0, 12).map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span>
                  {item.plan_slug} · {item.billing_interval} · {formatCurrency(item.amount)}
                </span>
                <span className="text-muted-foreground">
                  {item.status}
                  {item.external_ref ? ` · ${item.external_ref.slice(0, 18)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-muted-foreground">
        Need an invoice or a custom agency contract?{" "}
        <Link href="/contact" className="font-semibold text-primary">
          Contact us
        </Link>
        .
      </p>
    </div>
  );
}
