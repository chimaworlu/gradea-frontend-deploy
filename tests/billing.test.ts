import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "../app/sitemap";
import { metadata as orderMetadata } from "../app/billing/order/page";
import { metadata as plansMetadata } from "../app/billing/plans/page";
import { metadata as returnMetadata } from "../app/billing/confirming/[reference]/page";
import { OrderBody } from "../components/billing/OrderSummaryScreen";
import { Confirming, SettledView } from "../components/billing/PaymentReturnScreen";
import { PickerBody } from "../components/billing/PlanPickerScreen";
import type { ApiResult } from "../lib/api/client";
import type {
  AuthUser,
  BillingPaymentStatusResponse,
  BillingQuoteResponse,
} from "../lib/api/shared";
import {
  checkPayment,
  CONFIRMING_PATH,
  currencyForRegion,
  currentPlanFrom,
  orderSummary,
  planPicker,
  pollDelay,
  startCheckout,
  watchPayment,
  type PaymentCheck,
} from "../lib/billing";
import {
  PAYMENT_STATUS_POLL,
  PAYMENT_TAKING_LONGER_SECONDS,
  PAYMENT_WAIT_LIMIT_MINUTES,
} from "../lib/config";
import { getContent } from "../lib/content";

// E1 to E5 (Build Plan Phase 7). Fake backend answers only, never a real payment or key.

const ROOT = join(__dirname, "..");
const text = getContent("app/billing");
/** As React writes it into HTML. */
const escaped = (value: string) => value.replaceAll("'", "&#x27;");

const user: AuthUser = {
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
  subscription_status: "free",
  subscription_plan: null,
  subscription_expires_at: null,
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  created_at: "2026-11-01T00:00:00.000Z",
};

const proUser: AuthUser = {
  ...user,
  subscription_status: "pro",
  subscription_plan: "monthly",
  subscription_expires_at: "2026-12-10T12:00:00.000Z",
};

/** Odd amounts on purpose: a page that worked anything out would not show these. */
const quote: BillingQuoteResponse = {
  plan: "monthly",
  currency: "NGN",
  is_renew: false,
  renews_automatically: false,
  plan_price: 400000,
  launch_offer_discount: null,
  processing_fee_note: true,
  total_before_fee: 123456,
  period_starts_at: "2026-12-13T10:00:00.000Z",
  period_ends_at: "2027-01-12T10:00:00.000Z",
};

const ok = <T>(data: T): ApiResult<T> => ({ kind: "ok", data });

