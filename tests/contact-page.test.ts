import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/contact/page";
import sitemap from "../app/sitemap";
import { ContactPage } from "../components/marketing/contact/ContactPage";
import { HomePricing } from "../components/marketing/home/HomePricing";
import { PricingPage } from "../components/marketing/pricing/PricingPage";
import { getContent, supportEmail } from "../lib/content";
import { DASHBOARD_PATH } from "../lib/dashboard";
import { LOGIN_PATH } from "../lib/auth/forms";
import {
  MARKETING_APP_LINKED,
  MARKETING_PATHS,
  getProPath,
  getStartedPath,
  logInPath,
} from "../lib/marketing/links";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import { UPLOAD_PATH } from "../lib/scan/upload";

// G7 Contact, the "Before backend" version (Build Plan Phase 9, G7 notes "BUILD NOW"): the exact
// copy, the two ways to reach us, the opening soon note behind the one site live flag, and no
// form or request until Phase 10.

const text = getContent("marketing/contact");
const { whatsappUrl } = getContent("marketing/site").footer.columns.community;
const clean = (html: string) =>
  html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const page = clean(renderToStaticMarkup(createElement(ContactPage)));
const live = clean(renderToStaticMarkup(createElement(ContactPage, { live: true })));

describe("G7 Contact page", () => {
  it("has the notes' title, description, address and share image, one H1, and is in the sitemap", () => {
    expect(metadata.title).toBe("Contact us | Gradea");
    expect(metadata.description).toBe(
      "Contact Gradea by email or join the WhatsApp channel for updates. We read every message.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/contact" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(page.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/contact");
  });

  it("is the notes' exact copy, in the drawn order", () => {
    const copy = [
      "Gradea is opening soon",
      "Scans and sign-up open at launch. You can still write to us here.",
      "Contact us",
      "Questions, problems or feedback? We read every message.",
      "Email us",
      "support@usegradea.com",
      "We reply by email, usually within 2 working days.",
      "WhatsApp channel",
      "Join the channel",
      "Follow the Gradea channel for updates.",
    ];
    const places = copy.map((words) => page.indexOf(`>${words}<`));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("emails support from the shared address, and opens the channel in a new tab, named", () => {
    expect(page).toContain(`href="mailto:${supportEmail()}">${supportEmail()}</a>`);
    const channel = /<a([^>]*)>Join the channel<\/a>/.exec(page)?.[1] ?? "";
    expect(channel).toContain(`href="${whatsappUrl}"`);
    expect(whatsappUrl).toBe("https://whatsapp.com/channel/0029Vb9l1w90VycF1ZX3wA1h");
    expect(channel).toContain('target="_blank"');
    expect(channel).toContain('rel="noopener noreferrer"');
    expect(channel).toContain(`aria-label="${text.ways.whatsapp.buttonLabel}"`);
  });

  it("each tile draws its icon, the envelope and the WhatsApp outline, hidden from screen readers", () => {
    const tiles = [
      ...page.matchAll(/<span class="[^"]*wayIcon[^"]*">(<svg[^>]*>)(.*?)<\/svg><\/span>/g),
    ];
    expect(tiles).toHaveLength(2);
    for (const [, svg, drawing] of tiles) {
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('stroke="currentColor"');
      expect(drawing).toMatch(/<path /);
    }
    expect(tiles[0]?.[2]).toContain("m22 7-8.991 5.727");
    expect(tiles[1]?.[2]).toContain("M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9");
    const css = readFileSync("components/marketing/contact/Contact.module.css", "utf8");
    expect(css).toMatch(
      /\.wayIcon \{[^}]*background: var\(--color-primary-soft\);[^}]*color: var\(--color-primary\);/,
    );
  });

  it("the email link and the button sit in rows of the same height, so the cards line up", () => {
    const rows = [...page.matchAll(/<p class="[^"]*action[^"]*">(.*?)<\/p>/g)].map((m) => m[1]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain(`href="mailto:${supportEmail()}"`);
    expect(rows[1]).toContain(">Join the channel</a>");
    const css = readFileSync("components/marketing/contact/Contact.module.css", "utf8");
    expect(css).toMatch(
      /\.way \.action \{[^}]*min-height: var\(--size-button-marketing\);[^}]*margin-top: var\(--space-16\);/,
    );
    expect(css).toMatch(/\.email \{[^}]*min-height: var\(--size-button-marketing\);/);
    expect(css).toMatch(/\.channel \{[^}]*min-height: var\(--size-button-marketing\);/);
  });

  it("has no form, field or request: the form waits for POST /api/contact (Phase 10)", () => {
    expect(page).not.toMatch(/<(form|input|textarea|select|button)[\s>]/);
    const code = readFileSync("components/marketing/contact/ContactPage.tsx", "utf8");
    expect(code).not.toMatch(/fetch|lib\/api|use client/);
  });
});

describe("G7 the one site live flag", () => {
  it("is off: the note shows, and every product button lands on Contact", () => {
    expect(MARKETING_APP_LINKED).toBe(false);
    expect(page).toContain(text.openingSoon.title);
    expect([getStartedPath(), logInPath(), getProPath()]).toEqual([
      "/contact",
      "/contact",
      "/contact",
    ]);
  });

  it("turned on: the note goes and the buttons point to the app, with nothing else changed", () => {
    expect(live).not.toContain(text.openingSoon.title);
    expect(live).not.toContain(text.openingSoon.line);
    expect(live.replace(/^<section[^>]*><div[^>]*><div[^>]*>/, "")).toBe(
      page.replace(/^<section[^>]*><div[^>]*><div[^>]*><div[^>]*role="note"[^>]*>.*?<\/div>/, ""),
    );
    expect([getStartedPath(true), logInPath(true), getProPath(true)]).toEqual([
      UPLOAD_PATH,
      LOGIN_PATH,
      DASHBOARD_PATH,
    ]);
  });

  it("Get PRO and Start free on the homepage and Pricing reach Contact, a page that exists", () => {
    const hrefs = [createElement(HomePricing), createElement(PricingPage)].flatMap((element) =>
      [...renderToStaticMarkup(element).matchAll(/<a[^>]*href="([^"]*)"/g)].map((m) => m[1]),
    );
    expect(hrefs.filter((href) => href?.startsWith("/"))).toEqual(
      hrefs.filter((href) => href === MARKETING_PATHS.contact),
    );
    expect(existsSync("app/(marketing)/contact/page.tsx")).toBe(true);
  });
});

describe("G7 styles", () => {
  it("uses tokens only, stacks the cards on phones, and has no animation", () => {
    const css = readFileSync("components/marketing/contact/Contact.module.css", "utf8");
    expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,6}\b|rgb\(|--primitive-/i);
    expect(css).toContain("@media (width >= 40rem)");
    expect(css).not.toMatch(/animation|@keyframes|data-reveal/);
  });
});
