import { createElement, isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AutoFixPopup, LineCard, TrialCard } from "../components/results/AutoFix";
import { GetProPopup } from "../components/results/GetPro";
import { MagicWriteLockedPopup } from "../components/results/MagicWrite";
import { getContent } from "../lib/content";
import { autoFixButton, autoFixOutcome, freeTrial, type AutoFixLine } from "../lib/scan/autofix";

// Phase 6 (Build Plan): the Free AutoFix trial and B7 Get PRO. The page is rendered to markup
// here, so a press is tested by calling the button's own handler from the rendered elements.

const results = getContent("app/results");
const autofix = getContent("app/autofix");
const getPro = getContent("app/get-pro").popover;
const html = (element: ReactElement) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");

const line: AutoFixLine = {
  lineId: "e0",
  meta: "Experience, Product Designer at Acme",
  text: "Responsible for the checkout flow.",
  category: "impact_achievements",
};

/** Every element in a rendered tree whose props match, looking through children only. */
function find(node: unknown, match: (props: Record<string, unknown>) => boolean): unknown[] {
  if (Array.isArray(node)) return node.flatMap((child: unknown) => find(child, match));
  if (typeof node !== "object" || node === null) return [];
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  const props = node.props;
  const own = match(props) ? [props] : [];
  return [...own, ...find(props.children, match)];
}

