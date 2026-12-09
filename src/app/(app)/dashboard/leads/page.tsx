import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { listLeads } from "@/services/workspace/repository";
import type { WebsiteStatus } from "@/types";

export const metadata: Metadata = { title: "Leads" };

function websiteBadge(status?: WebsiteStatus) {
  if (status === "no_website") return <Badge variant="destructive">No Website</Badge>;
  if (status === "poor_website") return <Badge variant="warning">Poor Website</Badge>;
  if (status === "good_website") return <Badge variant="success">Has Website</Badge>;
  return <Badge variant="muted">Unverified</Badge>;
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user?.organizationId) redirect("/login");
  const { stage } = await searchParams;
  const all = await listLeads(user.organizationId);
  const leads = stage ? all.filter((lead) => lead.stage === stage) : all;

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">All leads</h1>
          <p className="text-sm text-muted-foreground">
            Every stored discovery becomes a lead. Filter by CRM stage, then open a profile to review the business.
            {stage ? ` Showing stage: ${stage.replaceAll("_", " ")}.` : ""}
          </p>
          {stage ? (
            <Link href="/dashboard/leads" className="text-xs font-semibold text-primary">
              Clear stage filter
            </Link>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/api/leads/export">Export CSV</a>
          </Button>
          <Button asChild>
            <Link href="/dashboard/discovery">Discover more</Link>
          </Button>
        </div>
      </div>
      <div className="surface-card overflow-hidden">
        {leads.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            No leads yet. Run a discovery campaign to populate this list.
          </div>
        ) : (
          <ul className="divide-y">
            {leads.map((lead) => {
              const name = lead.business?.name ?? "Unknown business";
              const location =
                [lead.business?.city, lead.business?.country].filter(Boolean).join(", ") || "—";
              return (
                <li key={lead.id} className="px-4 py-4">
                  <Link href={`/dashboard/leads/${lead.id}`} className="font-medium hover:text-primary">
                    {name}
                  </Link>
                  {lead.business?.is_sample ? (
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-600">Sample</p>
                  ) : null}
                  <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                    <dt className="text-muted-foreground">Industry</dt>
                    <dd className="min-w-0 break-words">{lead.business?.industry ?? "—"}</dd>
                    <dt className="text-muted-foreground">Location</dt>
                    <dd className="min-w-0 break-words">{location}</dd>
                    <dt className="text-muted-foreground">Website</dt>
                    <dd>{websiteBadge(lead.business?.website_status)}</dd>
                    <dt className="text-muted-foreground">Stage</dt>
                    <dd className="capitalize">{lead.stage.replaceAll("_", " ")}</dd>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
