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
    expect(m.html).toContain('src="https://bookwell-app.onrender.com/email/hero.jpg"');
    expect(m.html).toContain('src="https://bookwell-app.onrender.com/email/logo.png"');
    expect(m.html).toMatch(/alt="Bookwell: take bookings/);
  });

  it("has a plain-text twin and an unsubscribe line", () => {
    for (const m of [welcomeEmail(base), nudgeEmail(base), feedbackEmail(base)]) {
      expect(m.subject.length).toBeGreaterThan(10);
      expect(m.text).toContain("Reply \"stop\"");
      expect(m.html).toContain('Reply "stop"');
    }
  });

  it("falls back to 'there' with no first name and keeps {{placeholders}} intact", () => {
    expect(welcomeEmail({ ...base, firstName: null }).html).toContain("Hi there,");
    const ph = welcomeEmail({ ...base, firstName: "{{first_name}}", founderName: "{{your_name}}" });
    expect(ph.html).toContain("Hi {{first_name}},");
    expect(ph.html).toContain("{{your_name}}");
  });
});
