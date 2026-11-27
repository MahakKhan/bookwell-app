import type { Shop } from "@prisma/client";
import prisma from "../db.server";
import { adminAppUrl, welcomeEmail, type EmailInput } from "./email-templates";
import { founderIdentity, founderMailConfigured, sendFounderMail } from "./founder-mail.server";

// Sends the developer's own welcome email to a store owner right after the
// app is installed. This is separate from notify.server.ts, which sends
// *merchant* emails to *their customers* with the merchant's own key.
// Configuration (FOUNDER_* env vars) lives in founder-mail.server.ts.

type Admin = { graphql: (q: string, opts?: { variables?: Record<string, unknown> }) => Promise<Response> };

export async function readOwner(admin: Admin) {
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

export function ownerEmailInput(
  owner: { name?: string; shopOwnerName?: string } | null,
  shopDomain: string,
): EmailInput {
  const first = owner?.shopOwnerName?.trim().split(/\s+/)[0];
  return {
    firstName: first && /^[\p{L}'’-]{2,30}$/u.test(first) ? first : null,
    shopName: owner?.name || shopDomain,
    appUrl: adminAppUrl(shopDomain),
    ...founderIdentity(),
  };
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

    const input = ownerEmailInput(owner, shop.shopDomain);
    const mail = welcomeEmail(input);
    await sendFounderMail({ to, subject: mail.subject, html: mail.html, text: mail.text, bcc: true });
    console.log(`[welcome-email] sent for ${shop.shopDomain}`);
  } catch (e) {
    console.error(`[welcome-email] failed for ${shop.shopDomain}:`, e);
    await prisma.shop.updateMany({ where: { id: shop.id }, data: { welcomeEmailSentAt: null } }).catch(() => {});
  }
}
