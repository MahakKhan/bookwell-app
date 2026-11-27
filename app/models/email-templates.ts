// Founder-to-merchant emails (welcome, setup nudge, feedback check-in).
//
// Pure functions with no server imports, so the same code renders the live
// welcome email, the unit tests and the copy-paste files in email-templates/.
// Markup follows what survives Gmail / Outlook / Apple Mail: nested tables,
// inline styles only, a 600px column, a "bulletproof" button, alt text on
// every image and a hidden preheader line.

export type EmailInput = {
  /** Recipient's first name; falls back to "there". */
  firstName?: string | null;
  shopName?: string | null;
  /** Where the primary button goes (the app inside the merchant's admin). */
  appUrl: string;
  /** Public base URL that serves /email/hero.jpg and /email/logo.png. */
  assetBase: string;
  founderName: string;
  founderRole?: string;
  supportEmail: string;
  /** Postal address line for the footer (CAN-SPAM). Optional. */
  address?: string;
};

export type RenderedEmail = { subject: string; preheader: string; html: string; text: string };

const BRAND = "#4b4bc8";
const BRAND_DARK = "#3a3aa8";
const INK = "#1b1b3a";
const MUTED = "#6b6b86";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Placeholders like {{first_name}} must survive untouched in the manual copies. */
const isPlaceholder = (s: string) => /^\{\{[a-z_]+\}\}$/.test(s);
const safe = (s: string) => (isPlaceholder(s) ? s : esc(s));

function paragraph(html: string) {
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:${INK};">${html}</p>`;
}

function button(href: string, label: string) {
  // Table + padding on the <a>: renders as a real button in Outlook too.
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr>
<td align="center" bgcolor="${BRAND}" style="border-radius:10px;">
<a href="${esc(href)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;background:${BRAND};">${esc(label)}</a>
</td></tr></table>`;
}

function steps(items: { title: string; body: string }[]) {
  const rows = items
    .map(
      (it, i) => `<tr>
<td width="40" valign="top" style="padding:0 0 14px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" valign="middle" width="28" height="28" style="width:28px;height:28px;border-radius:14px;background:#ececff;font-family:${FONT};font-size:14px;font-weight:700;color:${BRAND};">${i + 1}</td></tr></table></td>
<td valign="top" style="padding:0 0 14px;font-family:${FONT};font-size:15px;line-height:1.5;color:${INK};"><strong>${it.title}</strong><br><span style="color:${MUTED};">${it.body}</span></td>
</tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px;">${rows}</table>`;
}

function callout(html: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;"><tr>
<td style="background:#f4f4ff;border-left:4px solid ${BRAND};border-radius:6px;padding:14px 16px;font-family:${FONT};font-size:15px;line-height:1.55;color:${INK};">${html}</td></tr></table>`;
}

function layout(i: EmailInput, preheader: string, body: string, opts: { hero: boolean; reason?: string; ps?: string }) {
  const base = i.assetBase.replace(/\/$/, "");
  const hero = opts.hero
    ? `<tr><td style="padding:0;"><a href="${esc(i.appUrl)}" target="_blank"><img src="${base}/email/hero.jpg" width="600" alt="Bookwell: take bookings for any service, class or rental from your Shopify store" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></a></td></tr>`
    : "";
  const address = i.address ? `<br>${esc(i.address)}` : "";
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>Bookwell</title>
</head>
<body style="margin:0;padding:0;background:#f1f1f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f1f1f9;font-size:1px;line-height:1px;">${safe(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f1f9;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td style="padding:20px 32px;background:${BRAND};">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="padding-right:12px;"><img src="${base}/email/logo.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:8px;"></td>
<td valign="middle" style="font-family:${FONT};font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Bookwell</td>
</tr></table></td></tr>
${hero}
<tr><td style="padding:32px 32px 8px;">${body}</td></tr>
<tr><td style="padding:0 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font-family:${FONT};font-size:16px;line-height:1.5;color:${INK};">Talk soon,<br><strong>${safe(i.founderName)}</strong><br><span style="font-size:14px;color:${MUTED};">${safe(i.founderRole ?? "Founder, Bookwell")}</span></td>
</tr></table></td></tr>
${opts.ps ? `<tr><td style="padding:0 32px 28px;font-family:${FONT};font-size:15px;line-height:1.6;color:${INK};"><strong>P.S.</strong> ${opts.ps}</td></tr>` : ""}
<tr><td style="padding:20px 32px;background:#f7f7fc;border-top:1px solid #ececf5;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">
${opts.reason ?? `You're getting this because ${safe(i.shopName || "your store")} installed Bookwell from the Shopify App Store. Just reply to this email and a real person reads it. Prefer no more messages? Reply "stop" and I'll take you off the list.`}<br>
Questions: <a href="mailto:${esc(i.supportEmail)}" style="color:${BRAND_DARK};">${esc(i.supportEmail)}</a>${address}
</td></tr>
</table></td></tr></table>
</body></html>`;
}