describe("E1 Plan picker", () => {
  it("starts in naira with the four plans, each one chosen on E2, and no offer while it is off", () => {
    const picker = planPicker({ currency: "NGN", offerLive: false, spotsLeft: null });
    expect(picker.lead).toBe("Pick the plan that fits you. You pay once and nothing renews.");
    expect(picker.cards.map((card) => [card.name, card.caption, card.price])).toEqual([
      ["Day Pass", "One day, no renewal", "₦900"],
      ["Weekly", "One week, no renewal", "₦1,500"],
      ["Monthly", "30 days, no renewal", "₦4,000"],
      ["3-Month", "90 days, no renewal", "₦9,000"],
    ]);
    expect(picker.cards[3]?.notes).toEqual(["₦3,000 a month"]);
    expect(picker.cards.every((card) => card.tag === undefined)).toBe(true);
    expect(picker.cards[2]?.action).toEqual({
      kind: "link",
      href: "/billing/order?plan=monthly",
      label: "Choose Monthly",
      renew: false,
    });
    expect(picker.spotsLine).toBeUndefined();
    expect(picker.footnote).toBe("Purchases are non-refundable.");
  });

  it("shows the naira launch offer only when it is live, and the spots line only with a real count", () => {
    const withOffer = planPicker({ currency: "NGN", offerLive: true, spotsLeft: null });
    const monthly = withOffer.cards[2];
    expect(monthly?.tag?.label).toBe("Launch offer");
    expect(monthly?.price).toBe("₦2,000");
    expect(monthly?.notes).toEqual(["50% off your first payment. Usually ₦4,000."]);
    expect(withOffer.cards[3]?.notes).toEqual(["50% off your first payment. Usually ₦9,000."]);
    expect(withOffer.cards[0]?.tag).toBeUndefined();
    expect(withOffer.spotsLine).toBeUndefined();
    expect(planPicker({ currency: "NGN", offerLive: true, spotsLeft: 14 }).spotsLine).toBe(
      "14 of 20 launch-offer spots left.",
    );
    // Off: no count is shown even if one is known.
    expect(planPicker({ currency: "NGN", offerLive: false, spotsLeft: 14 }).spotsLine).toBe(
      undefined,
    );
  });

  it("keeps the dollar wording, with the dollar offer hidden until its prices are decided", () => {
    const picker = planPicker({ currency: "USD", offerLive: true, spotsLeft: 14 });
    expect(picker.lead).toBe("Pick the plan that fits you. Cancel renewal any time.");
    expect(picker.cards.map((card) => card.caption)).toEqual([
      "One day, no renewal",
      "One week, no renewal",
      "Renews every month",
      "Renews every 3 months",
    ]);
    expect(picker.cards.map((card) => card.price)).toEqual(["$2.99", "$4.99", "$9.99", "$24.99"]);
    expect(picker.cards.every((card) => card.tag === undefined)).toBe(true);
    expect(picker.spotsLine).toBeUndefined();
    expect(picker.footnote).toBe(
      "Purchases are non-refundable. Cancel renewal any time and keep PRO until your period ends.",
    );
  });

  it("while PRO is on a naira plan: Renew on that plan, every other plan waits, no offer", () => {
    const current = currentPlanFrom(
      { plan: "monthly", endsAt: "2026-12-10T12:00:00.000Z" },
      ok({ ...quote, is_renew: true }),
    );
    expect(current).toEqual({
      plan: "monthly",
      endsAt: "2026-12-10T12:00:00.000Z",
      currency: "NGN",
      renews: false,
    });
    if (current === undefined) return;
    const picker = planPicker({ currency: "NGN", current, offerLive: true, spotsLeft: 14 });
    expect(picker.cards.map((card) => card.plan)).toEqual([
      "day_pass",
      "weekly",
      "monthly",
      "three_month",
    ]);
    const [dayPass, weekly, monthly, threeMonth] = picker.cards;
    expect(monthly?.tag?.label).toBe("Your plan");
    expect(monthly?.price).toBe("₦4,000");
    expect(monthly?.notes).toEqual(["Ends on 10 Dec 2026"]);
    expect(monthly?.action).toEqual({
      kind: "link",
      href: "/billing/order?plan=monthly",
      label: "Renew",
      renew: true,
    });
    for (const card of [dayPass, weekly, threeMonth]) {
      expect(card?.action).toEqual({ kind: "disabled", label: "After your plan ends" });
      expect(card?.waiting).toBe(true);
    }
    expect(picker.cards.some((card) => card.tag?.kind === "offer")).toBe(false);
    expect(picker.spotsLine).toBeUndefined();
  });

  it("while PRO is on a dollar plan that renews itself: a switched-off Current plan", () => {
    const current = currentPlanFrom(
      { plan: "monthly", endsAt: "2026-12-10T12:00:00.000Z" },
      { kind: "error", code: "plan_renews_itself" },
    );
    expect(current?.renews).toBe(true);
    if (current === undefined) return;
    const monthly = planPicker({
      currency: "USD",
      current,
      offerLive: false,
      spotsLeft: null,
    }).cards.find((card) => card.plan === "monthly");
    expect(monthly?.notes).toEqual(["Renews on 10 Dec 2026"]);
    expect(monthly?.action).toEqual({ kind: "disabled", label: "Current plan" });
  });

  it("shows the Day Pass greyed while a longer plan is on (a naira Weekly, as reported)", () => {
    const picker = planPicker({
      currency: "NGN",
      current: {
        plan: "weekly",
        endsAt: "2026-12-20T10:00:00.000Z",
        currency: "NGN",
        renews: false,
      },
      offerLive: false,
      spotsLeft: null,
    });
    expect(picker.cards.map((card) => [card.plan, card.action.label, card.tag?.label])).toEqual([
      ["day_pass", "After your plan ends", undefined],
      ["weekly", "Renew", "Your plan"],
      ["monthly", "After your plan ends", undefined],
      ["three_month", "After your plan ends", undefined],
    ]);
    // Greyed and switched off, never a link to buy it (the server refuses that checkout too).
    expect(picker.cards[0]?.action).toEqual({ kind: "disabled", label: "After your plan ends" });
    expect(picker.cards[0]?.waiting).toBe(true);
    expect(picker.cards[0]?.price).toBe("₦900");
  });

  it("keeps the current-plan card with Renew when the current plan is the Day Pass", () => {
    const picker = planPicker({
      currency: "NGN",
      current: {
        plan: "day_pass",
        endsAt: "2026-12-14T10:00:00.000Z",
        currency: "NGN",
        renews: false,
      },
      offerLive: false,
      spotsLeft: null,
    });
    expect(picker.cards.map((card) => [card.plan, card.action.label, card.tag?.label])).toEqual([
      ["day_pass", "Renew", "Your plan"],
      ["weekly", "After your plan ends", undefined],
      ["monthly", "After your plan ends", undefined],
      ["three_month", "After your plan ends", undefined],
    ]);
    expect(picker.cards[0]?.action).toEqual({
      kind: "link",
      href: "/billing/order?plan=day_pass",
      label: "Renew",
      renew: true,
    });
  });

  it("asks again (no guess) when the server's Renew answer did not arrive", () => {
    const active = { plan: "monthly" as const, endsAt: "2026-12-10T12:00:00.000Z" };
    expect(currentPlanFrom(active, { kind: "network" })).toBeUndefined();
    expect(currentPlanFrom(active, { kind: "error", code: "internal_error" })).toBeUndefined();
  });

  it("follows the server's region for the currency, with no switch on the page", () => {
    expect(currencyForRegion("nigeria")).toBe("NGN");
    expect(currencyForRegion("international")).toBe("USD");
    const html = renderToStaticMarkup(
      createElement(PickerBody, {
        picker: planPicker({ currency: "NGN", offerLive: false, spotsLeft: null }),
      }),
    );
    expect(html).not.toMatch(/>USD<|>NGN</);
    expect(html).toContain("PRO includes");
    expect(html.match(/<li class="[^"]*card/g)).toHaveLength(4);
  });
});

