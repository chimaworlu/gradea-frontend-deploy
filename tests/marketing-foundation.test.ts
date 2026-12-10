import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { FaqAccordion, toggleRow } from "../components/marketing/FaqAccordion";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import {
  MarketingNav,
  PHONE_MENU_CLOSED,
  phoneMenuReducer,
  productMenuFocus,
  type PhoneMenuAction,
} from "../components/marketing/MarketingNav";
import { Reveal } from "../components/marketing/Reveal";
import { TypingText } from "../components/marketing/Typing";
import { getContent } from "../lib/content";
import {
  MARKETING_APP_LINKED,
  getStartedPath,
  logInPath,
  navCurrent,
} from "../lib/marketing/links";
import { halfVisible, revealDelay, typedText } from "../lib/marketing/motion";
import {
  SCROLL_END_SCRIPT,
  SCROLL_START_SCRIPT,
  SCROLL_STATE_KEY,
  watchLeaving,
} from "../lib/marketing/reload-scroll";

// Phase 9 foundation: the S1 nav and footer, the FAQ accordion and the motion helpers.

const site = getContent("marketing/site");
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");

/** The href of the link whose text is exactly this. */
function hrefOf(markup: string, label: string): string | undefined {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<a[^>]*href="([^"]*)"[^>]*>${escaped}<`).exec(markup)?.[1];
}

describe("S1 nav", () => {
  const loggedOut = html(createElement(MarketingNav, { current: undefined, signedIn: false }));

  it("logged out: Product, How it works, Pricing, Log in and Try for free", () => {
    for (const label of [
      site.nav.product,
      site.nav.howItWorks,
      site.nav.pricing,
      site.nav.logIn,
      site.nav.tryForFree,
    ]) {
      expect(loggedOut).toContain(`>${label}<`);
    }
    expect(loggedOut).not.toContain(site.nav.goToDashboard);
    // The Product menu holds both products and starts closed.
    for (const item of site.nav.productItems) expect(loggedOut).toContain(`>${item.line}<`);
    expect(loggedOut).toMatch(/aria-expanded="false"[^>]*aria-controls="[^"]*-product"/);
  });

  it("the nav button reads Try for free in both bars, never Get started", () => {
    expect(site.nav.tryForFree).toBe("Try for free");
    expect(
      loggedOut.match(
        new RegExp(`<a[^>]*href="${getStartedPath()}"[^>]*>${site.nav.tryForFree}</a>`, "g"),
      ),
    ).toHaveLength(2);
    expect(loggedOut).not.toContain("Get started");
  });

  it("Try for free and Log in go to Contact until the app is linked", () => {
    expect(MARKETING_APP_LINKED).toBe(false);
    expect(hrefOf(loggedOut, site.nav.tryForFree)).toBe("/contact");
    expect(hrefOf(loggedOut, site.nav.logIn)).toBe("/contact");
    // How it works is its own page, not a homepage anchor.
    expect(hrefOf(loggedOut, site.nav.howItWorks)).toBe("/how-it-works");
    expect(getStartedPath(true)).toBe("/upload");
    expect(logInPath(true)).toBe("/login");
  });

  it("logged in: Go to dashboard in place of Log in and Try for free", () => {
    const signedIn = html(createElement(MarketingNav, { current: undefined, signedIn: true }));
    expect(hrefOf(signedIn, site.nav.goToDashboard)).toBe("/dashboard");
    expect(signedIn).not.toContain(`>${site.nav.logIn}<`);
    expect(signedIn).not.toContain(`>${site.nav.tryForFree}<`);
  });

  it("marks the current page, and only that link", () => {
    expect(navCurrent("/pricing")).toBe("pricing");
    expect(navCurrent("/smart-target")).toBe("product");
    expect(navCurrent("/how-it-works")).toBe("howItWorks");
    expect(navCurrent("/about")).toBeUndefined();
    const pricing = html(createElement(MarketingNav, { current: "pricing", signedIn: false }));
    expect(pricing.match(/aria-current="page"/g)).toHaveLength(2); // the bar and the phone menu
    expect(loggedOut).not.toContain("aria-current");
  });

  it("folds into a menu button that starts closed", () => {
    expect(loggedOut).toContain(`aria-label="${site.nav.openMenu}"`);
    expect(loggedOut).toMatch(/aria-controls="[^"]*-menu"/);
    // Closed, the panel stays in the page (so it can fade out) but is inert: nothing in it can
    // be reached or focused.
    expect(loggedOut).toMatch(/id="[^"]*-menu"[^>]*data-open="false"[^>]*inert=""/);
  });
});

