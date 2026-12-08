import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { emailFromAddress, isEmailConfigured, sendTestEmail } from "@/services/email/send";
import { HOUR_MS, rateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";
import { isSameOriginRequest, requestIp } from "@/lib/security/request";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  return NextResponse.json({
    configured: isEmailConfigured(),
    from: isEmailConfigured() ? emailFromAddress() : null,
  });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const limited = rateLimit(`email-test:${user.id}:${requestIp(request)}`, 3, HOUR_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many test emails. Try again later." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }
  if (!user.email) {
    return NextResponse.json({ error: "Your account has no email address." }, { status: 400 });
  }

  const result = await sendTestEmail({ to: user.email, name: user.fullName || "there" });
  if (!result.ok) {
    const status = result.error.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({
    ok: true,
    id: result.id,
    to: user.email,
    note: "Check your inbox for the ProspectAI test email.",
  });
}