function textFooter(i: EmailInput) {
  return `\n\n--\n${i.founderName}${i.founderRole ? `, ${i.founderRole}` : ""}\n${i.supportEmail}\nReply "stop" to get no more messages.`;
}

function hello(i: EmailInput) {
  return safe(i.firstName?.trim() || "there");
}

// ---------------------------------------------------------------------------

/** Small info strip shown in the middle of the welcome email. */
function infoImage(i: EmailInput) {
  const base = i.assetBase.replace(/\/$/, "");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 22px;"><tr><td style="padding:0;"><img src="${base}/email/info.png" width="536" alt="Bookwell: ready in 10 minutes, no code needed, free setup help from me, works on any Shopify plan." style="display:block;width:100%;max-width:536px;height:auto;border:0;"></td></tr></table>`;
}

const WELCOME_PS = "If something does not work properly, no worries, we'll help you fix it. No need to delete the app right away 🙂";

export function welcomeEmail(i: EmailInput): RenderedEmail {
  const subject = "Welcome to Bookwell 🎉 Let's get your first booking";
  const preheader = "4 quick steps, about 10 minutes. I can also set it up for you.";
  const body =
    paragraph(`Hi ${i.firstName?.trim() ? hello(i) : "there"} 👋`) +
    paragraph(`I'm ${safe(i.founderName)}, the founder of Bookwell.`) +
    paragraph(
      `Congrats on installing Bookwell on <strong>${safe(i.shopName || "your store")}</strong> 🎉 Your customers can now book services, classes and rentals right from your store.`,
    ) +
    infoImage(i) +
    paragraph("Here's how to get your first booking in about 10 minutes 🚀") +
    steps([
      { title: "Add a service", body: "Pick a product and tell Bookwell what you offer." },
      { title: "Set your hours", body: "Choose the days and times you're open." },
      { title: "Show it on your store", body: "Switch on the Bookwell block in your theme. No code." },
      { title: "Try a test booking", body: "Book it yourself to see what your customers see." },
    ]) +
    button(i.appUrl, "Open the setup guide") +
    callout(
      `<strong>Want me to do it for you? It's free 🙌</strong><br>Can't get it working? Just reply "yes" or tell me what you sell, and I'll set it up for you in about 4 to 5 minutes. We're available 24/7 and happy to help.`,
    ) +
    paragraph("Stuck, or missing something? Reply to this email. I read every message and fix things fast 💬");
  const text =
    `Hi ${i.firstName?.trim() || "there"} 👋

` +
    `I'm ${i.founderName}, the founder of Bookwell.

` +
    `Congrats on installing Bookwell on ${i.shopName || "your store"} 🎉 Your customers can now book services, classes and rentals right from your store.

` +
    `Get your first booking in about 10 minutes 🚀
` +
    `1. Add a service
2. Set your hours
3. Show it on your store (switch on the Bookwell block in your theme)
4. Try a test booking

` +
    `Open the setup guide: ${i.appUrl}

` +
    `Want me to do it for you? It's free.
` +
    `Can't get it working? Just reply "yes" or tell me what you sell, and I'll set it up for you in about 4 to 5 minutes. We're available 24/7 and happy to help.

` +
    `Stuck or missing something? Reply to this email. I read every message.` +
    textFooter(i) +
    `

P.S. ${WELCOME_PS}`;
  return { subject, preheader, html: layout(i, preheader, body, { hero: false, ps: WELCOME_PS }), text };
}

export function nudgeEmail(i: EmailInput): RenderedEmail {
  const subject = "Stuck on Bookwell setup? I'll do it for you";
  const preheader = "Free 10-minute setup, or tell me what's confusing.";
  const body =
    paragraph(`Hi ${hello(i)},`) +
    paragraph(
      `I noticed Bookwell isn't fully set up on <strong>${safe(i.shopName || "your store")}</strong> yet. That's usually because setup takes longer than it should, and that's on me, not you.`,
    ) +
    callout(
      `<strong>Let me do it for you.</strong><br>Reply with "yes" and I'll add your services, availability and the booking calendar, free, usually within a day.`,
    ) +
    paragraph("Or, if you'd rather finish it yourself, the setup guide shows exactly what's left:") +
    button(i.appUrl, "Continue setup") +
    paragraph("And if Bookwell isn't right for your store, a one-line reply telling me why helps me improve it.");
  const text =
    `Hi ${i.firstName?.trim() || "there"},\n\nBookwell isn't fully set up on ${i.shopName || "your store"} yet.\n\n` +
    `Reply "yes" and I'll set it up for you, free, usually within a day. Or continue here: ${i.appUrl}\n\n` +
    `If it isn't right for your store, a one-line reply telling me why helps a lot.` +
    textFooter(i);
  return { subject, preheader, html: layout(i, preheader, body, { hero: false }), text };
}

