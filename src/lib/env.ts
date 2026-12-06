/**
 * Central environment access. Missing production credentials are treated as
 * disconnected integrations — never as working services.
 */
function read(name: string): string | undefined {
  const value = process.env[name];
  if (!value || value.trim().length === 0) return undefined;
  return value.trim();
}

function isLocalHostUrl(value: string) {
  try {
    const host = new URL(value.includes("://") ? value : `https://${value}`).hostname;
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return /localhost|127\.0\.0\.1/i.test(value);
  }
}

function resolveAppUrl() {
  const explicit = read("NEXT_PUBLIC_APP_URL");
  if (explicit && !isLocalHostUrl(explicit)) return explicit.replace(/\/$/, "");
  const vercelHost = read("VERCEL_PROJECT_PRODUCTION_URL") ?? read("VERCEL_URL");
  if (vercelHost && !isLocalHostUrl(vercelHost)) {
    return `https://${vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }
  return (explicit ?? "http://localhost:3000").replace(/\/$/, "");
}

export const env = {
  appUrl: resolveAppUrl(),
  appName: read("NEXT_PUBLIC_APP_NAME") ?? "ProspectAI",
  isProduction: process.env.NODE_ENV === "production",
  isDevelopment: process.env.NODE_ENV !== "production",
  devPreviewData:
    process.env.NODE_ENV !== "production" &&
    read("NEXT_PUBLIC_DEV_PREVIEW_DATA") === "true",

  supabase: {
    url: read("NEXT_PUBLIC_SUPABASE_URL"),
    anonKey: read("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    serviceRoleKey: read("SUPABASE_SERVICE_ROLE_KEY"),
  },

  ai: {
    defaultProvider: (read("AI_DEFAULT_PROVIDER") ?? "openai") as "openai" | "xai",
    openaiKey: read("OPENAI_API_KEY"),
    openaiModel: read("OPENAI_MODEL") ?? "gpt-4.1-mini",
    xaiEnabled: read("XAI_API_ENABLED") === "true",
    xaiKey: read("XAI_API_KEY") ?? (read("XAI_API_ENABLED") === "true" ? read("GROK_API_KEY") : undefined),
    xaiBaseUrl: read("XAI_API_BASE_URL") ?? "https://api.x.ai/v1",
    xaiModel: read("XAI_MODEL") ?? "grok-4-fast-reasoning",
  },
  mcp: {
    oauthClientId: read("MCP_OAUTH_CLIENT_ID"),
    oauthClientSecret: read("MCP_OAUTH_CLIENT_SECRET"),
  },

  googlePlacesKey: read("GOOGLE_PLACES_API_KEY"),
  resendKey: read("RESEND_API_KEY"),
  resendFrom:
    read("EMAIL_FROM") ??
    read("RESEND_FROM_EMAIL") ??
    "ProspectAI <notification@prospectai.live>",
  whatsapp: {
    accessToken: read("WHATSAPP_ACCESS_TOKEN"),
    phoneNumberId: read("WHATSAPP_PHONE_NUMBER_ID"),
  },
  moolre: {
    apiUser: read("MOOLRE_API_USER"),
    publicKey: read("MOOLRE_PUBLIC_KEY"),
    accountNumber: read("MOOLRE_ACCOUNT_NUMBER"),
    walletSecret: read("MOOLRE_WALLET_SECRET"),
    baseUrl: read("MOOLRE_API_BASE_URL") ?? "https://api.moolre.com",
  },
  platformAdminEmails: (read("PLATFORM_ADMIN_EMAILS") ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean),
  paystackSecret: read("PAYSTACK_SECRET_KEY"),
  paystackPublic: read("NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY"),
  stripeSecret: read("STRIPE_SECRET_KEY"),
  stripePublic: read("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"),
  triggerSecret: read("TRIGGER_SECRET_KEY"),
  get cronSecret() {
    return read("CRON_SECRET");
  },
};

export function isSupabaseConfigured(): boolean {
  return Boolean(env.supabase.url && env.supabase.anonKey);
}

export function integrationStatus() {
  return {
    supabase: isSupabaseConfigured(),
    openai: Boolean(env.ai.openaiKey),
    xaiAdapter: Boolean(env.ai.xaiEnabled && env.ai.xaiKey),
    googlePlaces: Boolean(env.googlePlacesKey),
    resend: Boolean(env.resendKey),
    whatsapp: Boolean(env.whatsapp.accessToken && env.whatsapp.phoneNumberId),
    moolre: Boolean(env.moolre?.apiUser && env.moolre?.publicKey && env.moolre?.accountNumber),
    stripe: Boolean(env.stripeSecret),
    trigger: Boolean(env.triggerSecret),
    workerCron: Boolean(env.cronSecret || process.env.VERCEL),
  };
}
