import { describe, expect, it } from "vitest";
import { adminAppUrl, feedbackEmail, nudgeEmail, welcomeEmail, type EmailInput } from "../app/models/email-templates";

const base: EmailInput = {
  firstName: "Sam",
  shopName: "Sam's <Studio>",
  appUrl: adminAppUrl("sams-studio.myshopify.com"),
  assetBase: "https://bookwell-app.onrender.com/",
  founderName: "Mahak",
  supportEmail: "hello@example.com",
};

describe("founder emails", () => {
  it("deep-links into the app inside the Shopify admin", () => {
    expect(base.appUrl).toBe("https://admin.shopify.com/store/sams-studio/apps/bookwell/app/onboarding");
  });

  it("escapes store names and uses absolute image URLs", () => {
    const m = welcomeEmail(base);
    expect(m.html).toContain("Sam's &lt;Studio&gt;");
    expect(m.html).not.toContain("<Studio>");
    expect(m.html).toContain('src="https://bookwell-app.onrender.com/email/info.png"');
    expect(m.html).toContain('src="https://bookwell-app.onrender.com/email/logo.png"');
    expect(m.html).toMatch(/alt="Bookwell: ready in 10 minutes/);
  });

  it("has a plain-text twin and an unsubscribe line", () => {
    for (const m of [welcomeEmail(base), nudgeEmail(base), feedbackEmail(base)]) {
      expect(m.subject.length).toBeGreaterThan(10);
      expect(m.text).toContain("Reply \"stop\"");
      expect(m.html).toContain('Reply "stop"');
    }
  });

  it("falls back to 'there' with no first name and keeps {{placeholders}} intact", () => {
    expect(welcomeEmail({ ...base, firstName: null }).html).toContain("Hi there 👋");
    const ph = welcomeEmail({ ...base, firstName: "{{first_name}}", founderName: "{{your_name}}" });
    expect(ph.html).toContain("Hi {{first_name}} 👋");
    expect(ph.html).toContain("{{your_name}}");
  });
});

import { EXIT_REASONS, feedbackUrl, isExitReason, uninstallEmail } from "../app/models/email-templates";
import { parseFeedbackForm } from "../app/models/exit-feedback.server";

describe("uninstall feedback", () => {
  const m = uninstallEmail({ ...base, token: "tok_123-abc" });

  it("has one-click link per reason, pointing at the feedback page with the token", () => {
    for (const r of EXIT_REASONS) {
      expect(m.html).toContain(`https://bookwell-app.onrender.com/feedback/tok_123-abc?r=${r.key}`);
      expect(m.text).toContain(`${r.label}: https://bookwell-app.onrender.com/feedback/tok_123-abc?r=${r.key}`);
    }
    expect(feedbackUrl("https://x.test/", "t")).toBe("https://x.test/feedback/t");
  });

  it("asks why, invites a reply, and does not promise marketing or use the install footer", () => {
    expect(m.subject).toMatch(/what went wrong/i);
    expect(m.html).toContain("Prefer to reply?");
    expect(m.html).toContain("one-time email");
    expect(m.html).not.toContain("installed Bookwell from the Shopify App Store");
  });

  it("validates the submitted form: known reason only, comment trimmed and capped", () => {
    expect(isExitReason("bug")).toBe(true);
    expect(isExitReason("<script>")).toBe(false);
    const f = new FormData();
    f.set("reason", "bug");
    f.set("comment", "  " + "x".repeat(3000) + "  ");
    const ok = parseFeedbackForm(f)!;
    expect(ok.reason).toBe("bug");
    expect(ok.comment!.length).toBe(2000);
    const bad = new FormData();
    bad.set("reason", "nope");
    expect(parseFeedbackForm(bad)).toBeNull();
    const empty = new FormData();
    empty.set("reason", "other");
    empty.set("comment", "   ");
    expect(parseFeedbackForm(empty)!.comment).toBeNull();
  });
});

import { parseAddress } from "../app/models/founder-mail.server";
describe("parseAddress", () => {
  it("splits name and address", () => {
    expect(parseAddress('Mahak from Bookwell <a@b.com>')).toEqual({ name: "Mahak from Bookwell", email: "a@b.com" });
    expect(parseAddress("a@b.com")).toEqual({ email: "a@b.com" });
  });
});
