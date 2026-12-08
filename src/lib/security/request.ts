import { headers } from "next/headers";

export function ipFromHeaders(headerList: Headers) {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 128);
  }
  const real = headerList.get("x-real-ip") ?? headerList.get("cf-connecting-ip");
  return (real ?? "unknown").slice(0, 128);
}

export async function clientIp() {
  return ipFromHeaders(await headers());
}

export function requestIp(request: Request) {
  return ipFromHeaders(request.headers);
}

/** Reject cross-site POSTs when the browser sent Origin. */
export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