describe("E2 Order summary", () => {
  it("shows the server's amounts as they are, with no fee amount and no offer line without one", () => {
    const summary = orderSummary(quote);
    expect(summary.caption).toBe("30 days. One payment, no renewal.");
    expect(summary.lines).toEqual([{ label: "Monthly plan", amount: "₦4,000", offer: false }]);
    expect(summary.total).toBe("₦1,234.56");
    expect(summary.totalLabel).toBe("Total before fee");
    expect(summary.feeNote).toBe(
      "A small processing fee is added on the payment page, depending on how you pay.",
    );
    expect(summary.term).toBe("Your plan lasts 30 days and does not renew.");
    expect(summary.paysWith).toBe("You'll pay securely with Bachs, by card or bank transfer.");
    expect(summary.offerTag).toBeUndefined();
  });

  it("adds the green launch offer line only when the quote has a discount", () => {
    const summary = orderSummary({ ...quote, launch_offer_discount: 200000 });
    expect(summary.offerTag).toBe("Launch offer");
    expect(summary.lines[1]).toEqual({
      label: "Launch offer, 50% off your first payment",
      amount: `${String.fromCharCode(0x2212)}₦2,000`,
      offer: true,
    });
    const html = renderToStaticMarkup(
      createElement(OrderBody, { summary, paying: false, error: undefined, onContinue: () => {} }),
    );
    expect(html).toMatch(/class="[^"]*offerLine[^"]*" data-offer="true"/);
    expect(html).toContain(">Continue to payment<");
    expect(html).not.toMatch(/Processing fee</);
  });

  it("says when a dollar plan renews and for how much, from the quote", () => {
    const summary = orderSummary({
      ...quote,
      currency: "USD",
      renews_automatically: true,
      plan_price: 999,
      total_before_fee: 999,
    });
    expect(summary.caption).toBe("Renews every month. Cancel renewal any time.");
    expect(summary.term).toBe(
      "Your plan renews on 12 Jan 2027 for $9.99. Cancel renewal any time and keep PRO until your period ends.",
    );
    expect(summary.paysWith).toBe("You'll pay securely with Bachs by card.");
  });

  it("sends only the plan to checkout, never an amount or currency", async () => {
    const sent: unknown[] = [];
    const fetchFn: typeof fetch = async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({ reference: "ref_1", checkout_url: "https://pay.example.test/c/1" }),
        { status: 200 },
      );
    };
    const answer = await startCheckout("three_month", fetchFn);
    expect(answer.kind).toBe("ok");
    expect(sent).toEqual([{ plan: "three_month" }]);
  });

  it("locks the button while the payment starts", () => {
    const html = renderToStaticMarkup(
      createElement(OrderBody, {
        summary: orderSummary(quote),
        paying: true,
        error: undefined,
        onContinue: () => {},
      }),
    );
    expect(html).toMatch(/disabled="" aria-busy="true">Taking you to payment</);
  });
});

