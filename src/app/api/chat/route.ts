import { NextResponse } from "next/server";
import { grokBotReply } from "@/lib/chat/grok-bot";
import { MINUTE_MS, rateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";
import { isSameOriginRequest, requestIp } from "@/lib/security/request";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const limited = rateLimit(`chat:ip:${requestIp(request)}`, 20, MINUTE_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many messages. Try again shortly." },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }
  const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : "";
  return NextResponse.json({ reply: grokBotReply(message) });
}
