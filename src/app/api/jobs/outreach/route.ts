import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { sendDueOutreach } from "@/services/outreach/workflow";
import { getEntitlement, subscriptionDeniedPayload } from "@/services/billing/entitlement";
import { OUTREACH_ENABLED } from "@/config/features";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST() {
  if (!OUTREACH_ENABLED) {
    return NextResponse.json({ error: "Outreach is not available yet." }, { status: 404 });
  }
  const user = await getCurrentUser();
  if (!user?.organizationId) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  const entitlement = await getEntitlement(user.organizationId);
  if (!entitlement.allowed) {
    return NextResponse.json(subscriptionDeniedPayload(entitlement), { status: 402 });
  }
  const results = await sendDueOutreach(user.organizationId);
  return NextResponse.json({ processed: results.length, results });
}
