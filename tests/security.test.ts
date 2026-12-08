import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPlatformRole } from "@/lib/auth/roles";
import { rateLimit } from "@/lib/security/rate-limit";
import { isSameOriginRequest, ipFromHeaders } from "@/lib/security/request";
import { STATIC_SECURITY_HEADERS } from "@/lib/security/headers";

describe("rateLimit", () => {
  it("allows requests under the limit and blocks the rest", () => {
    const key = `test:${Date.now()}:${Math.random()}`;
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    const blocked = rateLimit(key, 2, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});

describe("request helpers", () => {
  it("reads the first forwarded IP", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    expect(ipFromHeaders(headers)).toBe("203.0.113.10");
  });

  it("accepts same-origin POSTs and rejects a foreign Origin", () => {
    const same = new Request("https://prospectai.live/api/auth/logout", {
      method: "POST",
      headers: { origin: "https://prospectai.live" },
    });
    const foreign = new Request("https://prospectai.live/api/auth/logout", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isSameOriginRequest(same)).toBe(true);
    expect(isSameOriginRequest(foreign)).toBe(false);
  });
});

describe("security headers", () => {
  it("includes clickjacking and content-type protections", () => {
    const keys = STATIC_SECURITY_HEADERS.map((item) => item.key);
    expect(keys).toContain("X-Frame-Options");
    expect(keys).toContain("X-Content-Type-Options");
    expect(keys).toContain("Referrer-Policy");
  });
});

describe("admin elevation", () => {
  it("keeps database super_admin even when the allowlist does not match", () => {
    expect(applyPlatformRole("super_admin", "someone@example.com")).toBe("super_admin");
  });
});

describe("cronAuthorized", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it("rejects the cron header alone when a production secret is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("CRON_SECRET", "");
    const { cronAuthorized } = await import("@/lib/cron-auth");
    const request = new Request("https://prospectai.live/api/jobs/worker", {
      headers: { "x-vercel-cron": "1" },
    });
    expect(cronAuthorized(request)).toBe(false);
  });

  it("accepts a matching bearer secret", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    const { cronAuthorized } = await import("@/lib/cron-auth");
    const request = new Request("https://prospectai.live/api/jobs/worker", {
      headers: { authorization: "Bearer test-cron-secret" },
    });
    expect(cronAuthorized(request)).toBe(true);
  });
});
