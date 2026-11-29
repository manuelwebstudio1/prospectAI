import type { Metadata } from "next";
import { formatCurrency } from "@/lib/utils";
import { getAdminOverview } from "@/services/admin/store";
import { listAdminPayments, listAdminSubscriptionRows } from "@/services/billing/admin-ops";
import { ExtendSubscriptionForm, SuspendSubscriptionButton } from "@/components/admin/subscription-forms";

export const metadata: Metadata = { title: "Admin subscriptions" };

export default async function AdminSubscriptionsPage() {
  const [rows, payments, stats] = await Promise.all([
    listAdminSubscriptionRows(),
    listAdminPayments(),
    getAdminOverview(),
  ]);
  const trials = rows.filter((row) => row.status === "trialing");
  const expiredTrials = rows.filter(
    (row) => row.status === "expired" && Boolean(row.trial_ends_at) && !row.current_period_end?.startsWith("paid"),
  );
  const paid = rows.filter((row) => row.status === "active");

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
        <p className="text-sm text-muted-foreground">
          Trialing workspaces are not counted as MRR. Paid revenue is collected Moolre checkouts only.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-sm text-muted-foreground">Revenue collected</p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(stats.revenueGhs)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-muted-foreground">MRR</p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(stats.mrrGhs)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-sm text-muted-foreground">Active / trials</p>
          <p className="mt-1 text-2xl font-bold">
            {paid.length} / {trials.length}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="surface-card p-6 text-sm text-muted-foreground">No subscription records yet.</p>
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Workspace</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Usage</th>
                <th className="px-4 py-3 font-medium">Ends</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.organization_id} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{row.organization_name}</p>
                    <p className="text-[11px] text-muted-foreground">{row.organization_id.slice(0, 8)}</p>
                  </td>
                  <td className="px-4 py-3">{row.plan_slug}</td>
                  <td className="px-4 py-3">
                    {row.status}
                    {row.trial_ends_at && row.status === "trialing" ? " trial" : ""}
                  </td>
                  <td className="px-4 py-3 tabular">
                    {row.creditsUsed}/{row.creditsTotal} ({row.usagePercent}%)
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {(row.current_period_end ?? row.trial_ends_at)?.slice(0, 10) ?? "—"}
                  </td>
                  <td className="px-4 py-3 space-y-2">
                    <SuspendSubscriptionButton organizationId={row.organization_id} paused={row.status === "paused"} />
                    <ExtendSubscriptionForm organizationId={row.organization_id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="surface-card p-5">
        <h2 className="font-semibold">Payment history</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No Moolre payments recorded.</p>
        ) : (
          <ul className="mt-3 divide-y text-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  {payment.organization_name ?? "Workspace"} · {payment.plan_slug} · {payment.status}
                  {payment.external_ref ? ` · ${payment.external_ref.slice(0, 16)}` : ""}
                </span>
                <span className="tabular font-medium">{formatCurrency(payment.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {expiredTrials.length ? (
        <p className="text-xs text-muted-foreground">{expiredTrials.length} expired trial workspace(s) remain in the table above.</p>
      ) : null}
    </div>
  );
}
