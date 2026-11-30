"use server";

import { websiteInspectorInputSchema, runWebsiteInspector } from "@/agents/website-inspector";
import { getCurrentUser } from "@/lib/auth/session";
import { requireActiveSubscription } from "@/services/billing/entitlement";

export type AnalyzerState = {
  error?: string;
  result?: Awaited<ReturnType<typeof runWebsiteInspector>>;
} | null;

export async function inspectUrlAction(_prev: AnalyzerState, formData: FormData): Promise<AnalyzerState> {
  const user = await getCurrentUser();
  if (!user?.organizationId) return { error: "You need to be signed in." };
  try {
    await requireActiveSubscription(user.organizationId);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Subscription required." };
  }
  const parsed = websiteInspectorInputSchema.safeParse({
    businessName: formData.get("businessName") || "Unknown business",
    sourceUrl: String(formData.get("sourceUrl") ?? "").trim() || null,
    isSample: false,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a URL to inspect." };
  }
  try {
    const result = await runWebsiteInspector(parsed.data);
    return { result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Inspection failed." };
  }
}