describe("S1 phone menu", () => {
  const loggedOut = html(createElement(MarketingNav, { current: undefined, signedIn: false }));
  const run = (...actions: PhoneMenuAction[]) =>
    actions.reduce(phoneMenuReducer, PHONE_MENU_CLOSED);

  it("the menu button opens and closes the menu", () => {
    expect(run({ type: "toggle" })).toEqual({ open: true, productOpen: false });
    expect(run({ type: "toggle" }, { type: "toggle" })).toEqual(PHONE_MENU_CLOSED);
    expect(run({ type: "toggle" }, { type: "close" })).toEqual(PHONE_MENU_CLOSED);
  });

  it("Product starts collapsed, a tap opens and closes it, and it is collapsed again on reopen", () => {
    expect(run({ type: "toggle" }, { type: "toggleProduct" }).productOpen).toBe(true);
    expect(
      run({ type: "toggle" }, { type: "toggleProduct" }, { type: "toggleProduct" }).productOpen,
    ).toBe(false);
    const reopened = run(
      { type: "toggle" },
      { type: "toggleProduct" },
      { type: "close" },
      { type: "toggle" },
    );
    expect(reopened).toEqual({ open: true, productOpen: false });
    expect(run({ type: "toggleProduct" })).toEqual(PHONE_MENU_CLOSED);
  });

  it("Escape closes the open menu; other keys change nothing", () => {
    const open = run({ type: "toggle" }, { type: "toggleProduct" });
    expect(phoneMenuReducer(open, { type: "key", key: "Escape" })).toEqual(PHONE_MENU_CLOSED);
    expect(phoneMenuReducer(open, { type: "key", key: "Tab" })).toBe(open);
    expect(phoneMenuReducer(open, { type: "key", key: "Enter" })).toBe(open);
  });

  it("Product is a real button, collapsed, that names the inert list it controls", () => {
    const button =
      /<button[^>]*aria-expanded="false"[^>]*aria-controls="([^"]*-phone-product)"[^>]*>Product/.exec(
        loggedOut,
      );
    expect(button).not.toBeNull();
    expect(button?.[0]).toContain(`type="button"`);
    const listId = button?.[1] ?? "";
    expect(loggedOut).toMatch(new RegExp(`id="${listId}"[^>]*data-open="false"[^>]*inert=""`));
    const list = loggedOut.split(`id="${listId}"`)[1]?.split("</ul>")[0] ?? "";
    for (const item of site.nav.productItems) {
      expect(list).toContain(item.label);
      expect(list).toContain(item.line);
    }
  });

  it("rows run Product, How it works, Pricing, then Log in as a plain link; no buttons below", () => {
    const menu = loggedOut.split(/id="[^"]*-menu"/)[1] ?? "";
    const order = [site.nav.product, site.nav.howItWorks, site.nav.pricing, site.nav.logIn];
    const at = order.map((label) => menu.indexOf(label));
    expect(at.every((index) => index >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(menu).toMatch(new RegExp(`<a[^>]*href="${logInPath()}"[^>]*>${site.nav.logIn}</a>`));
    expect(menu).not.toContain(site.nav.tryForFree);
  });

  it("the folded bar has Try for free just before the menu button", () => {
    const bar = loggedOut.split("</nav>")[0] ?? "";
    const getStarted = bar.lastIndexOf(`>${site.nav.tryForFree}</a>`);
    expect(getStarted).toBeGreaterThan(-1);
    expect(getStarted).toBeLessThan(bar.indexOf(`aria-label="${site.nav.openMenu}"`));
  });

  it("signed in: Go to dashboard is the last row and the bar has no Try for free", () => {
    const signedIn = html(createElement(MarketingNav, { current: undefined, signedIn: true }));
    const menu = signedIn.split(/id="[^"]*-menu"/)[1] ?? "";
    expect(menu).toContain(site.nav.goToDashboard);
    expect(menu).not.toContain(`>${site.nav.logIn}<`);
    expect(signedIn).not.toContain(site.nav.tryForFree);
  });
});

