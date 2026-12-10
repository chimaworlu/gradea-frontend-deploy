import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeFinalCta } from "../components/marketing/home/HomeFinalCta";
import { HomePricing } from "../components/marketing/home/HomePricing";
import { HomeQuestions } from "../components/marketing/home/HomeQuestions";
import { MARKETING_LAUNCH_OFFER_SHOWN, MARKETING_PLAN_PRICES } from "../lib/config";
import { getContent } from "../lib/content";
import { MARKETING_PATHS } from "../lib/marketing/links";
import {
  DEFAULT_CURRENCY,
  DEFAULT_PLAN,
  PLANS,
  formatAmount,
  launchOfferShown,
  planPrice,
} from "../lib/marketing/pricing";
import { faqStructuredData } from "../lib/marketing/structured-data";
import { FINISHED_STYLE } from "../lib/marketing/script-fallback";

// G1 Free and PRO, Questions and Final CTA (Build Plan Phase 9, G1 notes): the wording, the
// prices and the switch, the launch offer kept off until it is real, the FAQ rows and their
// structured data, the temporary Contact links, and the styles' tokens and phone layouts.

const home = getContent("marketing/home");
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const cssOf = (file: string) =>
  readFileSync(file, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
const ruleIn = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? "";
};
const tokensOnly = (css: string) => {
  expect(css.replace(/@media \(width [<>]=? \d+px\)/g, "")).not.toMatch(/\d+px/);
  expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
};

describe("Free and PRO wording", () => {
  const { pricing } = home;

  it("says what the notes say", () => {
    expect(pricing.title).toBe("Free and PRO");
    expect(pricing.line).toBe("Start free. Upgrade when you need more.");
    expect(pricing.free.lines).toEqual([
      "5 General scans a month",
      "1 Smart Target scan a month",
      "Your score and a summary",
      "One AutoFix to try",
    ]);
    expect(pricing.free.unit).toBe("forever");
    expect(pricing.pro.lines).toEqual([
      "Unlimited scans",
      "Every line, line by line",
      "AutoFix and Magic Write",
      "12 months of history",
    ]);
    expect(
      PLANS.map((plan) => [pricing.pro.plans[plan].name, pricing.pro.plans[plan].unit]),
    ).toEqual([
      ["Day Pass", "a day"],
      ["Weekly", "a week"],
      ["Monthly", "a month"],
      ["3-Month", "for 3 months"],
    ]);
    expect([pricing.free.button, pricing.pro.button]).toEqual(["Start free", "Get PRO"]);
    expect(pricing.pro.offer).toBe("Launch offer: 50% off your first cycle");
  });

  it("has no badge or countdown", () => {
    const all = JSON.stringify(pricing).toLowerCase();
    expect(all).not.toMatch(/most popular|countdown|ends in|left/);
  });
});

describe("Free and PRO prices", () => {
  it("keeps every price in one config, in kobo and cents", () => {
    expect(MARKETING_PLAN_PRICES).toEqual({
      NGN: { day_pass: 90_000, weekly: 150_000, monthly: 400_000, three_month: 900_000 },
      USD: { day_pass: 299, weekly: 499, monthly: 999, three_month: 2_499 },
    });
  });

  it("shows naira whole with commas and dollars with cents", () => {
    expect(PLANS.map((plan) => formatAmount(planPrice("NGN", plan)))).toEqual([
      "900",
      "1,500",
      "4,000",
      "9,000",
    ]);
    expect(PLANS.map((plan) => formatAmount(planPrice("USD", plan)))).toEqual([
      "2.99",
      "4.99",
      "9.99",
      "24.99",
    ]);
    expect(formatAmount(0)).toBe("0");
  });

  it("starts on naira and Monthly (no location lookup yet)", () => {
    expect([DEFAULT_CURRENCY, DEFAULT_PLAN]).toEqual(["NGN", "monthly"]);
  });

  it("keeps the launch offer off until it is real, and only ever on Monthly and 3-Month", () => {
    expect(MARKETING_LAUNCH_OFFER_SHOWN).toBe(false);
    expect(PLANS.filter((plan) => launchOfferShown(plan))).toEqual([]);
    expect(PLANS.filter((plan) => launchOfferShown(plan, true))).toEqual([
      "monthly",
      "three_month",
    ]);
  });
});