/** Presses the one button the matcher finds, as a click on it would, with that button. */
function press(node: unknown, match: (props: Record<string, unknown>) => boolean, target: object) {
  const found = find(node, match);
  expect(found).toHaveLength(1);
  const props = found[0];
  if (typeof props !== "object" || props === null || !("onClick" in props)) {
    throw new Error("no button to press");
  }
  const onClick = props.onClick;
  if (typeof onClick !== "function") throw new Error("the button has no click handler");
  onClick({ currentTarget: target });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("an unused trial", () => {
  it("shows Try AutoFix free with Pick a line, and every Free line gets its AutoFix button", () => {
    const card = html(
      createElement(TrialCard, { trial: "available", onSeePlans: () => undefined }),
    );
    expect(card).toContain(`>${results.leftRail.autofixTrial.available.title}<`);
    expect(card).toContain(results.leftRail.autofixTrial.available.body);
    expect(card).toContain(`>${results.leftRail.autofixTrial.available.pickLine}<`);
    expect(freeTrial([], false, false)).toBe("available");
    expect(autoFixButton("free", "available")).toBe("ready");
  });

  it("Pick a line scrolls to the first flagged line's AutoFix button and focuses it", () => {
    const button = { scrollIntoView: vi.fn(), focus: vi.fn() };
    const querySelector = vi.fn(() => button);
    for (const reduced of [false, true]) {
      button.scrollIntoView.mockClear();
      vi.stubGlobal("document", { querySelector });
      vi.stubGlobal("window", { matchMedia: () => ({ matches: reduced }) });
      const card = TrialCard({ trial: "available", onSeePlans: () => undefined });
      press(card, (props) => props.children !== undefined && props.type === "button", {});
      expect(querySelector).toHaveBeenCalledWith("[data-autofix='ready']");
      // Instant with reduced motion (design-system-rules section 7).
      expect(button.scrollIntoView).toHaveBeenCalledWith({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
      expect(button.focus).toHaveBeenCalledWith({ preventScroll: true });
    }
  });
});

describe("picking a line and confirming (C3)", () => {
  it("asks Use your free AutoFix? for the picked line, with Rewrite this line and Cancel", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const popup = html(
      createElement(AutoFixPopup, {
        scanSessionId: "scan1",
        line,
        plan: "free",
        confirmFirst: true,
        onDraftShown: () => undefined,
        onTrialUsed: () => undefined,
        onApproved: () => undefined,
        onDontKnow: () => undefined,
        onClose: () => undefined,
        initialStep: { kind: "confirm" },
      }),
    );
    expect(popup).toContain(`>${autofix.trialConfirm.title}<`);
    expect(popup).toContain(line.text);
    expect(popup).toContain(`>${autofix.trialConfirm.rewrite}<`);
    expect(popup).toContain(`>${autofix.trialConfirm.cancel}<`);
    // Nothing is sent until Rewrite this line is pressed.
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("a failed draft keeps the trial (C6)", () => {
  it("503 autofix_failed is the C6 screen, says the try was not used, and leaves it available", () => {
    expect(autoFixOutcome({ kind: "error", code: "autofix_failed" })).toEqual({
      kind: "failed",
      trySpent: false,
    });
    const popup = html(
      createElement(AutoFixPopup, {
        scanSessionId: "scan1",
        line,
        plan: "free",
        confirmFirst: false,
        onDraftShown: () => undefined,
        onTrialUsed: () => undefined,
        onApproved: () => undefined,
        onDontKnow: () => undefined,
        onClose: () => undefined,
        initialStep: { kind: "failed" },
      }),
    );
    expect(popup).toContain("This didn't use your free try.");
    // Only a shown draft spends it: no change and no draft here means still available.
    expect(freeTrial([], false, false)).toBe("available");
  });
});

describe("the used trial (C4 Applied) and B7 Get PRO", () => {
  it("the used card's See PRO plans opens B7 with the button that was pressed", () => {
    const onSeePlans = vi.fn();
    const card = TrialCard({ trial: "used", onSeePlans });
    const markup = html(card);
    expect(markup).toContain(`>${results.leftRail.autofixTrial.used.title}<`);
    expect(markup).toContain(`>${results.leftRail.autofixTrial.used.body}<`);
    const opener = { id: "see-plans" };
    press(card, (props) => props["aria-haspopup"] === "dialog", opener);
    expect(onSeePlans).toHaveBeenCalledWith(opener);
  });

  it("a locked AutoFix button opens B7, and a changed line shows Updated in your CV copy", () => {
    expect(autoFixButton("free", "used")).toBe("locked");
    const onLocked = vi.fn();
    const onAutoFix = vi.fn();
    const props = {
      line,
      reason: "Says what you did, not what changed.",
      pressed: false,
      describedBy: "show-on-cv",
      onSelect: () => undefined,
      button: "locked" as const,
      onAutoFix,
      onLocked,
    };
    const locked = LineCard({ ...props, changedText: undefined });
    expect(html(locked)).toContain(`aria-label="${results.middleDetail.autofixLocked}"`);
    const opener = { id: "locked" };
    press(locked, (item) => item["data-autofix"] === "locked", opener);
    expect(onLocked).toHaveBeenCalledWith(opener);
    expect(onAutoFix).not.toHaveBeenCalled();

    // The line the try fixed: its new text and the check line, with no button.
    const fixed = html(LineCard({ ...props, changedText: "Cut checkout drop-off by 18%." }));
    expect(fixed).toContain(results.middleDetail.updated);
    expect(fixed).not.toContain('data-autofix="locked"');
  });

  it("C9's Unlock with PRO is a link straight to the plan picker, with no B7, and Maybe later stays", () => {
    const markup = html(MagicWriteLockedPopup({ onClose: () => undefined }));
    expect(markup).toContain(getContent("app/magic-write").locked.later);
    expect(markup).toMatch(
      /<a class="[^"]*primary[^"]*unlockLink[^"]*" href="\/billing\/plans">Unlock with PRO<\/a>/,
    );
    expect(markup).not.toContain('aria-haspopup="dialog"');
    expect(markup).not.toContain(getContent("app/get-pro").popover.seePlans);
  });

  it("B7 lists what PRO adds, with See PRO plans going to E1, no price and no offer counter", () => {
    const popup = html(createElement(GetProPopup, { onClose: () => undefined }));
    expect(popup).toContain('role="dialog"');
    expect(popup).toContain('aria-modal="true"');
    expect(popup).toContain('aria-labelledby="get-pro-title"');
    expect(popup).toContain(`id="get-pro-title"`);
    expect(popup).toContain(`>${getPro.title}<`);
    for (const benefit of getPro.benefits) expect(popup).toContain(benefit);
    expect(popup).toMatch(
      new RegExp(`<a class="[^"]*seePlans[^"]*" href="/billing/plans">${getPro.seePlans}</a>`),
    );
    expect(popup).not.toContain("disabled");
    // Prices and the launch offer come with Phase 7 billing, from the server, never typed in.
    expect(popup).not.toMatch(/₦|\$\d|spots left|Launch offer/);
  });
});