describe("E3 to E5 after Bachs", () => {
  const status =
    (value: BillingPaymentStatusResponse["status"]) =>
    async (): Promise<ApiResult<BillingPaymentStatusResponse>> =>
      ok({ status: value });
  const steps = (
    value: BillingPaymentStatusResponse["status"],
    me: AuthUser,
    renew: ApiResult<BillingQuoteResponse> = ok(quote),
  ) => ({
    fetchStatus: status(value),
    fetchMe: async () => ok({ user: me }),
    fetchQuote: async () => renew,
  });

  it("never shows success from the return alone: the server must say success and the account PRO", async () => {
    expect(await checkPayment("ref_1", steps("pending", proUser))).toEqual({ kind: "pending" });
    // The payment says success but the webhook has not switched PRO on yet: keep waiting.
    expect(await checkPayment("ref_1", steps("success", user))).toEqual({ kind: "pending" });
    expect(await checkPayment("ref_1", steps("success", proUser))).toEqual({
      kind: "success",
      line: "Your Monthly plan is on until 10 Dec 2026. You can see this payment on your Billing page.",
    });
  });

  it("says a dollar plan that renews itself renews, and shows E5 for a failed payment", async () => {
    expect(
      await checkPayment(
        "ref_1",
        steps("success", proUser, { kind: "error", code: "plan_renews_itself" }),
      ),
    ).toEqual({
      kind: "success",
      line: "Your Monthly plan is on and renews on 10 Dec 2026. You can see this payment on your Billing page.",
    });
    expect(await checkPayment("ref_1", steps("failed", proUser))).toEqual({ kind: "failed" });
  });

  it("keeps waiting on a network or server problem, never calls it a failure", async () => {
    const base = steps("pending", proUser);
    expect(
      await checkPayment("ref_1", { ...base, fetchStatus: async () => ({ kind: "network" }) }),
    ).toEqual({ kind: "pending" });
    expect(
      await checkPayment("ref_1", {
        ...base,
        fetchStatus: async () => ({ kind: "error", code: "internal_error" }),
      }),
    ).toEqual({ kind: "pending" });
    expect(
      await checkPayment("ref_1", {
        ...base,
        fetchStatus: async () => ({ kind: "error", code: "not_found" }),
      }),
    ).toEqual({ kind: "notFound" });
  });

  it("backs off between checks and never past the cap", () => {
    expect(pollDelay(0)).toBe(PAYMENT_STATUS_POLL.first);
    expect(pollDelay(1)).toBeGreaterThan(pollDelay(0));
    expect(pollDelay(50)).toBe(PAYMENT_STATUS_POLL.max);
  });

  it("shows the taking longer line with Check again and Contact us", () => {
    const html = renderToStaticMarkup(
      createElement(Confirming, {
        takingLonger: true,
        ended: false,
        checking: false,
        onCheckAgain: () => {},
      }),
    );
    expect(html).toContain(escaped(text.confirming.takingLonger));
    expect(html).toContain(">Check again<");
    expect(html).toContain('href="/contact"');
    expect(
      renderToStaticMarkup(
        createElement(Confirming, {
          takingLonger: false,
          ended: false,
          checking: false,
          onCheckAgain: () => {},
        }),
      ),
    ).not.toContain(escaped(text.confirming.takingLonger));
  });

  it("ends calmly at the limit: a still navy information icon, the end wording and three ways on", () => {
    const html = renderToStaticMarkup(
      createElement(Confirming, {
        takingLonger: true,
        ended: true,
        checking: false,
        onCheckAgain: () => {},
      }),
    );
    expect(html).toContain(escaped(text.confirming.ended.heading));
    expect(html).toContain(escaped(text.confirming.ended.body));
    // The "taking longer" line and the spinner are gone, and nothing is red.
    expect(html).not.toContain(escaped(text.confirming.takingLonger));
    expect(html).not.toContain(escaped(text.confirming.heading) + "<");
    expect(html).not.toMatch(/spin|failedIcon/);
    expect(html).toContain('<path d="M12 16v-4"></path>');
    // One button (outline), then Choose a plan and Contact us as links.
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toMatch(/<button type="button" class="[^"]*outline[^"]*">Check again<\/button>/);
    expect(html).toMatch(/href="\/billing\/plans">Choose a plan</);
    expect(html).toMatch(/href="\/contact">Contact us</);
  });

  it("E4 goes to the Dashboard, and E5's Try again to the plan picker (nothing kept in the browser)", () => {
    const success = renderToStaticMarkup(
      createElement(SettledView, { settled: { kind: "success", line: "Your plan is on." } }),
    );
    expect(success).toMatch(/href="\/dashboard">Go to my dashboard</);
    const failed = renderToStaticMarkup(
      createElement(SettledView, { settled: { kind: "failed" } }),
    );
    expect(failed).toMatch(/href="\/billing\/plans">Try again</);
  });

  it("E5 says nothing was charged, with Try again and Choose another plan", () => {
    const html = renderToStaticMarkup(createElement(SettledView, { settled: { kind: "failed" } }));
    expect(html).toContain("We couldn&#x27;t take your payment");
    expect(html).toContain("You were not charged.");
    expect(html).toContain(">Try again<");
    expect(html).toContain(">Choose another plan<");
  });
});

