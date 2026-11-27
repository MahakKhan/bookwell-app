import prisma from "../db.server";
import { unauthenticated } from "../shopify.server";
import { unbookableServices } from "./booking.server";
import { feedbackEmail, nudgeEmail } from "./email-templates";
import { founderMailConfigured, sendFounderMail } from "./founder-mail.server";
import { ownerEmailInput, readOwner } from "./welcome-email.server";

// Two automatic follow-ups to store owners, both sent once per store through
// the founder mailbox (same transport as the welcome email):
//   nudge     NUDGE_AFTER_DAYS after the welcome email, if setup isn't finished
//   feedback  FEEDBACK_AFTER_DAYS after the welcome email, if still installed
// Stores that never got a welcome email (installed before this feature) and
// stores that have uninstalled (no session) are never emailed.

export const NUDGE_AFTER_DAYS = 2;
export const FEEDBACK_AFTER_DAYS = 7;
const DAY = 24 * 60 * 60_000;
const MAX_AGE_DAYS = 30; // don't send stale follow-ups after an outage
const PER_RUN = 20;

type Kind = "nudge" | "feedback";

async function isInstalled(shopDomain: string) {
  return Boolean(await prisma.session.findFirst({ where: { shop: shopDomain }, select: { id: true } }));
}

async function needsSetup(shopId: string) {
  const [services, unbookable] = await Promise.all([
    prisma.service.count({ where: { shopId, archived: false } }),
    unbookableServices(shopId),
  ]);
  return services === 0 || unbookable.length > 0;
}

async function sendOne(kind: Kind, shop: { id: string; shopDomain: string }) {
  const field = kind === "nudge" ? "nudgeEmailSentAt" : "feedbackEmailSentAt";
  const claim = await prisma.shop.updateMany({
    where: { id: shop.id, [field]: null },
    data: { [field]: new Date() },
  });
  if (claim.count !== 1) return false;
  try {
    const { admin } = await unauthenticated.admin(shop.shopDomain);
    const owner = await readOwner(admin);
    const to = owner?.email || owner?.contactEmail;
    if (!to) throw new Error("no owner email on the shop");
    const mail = (kind === "nudge" ? nudgeEmail : feedbackEmail)(ownerEmailInput(owner, shop.shopDomain));
    await sendFounderMail({ to, subject: mail.subject, html: mail.html, text: mail.text, bcc: true });
    console.log(`[${kind}-email] sent for ${shop.shopDomain}`);
    return true;
  } catch (e) {
    console.error(`[${kind}-email] failed for ${shop.shopDomain}:`, e);
    await prisma.shop.updateMany({ where: { id: shop.id }, data: { [field]: null } }).catch(() => {});
    return false;
  }
}

export async function sendFollowUps() {
  if (!founderMailConfigured()) return { nudges: 0, feedback: 0 };
  const now = Date.now();
  const window = (days: number) => ({ lte: new Date(now - days * DAY), gte: new Date(now - MAX_AGE_DAYS * DAY) });
  let nudges = 0;
  let feedback = 0;

  const nudgeCandidates = await prisma.shop.findMany({
    where: { welcomeEmailSentAt: window(NUDGE_AFTER_DAYS), nudgeEmailSentAt: null, onboardingDoneAt: null },
    select: { id: true, shopDomain: true },
    take: PER_RUN,
  });
  for (const shop of nudgeCandidates) {
    if (!(await isInstalled(shop.shopDomain)) || !(await needsSetup(shop.id))) continue;
    if (await sendOne("nudge", shop)) nudges += 1;
  }

  // Skip feedback if a nudge went out in the last 3 days: one ask at a time.
  const feedbackCandidates = await prisma.shop.findMany({
    where: {
      welcomeEmailSentAt: window(FEEDBACK_AFTER_DAYS),
      feedbackEmailSentAt: null,
      OR: [{ nudgeEmailSentAt: null }, { nudgeEmailSentAt: { lte: new Date(now - 3 * DAY) } }],
    },
    select: { id: true, shopDomain: true },
    take: PER_RUN,
  });
  for (const shop of feedbackCandidates) {
    if (!(await isInstalled(shop.shopDomain))) continue;
    if (await sendOne("feedback", shop)) feedback += 1;
  }
  return { nudges, feedback };
}
