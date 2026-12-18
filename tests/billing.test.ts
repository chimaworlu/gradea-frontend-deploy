import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "../app/sitemap";
import { metadata as orderMetadata } from "../app/billing/order/page";
import { metadata as plansMetadata } from "../app/billing/plans/page";
import { metadata as returnMetadata } from "../app/billing/confirming/[reference]/page";
import { OrderBody, OrderSummaryScreen } from "../components/billing/OrderSummaryScreen";
import { Confirming, SettledView } from "../components/billing/PaymentReturnScreen";
import { PickerBody } from "../components/billing/PlanPickerScreen";
import type { ApiResult } from "../lib/api/client";
import type {
  AuthUser,
  BillingPaymentStatusResponse,
  BillingPlansResponse,
  BillingQuoteResponse,
} from "../lib/api/shared";
import {
  checkOnReturn,
  checkPayment,
  CONFIRMING_PATH,
  fetchPlans,
  fetchQuote,
  currentPlanFrom,
  orderPath,
  orderSummary,
  parseCurrency,
  plansPath,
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
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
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

/** A GET /api/billing/plans answer: every plan available, no plan, no offer, unless overridden. */
const NAIRA = { day_pass: 90000, weekly: 150000, monthly: 400000, three_month: 900000 } as const;
const DOLLARS = { day_pass: 299, weekly: 499, monthly: 999, three_month: 2499 } as const;
const HOURS = { day_pass: 24, weekly: 168, monthly: 720, three_month: 2160 } as const;
const PLAN_ORDER = ["day_pass", "weekly", "monthly", "three_month"] as const;

function plansAnswer(
  over: Partial<Omit<BillingPlansResponse, "plans">> & {
    states?: Partial<
      Record<(typeof PLAN_ORDER)[number], BillingPlansResponse["plans"][number]["state"]>
    >;
    offerPrices?: Partial<Record<(typeof PLAN_ORDER)[number], number>>;
  } = {},
): BillingPlansResponse {
  const { states = {}, offerPrices = {}, ...rest } = over;
  const currency = rest.currency ?? "NGN";
  return {
    currency,
    current_plan: null,
    launch_offer: null,
    ...rest,
    // The default for where the person is: the same as the prices unless a test says otherwise.
    default_currency: rest.default_currency ?? currency,
    plans: PLAN_ORDER.map((plan) => ({
      plan,
      price: (currency === "NGN" ? NAIRA : DOLLARS)[plan],
      duration_hours: HOURS[plan],
      // As the server says it (17 Dec): what this person would buy now. A launch offer or a
      // Renew is one payment, so only a full-price dollar Monthly or 3-Month renews.
      renews_itself:
        currency === "USD" &&
        (plan === "monthly" || plan === "three_month") &&
        offerPrices[plan] === undefined &&
        states[plan] !== "renew",
      state: states[plan] ?? "available",
      launch_offer_price: offerPrices[plan] ?? null,
    })),
  };
}

const withOffer = plansAnswer({
  launch_offer: { spots_left: 14, cap: 20 },
  offerPrices: { monthly: 200000, three_month: 450000 },
});

describe("E1 Plan picker", () => {
  it("starts in naira with the four plans, each one chosen on E2, and no offer while it is off", () => {
    const picker = planPicker({ plans: plansAnswer(), offerOn: true });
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
      href: "/billing/order?plan=monthly&currency=NGN",
      label: "Choose Monthly",
      renew: false,
    });
    expect(picker.spotsLine).toBeUndefined();
    expect(picker.footnote).toBe("Purchases are non-refundable.");
  });

  it("shows the server's prices, never its own (odd amounts on purpose)", () => {
    const answer = plansAnswer();
    const odd = { ...answer, plans: answer.plans.map((option) => ({ ...option, price: 123456 })) };
    expect(planPicker({ plans: odd, offerOn: false }).cards.map((card) => card.price)).toEqual([
      "₦1,234.56",
      "₦1,234.56",
      "₦1,234.56",
      "₦1,234.56",
    ]);
  });

  it("shows the launch offer and the spots line exactly as the server says, while its setting is on", () => {
    const picker = planPicker({ plans: withOffer, offerOn: true });
    const monthly = picker.cards[2];
    expect(monthly?.tag?.label).toBe("Launch offer");
    expect(monthly?.price).toBe("₦2,000");
    expect(monthly?.notes).toEqual(["50% off your first payment. Usually ₦4,000."]);
    expect(picker.cards[3]?.price).toBe("₦4,500");
    expect(picker.cards[3]?.notes).toEqual(["50% off your first payment. Usually ₦9,000."]);
    expect(picker.cards[0]?.tag).toBeUndefined();
    expect(picker.spotsLine).toBe("14 of 20 launch-offer spots left.");
  });

  it("keeps the launch offer behind its setting, even when the server has one", () => {
    const picker = planPicker({ plans: withOffer, offerOn: false });
    expect(picker.cards.some((card) => card.tag?.kind === "offer")).toBe(false);
    expect(picker.cards[2]?.price).toBe("₦4,000");
    expect(picker.spotsLine).toBeUndefined();
  });

  it("shows no offer and no count when the server has none (sold out, a past payment, dollars)", () => {
    const picker = planPicker({ plans: plansAnswer(), offerOn: true });
    expect(picker.cards.some((card) => card.tag?.kind === "offer")).toBe(false);
    expect(picker.spotsLine).toBeUndefined();
  });

  it("keeps the dollar wording when the server prices in dollars", () => {
    const picker = planPicker({ plans: plansAnswer({ currency: "USD" }), offerOn: true });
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
    const picker = planPicker({
      plans: plansAnswer({
        current_plan: { plan: "monthly", ends_at: "2026-12-10T12:00:00.000Z", renews: false },
        states: {
          day_pass: "after_plan_ends",
          weekly: "after_plan_ends",
          monthly: "renew",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: true,
    });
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
      href: "/billing/order?plan=monthly&currency=NGN",
      label: "Renew",
      renew: true,
    });
    expect(monthly?.waiting).toBe(false);
    for (const card of [dayPass, weekly, threeMonth]) {
      expect(card?.action).toEqual({ kind: "disabled", label: "After your plan ends" });
      expect(card?.waiting).toBe(true);
    }
    expect(picker.cards.some((card) => card.tag?.kind === "offer")).toBe(false);
    expect(picker.spotsLine).toBeUndefined();
  });

  it("while PRO is on a dollar plan that renews itself: a switched-off Current plan", () => {
    const monthly = planPicker({
      plans: plansAnswer({
        currency: "USD",
        current_plan: { plan: "monthly", ends_at: "2026-12-10T12:00:00.000Z", renews: true },
        states: {
          day_pass: "after_plan_ends",
          weekly: "after_plan_ends",
          monthly: "current",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: false,
    }).cards.find((card) => card.plan === "monthly");
    expect(monthly?.notes).toEqual(["Renews on 10 Dec 2026"]);
    expect(monthly?.action).toEqual({ kind: "disabled", label: "Current plan" });
    expect(monthly?.tag?.label).toBe("Your plan");
  });

  it("shows the Day Pass greyed while a longer plan is on (a naira Weekly, as reported)", () => {
    const picker = planPicker({
      plans: plansAnswer({
        current_plan: { plan: "weekly", ends_at: "2026-12-20T10:00:00.000Z", renews: false },
        states: {
          day_pass: "after_plan_ends",
          weekly: "renew",
          monthly: "after_plan_ends",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: false,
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
      plans: plansAnswer({
        current_plan: { plan: "day_pass", ends_at: "2026-12-14T10:00:00.000Z", renews: false },
        states: {
          day_pass: "renew",
          weekly: "after_plan_ends",
          monthly: "after_plan_ends",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: false,
    });
    expect(picker.cards.map((card) => [card.plan, card.action.label, card.tag?.label])).toEqual([
      ["day_pass", "Renew", "Your plan"],
      ["weekly", "After your plan ends", undefined],
      ["monthly", "After your plan ends", undefined],
      ["three_month", "After your plan ends", undefined],
    ]);
    expect(picker.cards[0]?.action).toEqual({
      kind: "link",
      href: "/billing/order?plan=day_pass&currency=NGN",
      label: "Renew",
      renew: true,
    });
  });

  it("asks again (no guess) when the server's Renew answer did not arrive (E3)", () => {
    const active = { plan: "monthly" as const, endsAt: "2026-12-10T12:00:00.000Z" };
    expect(currentPlanFrom(active, ok({ ...quote, is_renew: true }))).toEqual({
      ...active,
      currency: "NGN",
      renews: false,
    });
    expect(currentPlanFrom(active, { kind: "error", code: "plan_renews_itself" })?.renews).toBe(
      true,
    );
    expect(currentPlanFrom(active, { kind: "network" })).toBeUndefined();
    expect(currentPlanFrom(active, { kind: "error", code: "internal_error" })).toBeUndefined();
  });

  it("asks GET /api/billing/plans once with no currency, and the switch starts on the default", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(plansAnswer()), { status: 200 }),
    );
    const answer = await fetchPlans(fetchFn);
    expect(answer.kind).toBe("ok");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0]?.[0])).toMatch(/\/api\/billing\/plans$/);
    const picker = planPicker({ plans: plansAnswer(), offerOn: false });
    expect(picker.currencySwitch).toEqual({ selected: "NGN", fixed: false });
    expect(picker.planLine).toBeUndefined();
    const html = renderToStaticMarkup(createElement(PickerBody, { picker }));
    expect(html).toMatch(/role="group" aria-label="Currency"/);
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>NGN<\/button>/);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*>USD<\/button>/);
    expect(html).not.toContain("disabled");
    expect(html).toContain("PRO includes");
    expect(html.match(/<li class="[^"]*card/g)).toHaveLength(4);
    // A default of dollars (outside Nigeria) starts on USD.
    const usd = planPicker({
      plans: plansAnswer({ currency: "USD", default_currency: "USD" }),
      offerOn: false,
    });
    expect(usd.currencySwitch.selected).toBe("USD");
  });

  it("switching asks the server for that currency, and the plans follow its rules", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify(plansAnswer({ currency: "USD", default_currency: "NGN" })), {
          status: 200,
        }),
    );
    const answer = await fetchPlans(fetchFn, "USD");
    expect(String(fetchFn.mock.calls[0]?.[0])).toMatch(/\/api\/billing\/plans\?currency=USD$/);
    if (answer.kind !== "ok") throw new Error("no answer");
    // No offer from the server: plain dollar prices, and Monthly and 3-Month renew.
    const picker = planPicker({ plans: answer.data, offerOn: true });
    expect(picker.currencySwitch).toEqual({ selected: "USD", fixed: false });
    expect(picker.lead).toBe("Pick the plan that fits you. Cancel renewal any time.");
    expect(picker.cards.map((card) => [card.caption, card.price])).toEqual([
      ["One day, no renewal", "$2.99"],
      ["One week, no renewal", "$4.99"],
      ["Renews every month", "$9.99"],
      ["Renews every 3 months", "$24.99"],
    ]);
    expect(picker.cards.every((card) => card.tag === undefined)).toBe(true);
    expect(picker.spotsLine).toBeUndefined();
    expect(picker.footnote).toBe(
      "Purchases are non-refundable. Cancel renewal any time and keep PRO until your period ends.",
    );
    // Every order link carries the currency shown, so E2 and checkout are priced in it.
    expect(picker.cards.map((card) => card.action.kind === "link" && card.action.href)).toEqual([
      "/billing/order?plan=day_pass&currency=USD",
      "/billing/order?plan=weekly&currency=USD",
      "/billing/order?plan=monthly&currency=USD",
      "/billing/order?plan=three_month&currency=USD",
    ]);
    const html = renderToStaticMarkup(createElement(PickerBody, { picker }));
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>USD<\/button>/);
  });

  it("shows the dollar launch offer as one payment when the server sends it (17 Dec)", () => {
    const usdOffer = plansAnswer({
      currency: "USD",
      launch_offer: { spots_left: 14, cap: 20 },
      offerPrices: { monthly: 499, three_month: 1249 },
    });
    const picker = planPicker({ plans: usdOffer, offerOn: true });
    expect(
      picker.cards.map((card) => [card.caption, card.tag?.label, card.price, card.notes]),
    ).toEqual([
      ["One day, no renewal", undefined, "$2.99", []],
      ["One week, no renewal", undefined, "$4.99", []],
      [
        "One payment, no renewal",
        "Launch offer",
        "$4.99",
        ["50% off your first payment. Usually $9.99."],
      ],
      [
        "One payment, no renewal",
        "Launch offer",
        "$12.49",
        ["50% off your first payment. Usually $24.99."],
      ],
    ]);
    expect(picker.spotsLine).toBe("14 of 20 launch-offer spots left.");
    // Nothing on the page renews, so nothing says "Cancel renewal any time".
    expect(picker.lead).toBe("Pick the plan that fits you. You pay once and nothing renews.");
    expect(picker.footnote).toBe("Purchases are non-refundable.");
    const copy = [
      picker.lead,
      picker.footnote,
      ...picker.cards.flatMap((c) => [c.caption, ...c.notes]),
    ];
    expect(copy.join(" ")).not.toMatch(/[:;\u2014]/);
    const html = renderToStaticMarkup(createElement(PickerBody, { picker }));
    expect(html.match(/>Launch offer</g)).toHaveLength(2);
    expect(html).toContain("50% off your first payment. Usually $9.99.");
  });

  it("shows nothing about the dollar offer without the server's offer or with the launch setting off", () => {
    const plain = planPicker({ plans: plansAnswer({ currency: "USD" }), offerOn: true });
    const settingOff = planPicker({
      plans: plansAnswer({
        currency: "USD",
        launch_offer: { spots_left: 14, cap: 20 },
        offerPrices: { monthly: 499, three_month: 1249 },
      }),
      offerOn: false,
    });
    for (const picker of [plain, settingOff]) {
      expect(picker.cards.every((card) => card.tag === undefined)).toBe(true);
      expect(picker.cards.flatMap((card) => card.notes).join(" ")).not.toContain("first payment");
      expect(picker.cards.map((card) => card.price)).toEqual(["$2.99", "$4.99", "$9.99", "$24.99"]);
      expect(picker.spotsLine).toBeUndefined();
    }
    expect(plain.cards.map((card) => card.caption).slice(2)).toEqual([
      "Renews every month",
      "Renews every 3 months",
    ]);
    expect(plain.lead).toBe("Pick the plan that fits you. Cancel renewal any time.");
  });

  it("a dollar plan bought on the offer is renewed as one payment: Renew, Ends on, no renewal", () => {
    const picker = planPicker({
      plans: plansAnswer({
        currency: "USD",
        current_plan: { plan: "monthly", ends_at: "2026-12-10T12:00:00.000Z", renews: false },
        states: {
          day_pass: "after_plan_ends",
          weekly: "after_plan_ends",
          monthly: "renew",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: true,
    });
    const monthly = picker.cards[2];
    expect([monthly?.caption, monthly?.tag?.label, monthly?.price, monthly?.notes]).toEqual([
      "One payment, no renewal",
      "Your plan",
      "$9.99",
      ["Ends on 10 Dec 2026"],
    ]);
    expect(monthly?.action).toEqual({
      kind: "link",
      href: "/billing/order?plan=monthly&currency=USD",
      label: "Renew",
      renew: true,
    });
    // The 3-Month waiting for later is the renewing product, so the usual dollar lead stays.
    expect(picker.cards[3]?.caption).toBe("Renews every 3 months");
    expect(picker.lead).toBe("Pick the plan that fits you. Cancel renewal any time.");
  });

  it("with an active plan, the switch is fixed on the paid currency and the plan line shows", () => {
    const picker = planPicker({
      plans: plansAnswer({
        default_currency: "USD",
        current_plan: { plan: "monthly", ends_at: "2026-12-10T12:00:00.000Z", renews: false },
        states: {
          day_pass: "after_plan_ends",
          weekly: "after_plan_ends",
          monthly: "renew",
          three_month: "after_plan_ends",
        },
      }),
      offerOn: false,
    });
    expect(picker.currencySwitch).toEqual({ selected: "NGN", fixed: true });
    expect(picker.planLine).toBe("You're on Monthly. Other plans open when it ends.");
    expect(picker.planLine).not.toMatch(/[:;\u2014]/);
    const html = renderToStaticMarkup(createElement(PickerBody, { picker })).replaceAll(
      "&#x27;",
      "'",
    );
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>NGN<\/button>/);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*disabled=""[^>]*>USD<\/button>/);
    expect(html).toContain(">You're on Monthly. Other plans open when it ends.</p>");
    expect(html.match(/>After your plan ends<\/button>/g)).toHaveLength(3);
  });

  it("reads the currency from the address, and the paths carry it", () => {
    expect(parseCurrency("USD")).toBe("USD");
    expect(parseCurrency("NGN")).toBe("NGN");
    expect(parseCurrency("EUR")).toBeUndefined();
    expect(parseCurrency(["USD"])).toBeUndefined();
    expect(parseCurrency(undefined)).toBeUndefined();
    expect(plansPath()).toBe("/billing/plans");
    expect(plansPath("USD")).toBe("/billing/plans?currency=USD");
    expect(orderPath("weekly")).toBe("/billing/order?plan=weekly");
    expect(orderPath("weekly", "USD")).toBe("/billing/order?plan=weekly&currency=USD");
  });
});

