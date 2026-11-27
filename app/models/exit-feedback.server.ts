import { randomBytes } from "node:crypto";
import prisma from "../db.server";
import { feedbackUrl, isExitReason, uninstallEmail, EXIT_REASONS, type ExitReasonKey } from "./email-templates";
import { founderIdentity, founderMailConfigured, sendFounderMail } from "./founder-mail.server";

// When a store uninstalls, email its owner once, asking why. The
// app/uninstalled webhook payload is the Shopify Shop object, so the owner's
// email and name are in it even though the access token is already revoked.

type UninstallPayload = { name?: string; email?: string; customer_email?: string; shop_owner?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEDUPE_MS = 30 * 60_000; // Shopify retries webhooks; never email twice for one uninstall

export async function sendExitEmail(shopDomain: string, payload: UninstallPayload) {
  if (!founderMailConfigured()) return;
  const to = (payload.email || payload.customer_email || "").trim();
  if (!EMAIL_RE.test(to)) return;

  const recent = await prisma.uninstallFeedback.findFirst({
    where: { shopDomain, createdAt: { gt: new Date(Date.now() - DEDUPE_MS) } },
    select: { id: true },
  });
  if (recent) return;

  const first = payload.shop_owner?.trim().split(/\s+/)[0];
  const firstName = first && /^[\p{L}'’-]{2,30}$/u.test(first) ? first : null;
  const row = await prisma.uninstallFeedback.create({
    data: { token: randomBytes(18).toString("base64url"), shopDomain, email: to, firstName },
  });
  try {
    const mail = uninstallEmail({
      firstName,
      shopName: payload.name || shopDomain,
      appUrl: "",
      token: row.token,
      ...founderIdentity(),
    });
    await sendFounderMail({ to, subject: mail.subject, html: mail.html, text: mail.text, bcc: true });
    await prisma.uninstallFeedback.update({ where: { id: row.id }, data: { emailSentAt: new Date() } });
    console.log(`[exit-email] sent for ${shopDomain}`);
  } catch (e) {
    console.error(`[exit-email] failed for ${shopDomain}:`, e);
  }
}

export async function loadFeedback(token: string) {
  if (!/^[\w-]{10,64}$/.test(token)) return null;
  return prisma.uninstallFeedback.findUnique({ where: { token } });
}

export function parseFeedbackForm(form: FormData): { reason: ExitReasonKey; comment: string | null } | null {
  const reason = form.get("reason");
  if (!isExitReason(reason)) return null;
  const comment = String(form.get("comment") ?? "").trim().slice(0, 2000);
  return { reason, comment: comment || null };
}

/** Save the answer and tell the founder, with Reply-To set to the merchant so one click replies. */
export async function saveFeedback(token: string, reason: ExitReasonKey, comment: string | null) {
  const row = await prisma.uninstallFeedback.update({
    where: { token },
    data: { reason, comment, submittedAt: new Date() },
  });
  if (founderMailConfigured() && process.env.FOUNDER_BCC) {
    const label = EXIT_REASONS.find((r) => r.key === reason)?.label ?? reason;
    void sendFounderMail({
      to: process.env.FOUNDER_BCC,
      replyTo: row.email || undefined,
      subject: `Uninstall feedback: ${label} (${row.shopDomain})`,
      text: `Store: ${row.shopDomain}\nOwner: ${row.firstName ?? "?"} <${row.email ?? "unknown"}>\nReason: ${label}\n\nComment:\n${comment ?? "(none)"}\n\nReply to this email to answer them directly.\n${feedbackUrl(founderIdentity().assetBase, token)}`,
    }).catch((e) => console.error("[exit-email] founder notification failed:", e));
  }
  return row;
}
