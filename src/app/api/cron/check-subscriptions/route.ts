import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { cronAuthorized } from "@/lib/cron-auth";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { runSubscriptionLifecycle } from "@/services/billing/lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

async function run(request: Request) {
  if (!cronAuthorized(request)) return unauthorized();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServiceClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Server-side database client is not available." },
        { status: 503 },
      );
    }
  }

  try {
    const result = await runSubscriptionLifecycle(new Date());
    return NextResponse.json(
      {
        expiredTrials: result.expiredTrials,
        expiringTrials: result.expiringTrials,
        expiredSubscriptions: result.expiredSubscriptions,
        notificationsCreated: result.notificationsCreated,
        processed: result.processed,
        errors: result.errors,
      },
      { status: result.errors.length ? 207 : 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Subscription check failed.",
        expiredTrials: 0,
        expiringTrials: 0,
        expiredSubscriptions: 0,
        notificationsCreated: 0,
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
