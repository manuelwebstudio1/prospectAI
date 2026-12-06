const BRAND = {
  orange: "#e85a2a",
  cream: "#f6f1eb",
  card: "#ffffff",
  ink: "#1c1917",
  muted: "#6f6a64",
  line: "#eadfd6",
};

export function emailLayout(input: {
  preview: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}): string {
  const cta = input.ctaLabel && input.ctaHref
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
        <tr>
          <td style="border-radius:999px;background:${BRAND.orange};">
            <a href="${escapeHtml(input.ctaHref)}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;text-decoration:none;">${escapeHtml(input.ctaLabel)}</a>
          </td>
        </tr>
      </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ProspectAI</title>
  </head>
  <body style="margin:0;padding:0;background:${BRAND.cream};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.cream};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:${BRAND.card};border:1px solid ${BRAND.line};border-radius:24px;overflow:hidden;">
            <tr>
              <td style="background:${BRAND.orange};padding:22px 28px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#ffffff;">
                ProspectAI
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-family:Arial,Helvetica,sans-serif;color:${BRAND.ink};">
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;">${escapeHtml(input.heading)}</h1>
                <div style="font-size:15px;line-height:1.7;color:${BRAND.muted};">${input.bodyHtml}</div>
                ${cta}
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${BRAND.muted};">
                Client acquisition for web professionals. Ghana first.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function paragraph(text: string) {
  return `<p style="margin:0 0 14px;">${escapeHtml(text)}</p>`;
}
