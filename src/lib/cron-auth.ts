import { env } from "@/lib/env";
import { safeEqual } from "@/lib/mcp/crypto";

export function isVercelCronRequest(request: Request) {
  return request.headers.get("x-vercel-cron") === "1";
}

export function cronAuthorized(request: Request) {
  if (isVercelCronRequest(request)) return true;
  const secret = env.cronSecret;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return safeEqual(header, `Bearer ${secret}`);
}
