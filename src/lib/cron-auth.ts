import { env } from "@/lib/env";
import { safeEqual } from "@/lib/mcp/crypto";

export function cronAuthorized(request: Request) {
  const secret = env.cronSecret;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return safeEqual(header, expected);
}