describe("S1 menu button", () => {
  // CSS Modules are not applied in these tests, so read the rules from the stylesheet itself.
  const css = readFileSync("components/marketing/MarketingNav.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]*\.menuButton[^{}]*)\{([^}]*)\}/g)].map((match) => ({
    selector: (match[1] ?? "").trim(),
    body: match[2] ?? "",
  }));

  it("is see-through at rest and open, and only a press tints it", () => {
    const base = rules.find((rule) => rule.selector === ".menuButton");
    expect(base?.body).toMatch(/background: transparent;/);
    expect(base?.body).toMatch(/border: 0;/);
    expect(base?.body).toMatch(/transition: background-color var\(--duration-menu-press\)/);
    const filled = rules.filter((rule) => /background:/.test(rule.body) && rule !== base);
    expect(filled.map((rule) => rule.selector)).toEqual([".menuButton:active"]);
  });

  it("never fills on hover or focus, so a tap leaves no box behind", () => {
    const fills = rules.filter((rule) => /:hover|:focus/.test(rule.selector));
    for (const rule of fills) expect(rule.body).not.toMatch(/background/);
  });
});

describe("S1 nav bar background", () => {
  const css = readFileSync("components/marketing/MarketingNav.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? "";
  };

  it("is solid Warm Paper and stays at the top", () => {
    const header = rule(".header");
    expect(header).toMatch(/background: var\(--color-surface\);/);
    expect(header).toMatch(/position: sticky;/);
  });

  it("always shows its hairline, the full screen width, edge to edge, with no layout shift", () => {
    const line = rule(".header::after");
    expect(line).toMatch(/position: absolute;/);
    expect(line).toMatch(/right: 0;/);
    expect(line).toMatch(/left: 0;/);
    expect(line).toMatch(/background: var\(--color-border-card\);/);
    expect(line).not.toMatch(/(^|\s)(width|transform|opacity):/);
    expect(rule(".header")).not.toMatch(/border/);
    // It stays under the bar while the phone menu is open; the panel draws no second line.
    expect(css).not.toContain(`.header[data-menu-open="true"]::after`);
    expect(/\.phoneMenu\s*\{([^}]*)\}/.exec(css)?.[1] ?? "").not.toMatch(/border/);
  });

  it("keeps the Product dropdown white with a hairline border", () => {
    const menu = rule(".productMenu");
    expect(menu).toMatch(/background: var\(--color-surface-container-lowest\);/);
    expect(menu).toMatch(/border: var\(--border-width\) solid var\(--color-border-card\);/);
  });

  it("sizes the Product dropdown small: about 264 wide, card radius, 14 and 13 text", () => {
    const menu = rule(".productMenu");
    expect(menu).toMatch(/width: var\(--size-product-menu-width\);/);
    expect(menu).toMatch(/border-radius: var\(--radius-md\);/);
    const item = rule(".productItem");
    expect(item).toMatch(
      /padding: var\(--space-product-menu-item-block\) var\(--space-product-menu-item-inline\);/,
    );
    expect(item).toMatch(/gap: var\(--space-product-menu-item-gap\);/);
    // Title Inter Medium 14 Ink; the line Inter 13 muted.
    const title = rule(".productLabel");
    expect(title).toMatch(/font: var\(--font-body-small\);/);
    expect(title).toMatch(/font-weight: var\(--font-weight-medium\);/);
    expect(title).toMatch(/color: var\(--color-on-surface\);/);
    const line = rule(".productLine");
    expect(line).toMatch(/font: var\(--font-body-extra-small\);/);
    expect(line).toMatch(/color: var\(--color-on-surface-variant\);/);
    const tokens = readFileSync("styles/tokens.css", "utf8");
    expect(tokens).toMatch(/--size-product-menu-width: +16\.5rem;/);
    expect(tokens).toMatch(/--space-product-menu-item-block: +0\.625rem;/);
    expect(tokens).toMatch(/--space-product-menu-item-inline: +0\.875rem;/);
    expect(tokens).toMatch(/--space-product-menu-item-gap: +0\.125rem;/);
  });

  it("tints a Product item on hover and focus, Ink text, no underline, focus ring kept", () => {
    const hover = rule(".productItem:hover,\n.productItem:focus-visible");
    expect(hover).toMatch(/background: var\(--color-primary-soft\);/);
    expect(hover).toMatch(/color: var\(--color-on-surface\);/);
    expect(hover).toMatch(/text-decoration: none;/);
    expect(css).not.toMatch(/\.productItem:focus-visible[^{]*\{[^}]*outline: *(none|0)/);
  });

  it("leaves the phone menu's Product items as they were (15 and 13)", () => {
    expect(css).toMatch(/\.phoneProductLabel \{[^}]*font: var\(--font-body-medium\);/);
    expect(css).toMatch(/\.phoneProductLine \{[^}]*font: var\(--font-body-extra-small\);/);
  });
});

