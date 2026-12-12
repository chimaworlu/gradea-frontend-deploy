import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/terms/page";
import sitemap from "../app/sitemap";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import { TermsPage } from "../components/marketing/terms/TermsPage";
import { MARKETING_LAUNCH_OFFER_SHOWN } from "../lib/config";
import { getContent, supportEmail } from "../lib/content";
import { SHARE_IMAGE } from "../lib/marketing/metadata";

// G6 Terms (Build Plan Phase 9, G6 notes): the exact copy with the changes decided 12 Dec, the
// date in one place, the launch offer line behind the Pricing page's setting, no Flutterwave or
// USSD, and the payment, renewal, refund and fair-use words the same as on Pricing.

const clean = (html: string) =>
  html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const page = clean(renderToStaticMarkup(createElement(TermsPage)));
const withOffer = clean(renderToStaticMarkup(createElement(TermsPage, { offerLive: true })));
const raw = readFileSync("content/marketing/terms.json", "utf8");
const pricing = getContent("marketing/pricing");

const OFFER =
  "Launch offer: 50% off your first payment, for the first 20 customers, on Monthly and 3-Month, while it lasts.";

/** Every paragraph as the notes give it (G6 notes, "Exact copy"), with the address filled in. */
const COPY: Record<string, string[]> = {
  "Using Gradea": [
    "Gradea is a CV optimization system. It scores your CV, shows what to fix and helps you fix it. You can upload as a guest, and you create an account to see your results.",
    "You sign in with email or Google. Keep your login safe. You are responsible for what happens on your account.",
  ],
  "Your content": [
    "Your CV and job descriptions stay yours. You let us process them to give you the service.",
    "Upload only content you have the right to use.",
    "We don't keep your original file.",
  ],
  "AutoFix and Magic Write": [
    "They only rewrite what is in your CV, or facts you give us. Check every change before you send your CV.",
    "Scores are guidance. We can't promise a job or an interview.",
  ],
  "Free and PRO": [
    "Free: 5 General scans and 1 Smart Target scan a month, your scores and summaries, one open category, and one AutoFix to try.",
    "PRO: unlimited scans, every line explained, AutoFix, Magic Write and 12 months of history.",
    "PRO is unlimited, with a fair-use limit that only stops abuse. The current limit is shown on the Pricing page.",
  ],
  "Plans and payments": [
    "Day Pass lasts 24 hours, Weekly 7 days, Monthly 30 days and 3-Month 90 days.",
    "In naira you can pay by card or bank transfer. Each plan is one payment and does not renew.",
    "In dollars you pay by card. Monthly and 3-Month renew automatically. Day Pass and Weekly never renew.",
    "Payments are handled by Bachs. Your card details never reach us.",
  ],
  "Renewing and cancelling": [
    "You can cancel a renewing plan at any time. This stops future charges, and you keep PRO until the period you paid for ends.",
    "Purchases are non-refundable.",
  ],
  "When PRO ends": [
    "You get 24 hours to view your saved results and download your working copy. You can't run new fixes in that time.",
  ],
  "Deleting your account": [
    "You can delete your account from your Profile. It erases your saved CV content, scan results and history. It can't be undone, and any active plan ends straight away.",
  ],
  "Changes and contact": [
    "We may update these terms, and we will change the date at the top when we do.",
    `Questions? Email ${supportEmail()}.`,
  ],
};

/** Each section's heading and paragraphs, as drawn. */
function sectionsOf(html: string): string[][] {
  return [...html.matchAll(/<section id="[^"]*"[^>]*>(.*?)<\/section>/g)].map((match) =>
    [...(match[1] ?? "").matchAll(/<(h2|p)[^>]*>(.*?)<\/\1>/g)].map((part) =>
      (part[2] ?? "").replace(/<[^>]+>/g, ""),
    ),
  );
}

