import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/pricing/page";
import sitemap from "../app/sitemap";
import { PricingHero } from "../components/marketing/pricing/PricingHero";
import { PricingPage } from "../components/marketing/pricing/PricingPage";
import { MARKETING_LAUNCH_OFFER_SHOWN, PRO_FAIR_USE } from "../lib/config";
import { getContent } from "../lib/content";
import { navCurrent } from "../lib/marketing/links";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import {
  PLANS,
  formatPrice,
  launchPrice,
  planPerDay,
  planPrice,
  planTerm,
  type Currency,
} from "../lib/marketing/pricing";

// G4 Pricing page (Build Plan Phase 9, G4 notes): the money wording in both currencies, the launch
// offer kept out of the page until it is real, the fair-use footnote, the exact answers, the
// temporary links and the page's search data.

const text = getContent("marketing/pricing");
const { offer: pill, button: getPro } = getContent("marketing/home").pricing.pro;
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const page = html(createElement(PricingPage));
const withOffer = html(createElement(PricingPage, { offerLive: true }));
const strip = (markup: string) => markup.replace(/<[^>]*>/g, "");

describe("G4 plan cards", () => {
  const cards = (currency: Currency) =>
    PLANS.map((plan) => [
      formatPrice(currency, planPrice(currency, plan)),
      planTerm(currency, plan),
      planPerDay(currency, plan),
    ]);

  it("naira: one payment each, nothing renews, per-day amounts rounded to the naira", () => {
    expect(cards("NGN")).toEqual([
      ["₦900", "Lasts 24 hours", "One payment"],
      ["₦1,500", "Lasts 7 days", "about ₦214 a day"],
      ["₦4,000", "Lasts 30 days", "about ₦133 a day"],
      ["₦9,000", "Lasts 90 days", "about ₦100 a day"],
    ]);
  });

  it("dollars: Monthly and 3-Month renew, Day Pass and Weekly do not, as in the USD frame", () => {
    expect(cards("USD")).toEqual([
      ["$2.99", "Lasts 24 hours", "One payment"],
      ["$4.99", "Lasts 7 days", "about $0.71 a day"],
      ["$9.99", "Renews every 30 days", "about $0.33 a day"],
      ["$24.99", "Renews every 90 days", "about $0.28 a day"],
    ]);
  });

  it("starts in naira for everyone; dollars show only the dollar text, in the same spots", () => {
    const shown = (markup: string) =>
      [...markup.matchAll(/data-currency="(\w+)" data-shown="(\w+)"/g)].map((match) => match[0]);
    expect(page).toMatch(/aria-pressed="true"[^>]*>NGN</);
    const naira = shown(page);
    expect(naira.filter((spot) => spot === 'data-currency="NGN" data-shown="true"')).toHaveLength(
      13,
    );
    expect(naira).not.toContain('data-currency="USD" data-shown="true"');
    const dollars = shown(
      html(createElement(PricingHero, { initialCurrency: "USD", offerLive: false })),
    );
    expect(dollars).not.toContain('data-currency="NGN" data-shown="true"');
    expect(dollars).toHaveLength(naira.length);
  });

  it("the currency not picked is hidden from screen readers too, and only fades", () => {
    const css = readFileSync("components/marketing/pricing/PricingHero.module.css", "utf8").replace(
      /\r\n/g,
      "\n",
    );
    const hidden = /\.currencies > \[data-shown="false"\] \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(hidden).toMatch(/opacity: 0;/);
    expect(hidden).toMatch(/visibility: hidden;/);
    const spot = /\.currencies > \* \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(spot).toMatch(/opacity var\(--duration-medium\)/);
    expect(spot).not.toMatch(/transform/);
  });
});

describe("G4 launch offer", () => {
  it("is off, behind the homepage pill's own setting, and then nowhere in the page", () => {
    expect(MARKETING_LAUNCH_OFFER_SHOWN).toBe(false);
    expect(page).not.toMatch(/launch offer|first cycle|first 20/i);
  });

  it("turned on: two pills, the section in naira, and the question, with no countdown", () => {
    expect(withOffer.split(pill)).toHaveLength(3);
    const day = withOffer.slice(withOffer.indexOf(">Day Pass<"), withOffer.indexOf(">Monthly<"));
    expect(day).not.toContain(pill);
    const section = withOffer.slice(withOffer.indexOf(`>${text.offer.pill}<`));
    expect(section).toContain(">50% off your first cycle<");
    for (const price of ["<s>₦4,000</s>", "<s>₦9,000</s>", "₦2,000", "₦4,500"]) {
      expect(section).toContain(price);
    }
    expect(withOffer).toContain("What is the launch offer?");
    expect(strip(withOffer)).not.toMatch(/countdown|ends in|spots|only \d+ left/i);
  });

  it("works its prices out from the plan prices", () => {
    expect([launchPrice("NGN", "monthly"), launchPrice("NGN", "three_month")]).toEqual([
      200_000, 450_000,
    ]);
  });
});

