import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { emailFromAddress, isEmailConfigured, sendTestEmail } from "@/services/email/send";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  return NextResponse.json({
    configured: isEmailConfigured(),
    from: isEmailConfigured() ? emailFromAddress() : null,
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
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
    note: "Check your inbox for the ProspectAI test email. Product emails are not turned on yet.",
  });
}
