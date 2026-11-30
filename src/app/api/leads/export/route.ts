import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listLeads } from "@/services/workspace/repository";
import { recordExportOperation } from "@/services/billing/usage";
import { getEntitlement, subscriptionDeniedPayload } from "@/services/billing/entitlement";

export const runtime = "nodejs";

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user?.organizationId) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const entitlement = await getEntitlement(user.organizationId, user.email, user.id);
  if (!entitlement.allowed) {
    return NextResponse.json(subscriptionDeniedPayload(entitlement), { status: 402 });
  }

  const ok = await recordExportOperation(user.organizationId);
  if (!ok) return NextResponse.json({ error: "Export is not available on this plan right now." }, { status: 402 });

  const leads = await listLeads(user.organizationId);
  const header = ["name", "industry", "city", "country", "website_status", "stage", "phone", "email"];
  const lines = [
    header.join(","),
    ...leads.map((lead) =>
      [
        csvEscape(lead.business?.name ?? ""),
        csvEscape(lead.business?.industry ?? ""),
        csvEscape(lead.business?.city ?? ""),
        csvEscape(lead.business?.country ?? ""),
        csvEscape(lead.business?.website_status ?? ""),
        csvEscape(lead.stage),
        csvEscape(lead.business?.phone ?? ""),
        csvEscape(lead.business?.email ?? ""),
      ].join(","),
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="prospectai-leads.csv"',
    },
  });
}
