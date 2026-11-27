import nodemailer from "nodemailer";

// Sending from the developer's own mailbox (Gmail SMTP by default). Shared by
// the welcome email and the uninstall feedback flow. Nothing is sent until
// FOUNDER_SMTP_USER, FOUNDER_SMTP_PASS and FOUNDER_FROM are all set.
//   FOUNDER_SMTP_USER   e.g. bookwellapp.support@gmail.com
//   FOUNDER_SMTP_PASS   a Google "App password" (NOT the Gmail login password)
//   FOUNDER_FROM        e.g.  Mahak from Bookwell <bookwellapp.support@gmail.com>
//   FOUNDER_SMTP_HOST   default smtp.gmail.com   (FOUNDER_SMTP_PORT default 465)
//   FOUNDER_NAME        signature name (default "the Bookwell team")
//   FOUNDER_REPLY_TO    where replies go (default SUPPORT_EMAIL, then the SMTP user)
//   FOUNDER_BCC         optional: a copy of every email, so you see them all
//   POSTAL_ADDRESS      optional: footer address line

export const replyTo = () => process.env.FOUNDER_REPLY_TO || process.env.SUPPORT_EMAIL || process.env.FOUNDER_SMTP_USER || "";

export function founderMailConfigured() {
  return Boolean(process.env.FOUNDER_SMTP_USER && process.env.FOUNDER_SMTP_PASS && process.env.FOUNDER_FROM);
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
