import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/privacy/page";
import sitemap from "../app/sitemap";
import { AboutPromise } from "../components/marketing/about/AboutValues";
import { HowYourData } from "../components/marketing/how/HowYourData";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import { privacyReading } from "../components/marketing/privacy/PrivacyContents";
import { PrivacyPage } from "../components/marketing/privacy/PrivacyPage";
import { getContent, supportEmail } from "../lib/content";
import { SHARE_IMAGE } from "../lib/marketing/metadata";

// G5 Privacy (Build Plan Phase 9, G5 notes): the exact copy and nothing more, Bachs as the payment
// provider, the date in one place, the contents list and its anchors, and the links that lead here.

const text = getContent("marketing/privacy");
const clean = (html: string) =>
  html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const page = clean(renderToStaticMarkup(createElement(PrivacyPage)));
const raw = readFileSync("content/marketing/privacy.json", "utf8");

/** Every paragraph as the notes give it (G5 notes, "Exact copy"), with the address filled in. */
const COPY: Record<string, string[]> = {
  "What we collect": [
    "Account details: your email, your name if you give it, and your career level.",
    "Your CV text and, for Smart Target, the job description you paste or fetch from a link.",
    "How you use Gradea: pages visited and buttons clicked. Never the text of your CV or a job description.",
    "Payment references and plan status. Card details go to our payment provider and never reach us.",
    "If you join the affiliate programme, your payout details, kept to the minimum.",
  ],
  "How we use it": [
    "To score your CV and show what to fix.",
    "To run AutoFix and Magic Write on your own content.",
    "To run your account, plans and payments, and send service emails.",
    "To see how people use Gradea, so we can make it better.",
  ],
  "Who helps us": [
    "A few services help us run Gradea. Each one gets only what it needs to do its job.",
    "AI providers read the text of your CV to score and improve it. Your name, email, phone number, address and links are removed first and put back afterwards. The providers are DeepSeek, which reads your CV and any job description, and OpenAI, which scores your CV and drafts the AutoFix and Magic Write rewrites.",
    "Hosting and database come from Vercel, Render and Neon.",
    "Resend sends our service emails to your address.",
    "Payments are handled by Bachs. Your card details go to Bachs and never reach us.",
    "PostHog gives us usage numbers. It records actions, never the text of your CV or a job description.",
    "Sentry receives technical error reports so we can fix problems. These reports never include the text of your CV or a job description.",
    "We do not sell your personal information. We share it only with the services above, to run Gradea, or if the law requires it.",
    "Some of these services are outside Nigeria, so your data may be processed in other countries.",
    "If we change a service, we update this page.",
  ],
  "We never use your CV to train AI models": [
    "We never use your CV to train AI models. We never use the job description to train AI models. Before an AI provider reads your CV, your name, email, phone number, address and links are removed.",
  ],
  "How long we keep it": [
    "We don't keep your original file.",
    "Free: your score and date, for 12 months, then deleted.",
    "PRO: your sessions, including the job description for Smart Target scans, for 12 months, then deleted.",
    "You can delete a scan or your whole account sooner. It is erased when you do.",
  ],
  "Cookies and analytics": [
    "We set only what Gradea needs to work: your login session cookie, two short cookies (10 minutes) while you sign in with Google, and a referral code only if you arrive through a referral link.",
    "Our usage tool sets no cookie and keeps nothing in your browser. It records actions, never content, and we don't store your full IP address.",
    "Because of this, there is no cookie banner.",
  ],
  "Your rights": [
    "Delete your account from your Profile. This erases your saved CV content, scan results, score history and sessions, and cannot be undone.",
    "To see or correct what we hold about you, email us.",
  ],
  Contact: [`Questions about your data? Email ${supportEmail()}.`],
};

