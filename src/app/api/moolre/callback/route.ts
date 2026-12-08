import { NextResponse } from "next/server";
import { moolreCallbackUrl } from "@/lib/payments/moolre";
import { MINUTE_MS, rateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";
import { requestIp } from "@/lib/security/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const READY_MESSAGE = "ProspectAI Moolre callback endpoint is ready";

/**
 * Wallet-level Moolre callback placeholder.
 * Does not verify signatures, update payments, or activate subscriptions.
 *
 * Later this route can:
 * - verify HMAC-SHA256 with MOOLRE_WALLET_SECRET
 * - handle payment success and failure
 * - match payments by externalref
 * - reject duplicate event_id values
 * - update Supabase payment records
 * - activate the subscription after a verified payment
 */

function methodNotAllowed() {
  return NextResponse.json(
    {
      success: false,
      message: "Method not allowed. Use GET to check status or POST for Moolre payment notifications.",
    },
    { status: 405, headers: { Allow: "GET, POST" } },
  );
}

export async function GET() {
  return NextResponse.json({
    success: true,
    message: READY_MESSAGE,
  });
}

export async function POST(request: Request) {
  const limited = rateLimit(`moolre-callback:${requestIp(request)}`, 60, MINUTE_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { success: false, message: "Too many callback requests." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }
  try {
    const rawBody = await request.text();
    logCallback(rawBody, request.headers);
    return NextResponse.json({
      success: true,
      message: "Moolre callback endpoint is active",
      received: true,
      processed: false,
    });
  } catch (error) {
    console.error("[moolre-callback] Failed to accept callback", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ success: false, message: "Could not read the Moolre callback." }, { status: 500 });
  }
}

export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;

function parseBody(rawBody: string): unknown {
  if (!rawBody.trim()) return null;
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    return { unparsed: rawBody.slice(0, 2000) };
  }
}

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, nested]) =>
        /secret|password|token|key|signature|authorization/i.test(key) ? [key, "[redacted]"] : [key, redact(nested)],
      ),
    );
  }
  return value;
}

function safeHeaders(headers: Headers) {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = /^(authorization|cookie|x-moolre-signature|x-api-)/i.test(key) ? "[redacted]" : value;
  });
  return out;
}

function logCallback(rawBody: string, headers: Headers) {
  console.info("[moolre-callback] POST received", {
    callbackUrl: moolreCallbackUrl(),
    headers: safeHeaders(headers),
    body: redact(parseBody(rawBody)),
  });
}
