import type { Shop } from "@prisma/client";
import nodemailer from "nodemailer";
import prisma from "../db.server";
import { adminAppUrl, welcomeEmail, type EmailInput } from "./email-templates";

// Sends the developer's own welcome email to a store owner right after the
// app is installed. This is separate from notify.server.ts, which sends
// *merchant* emails to *their customers* with the merchant's own Resend key.
//
// Switched on by env vars (nothing is sent until the first three are set):
//   FOUNDER_SMTP_USER   the Gmail / mailbox address, e.g. bookwellapp.support@gmail.com
//   FOUNDER_SMTP_PASS   a Google "App password" (NOT the Gmail login password)
//   FOUNDER_FROM        e.g.  Mahak from Bookwell <bookwellapp.support@gmail.com>
//   FOUNDER_SMTP_HOST   default smtp.gmail.com   (FOUNDER_SMTP_PORT default 465)
//   FOUNDER_NAME        signature name (default "the Bookwell team")
//   FOUNDER_REPLY_TO    where replies go (default SUPPORT_EMAIL, then the SMTP user)
//   FOUNDER_BCC         optional: get a copy of every welcome email
//   POSTAL_ADDRESS      optional: footer address line

type Admin = { graphql: (q: string, opts?: { variables?: Record<string, unknown> }) => Promise<Response> };

const replyTo = () => process.env.FOUNDER_REPLY_TO || process.env.SUPPORT_EMAIL || process.env.FOUNDER_SMTP_USER || "";

export function founderMailConfigured() {
  return Boolean(process.env.FOUNDER_SMTP_USER && process.env.FOUNDER_SMTP_PASS && process.env.FOUNDER_FROM);
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: process.env.FOUNDER_SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.FOUNDER_SMTP_PORT || 465),
    secure: Number(process.env.FOUNDER_SMTP_PORT || 465) === 465,
    auth: { user: process.env.FOUNDER_SMTP_USER, pass: process.env.FOUNDER_SMTP_PASS },
    connectionTimeout: 15_000,
    socketTimeout: 20_000,
  });
  return transport;
}

async function readOwner(admin: Admin) {
  // shopOwnerName is a nice-to-have; if Shopify rejects it, retry without so
  // the email still goes out.
  for (const fields of ["name email contactEmail shopOwnerName", "name email contactEmail"]) {
    try {
      const res = await admin.graphql(`#graphql
        query BookwellOwner { shop { ${fields} } }`);
      const json = await res.json();
      const s = json?.data?.shop;
      if (s && !json.errors) return s as { name?: string; email?: string; contactEmail?: string; shopOwnerName?: string };
    } catch {
      /* try the next field set */
    }
  }
  return null;
}

/**
 * Send the welcome email once per store. The "claim" is an atomic UPDATE, so
 * two parallel first loads (or two server instances) can never both send. A
 * failed send releases the claim so the next server start retries.
 */
export async function sendWelcomeOnce(admin: Admin, shop: Shop) {
  if (!founderMailConfigured() || shop.welcomeEmailSentAt) return;
  const claim = await prisma.shop.updateMany({
    where: { id: shop.id, welcomeEmailSentAt: null },
    data: { welcomeEmailSentAt: new Date() },
  });
  if (claim.count !== 1) return;

  try {
    const owner = await readOwner(admin);
    const to = owner?.email || owner?.contactEmail;
    if (!to) throw new Error("no owner email on the shop");

    const first = owner?.shopOwnerName?.trim().split(/\s+/)[0];
    const input: EmailInput = {
      firstName: first && /^[\p{L}'’-]{2,30}$/u.test(first) ? first : null,
      shopName: owner?.name || shop.shopDomain,
      appUrl: adminAppUrl(shop.shopDomain),
      assetBase: process.env.SHOPIFY_APP_URL || "https://bookwell-app.onrender.com",
      founderName: process.env.FOUNDER_NAME || "the Bookwell team",
      supportEmail: replyTo(),
      address: process.env.POSTAL_ADDRESS || undefined,
    };
    const mail = welcomeEmail(input);
    await getTransport().sendMail({
      from: process.env.FOUNDER_FROM,
      to,
      ...(process.env.FOUNDER_BCC ? { bcc: process.env.FOUNDER_BCC } : {}),
      replyTo: replyTo(),
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    console.log(`[welcome-email] sent for ${shop.shopDomain}`);
  } catch (e) {
    console.error(`[welcome-email] failed for ${shop.shopDomain}:`, e);
    await prisma.shop.updateMany({ where: { id: shop.id }, data: { welcomeEmailSentAt: null } }).catch(() => {});
  }
}