describe("Billing pages", () => {
  it("are private: noindex, and not in the sitemap", () => {
    for (const metadata of [plansMetadata, orderMetadata, returnMetadata]) {
      expect(metadata.robots).toEqual({ index: false, follow: false });
    }
    expect(sitemap().some(({ url }) => new URL(url).pathname.startsWith("/billing"))).toBe(false);
  });

  it("come back where the backend sends them (CHECKOUT_RETURN_PATH)", () => {
    expect(CONFIRMING_PATH).toBe("/billing/confirming");
  });

  it("use the plain app nav, and no page grants PRO or sends an amount", () => {
    for (const file of [
      "PlanPickerScreen.tsx",
      "OrderSummaryScreen.tsx",
      "PaymentReturnScreen.tsx",
    ]) {
      const source = readFileSync(join(ROOT, "components", "billing", file), "utf8");
      expect(source).toMatch(/<AppTopBar\s+variant="plain"/);
      expect(source).not.toMatch(/subscription_status\s*[:=]\s*"pro"|total_before_fee\s*[,}]/);
    }
  });

  it("keeps the copy free of em dashes, colons and semicolons", () => {
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (value !== null && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk(text);
    const banned = new RegExp(`[${String.fromCharCode(0x2014)};:]`);
    expect(strings.filter((value) => banned.test(value))).toEqual([]);
  });
});