describe("G4 compare table", () => {
  const table = /<table[\s\S]*<\/table>/.exec(page)?.[0] ?? "";
  const rows = [...table.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map((row) =>
    [...(row[1] ?? "").matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((cell) => strip(cell[1] ?? "")),
  );

  it("is a real table with three columns and what each plan includes", () => {
    expect(rows).toEqual([
      ["Feature", "Free", "PRO"],
      ["General scans", "5 a month", "Unlimited*"],
      ["Smart Target scans", "1 a month", "Unlimited*"],
      ["Scores and issue counts", "Included", "Included"],
      ["Feedback on flagged lines", "One category open", "Every line, line by line"],
      ["Missing keywords (Smart Target)", "Count only", "Full list"],
      ["AutoFix", "One trial", "Unlimited"],
      ["Magic Write", "Not included", "Included"],
      ["History", "Score and date only", "12 months, full sessions"],
      ["Download in PDF or DOCX", "Included", "Included"],
    ]);
    expect(table.match(/<th scope="row"/g)).toHaveLength(9);
  });

  it("says the fair-use limit under it, with the numbers from config", () => {
    expect(PRO_FAIR_USE).toEqual({ scans: 20, actions: 40 });
    expect(page).toContain(
      "* Unlimited use has a fair-use limit: 20 scans and 40 AutoFix or Magic Write runs a day.",
    );
    expect(JSON.stringify(text.compare)).not.toMatch(/\b(20|40)\b/);
  });
});

describe("G4 page", () => {
  it("has one H1 and every section in order", () => {
    expect(page.match(/<h1/g)).toHaveLength(1);
    const places = [
      text.hero.title,
      text.compare.title,
      text.paying.title,
      text.questions.title,
      text.finalCta.title,
    ].map((title) => page.search(new RegExp(`<h[12][^>]*>${title}<`)));
    expect(places.every((place) => place > 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("uses the exact answers, all closed, with the same ones in the FAQ data", () => {
    const answers = [
      "Yes, to start. Free gives you 5 General scans and 1 Smart Target scan a month.",
      "In naira: card or bank transfer. In dollars: card.",
      "Naira plans do not. In dollars, Monthly and 3-Month renew automatically. Day Pass and Weekly never renew.",
      "No. Purchases are non-refundable, so try Free first. If you cancel a renewal, you keep PRO until the period you paid for ends.",
      "You get 24 hours to download your work. After that your account goes back to Free.",
      "50% off your first cycle, for the first 20 customers, on Monthly and 3-Month.",
      "Naira in Nigeria and dollars everywhere else. You can switch at any time.",
      "We don't keep your original file.",
    ];
    expect(text.questions.items.map((item) => item.answer)).toEqual(answers);
    expect(page.match(/aria-expanded="false"/g)).toHaveLength(7);
    const data = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(page)?.[1] ?? "";
    expect(data.match(/"@type":"Question"/g)).toHaveLength(7);
    expect(data).not.toContain("launch offer");
  });

  it("names only the ways Bachs takes: card or bank transfer in naira, card in dollars", () => {
    expect(page).toContain("Pay by card or bank transfer.");
    const marketing = readdirSync("content/marketing").map((file) =>
      readFileSync(`content/marketing/${file}`, "utf8"),
    );
    expect([page, ...marketing].filter((words) => /ussd/i.test(words))).toEqual([]);
  });

  it("sends every button to Contact until the app is linked, each Get PRO naming its plan", () => {
    const links = [...page.matchAll(/<a([^>]*)>([^<]*)<\/a>/g)].map((match) => ({
      href: /href="([^"]*)"/.exec(match[1] ?? "")?.[1],
      label: /aria-label="([^"]*)"/.exec(match[1] ?? "")?.[1],
      words: match[2],
    }));
    expect(new Set(links.map((link) => link.href))).toEqual(new Set(["/contact"]));
    expect(links.filter((link) => link.words === getPro).map((link) => link.label)).toEqual([
      "Get PRO, Day Pass",
      "Get PRO, Weekly",
      "Get PRO, Monthly",
      "Get PRO, 3-Month",
    ]);
    expect(links.filter((link) => link.words === "Start free")).toHaveLength(2);
  });

  it("has the title, description, address and share image from the notes; Pricing is the active link", () => {
    expect(metadata.title).toBe("Pricing | Gradea");
    expect(metadata.description).toBe(
      "Start free. Upgrade for a day, a week or longer. Pay in naira by card or bank transfer, or in dollars by card.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/pricing" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/pricing");
    expect(navCurrent("/pricing")).toBe("pricing");
  });

  it("uses tokens only, and nothing that scrolls", () => {
    const folder = "components/marketing/pricing";
    for (const file of readdirSync(folder).filter((name) => name.endsWith(".css"))) {
      const css = readFileSync(`${folder}/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b|rgba?\(/i);
      expect(css).not.toMatch(/overflow(-[xy])?: (auto|scroll)/);
    }
  });
});
