import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata as voteMetadata } from "../app/(marketing)/coming-soon/page";
import { metadata as notFoundMetadata } from "../app/not-found";
import sitemap from "../app/sitemap";
import { ComingSoonCards } from "../components/marketing/coming-soon/ComingSoonCards";
import { ComingSoonPage } from "../components/marketing/coming-soon/ComingSoonPage";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import { NotFoundPage } from "../components/marketing/not-found/NotFoundPage";
import { MARKETING_VOTING_LIVE } from "../lib/config";
import { MARKETING_APP_LINKED, MARKETING_PATHS } from "../lib/marketing/links";
import { SHARE_IMAGE } from "../lib/marketing/metadata";

// G9 404 and G13 Coming soon features (Build Plan Phase 9, G9 and G13 notes).

const clean = (html: string) =>
  html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const notFound = clean(renderToStaticMarkup(createElement(NotFoundPage)));
const vote = clean(renderToStaticMarkup(createElement(ComingSoonPage)));

/** Each link's address and words, in page order. */
const links = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((match) => [
    match[1],
    (match[2] ?? "").replace(/<[^>]+>/g, ""),
  ]);

describe("G9 404 page", () => {
  it("has the notes' title, and its words", () => {
    expect(notFoundMetadata.title).toBe("Page not found | Gradea");
    expect(notFound).toContain(">Error 404</p>");
    expect(notFound).toContain(">We can't find that page</h1>");
    expect(notFound).toContain(">The link may be old or mistyped. Here is where to go next.</p>");
    expect(notFound.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it("leads home, to Contact while the site is not live, and to Pricing, Smart Target and Contact", () => {
    expect(MARKETING_APP_LINKED).toBe(false);
    expect(links(notFound)).toEqual([
      ["/", "Go to homepage"],
      ["/contact", "Check my CV"],
      ["/pricing", "Pricing"],
      ["/smart-target", "Smart Target"],
      ["/contact", "Contact"],
    ]);
  });

  it("is the framework's not-found page (a real 404 status), not in the sitemap, with no signed-in variant", () => {
    const code = readFileSync("app/not-found.tsx", "utf8");
    expect(code).toContain("export default function NotFound()");
    expect(notFound).not.toContain("dashboard");
    expect(
      sitemap()
        .map((entry) => entry.url)
        .join(" "),
    ).not.toContain("not-found");
  });
});

describe("G13 Coming soon features", () => {
  it("lives where the footer's Vote for what's next link points, with its title, description and share image", () => {
    expect(MARKETING_PATHS.comingSoon).toBe("/coming-soon");
    expect(renderToStaticMarkup(createElement(MarketingFooter))).toMatch(
      /<a[^>]*href="\/coming-soon"[^>]*>Vote for what&#x27;s next<\/a>/,
    );
    expect(voteMetadata.title).toBe("What should we build next? | Gradea");
    expect(voteMetadata.description).toBe(
      "Tell us what to build next: a job board, a CV builder with templates, scanned CV support or a mobile app.",
    );
    expect(voteMetadata.alternates).toEqual({ canonical: "/coming-soon" });
    expect(voteMetadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/coming-soon");
  });

  it("has the notes' words: the intro, four cards and Not ready to wait?", () => {
    expect(vote).toContain(">Coming soon</p>");
    expect(vote).toContain(">What should we build next?</h1>");
    expect(vote).toContain(">Tap what you want most. We build what you pick.</p>");
    const cards = [...vote.matchAll(/<h2[^>]*>([^<]+)<\/h2><p[^>]*>([^<]+)<\/p>/g)].map((match) => [
      match[1],
      match[2],
    ]);
    expect(cards).toEqual([
      [
        "Job board",
        "Find jobs, see how well your CV fits each one, then apply on the company's own site.",
      ],
      [
        "CV builder with templates by role",
        "Build a CV from templates made for different roles, scored as you write.",
      ],
      [
        "Support for scanned CVs",
        "Upload a scanned or photographed CV and still get a full score.",
      ],
      ["Mobile app", "Scan, fix and re-score your CV from your phone."],
    ]);
    expect(vote).toContain("<span>Not ready to wait?</span>");
    expect(vote.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it("voting is off: every I want this and Check your CV for free go to Contact, each named by its card", () => {
    expect(MARKETING_VOTING_LIVE).toBe(false);
    expect(links(vote)).toEqual([
      ["/contact", "I want this"],
      ["/contact", "I want this"],
      ["/contact", "I want this"],
      ["/contact", "I want this"],
      ["/contact", "Check your CV for free"],
    ]);
    for (const id of ["job-board", "cv-builder", "scanned-cvs", "mobile-app"]) {
      expect(vote).toContain(`aria-describedby="feature-${id}"`);
      expect(vote).toContain(`id="feature-${id}"`);
    }
    expect(vote).not.toContain("<button");
    expect(vote).not.toContain("Counted, thanks");
  });

  it("collects nothing: no form, no email box, no request, no analytics event", () => {
    expect(vote).not.toMatch(/<form|<input/);
    for (const file of ["ComingSoonPage.tsx", "ComingSoonCards.tsx"]) {
      const code = readFileSync(`components/marketing/coming-soon/${file}`, "utf8");
      // No request, storage or analytics: checked on the imports and calls, not the comments.
      expect(code).not.toMatch(/from "[^"]*(api|analytics|posthog)[^"]*"/i);
      expect(code).not.toMatch(/fetch\(|track\(|capture\(|localStorage|document\.cookie/);
    }
  });

  it("voting on (Phase 10): a button per card, and a voted card says Counted, thanks with a tick", () => {
    const on = clean(
      renderToStaticMarkup(createElement(ComingSoonCards, { live: true, voted: ["job-board"] })),
    );
    expect(on.match(/<button type="button"[^>]*>I want this<\/button>/g)).toHaveLength(3);
    expect(on).toMatch(/<p [^>]*role="status"[^>]*><svg[^>]*>.*?<\/svg>Counted, thanks<\/p>/);
    expect(on).not.toContain('href="/contact"');
  });

  it("styles: tokens only, cards stack on phones, 44 to tap, rise once with the shared reveal", () => {
    const css = readFileSync("components/marketing/coming-soon/ComingSoon.module.css", "utf8");
    expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,6}\b|rgb\(|--primitive-/i);
    expect(css).toMatch(/\.cards \{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
    expect(css).toMatch(/@media \(width < 40rem\)[^@]*min-height: var\(--size-touch-target\);/);
    expect(vote).toContain('data-reveal-item="true"');
    const notFoundCss = readFileSync("components/marketing/not-found/NotFound.module.css", "utf8");
    expect(notFoundCss).not.toMatch(
      /\d+px|#[0-9a-f]{3,6}\b|rgb\(|--primitive-|animation|transform/i,
    );
  });
});