describe("E3 waiting time", () => {
  afterEach(() => vi.useRealTimers());

  const LIMIT = PAYMENT_WAIT_LIMIT_MINUTES * 60 * 1000;

  /** A watch whose checks all answer with `state.answer` (pending until a test changes it). */
  function start() {
    vi.useFakeTimers();
    const state: { answer: PaymentCheck } = { answer: { kind: "pending" } };
    const times: number[] = [];
    const events: string[] = [];
    const started = Date.now();
    const watch = watchPayment({
      check: async () => {
        times.push(Date.now() - started);
        return state.answer;
      },
      onSettled: (answer) => events.push(answer.kind),
      onTakingLonger: () => events.push("longer"),
      onEnded: () => events.push("ended"),
    });
    return { watch, state, times, events };
  }

  it("defaults to 10 minutes", () => {
    expect(PAYMENT_WAIT_LIMIT_MINUTES).toBe(10);
  });

  it("keeps the check pattern and the 60 second stage, then ends at the limit and stops checking", async () => {
    const { watch, times, events } = start();
    // The same backoff as before: at once, then pollDelay(0), pollDelay(1) and so on.
    const expected = [0];
    for (let n = 0; (expected.at(-1) ?? 0) + pollDelay(n) < LIMIT; n += 1) {
      expected.push((expected.at(-1) ?? 0) + pollDelay(n));
    }
    await vi.advanceTimersByTimeAsync(PAYMENT_TAKING_LONGER_SECONDS * 1000 - 1);
    expect(events).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual(["longer"]);

    await vi.advanceTimersByTimeAsync(LIMIT - PAYMENT_TAKING_LONGER_SECONDS * 1000 - 1);
    expect(events).toEqual(["longer"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual(["longer", "ended"]);
    expect(times).toEqual(expected);

    // Nothing more is asked after the end, however long the page stays open.
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(times).toEqual(expected);
    watch.stop();
  });

  it("Check again after the end makes one check and does not start waiting again", async () => {
    const { watch, times, events } = start();
    await vi.advanceTimersByTimeAsync(LIMIT);
    const before = times.length;
    // Two quick clicks share one check.
    await Promise.all([watch.checkAgain(), watch.checkAgain()]);
    expect(times).toHaveLength(before + 1);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(times).toHaveLength(before + 1);
    expect(events).toEqual(["longer", "ended"]);
    watch.stop();
  });

  it("moves on to E4 or E5 when Check again after the end finds a result", async () => {
    for (const result of [
      { kind: "success", line: "Your plan is on." },
      { kind: "failed" },
    ] as const) {
      const { watch, state, times, events } = start();
      await vi.advanceTimersByTimeAsync(LIMIT);
      state.answer = result;
      await watch.checkAgain();
      expect(events).toEqual(["longer", "ended", result.kind]);
      // Settled: nothing more is asked.
      const after = times.length;
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
      expect(times).toHaveLength(after);
      watch.stop();
    }
  });

  it("a result before the limit settles at once and the end state never comes", async () => {
    const { watch, state, events } = start();
    await vi.advanceTimersByTimeAsync(30 * 1000);
    state.answer = { kind: "success", line: "Your plan is on." };
    await vi.advanceTimersByTimeAsync(LIMIT);
    expect(events).toEqual(["success"]);
    watch.stop();
  });
});
