import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { tickAllJobs } from "@/services/agent/tick";
import { runSubscriptionLifecycle } from "@/services/billing/lifecycle";

export const runtime = "nodejs";
export const maxDuration = 60;

let lastRunAt = 0;
const MIN_INTERVAL_MS = 15 * 60 * 1000;

async function run(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  if (now - lastRunAt < MIN_INTERVAL_MS) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "Worker already ran recently.",
    });
  }
  lastRunAt = now;

  const [results, lifecycle] = await Promise.all([tickAllJobs(), runSubscriptionLifecycle()]);
  return NextResponse.json({
    ok: true,
    processed: results.length,
    lifecycle: {
      expiredTrials: lifecycle.expiredTrials,
      expiringTrials: lifecycle.expiringTrials,
      expiredSubscriptions: lifecycle.expiredSubscriptions,
      notificationsCreated: lifecycle.notificationsCreated,
    },
    messages: results.map((item) => item.message),
  });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
