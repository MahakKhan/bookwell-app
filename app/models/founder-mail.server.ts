import nodemailer from "nodemailer";

// Sending from the developer's own mailbox (Gmail SMTP by default). Shared by
// the welcome email and the uninstall feedback flow. Nothing is sent until
// FOUNDER_SMTP_USER, FOUNDER_SMTP_PASS and FOUNDER_FROM are all set.
//   FOUNDER_SMTP_USER   e.g. bookwellapp.support@gmail.com
//   FOUNDER_SMTP_PASS   a Google "App password" (NOT the Gmail login password)
//   FOUNDER_FROM        e.g.  Mahak from Bookwell <bookwellapp.support@gmail.com>
//   FOUNDER_SMTP_HOST   default smtp.gmail.com   (FOUNDER_SMTP_PORT default 465)
//   FOUNDER_NAME        signature name (default "the Bookwell team")
//   FOUNDER_REPLY_TO    where replies go (default: the address in FOUNDER_FROM)
//   FOUNDER_BCC         optional: a copy of every email, so you see them all
//   POSTAL_ADDRESS      optional: footer address line
//
// Hosts that block outgoing SMTP (e.g. Render's Free plan) can send through
// Brevo's HTTPS API instead: set BREVO_API_KEY (and FOUNDER_FROM, whose address
// must be a verified sender in Brevo). When BREVO_API_KEY is set it is used and
// the SMTP variables are not needed.

// Replies and the "Questions:" footer use the sending mailbox (the address in
// FOUNDER_FROM) unless FOUNDER_REPLY_TO says otherwise.
export const replyTo = () =>
  process.env.FOUNDER_REPLY_TO ||
  (process.env.FOUNDER_FROM ? parseAddress(process.env.FOUNDER_FROM).email : "") ||
  process.env.FOUNDER_SMTP_USER ||
  process.env.SUPPORT_EMAIL ||
  "";

export function founderMailConfigured() {
  if (process.env.BREVO_API_KEY) return Boolean(process.env.FOUNDER_FROM);
  return Boolean(process.env.FOUNDER_SMTP_USER && process.env.FOUNDER_SMTP_PASS && process.env.FOUNDER_FROM);
}

/** "Name <a@b.com>" or "a@b.com" -> { name?, email } */
export function parseAddress(raw: string): { name?: string; email: string } {
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { ...(m[1].trim() ? { name: m[1].trim() } : {}), email: m[2].trim() };
  return { email: raw.trim() };
}

async function sendViaBrevo(m: { to: string; subject: string; html?: string; text: string; replyTo: string; bcc?: string }) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: parseAddress(process.env.FOUNDER_FROM!),
      to: [{ email: m.to }],
      ...(m.bcc ? { bcc: [{ email: m.bcc }] } : {}),
      ...(m.replyTo ? { replyTo: { email: m.replyTo } } : {}),
      subject: m.subject,
      ...(m.html ? { htmlContent: m.html } : {}),
      textContent: m.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  const port = Number(process.env.FOUNDER_SMTP_PORT || 465);
  transport ??= nodemailer.createTransport({
    host: process.env.FOUNDER_SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.FOUNDER_SMTP_USER, pass: process.env.FOUNDER_SMTP_PASS },
    connectionTimeout: 15_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export function appBaseUrl() {
  return (process.env.SHOPIFY_APP_URL || "https://bookwell-app.onrender.com").replace(/\/$/, "");
}

export function founderIdentity() {
  return {
    founderName: process.env.FOUNDER_NAME || "the Bookwell team",
    supportEmail: replyTo(),
    address: process.env.POSTAL_ADDRESS || undefined,
    assetBase: appBaseUrl(),
  };
}

export async function sendFounderMail(m: { to: string; subject: string; html?: string; text: string; replyTo?: string; bcc?: boolean }) {
  if (process.env.BREVO_API_KEY) {
    return sendViaBrevo({
      to: m.to,
      subject: m.subject,
      html: m.html,
      text: m.text,
      replyTo: m.replyTo || replyTo(),
      bcc: m.bcc ? process.env.FOUNDER_BCC || undefined : undefined,
    });
  }
  await getTransport().sendMail({
    from: process.env.FOUNDER_FROM,
    to: m.to,
    ...(m.bcc && process.env.FOUNDER_BCC ? { bcc: process.env.FOUNDER_BCC } : {}),
    replyTo: m.replyTo || replyTo(),
    subject: m.subject,
    ...(m.html ? { html: m.html } : {}),
    text: m.text,
  });
}
