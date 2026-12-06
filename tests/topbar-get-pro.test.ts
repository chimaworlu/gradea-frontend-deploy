import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, createRef, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GetProPopup, placeUnder, TopBarGetPro } from "../components/results/GetPro";
import { MoreMenu } from "../components/results/MoreMenu";
import { getContent } from "../lib/content";

// The top bar's Get PRO for Free (B7 frames, Build Plan Phase 6 follow-up). The page is rendered
// to markup here, so a press is tested by calling the button's own handler.

const ROOT = join(__dirname, "..");
const label = getContent("app/rescore").topBar.getPro;
const read = (...path: string[]) => readFileSync(join(ROOT, ...path), "utf8");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the top bar's Get PRO", () => {
  it("shows for Free as a navy button that opens a dialog, and never for PRO or signed out", () => {
    const free = renderToStaticMarkup(
      createElement(TopBarGetPro, { plan: "free", open: false, onOpen: () => undefined }),
    );
    expect(free).toMatch(new RegExp(`<button[^>]*aria-haspopup="dialog"[^>]*>${label}</button>`));
    expect(free).toContain('aria-expanded="false"');
    expect(free).not.toContain("disabled");
    for (const plan of ["pro", "none"] as const) {
      expect(TopBarGetPro({ plan, open: false, onOpen: () => undefined })).toBeNull();
    }
  });

  it("pressing it opens B7 with that button, so focus can go back to it", () => {
    const onOpen = vi.fn();
    const button = TopBarGetPro({ plan: "free", open: false, onOpen });
    if (!isValidElement<{ onClick: (event: { currentTarget: object }) => void }>(button)) {
      throw new Error("no button");
    }
    const opener = { id: "get-pro" };
    button.props.onClick({ currentTarget: opener });
    expect(onOpen).toHaveBeenCalledWith(opener);
  });

  it("sits after Re-score on the live results bar only, not on saved copies", () => {
    const bar = read("components", "results", "ResultsTopBar.tsx");
    expect(bar.indexOf("{rescore}")).toBeLessThan(bar.indexOf("{getPro}"));
    expect(bar).toMatch(/<GetProPopup\s+anchor=\{getProFrom\}/);
    expect(read("components", "history", "HistoricalReviewScreen.tsx")).not.toContain("GetPro");
  });
});

describe("Get PRO on phones", () => {
  it("leaves the bar under 640 wide, so the logo keeps its size, and joins the ... menu there", () => {
    const css = read("components", "results", "rescore.module.css");
    const phone = css.slice(css.indexOf("@media (width < 640px)"));
    expect(phone).toMatch(/\.getPro\.getPro \{\s*display: none;/);
    expect(read("lib", "use-phone.ts")).toContain(`"(width < 640px)"`);
    // Off a phone (and on the server) the menu has no Get PRO: the bar has its own button.
    const menu = renderToStaticMarkup(
      createElement(MoreMenu, {
        onFeedback: () => undefined,
        onGetPro: () => undefined,
        button: createRef<HTMLButtonElement>(),
        initiallyOpen: true,
      }),
    );
    expect(menu).not.toContain(`>${label}<`);
    expect(read("components", "results", "ResultsTopBar.tsx")).toContain(
      `onGetPro={plan === "free" ? setGetProFrom : undefined}`,
    );
  });
});

describe("B7 anchored under Get PRO on desktop", () => {
  const anchor = {
    getBoundingClientRect: () => ({ bottom: 52, right: 1304 }),
  };

  it("hangs under the button's bottom edge, lined up with its right edge", () => {
    vi.stubGlobal("document", { documentElement: { clientWidth: 1440 } });
    expect(placeUnder(anchor)).toEqual({ "--get-pro-top": "52px", "--get-pro-right": "136px" });
  });

  it("is a popover only with an anchor and only from 1024 wide; elsewhere it stays centred", () => {
    const anchored = renderToStaticMarkup(
      createElement(GetProPopup, { onClose: () => undefined, anchor }),
    );
    const centred = renderToStaticMarkup(createElement(GetProPopup, { onClose: () => undefined }));
    expect(anchored).toMatch(/class="[^"]*anchored/);
    expect(centred).not.toMatch(/class="[^"]*anchored/);
    const css = read("components", "results", "get-pro.module.css");
    const desktop = css.slice(css.indexOf("@media (width >= 1024px)"));
    expect(desktop).toContain(".anchored .popup.popup");
    expect(desktop).toMatch(/top: calc\(var\(--get-pro-top[^;]*\+ var\(--space-8\)\)/);
    expect(desktop).toMatch(/right: var\(--get-pro-right/);
    // Still the same B7: nothing priced and no offer counter (Build Plan Phase 7).
    expect(anchored).not.toMatch(/₦|\$\d|spots left|Launch offer/);
  });
});
