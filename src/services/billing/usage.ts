import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServiceClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import {
  crossedUsageThreshold,
  getEntitlement,
  summarizeCredits,
  type CreditKind,
} from "@/services/billing/entitlement";
import { notifyOnce } from "@/services/billing/notifications";
import { listCreditBalances, type CreditBucketMap } from "@/services/workspace/billing-store";

function periodStart(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function usageField(kind: CreditKind) {
  if (kind === "discovery") return "businesses_discovered";
  if (kind === "research") return "research_operations";
  if (kind === "website_generation") return "website_generations";
  if (kind === "export") return "export_operations";
  return "credits_consumed";
}

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

async function bumpLocalUsage(organizationId: string, kind: CreditKind, creditDelta: number) {
  const field = usageField(kind);
  const start = periodStart();
  await mutateLocalWorkspace((workspace) => {
    workspace.usageCounters ??= [];
    let row = workspace.usageCounters.find(
      (item) => item.organizationId === organizationId && item.periodStart === start,
    );
    if (!row) {
      row = {
        organizationId,
        periodStart: start,
        businessesDiscovered: 0,
        researchOperations: 0,
        websiteGenerations: 0,
        exportOperations: 0,
        creditsConsumed: 0,
      };
      workspace.usageCounters.push(row);
    }
    if (field === "businesses_discovered") row.businessesDiscovered += 1;
    if (field === "research_operations") row.researchOperations += 1;
    if (field === "website_generations") row.websiteGenerations += 1;
    if (field === "export_operations") row.exportOperations += 1;
    row.creditsConsumed += creditDelta;
  });
}

async function maybeWarnUsage(organizationId: string, previous: CreditBucketMap, next: CreditBucketMap) {
  const before = summarizeCredits(previous).usagePercent;
  const after = summarizeCredits(next).usagePercent;
  const marks = crossedUsageThreshold(before, after);
  const start = periodStart();
  for (const mark of marks) {
    const type = mark === 75 ? "usage_75" : mark === 90 ? "usage_90" : "usage_100";
    await notifyOnce({
      organizationId,
      type,
      dedupeKey: `${type}:${organizationId}:${start}`,
    });
  }
}

export async function consumeRestrictedCredit(
  organizationId: string,
  kind: Exclude<CreditKind, "export">,
  actorId?: string | null,
): Promise<boolean> {
  const entitlement = await getEntitlement(organizationId);
  if (!entitlement.allowed) return false;
  if (entitlement.usagePercent >= 100 && entitlement.creditsTotal > 0) return false;

  const before = await listCreditBalances(organizationId);

  if (!isSupabaseConfigured()) {
    const ok = await mutateLocalWorkspace((workspace) => {
      const bucket = workspace.credits[kind];
      if (bucket.allocated === -1) return true;
      if (bucket.remaining <= 0) return false;
      bucket.remaining -= 1;
      return true;
    });
    if (!ok) return false;
    await bumpLocalUsage(organizationId, kind, 1);
    await maybeWarnUsage(organizationId, before, await listCreditBalances(organizationId));
    return true;
  }

  const supabase = await billingClient();
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("consume_org_credit", {
    org_id: organizationId,
    kind,
    actor_id: actorId ?? null,
    reason: kind,
  });
  if (error) return false;
  const result = (data ?? {}) as { ok?: boolean; remaining?: number; allocated?: number };
  if (!result.ok) return false;

  const creditDelta = result.allocated === -1 ? 0 : 1;
  await supabase.rpc("bump_usage_counter", {
    org_id: organizationId,
    period: periodStart(),
    field: usageField(kind),
    credit_delta: creditDelta,
  });
  await maybeWarnUsage(organizationId, before, await listCreditBalances(organizationId));
  return true;
}

export async function recordExportOperation(organizationId: string): Promise<boolean> {
  const entitlement = await getEntitlement(organizationId);
  if (!entitlement.allowed) return false;
  if (entitlement.usagePercent >= 100 && entitlement.creditsTotal > 0) return false;

  if (!isSupabaseConfigured()) {
    await bumpLocalUsage(organizationId, "export", 0);
    return true;
  }
  const supabase = await billingClient();
  if (!supabase) return false;
  const { error } = await supabase.rpc("bump_usage_counter", {
    org_id: organizationId,
    period: periodStart(),
    field: "export_operations",
    credit_delta: 0,
  });
  return !error;
}

export async function getUsageCounters(organizationId: string) {
  const start = periodStart();
  if (!isSupabaseConfigured()) {
    const workspace = await readLocalWorkspace();
    return (
      (workspace.usageCounters ?? []).find(
        (item) => item.organizationId === organizationId && item.periodStart === start,
      ) ?? {
        organizationId,
        periodStart: start,
        businessesDiscovered: 0,
        researchOperations: 0,
        websiteGenerations: 0,
        exportOperations: 0,
        creditsConsumed: 0,
      }
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data } = (await supabase
    ?.from("usage_counters")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("period_start", start)
    .maybeSingle()) ?? { data: null };
  return {
    organizationId,
    periodStart: start,
    businessesDiscovered: Number(data?.businesses_discovered ?? 0),
    researchOperations: Number(data?.research_operations ?? 0),
    websiteGenerations: Number(data?.website_generations ?? 0),
    exportOperations: Number(data?.export_operations ?? 0),
    creditsConsumed: Number(data?.credits_consumed ?? 0),
  };
}