export function feedbackEmail(i: EmailInput): RenderedEmail {
  const subject = "Quick question about Bookwell";
  const preheader = "Three questions, one-line answers are fine.";
  const body =
    paragraph(`Hi ${hello(i)},`) +
    paragraph(
      `You've had Bookwell on <strong>${safe(i.shopName || "your store")}</strong> for a little while now, so I'd love your honest view. Three quick questions, and one line each is plenty:`,
    ) +
    steps([
      { title: "What made you try Bookwell?", body: "What problem were you hoping to solve?" },
      { title: "What was confusing or missing?", body: "Anything that slowed you down or didn't work." },
      { title: "What one thing would make it more useful?", body: "I build the most-requested items first." },
    ]) +
    paragraph("Just hit reply. I'm happy to jump on a 15-minute call instead if that's easier.") +
    button(`mailto:${i.supportEmail}?subject=Bookwell%20feedback`, "Reply with feedback");
  const text =
    `Hi ${i.firstName?.trim() || "there"},\n\nYou've had Bookwell on ${i.shopName || "your store"} for a little while. Three quick questions:\n\n` +
    `1. What made you try Bookwell?\n2. What was confusing or missing?\n3. What one thing would make it more useful?\n\n` +
    `Just reply. One line each is plenty.` +
    textFooter(i);
  return { subject, preheader, html: layout(i, preheader, body, { hero: false }), text };
}

/** "mystore" from "mystore.myshopify.com" -> deep link into the app inside the Shopify admin. */
export function adminAppUrl(shopDomain: string, path = "app/onboarding") {
  const handle = shopDomain.replace(/\.myshopify\.com$/i, "");
  return `https://admin.shopify.com/store/${encodeURIComponent(handle)}/apps/bookwell/${path}`;
}

// ---------------------------------------------------------------------------
// Uninstall feedback

export const EXIT_REASONS = [
  { key: "too_hard", label: "Setup was too difficult" },
  { key: "missing_feature", label: "It's missing a feature I need" },
  { key: "bug", label: "Something didn't work properly" },
  { key: "price", label: "The price" },
  { key: "not_needed", label: "I don't need it any more, or I was just testing" },
  { key: "other", label: "Something else" },
] as const;
export type ExitReasonKey = (typeof EXIT_REASONS)[number]["key"];
export const isExitReason = (v: unknown): v is ExitReasonKey => EXIT_REASONS.some((r) => r.key === v);

/** Link to the feedback page; ?r= pre-selects a reason but never saves anything by itself. */
export function feedbackUrl(assetBase: string, token: string, reason?: ExitReasonKey) {
  return `${assetBase.replace(/\/$/, "")}/feedback/${encodeURIComponent(token)}${reason ? `?r=${reason}` : ""}`;
}

function reasonButton(href: string, label: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;"><tr>
<td style="border:1.5px solid #d9d9f3;border-radius:10px;background:#ffffff;"><a href="${esc(href)}" target="_blank" style="display:block;padding:13px 16px;font-family:${FONT};font-size:15px;font-weight:600;color:${BRAND_DARK};text-decoration:none;">${esc(label)} <span style="float:right;color:${BRAND};">&rarr;</span></a></td></tr></table>`;
}

/** Sent right after an uninstall. `appUrl` is unused; links go to the feedback page for `token`. */
export function uninstallEmail(i: EmailInput & { token: string }): RenderedEmail {
  const subject = "Sorry to see you go. What went wrong with Bookwell?";
  const preheader = "One click tells me why. I read every answer and fix what I can.";
  const buttons = EXIT_REASONS.map((r) => reasonButton(feedbackUrl(i.assetBase, i.token, r.key), r.label)).join("");
  const body =
    paragraph(`Hi ${hello(i)},`) +
    paragraph(
      `I saw that Bookwell was removed from <strong>${safe(i.shopName || "your store")}</strong>. I'm ${safe(i.founderName)}, the developer. I won't try to talk you out of it, but I'd really like to know what went wrong so I can fix it.`,
    ) +
    paragraph("<strong>What was the main reason?</strong> One click, then you can add a comment if you like:") +
    `<div style="margin:0 0 18px;">${buttons}</div>` +
    callout(
      `<strong>Prefer to reply?</strong><br>Just hit reply to this email. One line is plenty, and I read every reply myself.`,
    ) +
    paragraph("Thank you for giving Bookwell a try. Whatever you tell me goes straight into what I build next.");
  const text =
    `Hi ${i.firstName?.trim() || "there"},\n\nI saw that Bookwell was removed from ${i.shopName || "your store"}. I'm ${i.founderName}, the developer. I'd really like to know what went wrong so I can fix it.\n\n` +
    `Tell me why (one click, then an optional comment):\n` +
    EXIT_REASONS.map((r) => `- ${r.label}: ${feedbackUrl(i.assetBase, i.token, r.key)}`).join("\n") +
    `\n\nOr just reply to this email. One line is plenty.` +
    `\n\n--\n${i.founderName}${i.founderRole ? `, ${i.founderRole}` : ""}\n${i.supportEmail}`;
  return {
    subject,
    preheader,
    html: layout(i, preheader, body, {
      hero: false,
      reason: `You're getting this one-time email because Bookwell was uninstalled from ${safe(i.shopName || "your store")}. It won't be followed by marketing. Just reply to this email and a real person reads it.`,
    }),
    text,
  };
}
