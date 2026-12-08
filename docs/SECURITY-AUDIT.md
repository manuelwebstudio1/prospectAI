# ProspectAI security audit

**Product:** ProspectAI (https://prospectai.live)
**Stack:** Next.js 16 App Router (`src/app/`), React 19, Supabase Auth + Postgres RLS, Vercel, Moolre, Resend, MCP OAuth for Grok Bot
**Date:** 7 December 2026
**Scope:** Codebase, API routes, server actions, RLS policies, secrets handling, payments, email, admin, cron. No exploit procedures.

This report is the Phase 1 baseline. Phase 2 hardening in this same change set addresses the authentication and account-security items, plus the RLS and control gaps that enable account takeover or billing abuse.

---

## Architecture notes

- Session: Supabase SSR cookies when `NEXT_PUBLIC_SUPABASE_URL` + anon key are set; otherwise an unsigned JSON cookie `pa_dev_session`.
- Tenancy: `profiles.organization_id` + `organization_members`. Many stores prefer the service-role client, so application identity (`getCurrentUser`) is the real authorization boundary.
- Payments: Moolre checkout + HMAC webhook at `/api/billing/moolre/webhook`. `/api/moolre/callback` is an intentional log-only placeholder and must not activate subscriptions.
- Admin: `profiles.platform_role` plus `PLATFORM_ADMIN_EMAILS`.

---

## 1. Critical

| ID | Finding | Impact |
| --- | --- | --- |
| C1 | **Signup auto-confirms email with the service role.** `registerAction` calls `auth.admin.updateUserById(..., { email_confirm: true })` whenever Supabase does not return a session. Anyone can register as any address they do not own. | Account takeover of unused addresses; combined with C2, platform-admin takeover. |
| C2 | **Admin elevation is email-allowlist only and does not require a verified address.** `applyPlatformRole` promotes `user` → `admin` if the email is in `PLATFORM_ADMIN_EMAILS`. | Registering (or auto-confirming) as an allowlisted address opens `/admin`. |
| C3 | **Unsigned `pa_dev_session` is a full identity cookie.** Parsed JSON is merged onto `DEV_USER`. Middleware only checks that the cookie exists. If production ever runs without Supabase env vars, anyone can mint a session, including an allowlisted admin email. Cookie is `secure: false`. | Complete auth bypass on a misconfigured deploy. |
| C4 | **`profiles_update_self` allows any column change.** RLS `WITH CHECK (id = auth.uid())` does not freeze `platform_role`, `organization_id`, `email`, or `suspended_at`. Service-role stores then trust `getCurrentUser().organizationId` / `platformRole`. | Self-promotion to `super_admin`; cross-tenant data access by switching `organization_id`. |
| C5 | **`organization_members` insert allows self-join.** Policy `user_id = auth.uid() or is_org_member(organization_id)` lets any authenticated user insert themselves into any org UUID. | Cross-tenant membership and data access even when profile `organization_id` is frozen. |

---

## 2. High

| ID | Finding | Impact |
| --- | --- | --- |
| H1 | **Cron routes trust `x-vercel-cron: 1` without `CRON_SECRET`.** `/api/jobs/worker` and `/api/cron/check-subscriptions` then run billing lifecycle and all agent jobs. | Unauthenticated job execution and subscription expiry if the header is accepted from the public internet. |
| H2 | **No rate limiting** on login, register, password reset, contact, chat, email test, or Moolre callback. | Credential stuffing, reset-email flooding, Resend quota burn, log flooding. |
| H3 | **No security headers** (HSTS, CSP, frame denial, nosniff, referrer, permissions). | Clickjacking, missing transport hardening, weaker XSS containment. |
| H4 | **Password-reset `generateLink` uses the service role.** Correctly emailed, not returned to the client, but a failure path still returns raw Supabase errors. | User enumeration / error leakage if generateLink fails distinctly. |
| H5 | **`/api/mcp/health` is public and returns tool logs and error strings.** | Internal connector state and failure detail exposure. |

---

## 3. Medium

| ID | Finding | Impact |
| --- | --- | --- |
| M1 | Login returns `error.message` from Supabase (can distinguish unconfirmed vs invalid). | Account enumeration. |
| M2 | Any org member can `UPDATE` the organization row (name/slug metadata). | Workspace integrity. |
| M3 | `organizations_insert_authenticated` lets any signed-in user create orgs. | Orphan org spam if not paired with membership rules. |
| M4 | Contact form has no bot controls. Destination is `hello@prospectai.com`. | Email abuse. |
| M5 | `/api/chat` is unauthenticated (local canned replies, not an LLM). | Cheap public endpoint abuse. |
| M6 | `/api/email/test` sends mail to the signed-in user with no throttle. | Resend quota abuse. |
| M7 | Service-role fallback is used widely (`?? createSupabaseServerClient()`). Correct when identity is trusted; dangerous if C3/C4 hold. | Privilege amplification of identity bugs. |
| M8 | Dynamic OAuth client registration is public (required for Grok Bot) with allowlisted redirect hosts. | Registration spam; mitigated by redirect allowlist. |

---

## 4. Low

| ID | Finding |
| --- | --- |
| L1 | Password policy is 8 chars + uppercase + digit; no max length (bcrypt truncates at 72). |
| L2 | Logout API has no same-origin check (low risk: sign-out is not destructive). |
| L3 | `.env.example` had trailing garbage on the last line. |
| L4 | Public unofficial demo pages are readable by anon by design (`00002` / `00011`). |
| L5 | MCP CORS is `Access-Control-Allow-Origin: *` (required for Grok Bot). |
| L6 | In-memory rate limits are per serverless isolate; they reduce abuse but are not a global quota. |

---

## 5. Misconfigurations

- `settings_admin_only` in `00001` allowed any authenticated read of `system_settings`; later tightened in `00005` (verify live DB matches migrations).
- Billing **write** policies from `00004` (members updating subscriptions/credits/payments) were dropped in `00012`. Live DB must still have those policies dropped.
- `PLATFORM_ADMIN_EMAILS` is a second admin plane besides `profiles.platform_role`.
- Production `https://prospectai.live` was previously parked on Hostinger (`Disallow: /`). DNS must point at Vercel for app-level controls to apply on that host.

---

## 6. Missing controls (before this change set)

- Email verification as a gate for admin elevation and for completing signup when Supabase requires confirmation.
- Production fail-closed auth when Supabase is missing.
- Auth brute-force limits.
- Browser security headers.
- Cron fail-closed without `CRON_SECRET` in production.
- Profile immutable-column trigger.
- Restrictive membership insert policy.

---

## 7. Data exposure

- Anon read of unofficial demo websites and pages (product requirement).
- MCP health previously exposed last tool error and events.
- Contact and password-reset emails carry user-supplied or recovery URLs; reset URLs must never appear in HTTP responses (they did not).
- Service-role key, Moolre wallet secret, Resend key, and cron secret are server-only (good). Anon key is public by design.

---

## 8. Business logic

- `/api/moolre/callback` acknowledges POSTs without HMAC and without fulfilling payments (**intentional placeholder**). Fulfillment must stay on `/api/billing/moolre/webhook` with signature verification.
- Client-side “paid” redirects must not grant plans; status polling is org-scoped (`payment.organization_id !== user.organizationId` → 404).
- Trial grant is server-side (`ensureWorkspaceTrial`); members cannot upsert credits after `00012`.
- Agent job APIs require a session and org id; tick/worker must not be publicly callable (H1).

---

## Phase 2 implemented

1. Signup no longer auto-confirms email with the service role.
2. `PLATFORM_ADMIN_EMAILS` elevates only verified addresses.
3. Unsigned `pa_dev_session` is local-only (`next dev` without Supabase). Production and Vercel fail closed.
4. Generic login/reset messages; rate limits on login, register, reset, contact, chat, email test, Moolre callback.
5. `Secure` cookies in production; security headers in `proxy` + `next.config`; cron requires `CRON_SECRET` in production.
6. Live RLS: profile immutable-column trigger; membership self-join closed; org updates limited to owner/admin.
7. Privileged RPCs (`consume_org_credit`, `bump_usage_counter`) revoked from `anon`/`authenticated`.
8. Public `/api/mcp/health` no longer returns tool errors; logout is POST + same-origin; passwords capped at 72 characters.

## Remaining (dashboard / ops)

- Enable **Leaked password protection** in Supabase Auth (HaveIBeenPwned). That is a project setting, not application code.
- Set `CRON_SECRET` on Vercel. Production worker/subscription cron will 401 without it.
- Confirm email templates in the Supabase Auth dashboard (signup now depends on them when confirmation is required).
- Point `prospectai.live` DNS at Vercel so these controls apply on the public hostname.
- Keep `/api/moolre/callback` as a log-only placeholder until HMAC verification and fulfillment are implemented there. Paid plans still change only via `/api/billing/moolre/webhook`.