describe("G5 Privacy page", () => {
  it("has the notes' title, description, address and share image, one H1, and is in the sitemap", () => {
    expect(metadata.title).toBe("Privacy | Gradea");
    expect(metadata.description).toBe(
      "What Gradea collects, why, who helps us run it, and how long we keep it, in plain words.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/privacy" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(page.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/privacy");
  });

  it("has the header and the date, kept in one place", () => {
    expect(page).toContain(">Privacy</h1>");
    expect(page).toContain(
      ">What we collect, why, who helps us, and how long we keep it. In plain words.</p>",
    );
    expect(page).toContain(">Last updated 12 December 2026</p>");
    expect(raw.split("12 December 2026")).toHaveLength(2);
  });

  it("is the notes' exact copy, all eight sections in order, and nothing more", () => {
    expect(text.sections.map((section) => section.title)).toEqual(Object.keys(COPY));
    const shown = [...page.matchAll(/<section id="[^"]*"[^>]*>(.*?)<\/section>/g)].map((match) =>
      [...(match[1] ?? "").matchAll(/<(h2|p)[^>]*>(.*?)<\/\1>/g)].map((part) =>
        (part[2] ?? "").replace(/<[^>]+>/g, ""),
      ),
    );
    expect(shown).toEqual(Object.entries(COPY).map(([title, lines]) => [title, ...lines]));
  });

  it("names Bachs as the payment provider, never Flutterwave", () => {
    expect(page).toContain(
      "Payments are handled by Bachs. Your card details go to Bachs and never reach us.",
    );
    expect(raw).not.toMatch(/flutterwave/i);
  });

  it("gives each section an anchor, and the contents list links to each, the first one active", () => {
    const ids = [...page.matchAll(/<section id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual([
      "what-we-collect",
      "how-we-use-it",
      "who-helps-us",
      "we-never-train-models-on-your-cv",
      "how-long-we-keep-it",
      "cookies-and-analytics",
      "your-rights",
      "contact",
    ]);
    const links = [...page.matchAll(/<a href="#([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    expect(links.map((link) => link[1])).toEqual(ids);
    expect(links.map((link) => link[2])).toEqual(Object.keys(COPY));
    expect(page.match(/aria-current="location"/g)).toHaveLength(1);
    expect(page).toMatch(/<a href="#what-we-collect"[^>]*aria-current="location"/);
    expect(page).toContain('<nav class="');
    expect(page).toContain('aria-label="On this page"');
  });

  it("the support address is a mailto link from the shared contact file", () => {
    expect(page).toContain(`href="mailto:${supportEmail()}">${supportEmail()}</a>`);
  });
});

describe("G5 training wording on every page (G5 notes, decided 12 Dec)", () => {
  const TRAINING = "We never use your CV to train AI models.";

  it("About and How it works promise only what Gradea controls, in the same words", () => {
    const about = getContent("marketing/about");
    const how = getContent("marketing/how-it-works");
    expect(about.ai.items.find((item) => item.name === "No training")?.text).toBe(TRAINING);
    expect(about.promise.items).toContain(
      "Your original file is never kept, and we never use your CV to train AI models.",
    );
    expect(how.yourData.points).toContain(TRAINING);
  });

  it("Privacy says the same, and no longer speaks for the AI providers", () => {
    expect(page).toContain(
      ">We never use your CV to train AI models. We never use the job description to train AI models. Before an AI provider reads your CV, your name, email, phone number, address and links are removed.</p>",
    );
    expect(page).not.toContain("by our providers");
  });

  it("Privacy's heading and contents link say it the same way; the anchor stays", () => {
    expect(page).toContain(">We never use your CV to train AI models</h2>");
    expect(page).toContain('href="#we-never-train-models-on-your-cv"');
  });

  it("Smart Target's answer about the job description says it the same way", () => {
    const answer = getContent("marketing/smart-target").questions.items.find(
      (item) => item.question === "Do you keep the job description?",
    )?.answer;
    expect(answer).toBe(
      "It is kept with your scan so AutoFix can use it, and deleted when you delete the scan or your account. We never use the job description to train AI models.",
    );
  });

  it("no marketing text words a training promise any other way", () => {
    const allowed = new Set([
      "We never use your CV to train AI models",
      "We never use the job description to train AI models",
      "Your original file is never kept, and we never use your CV to train AI models",
      "No training",
    ]);
    const found = readdirSync("content/marketing").flatMap((file) =>
      [
        ...readFileSync(`content/marketing/${file}`, "utf8").matchAll(/"([^"]*\btrain[^"]*)"/gi),
      ].flatMap((match) =>
        (match[1] ?? "")
          .split(/(?<=\.) /)
          // Ids and addresses have no spaces: only wording is checked.
          .filter((sentence) => /\btrain/i.test(sentence) && sentence.includes(" ")),
      ),
    );
    expect(found.length).toBeGreaterThan(0);
    expect(
      found.map((sentence) => sentence.replace(/\.$/, "")).filter((s) => !allowed.has(s)),
    ).toEqual([]);
  });

  it("names the AI providers used at launch, and what each does", () => {
    expect(page).toContain(
      "The providers are DeepSeek, which reads your CV and any job description, and OpenAI, which scores your CV and drafts the AutoFix and Magic Write rewrites.",
    );
  });
});

describe("G5 contents list", () => {
  it("marks the last section whose top passed the reading line, and the last one at the end", () => {
    const tops = [-900, -300, 200, 700, 1200];
    expect(privacyReading(tops, 400, false)).toBe(2);
    expect(privacyReading([100, 900], 400, false)).toBe(0);
    expect(privacyReading([800, 900], 400, false)).toBe(0);
    expect(privacyReading(tops, 400, true)).toBe(4);
  });

  it("scrolls smoothly, or jumps with reduced motion, through the How it works helper", () => {
    const code = readFileSync("components/marketing/privacy/PrivacyContents.tsx", "utf8");
    expect(code).toContain("goToSection(window, id, reduced)");
    expect(code).toContain("useReducedMotion()");
  });
});

describe("G5 links and styles", () => {
  it("the footer, About and How it works lead here", () => {
    for (const element of [
      createElement(MarketingFooter),
      createElement(AboutPromise),
      createElement(HowYourData),
    ]) {
      expect(renderToStaticMarkup(element)).toContain('href="/privacy"');
    }
  });

  it("uses tokens only, keeps the list in view on desktop, and has no entrance animation", () => {
    const css = readFileSync("components/marketing/privacy/Privacy.module.css", "utf8");
    expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,6}\b|rgb\(|--primitive-/i);
    expect(css).toMatch(/@media \(width >= 64rem\)[\s\S]*position: sticky;/);
    expect(css).not.toMatch(/animation|@keyframes|data-reveal|opacity/);
  });
});
