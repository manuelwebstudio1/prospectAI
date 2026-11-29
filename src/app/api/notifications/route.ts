import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listUserNotifications, markNotificationRead } from "@/services/billing/notifications";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const notifications = await listUserNotifications(user.id);
  return NextResponse.json({ notifications });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  if (!body?.id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await markNotificationRead(user.id, body.id);
  return NextResponse.json({ ok: true });
}
