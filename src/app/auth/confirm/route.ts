import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { env, isSupabaseConfigured, secureCookies } from "@/lib/env";
import { ensureCustomerWorkspace } from "@/services/workspace/provision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONFIRM_TYPES = new Set<EmailOtpType>(["signup", "email", "invite", "magiclink"]);

type CookieToSet = {
  name: string;
  value: string;
  options: Parameters<NextResponse["cookies"]["set"]>[2];
};

function redirectTo(request: NextRequest, pathname: string, params?: Record<string, string>, cookiesToSet: CookieToSet[] = []) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  const response = NextResponse.redirect(url);
  cookiesToSet.forEach(({ name, value, options }) =>
    response.cookies.set(name, value, {
      ...options,
      sameSite: options?.sameSite ?? "lax",
      secure: options?.secure ?? secureCookies(),
    }),
  );
  return response;
}

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const typeParam = request.nextUrl.searchParams.get("type");
  const type = CONFIRM_TYPES.has(typeParam as EmailOtpType) ? (typeParam as EmailOtpType) : null;

  if (!tokenHash || !type || !isSupabaseConfigured()) {
    return redirectTo(request, "/login", { error: "confirm" });
  }

  const cookiesToSet: CookieToSet[] = [];
  const supabase = createServerClient(env.supabase.url!, env.supabase.anonKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(incoming) {
        incoming.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookiesToSet.push({ name, value, options });
        });
      },
    },
  });

  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error || !data.user) {
    await supabase.auth.signOut();
    return redirectTo(request, "/login", { error: "confirm" }, cookiesToSet);
  }

  const provisioned = await ensureCustomerWorkspace({
    userId: data.user.id,
    email: data.user.email,
    fullName:
      (data.user.user_metadata?.full_name as string | undefined) ||
      data.user.email?.split("@")[0] ||
      "there",
    companyName: (data.user.user_metadata?.company_name as string | undefined) || undefined,
  });
  if (provisioned.error) {
    return redirectTo(request, "/login", { confirmed: "1" }, cookiesToSet);
  }

  return redirectTo(request, "/dashboard", undefined, cookiesToSet);
}