describe("E1 PRO includes", () => {
  it("lists the five PRO features in order, each with its tick", () => {
    const html = renderToStaticMarkup(
      createElement(PickerBody, { picker: planPicker({ plans: plansAnswer(), offerOn: false }) }),
    );
    const list = html.slice(html.indexOf('aria-labelledby="pro-includes"'));
    const items = [...list.matchAll(/<li><svg[^>]*>.*?<\/svg>([^<]+)<\/li>/g)].map((m) => m[1]);
    expect(items).toEqual(getContent("app/billing").plans.includes.items);
    expect(items).toHaveLength(5);
  });

  it("is one left-aligned column on phones, and the desktop row is unchanged", () => {
    const css = readFileSync(join(ROOT, "components", "billing", "billing.module.css"), "utf8");
    const phones = css.slice(css.indexOf("@media (width < 40rem)"));
    const phoneList = phones.slice(
      phones.indexOf(".includesList {"),
      phones.indexOf("}", phones.indexOf(".includesList {")),
    );
    expect(phoneList).toContain("flex-direction: column;");
    expect(phoneList).toContain("align-items: flex-start;");
    expect(phoneList).toContain("margin-inline: auto;");
    // Desktop: the wrapped, centred row as before.
    const desktop = css.slice(
      css.indexOf(".includesList {"),
      css.indexOf("}", css.indexOf(".includesList {")),
    );
    expect(desktop).toContain("flex-wrap: wrap;");
    expect(desktop).toContain("justify-content: center;");
    expect(desktop).not.toContain("flex-direction");
    // The page spacing change is the plan picker's own class, never the shared page class.
    expect(
      readFileSync(join(ROOT, "components", "billing", "PlanPickerScreen.tsx"), "utf8"),
    ).toContain("styles.pickerPage");
  });
});