describe("G6 Terms page", () => {
  it("has the notes' title, description, address and share image, one H1, and is in the sitemap", () => {
    expect(metadata.title).toBe("Terms | Gradea");
    expect(metadata.description).toBe(
      "The rules for using Gradea, in plain words: your content, Free and PRO, plans and payments, renewing, cancelling and deleting your account.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/terms" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(page.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/terms");
  });

  it("has the header and the date, kept in one place", () => {
    expect(page).toContain(">Terms</h1>");
    expect(page).toContain(">The rules for using Gradea, in plain words.</p>");
    expect(page).toContain(">Last updated 12 December 2026</p>");
    expect(raw.split("12 December 2026")).toHaveLength(2);
  });

  it("is the notes' exact copy, all nine sections in order, and nothing more", () => {
    expect(sectionsOf(page)).toEqual(
      Object.entries(COPY).map(([title, lines]) => [title, ...lines]),
    );
  });

  it("gives each section an anchor, and the contents list links to each, the first one active", () => {
    const ids = [...page.matchAll(/<section id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual([
      "using-gradea",
      "your-content",
      "autofix-and-magic-write",
      "free-and-pro",
      "plans-and-payments",
      "renewing-and-cancelling",
      "when-pro-ends",
      "deleting-your-account",
      "changes-and-contact",
    ]);
    const links = [...page.matchAll(/<a href="#([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    expect(links.map((link) => link[1])).toEqual(ids);
    expect(links.map((link) => link[2])).toEqual(Object.keys(COPY));
    expect(page.match(/aria-current="location"/g)).toHaveLength(1);
    expect(page).toMatch(/<a href="#using-gradea"[^>]*aria-current="location"/);
  });

  it("the support address is a mailto link from the shared contact file", () => {
    expect(page).toContain(`href="mailto:${supportEmail()}">${supportEmail()}</a>`);
  });

  it("the footer's Terms link leads here", () => {
    expect(renderToStaticMarkup(createElement(MarketingFooter))).toMatch(
      /<a[^>]*href="\/terms"[^>]*>Terms<\/a>/,
    );
  });
});

describe("G6 launch offer line", () => {
  it("is off, behind the Pricing page offer's setting, and leaves nothing behind", () => {
    expect(MARKETING_LAUNCH_OFFER_SHOWN).toBe(false);
    expect(page).not.toContain("Launch offer");
    expect(page).not.toContain("50%");
    expect(sectionsOf(page)[4]).toHaveLength(5);
  });

  it("turned on: the one line at the end of Plans and payments, and nothing else changes", () => {
    const sections = sectionsOf(withOffer);
    expect(sections[4]?.at(-1)).toBe(OFFER);
    sections[4]?.pop();
    expect(sections).toEqual(sectionsOf(page));
  });
});

describe("G6 words that must match the Pricing page", () => {
  it("never says Flutterwave or USSD, with or without the offer", () => {
    for (const html of [page, withOffer, raw]) {
      expect(html).not.toMatch(/flutterwave|ussd/i);
    }
  });

  it("pays and renews the way Pricing says", () => {
    const [naira, dollars] = pricing.paying.columns;
    expect(naira?.lines.slice(0, 2)).toEqual([
      "Pay by card or bank transfer.",
      "One payment per plan, with no auto-renew.",
    ]);
    expect(dollars?.lines).toEqual([
      "Pay by card.",
      "Monthly and 3-Month renew automatically.",
      "Day Pass and Weekly are one payment and do not renew.",
    ]);
    expect(page).toContain(
      "In naira you can pay by card or bank transfer. Each plan is one payment and does not renew.",
    );
    expect(page).toContain(
      "In dollars you pay by card. Monthly and 3-Month renew automatically. Day Pass and Weekly never renew.",
    );
  });

  it("is non-refundable, and cancelling keeps PRO to the end of the paid period, as on Pricing", () => {
    const refund = pricing.questions.items.find((item) => item.question === "Can I get a refund?");
    expect(refund?.answer).toContain("Purchases are non-refundable");
    expect(refund?.answer).toContain("you keep PRO until the period you paid for ends");
    expect(page).toContain(">Purchases are non-refundable.</p>");
    expect(page).toContain("you keep PRO until the period you paid for ends.");
  });

  it("points to Pricing for the fair-use numbers, which only Pricing shows", () => {
    expect(pricing.compare.footnote).toContain("fair-use limit");
    expect(page).toContain("The current limit is shown on the Pricing page.");
    expect(page).not.toMatch(/\d+ scans and \d+ AutoFix/);
  });
});
