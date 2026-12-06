-- Keep existing Grok Bot connector sessions alive. Access tokens used to expire in 8 hours
-- with no refresh grant, which showed as "Session expired".

update public.mcp_oauth_tokens
set expires_at = timezone('utc', now()) + interval '30 days'
where revoked_at is null;