describe("Free and PRO markup", () => {
  const start = html(createElement(HomePricing));

  it("first paint: NGN and Monthly picked, ₦0 forever and ₦4,000 a month, nothing fading", () => {
    expect(start).toMatch(/aria-pressed="true"[^>]*>NGN</);
    expect(start).toMatch(/aria-pressed="false"[^>]*>USD</);
    expect(start).toMatch(/aria-pressed="true"[^>]*>Monthly</);
    expect(start.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(start).toContain(">₦0</span>");
    expect(start).toContain(">forever</span>");
    expect(start).toContain(">₦4,000</span>");
    expect(start).toContain(">a month</span>");
    expect(start).not.toContain('data-swap="true"');
    expect(start).not.toContain(home.pricing.pro.offer);
  });

  it("dollars and a plan chip swap the price, its unit and the Free card's symbol", () => {
    const usd = html(
      createElement(HomePricing, { initialCurrency: "USD", initialPlan: "day_pass" }),
    );
    expect(usd).toContain(">$0</span>");
    expect(usd).toContain(">$2.99</span>");
    expect(usd).toContain(">a day</span>");
    expect(usd).not.toContain("₦");
    const quarter = html(createElement(HomePricing, { initialPlan: "three_month" }));
    expect(quarter).toContain(">₦9,000</span>");
    expect(quarter).toContain(">for 3 months</span>");
  });

  it("the pill shows on Monthly and 3-Month only, once the offer is live", () => {
    for (const plan of PLANS) {
      const markup = html(createElement(HomePricing, { initialPlan: plan, offerLive: true }));
      expect(markup.includes(home.pricing.pro.offer)).toBe(
        plan === "monthly" || plan === "three_month",
      );
    }
  });

  it("Start free and Get PRO go to Contact until the app is linked", () => {
    for (const label of [home.pricing.free.button, home.pricing.pro.button]) {
      expect(start).toMatch(
        new RegExp(`<a[^>]*href="${MARKETING_PATHS.contact}"[^>]*>${label}</a>`),
      );
    }
  });
});

describe("Free and PRO styles", () => {
  const css = cssOf("components/marketing/home/HomePricing.module.css");

  it("Free white with a hairline, PRO on the demo's navy gradient, the same height", () => {
    expect(ruleIn(css, ".free")).toMatch(/background: var\(--color-surface-container-lowest\);/);
    expect(ruleIn(css, ".free")).toMatch(
      /border: var\(--border-width\) solid var\(--color-border-card\);/,
    );
    expect(ruleIn(css, ".pro")).toMatch(/background: var\(--gradient-hero\);/);
    expect(ruleIn(css, ".cards")).toMatch(/grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(ruleIn(css, ".cards")).not.toMatch(/align-items/);
  });

  it("NGN / USD: white box, hairline, 8 radius, 4 inside; the picked segment Ink with white text", () => {
    const box = ruleIn(css, ".switch");
    expect(box).toMatch(/background: var\(--color-surface-container-lowest\);/);
    expect(box).toMatch(/border: var\(--border-width\) solid var\(--color-border-card\);/);
    expect(box).toMatch(/border-radius: var\(--radius-md\);/);
    expect(box).toMatch(/padding: var\(--space-4\);/);
    const segment = ruleIn(css, ".currency");
    expect(segment).toMatch(/background: none;/);
    expect(segment).toMatch(/color: var\(--color-on-surface-variant\);/);
    expect(segment).toMatch(/border-radius: var\(--radius-sm\);/);
    expect(segment).toMatch(/min-height: var\(--size-button-small\);/);
    expect(segment).toMatch(/font: var\(--font-label-large\);/);
    expect(segment).toMatch(/font-weight: var\(--font-weight-medium\);/);
    // A short colour fade, nothing that moves.
    expect(segment).toMatch(
      /transition:\s*background-color var\(--duration-fast\) var\(--easing-standard\),\s*color var\(--duration-fast\)/,
    );
    expect(segment).not.toMatch(/transform/);
    const picked = ruleIn(css, '.currency[aria-pressed="true"]');
    expect(picked).toMatch(/background: var\(--color-on-surface\);/);
    expect(picked).toMatch(/color: var\(--color-on-dark-text\);/);
  });

  it("prices are Inter with even figures, 40 at most", () => {
    const price = ruleIn(css, ".price");
    expect(price).toMatch(/font-family: var\(--font-family-inter\);/);
    expect(price).toMatch(/font-size: var\(--font-display-medium-size\);/);
    expect(price).toMatch(/font-variant-numeric: tabular-nums;/);
    expect(readFileSync("styles/tokens.css", "utf8")).toMatch(
      /--font-display-medium-size: +clamp\([^)]*2\.5rem\);/,
    );
  });

  it("a switch only fades: no movement, no bounce", () => {
    const keyframes = /@keyframes swapIn \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(keyframes).toMatch(/opacity: 0;/);
    expect(keyframes).not.toMatch(/transform|scale/);
  });

  it("green is not used as decoration on the PRO ticks", () => {
    expect(css).not.toMatch(/green/);
  });

  it("phones: the cards stack and every button is at least 44 tall", () => {
    const phone = css.slice(css.indexOf("@media (width < 640px)"));
    expect(ruleIn(phone, ".cards")).toMatch(/grid-template-columns: minmax\(0, 1fr\);/);
    expect(phone).toMatch(
      /\.currency,\s*\.plan,\s*\.button \{\s*min-height: var\(--size-touch-target\);/,
    );
  });

  it("uses tokens only", () => tokensOnly(css));
});

describe("Questions", () => {
  const { questions } = home;
  const markup = html(createElement(HomeQuestions));

  it("has the six questions and the exact answers", () => {
    expect(questions.title).toBe("Questions");
    expect(questions.items).toEqual([
      {
        question: "Is Gradea free?",
        answer:
          "Yes, to start. Free gives you 5 General scans and 1 Smart Target scan a month. PRO adds unlimited scans, AutoFix and Magic Write.",
      },
      {
        question: "Do you keep my CV?",
        answer:
          "We don't keep your original file. Free keeps your score and date. PRO also keeps your results for 12 months.",
      },
      {
        question: "Will it add things I haven't done?",
        answer:
          "No. AutoFix only rewrites what is in your CV, and asks you for any missing facts. It never invents experience.",
      },
      { question: "Which files and languages work?", answer: "PDF or DOCX, in English." },
      {
        question: "What is Job-specific?",
        answer:
          "General grades your CV on its own. Job-specific also checks it against a job description you paste or link.",
      },
      {
        question: "Can I cancel or get a refund?",
        answer:
          "In naira every plan is a single payment and never renews. In dollars, Monthly and 3-Month renew by card and you can cancel any time. Day Pass and Weekly never renew. Purchases are non-refundable, so try Free first.",
      },
    ]);
  });

  it("all six rows are closed on load, as real buttons, with the answers in the HTML", () => {
    const buttons = [...markup.matchAll(/<button[^>]*aria-expanded="(true|false)"[^>]*>/g)];
    expect(buttons.map((match) => match[1])).toEqual(Array.from({ length: 6 }, () => "false"));
    for (const match of buttons) expect(match[0]).toContain('type="button"');
    for (const item of questions.items) expect(markup).toContain(item.answer);
    expect(markup.match(/inert=""/g)).toHaveLength(6);
  });

  it("the title and rows wait to rise in, in order, 0.08s apart", () => {
    expect(markup).toContain('data-reveal-group="waiting"');
    const delays = [
      ...markup.matchAll(/data-reveal-item="true" style="transition-delay:(\d+)ms"/g),
    ];
    expect(delays.map((match) => Number(match[1]))).toEqual([0, 80, 160, 240, 320, 400, 480, 560]);
    expect(markup.indexOf('data-reveal-item="true"')).toBeLessThan(markup.indexOf("<h2"));
  });

  it("ends with Still have a question? and Contact us to Contact", () => {
    expect(markup).toContain(questions.more);
    expect(markup).toMatch(
      new RegExp(`<a[^>]*href="${MARKETING_PATHS.contact}"[^>]*>${questions.contact}</a>`),
    );
  });

  it("the FAQ structured data matches the rows and cannot close its script tag", () => {
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(
      renderToStaticMarkup(createElement(HomeQuestions)),
    )?.[1];
    const data: unknown = JSON.parse(json ?? "{}");
    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.items.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
    expect(faqStructuredData([{ question: "</script>", answer: "a" }])).not.toContain("</script>");
  });

  it("styles: question Medium 16, the hairline on top, hidden only when motion is allowed", () => {
    const faq = cssOf("components/marketing/FaqAccordion.module.css");
    expect(ruleIn(faq, ".question")).toMatch(/font-weight: var\(--font-weight-medium\);/);
    expect(ruleIn(faq, ".list")).toMatch(
      /border-top: var\(--border-width\) solid var\(--color-border-card\);/,
    );
    const motion = cssOf("components/marketing/motion.module.css");
    const allowed = motion.slice(motion.indexOf("@media (prefers-reduced-motion: no-preference)"));
    expect(allowed).toMatch(/\.group\[data-reveal-group="waiting"\] \.groupItem \{/);
    expect(ruleIn(motion, ".groupItem")).not.toMatch(/opacity: 0/);
    // Without JavaScript nothing waits.
    expect(FINISHED_STYLE).toContain(
      "[data-reveal],[data-reveal-item]{opacity:1!important;transform:none!important}",
    );
    expect(readFileSync("components/marketing/MarketingShell.tsx", "utf8")).toMatch(
      /<noscript>\s*<style>\{FINISHED_STYLE\}<\/style>\s*<\/noscript>/,
    );
    tokensOnly(cssOf("components/marketing/home/HomeQuestions.module.css"));
  });
});

describe("Final CTA", () => {
  const markup = html(createElement(HomeFinalCta));
  const css = cssOf("components/marketing/home/HomeFinalCta.module.css");

  it("says what the notes say, and Upload your CV goes to Contact until the app is linked", () => {
    expect(home.finalCta).toEqual({
      title: "Find out what your CV is missing.",
      line: "Free to start. Takes about a minute.",
      button: "Upload your CV",
    });
    expect(markup).toContain(`<h2`);
    expect(markup).toContain(home.finalCta.line);
    expect(markup).toMatch(
      new RegExp(`<a[^>]*href="${MARKETING_PATHS.contact}"[^>]*>${home.finalCta.button}</a>`),
    );
  });

  it("the band fades in once (a fade, not a slide), on the demo panel's fills", () => {
    expect(markup).toContain('data-reveal="waiting"');
    expect(markup).toMatch(/class="[^"]*fade[^"]*"[^>]*data-reveal/);
    expect(ruleIn(css, ".band")).toMatch(/background: var\(--gradient-hero\);/);
    expect(ruleIn(cssOf("components/marketing/home/HomeDemo.module.css"), ".card")).toMatch(
      /background: var\(--gradient-hero\);/,
    );
  });

  it("uses tokens only", () => tokensOnly(css));
});

describe("Homepage order", () => {
  it("What Gradea checks, then Free and PRO, Questions and the Final CTA", () => {
    const page = readFileSync("components/marketing/home/HomePage.tsx", "utf8");
    const order = [
      "<HomeChecks />",
      "<HomePricing />",
      "<HomeQuestions />",
      "<HomeFinalCta />",
    ].map((tag) => page.indexOf(tag));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
