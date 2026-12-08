import { env, isProductionRuntime } from "@/lib/env";
import { safeEqual } from "@/lib/mcp/crypto";

export function isVercelCronRequest(request: Request) {
  return request.headers.get("x-vercel-cron") === "1";
}

export function cronAuthorized(request: Request) {
  const secret = env.cronSecret;
  const header = request.headers.get("authorization") ?? "";
  if (secret && safeEqual(header, `Bearer ${secret}`)) return true;
  // Production always requires CRON_SECRET. The cron header alone is not enough.
  if (isProductionRuntime()) return false;
  if (!secret && isVercelCronRequest(request)) return true;
  return false;
}