describe("S1 Product dropdown keys", () => {
  it("Down and Up move through the items and wrap; from the button they open at either end", () => {
    expect(productMenuFocus("ArrowDown", -1, 2)).toBe(0);
    expect(productMenuFocus("ArrowUp", -1, 2)).toBe(1);
    expect(productMenuFocus("ArrowDown", 0, 2)).toBe(1);
    expect(productMenuFocus("ArrowDown", 1, 2)).toBe(0);
    expect(productMenuFocus("ArrowUp", 0, 2)).toBe(1);
    expect(productMenuFocus("Home", 1, 2)).toBe(0);
    expect(productMenuFocus("End", 0, 2)).toBe(1);
  });

  it("ignores other keys, so Tab and Enter keep their usual jobs", () => {
    for (const key of ["Tab", "Enter", " ", "ArrowLeft", "Escape"]) {
      expect(productMenuFocus(key, 0, 2)).toBeNull();
    }
    expect(productMenuFocus("ArrowDown", -1, 0)).toBeNull();
  });
});

describe("marketing layout", () => {
  it("never lets a phone pan sideways, and keeps the sticky nav (clip, not hidden)", () => {
    const css = readFileSync("components/marketing/marketing.module.css", "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    const site = /\.site\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(site).toMatch(/overflow-x: clip;/);
    expect(site).not.toMatch(/overflow(-x)?: hidden/);
  });
});

describe("scroll position on a reload, back and forward", () => {
  /** Runs both inline scripts as a page would, after a page left at 2500 with this setting. */
  function load(type: string, { hash = "", left = "manual" } = {}) {
    const history = { scrollRestoration: left, state: { [SCROLL_STATE_KEY]: 2500 } };
    const went: unknown[] = [];
    const onLoad: (() => void)[] = [];
    const page = {
      performance: { getEntriesByType: () => [{ type }] },
      history,
      location: { hash },
      document: {
        getElementById: (id: string) =>
          id === "pricing" ? { scrollIntoView: () => went.push(id) } : null,
      },
      setTimeout: (run: () => void) => run(),
      window: {
        scrollTo: (_x: number, y: number) => went.push(y),
        addEventListener: (_name: string, run: () => void) => onLoad.push(run),
      },
    };
    runInNewContext(SCROLL_START_SCRIPT, page);
    runInNewContext(SCROLL_END_SCRIPT, page);
    onLoad.forEach((run) => run());
    return { went, after: history.scrollRestoration };
  }

  it("a reload starts at the top, or at the section in the address", () => {
    expect(load("reload")).toEqual({ went: [0], after: "auto" });
    expect(load("reload", { left: "auto" })).toEqual({ went: [0], after: "auto" });
    expect(load("reload", { hash: "#pricing" })).toEqual({ went: ["pricing"], after: "auto" });
    expect(load("reload", { hash: "#gone" })).toEqual({ went: [0], after: "auto" });
  });

  it("back and forward return to the same place, even with a #hash", () => {
    expect(load("back_forward")).toEqual({ went: [2500], after: "auto" });
    expect(load("back_forward", { hash: "#pricing" })).toEqual({ went: [2500], after: "auto" });
  });

  it("leaves the browser alone on a first visit, and when it restores the place itself", () => {
    expect(load("navigate", { left: "auto" })).toEqual({ went: [], after: "auto" });
    expect(load("back_forward", { left: "auto" })).toEqual({ went: [], after: "auto" });
  });

  it("keeps the place only while leaving, and the router's own state with it", () => {
    class FakeHistory {
      scrollRestoration: ScrollRestoration = "auto";
      state: unknown = { router: 1 };
      replaceState(state: unknown) {
        this.state = state;
      }
    }
    const history = new FakeHistory();
    const page = Object.assign(new EventTarget(), { scrollY: 1800, history });
    const stop = watchLeaving(page);
    expect(history.scrollRestoration).toBe("auto");

    page.dispatchEvent(new Event("beforeunload"));
    page.scrollY = 0;
    page.dispatchEvent(new Event("pagehide"));
    expect(history.scrollRestoration).toBe("manual");
    expect(history.state).toEqual({ router: 1, [SCROLL_STATE_KEY]: 1800 });

    // Still here after all: back to normal. An ordinary page show changes nothing.
    page.dispatchEvent(new Event("pageshow"));
    expect(history.scrollRestoration).toBe("manual");
    page.dispatchEvent(new Event("pointerdown"));
    expect(history.scrollRestoration).toBe("auto");
    page.dispatchEvent(new Event("pagehide"));
    page.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(history.scrollRestoration).toBe("auto");

    stop();
    page.dispatchEvent(new Event("beforeunload"));
    expect(history.scrollRestoration).toBe("auto");
  });

  it("the first script is first in the page and the second is last", () => {
    const shell = readFileSync("components/marketing/MarketingShell.tsx", "utf8");
    const order = ["<ReloadScrollStart />", "<SiteNav />", "<MarketingFooter />"];
    const places = [...order, "<ReloadScrollEnd />"].map((part) => shell.indexOf(part));
    expect(places[0]).toBeGreaterThan(0);
    expect(places).toEqual([...places].sort((x, y) => x - y));
  });
});

describe("S1 footer", () => {
  const footer = html(createElement(MarketingFooter, { year: 2026 }));
  const { columns } = site.footer;

  it("has the five columns in order, with Earn with Gradea under Company", () => {
    const headings = [...footer.matchAll(/<h2[^>]*>([^<]*)</g)].map((match) => match[1]);
    expect(headings).toEqual([
      columns.product.heading,
      columns.company.heading,
      columns.legal.heading,
      columns.community.heading,
      columns.comingSoon.heading,
    ]);
    const company = footer.split(columns.company.heading)[1]?.split("</ul>")[0] ?? "";
    expect(hrefOf(company, columns.company.earn)).toBe("/earn");
    expect(hrefOf(company, columns.company.howItWorks)).toBe("/how-it-works");
    expect(hrefOf(footer, columns.comingSoon.vote)).toBe("/coming-soon");
  });

  it("opens the WhatsApp channel in a new tab, and says so to screen readers", () => {
    const link = /<a[^>]*>WhatsApp channel<span[^>]*> \(opens in a new tab\)<\/span><\/a>/.exec(
      footer,
    )?.[0];
    expect(link).toContain('href="https://whatsapp.com/channel/0029Vb9l1w90VycF1ZX3wA1h"');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  });

  it("shows the copyright, the currency note and only the filled socials, in order", () => {
    expect(footer).toContain(">© 2026 Gradea<");
    expect(footer).toContain(`>${site.footer.currencyNote}<`);
    const labels = [...footer.matchAll(/<a[^>]*aria-label="Gradea on ([^"]+)"/g)].map((m) => m[1]);
    const filled = getContent("shared/socials")
      .items.filter((item) => item.visible && item.url !== "")
      .map((item) => item.name);
    expect(labels).toEqual(filled);
    expect(labels).toEqual(["LinkedIn", "TikTok", "YouTube", "X"]);
  });
});

describe("FAQ accordion", () => {
  const items = [
    { question: "Is Gradea free?", answer: "Free gives 5 General scans a month." },
    { question: "Do you keep my CV?", answer: "The original file is never kept." },
    { question: "Which files work?", answer: "PDF or DOCX, in English." },
  ];
  const markup = html(createElement(FaqAccordion, { items }));

  it("starts with every row closed, each a real button with a plus", () => {
    expect(markup.match(/<button[^>]*type="button"[^>]*aria-expanded="false"/g)).toHaveLength(3);
    expect(markup).not.toContain('aria-expanded="true"');
    expect(markup.match(/role="region"[^>]*inert=""/g)).toHaveLength(3);
    // A plus has two strokes; a minus has one. Closed rows draw the plus.
    expect(markup.match(/<path d="M12 5v14"/g)).toHaveLength(3);
  });

  it("keeps every answer in the HTML while closed (for search and the FAQ data)", () => {
    for (const item of items) expect(markup).toContain(`>${item.answer}<`);
  });

  it("one row open at a time: opening another closes the first, pressing the open row closes it", () => {
    // Open one row.
    let open = toggleRow(null, 1);
    expect(open).toBe(1);
    // Open another: the first is closed, only the new one is open.
    open = toggleRow(open, 2);
    expect(open).toBe(2);
    expect(open === 1).toBe(false);
    // Press the open row: every row is closed again.
    open = toggleRow(open, 2);
    expect(open).toBeNull();
    // And from all closed, any row opens.
    expect(toggleRow(open, 0)).toBe(0);
  });
});

describe("motion helpers", () => {
  it("types about 30ms a character and ends on the full text", () => {
    expect(typedText("Paste here", 0)).toBe("");
    expect(typedText("Paste here", 30)).toBe("P");
    expect(typedText("Paste here", 89)).toBe("Pa");
    expect(typedText("Paste here", 10_000)).toBe("Paste here");
    expect(typedText("₦4,000", 60)).toBe("₦4");
  });

  it("starts when about half visible, tall blocks included", () => {
    const entry = (ratio: number, height: number, screen: number, on = true) => ({
      isIntersecting: on,
      intersectionRatio: ratio,
      intersectionRect: { height },
      rootBounds: { height: screen },
    });
    expect(halfVisible(entry(0.49, 200, 900))).toBe(false);
    expect(halfVisible(entry(0.5, 200, 900))).toBe(true);
    expect(halfVisible(entry(0.3, 450, 900))).toBe(true); // a block twice the screen's height
    expect(halfVisible(entry(0.6, 200, 900, false))).toBe(false);
  });

  it("staggers items in a group 0.08s apart", () => {
    expect([0, 1, 2].map(revealDelay)).toEqual([0, 80, 160]);
  });

  it("a reveal waits on the server; a typing text keeps its whole text for screen readers", () => {
    expect(html(createElement(Reveal, null, "Hello"))).toContain('data-reveal="waiting"');
    const typing = html(createElement(TypingText, { text: "Paste the job description here" }));
    expect(typing).toMatch(/class="[^"]*visuallyHidden[^"]*">Paste the job description here</);
    expect(typing).toContain('data-typing="waiting"');
  });
});