describe("E2 Order summary", () => {
  it("a dollar launch offer: the server's price, the offer line and one payment with no renewal", () => {
    const summary = orderSummary({
      ...quote,
      currency: "USD",
      plan_price: 999,
      launch_offer_discount: 500,
      total_before_fee: 499,
      renews_automatically: false,
    });
    expect(summary.offerTag).toBe("Launch offer");
    expect(summary.caption).toBe("30 days. One payment, no renewal.");
    expect(summary.lines).toEqual([
      { label: "Monthly plan", amount: "$9.99", offer: false },
      { label: "Launch offer, 50% off your first payment", amount: "\u2212$5", offer: true },
    ]);
    expect(summary.total).toBe("$4.99");
    expect(summary.term).toBe("Your plan lasts 30 days and does not renew.");
    expect(summary.paysWith).toBe("You'll pay securely with Bachs by card.");
  });

  it("asks for the quote in the picked currency, and Back to plans keeps it", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ ...quote, currency: "USD", plan_price: 999 }), {
          status: 200,
        }),
    );
    await fetchQuote("monthly", fetchFn, "USD");
    expect(String(fetchFn.mock.calls[0]?.[0])).toMatch(
      /\/api\/billing\/quote\?plan=monthly&currency=USD$/,
    );
    await fetchQuote("monthly", fetchFn);
    expect(String(fetchFn.mock.calls[1]?.[0])).toMatch(/\/api\/billing\/quote\?plan=monthly$/);
    const page = renderToStaticMarkup(
      createElement(OrderSummaryScreen, { plan: "monthly", currency: "USD" }),
    );
    expect(page).toContain('href="/billing/plans?currency=USD"');
    expect(renderToStaticMarkup(createElement(OrderSummaryScreen, { plan: "monthly" }))).toContain(
      'href="/billing/plans"',
    );
  });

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

  it("sends only the plan to checkout, never an amount, and the currency only when picked", async () => {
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
    await startCheckout("monthly", fetchFn, "USD");
    // The currency picked on E1 goes through, so the person pays in it; never a price or amount.
    expect(sent).toEqual([{ plan: "three_month" }, { plan: "monthly", currency: "USD" }]);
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

  it("a dollar plan bought on the offer says it is on until its end, never a renewal date", async () => {
    const usdOnce = ok({ ...quote, currency: "USD" as const, is_renew: true, plan_price: 999 });
    expect(await checkPayment("ref_1", steps("success", proUser, usdOnce))).toEqual({
      kind: "success",
      line: "Your Monthly plan is on until 10 Dec 2026. You can see this payment on your Billing page.",
    });
  });

  it("stops waiting at once on failed or expired, and shows E5 (17 Dec)", async () => {
    expect(await checkPayment("ref_1", steps("failed", proUser))).toEqual({ kind: "failed" });
    expect(await checkPayment("ref_1", steps("expired", proUser))).toEqual({ kind: "expired" });
    vi.useFakeTimers();
    try {
      for (const kind of ["failed", "expired"] as const) {
        const check = vi.fn(async (): Promise<PaymentCheck> => ({ kind }));
        const onSettled = vi.fn();
        const onEnded = vi.fn();
        watchPayment({ check, onSettled, onTakingLonger: vi.fn(), onEnded });
        await vi.advanceTimersByTimeAsync(PAYMENT_WAIT_LIMIT_MINUTES * 60 * 1000 + 1000);
        // One check, then nothing more: no polling and no waiting end state after E5.
        expect(check).toHaveBeenCalledTimes(1);
        expect(onSettled).toHaveBeenCalledWith({ kind });
        expect(onEnded).not.toHaveBeenCalled();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("a late success after failed or expired still reaches E4 on reopening or coming back", async () => {
    // Reopening the page asks again from the start: the server now says success and PRO.
    expect(await checkPayment("ref_1", steps("success", proUser))).toEqual({
      kind: "success",
      line: "Your Monthly plan is on until 10 Dec 2026. You can see this payment on your Billing page.",
    });
    // Coming back to the tab on E5: one check, only while the tab is visible, never on a timer.
    const start: { visibilityState: DocumentVisibilityState } = { visibilityState: "hidden" };
    const page = Object.assign(new EventTarget(), start);
    const answers: PaymentCheck[] = [
      { kind: "expired" },
      { kind: "success", line: "Your Monthly plan is on until 10 Dec 2026." },
    ];
    const check = vi.fn(async () => answers.shift() ?? { kind: "pending" as const });
    const onSuccess = vi.fn();
    const stop = checkOnReturn({ page, check, onSuccess });
    page.dispatchEvent(new Event("visibilitychange"));
    expect(check).not.toHaveBeenCalled();
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(1));
    expect(onSuccess).not.toHaveBeenCalled();
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith({
        kind: "success",
        line: "Your Monthly plan is on until 10 Dec 2026.",
      }),
    );
    stop();
    page.dispatchEvent(new Event("visibilitychange"));
    expect(check).toHaveBeenCalledTimes(2);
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

  it("E5 for an expired checkout: its own two lines, the same buttons, no failure reason", () => {
    const html = renderToStaticMarkup(
      createElement(SettledView, { settled: { kind: "expired" } }),
    ).replaceAll("&#x27;", "'");
    expect(html).toContain(">Your checkout expired</h1>");
    expect(html).toContain(
      ">You were not charged. If you already sent a bank transfer, your plan turns on as soon as we hear from your bank.</p>",
    );
    expect(html).toMatch(/href="\/billing\/plans">Try again</);
    expect(html).toMatch(/href="\/billing\/plans">Choose another plan</);
    const copy = getContent("app/billing").expired;
    expect(`${copy.heading} ${copy.body}`).not.toMatch(/[:;\u2014]/);
    const failed = renderToStaticMarkup(
      createElement(SettledView, { settled: { kind: "failed" } }),
    );
    expect(failed).not.toContain("expired");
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
