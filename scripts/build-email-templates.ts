// Writes copy-paste versions of the founder emails to email-templates/.
//   npx vite-node scripts/build-email-templates.ts
// Open a file in Chrome, Ctrl+A, Ctrl+C, then paste into a Gmail / Outlook
// compose window and replace the {{placeholders}}.
import { mkdirSync, writeFileSync } from "node:fs";
import { feedbackEmail, nudgeEmail, uninstallEmail, welcomeEmail, type EmailInput } from "../app/models/email-templates";

const base = process.env.SHOPIFY_APP_URL || "https://bookwell-app.onrender.com";
const input: EmailInput = {
  firstName: "{{first_name}}",
  shopName: "{{store_name}}",
  appUrl: "{{app_link}}",
  assetBase: base,
  founderName: "{{your_name}}",
  supportEmail: "{{your_email}}",
};

mkdirSync("email-templates", { recursive: true });
const out: [string, ReturnType<typeof welcomeEmail>][] = [
  ["1-welcome", welcomeEmail(input)],
  ["2-setup-nudge", nudgeEmail(input)],
  ["3-feedback", feedbackEmail(input)],
  // Sent automatically on uninstall; this copy is for reference (the links use a placeholder token).
  ["4-uninstall-AUTOMATIC", uninstallEmail({ ...input, token: "TOKEN" })],
];
for (const [name, mail] of out) {
  writeFileSync(`email-templates/${name}.html`, mail.html);
  writeFileSync(`email-templates/${name}.txt`, `Subject: ${mail.subject}\n\n${mail.text}\n`);
  console.log(`wrote email-templates/${name}.html (subject: ${mail.subject})`);
}
