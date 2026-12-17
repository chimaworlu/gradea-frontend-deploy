import { apiRequest, type ApiResult } from "./api/client";
import {
  BillingCheckoutResponse,
  BillingPaymentStatusResponse,
  BillingPlansResponse,
  BillingQuoteResponse,
  Currency,
  SubscriptionPlan,
  type AuthUser,
} from "./api/shared";
import {
  LAUNCH_OFFER_PERCENT,
  PAYMENT_STATUS_POLL,
  PAYMENT_TAKING_LONGER_SECONDS,
  PAYMENT_WAIT_LIMIT_MINUTES,
} from "./config";
import { fillPlaceholders, getContent, type ExactTextRecord } from "./content";
import { dayMonthYear } from "./dashboard";
import { formatPrice } from "./marketing/pricing";

// E1 to E5 (Build Plan Phase 7, PRD FR-41 to FR-46 and FR-58, SRS Section 9): the rules behind
// the plan picker, the order summary and the return from Bachs, kept apart from the screens so
// they can be tested without a browser. The server owns the money (money-and-billing section 1):
// E2's amounts are the quote's, the browser sends only the plan and the currency picked on E1's
// NGN | USD switch (15 Dec, PRD FR-21), never a price, and PRO turns on only from the verified
// webhook, never from the return to the site.

export const PLANS_PATH = "/billing/plans";
export const ORDER_PATH = "/billing/order";
/** Where Bachs sends the browser back. Must match CHECKOUT_RETURN_PATH in gradea-backend. */
export const CONFIRMING_PATH = "/billing/confirming";

/** E1, opened on a currency when the person picked one (so Back to plans keeps it). */
export function plansPath(currency?: Currency): string {
  return currency === undefined ? PLANS_PATH : `${PLANS_PATH}?currency=${currency}`;
}

/** E2 for a plan, in the currency picked on E1 when there is one. */
export function orderPath(plan: SubscriptionPlan, currency?: Currency): string {
  const base = `${ORDER_PATH}?plan=${plan}`;
  return currency === undefined ? base : `${base}&currency=${currency}`;
}

export function confirmingPath(reference: string): string {
  return `${CONFIRMING_PATH}/${encodeURIComponent(reference)}`;
}

/** The currency in an address, or undefined when it is missing or not NGN or USD. */
export function parseCurrency(value: unknown): Currency | undefined {
  const parsed = Currency.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** The plan in an address, or undefined when it is missing or not a plan. */
export function parsePlan(value: unknown): SubscriptionPlan | undefined {
  const parsed = SubscriptionPlan.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

// Every plan has its name, caption and length (a missing one fails the type check).
const text = getContent("app/billing");
const planNames: ExactTextRecord<SubscriptionPlan, typeof text.names> = text.names;
const nairaCaptions: ExactTextRecord<SubscriptionPlan, typeof text.plans.captions.NGN> =
  text.plans.captions.NGN;
const dollarCaptions: ExactTextRecord<SubscriptionPlan, typeof text.plans.captions.USD> =
  text.plans.captions.USD;
const planLengths: ExactTextRecord<SubscriptionPlan, typeof text.order.lengths> =
  text.order.lengths;

export function planLabel(plan: SubscriptionPlan): string {
  return planNames[plan];
}

// ---- Requests ----------------------------------------------------------------------------------

/**
 * GET /api/billing/quote?plan=&currency= : E2's lines, priced on the server in the picked
 * currency (the server's default without one, and the paid currency while a plan is active).
 */
export function fetchQuote(
  plan: SubscriptionPlan,
  fetchFn?: typeof fetch,
  currency?: Currency,
): Promise<ApiResult<BillingQuoteResponse>> {
  return apiRequest({
    method: "GET",
    path: `/api/billing/quote?plan=${plan}${currency === undefined ? "" : `&currency=${currency}`}`,
    response: BillingQuoteResponse,
    fetchFn,
  });
}

/**
 * POST /api/billing/checkout with the plan and the picked currency only: the server decides the
 * price (money-and-billing section 1), so the person pays in the currency they chose.
 */
export function startCheckout(
  plan: SubscriptionPlan,
  fetchFn?: typeof fetch,
  currency?: Currency,
): Promise<ApiResult<BillingCheckoutResponse>> {
  return apiRequest({
    method: "POST",
    path: "/api/billing/checkout",
    body: currency === undefined ? { plan } : { plan, currency },
    response: BillingCheckoutResponse,
    fetchFn,
  });
}

/** GET /api/billing/payment-status/:reference, polled by E3. */
export function fetchPaymentStatus(
  reference: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<BillingPaymentStatusResponse>> {
  return apiRequest({
    method: "GET",
    path: `/api/billing/payment-status/${encodeURIComponent(reference)}`,
    response: BillingPaymentStatusResponse,
    fetchFn,
  });
}

// ---- Who is buying -----------------------------------------------------------------------------

/** The plan someone has PRO from right now, with its end date, or undefined. */
export function activePlan(user: AuthUser): { plan: SubscriptionPlan; endsAt: string } | undefined {
  if (user.subscription_status !== "pro") return undefined;
  if (user.subscription_plan === null || user.subscription_expires_at === null) return undefined;
  return { plan: user.subscription_plan, endsAt: user.subscription_expires_at };
}

export type CurrentPlan = {
  plan: SubscriptionPlan;
  endsAt: string;
  currency: Currency;
  /** A dollar Monthly or 3-Month, which renews itself, so it has nothing to Renew. */
  renews: boolean;
};

/**
 * What the server says about Renew for the current plan: a quote (it can be renewed, in the
 * currency it was paid in) or plan_renews_itself (a dollar plan that renews by itself). The
 * browser never decides this. Undefined for any other answer, so the page offers a retry.
 */
export function currentPlanFrom(
  active: { plan: SubscriptionPlan; endsAt: string },
  quote: ApiResult<BillingQuoteResponse>,
): CurrentPlan | undefined {
  if (quote.kind === "ok") {
    return { ...active, currency: quote.data.currency, renews: false };
  }
  if (quote.kind === "error" && quote.code === "plan_renews_itself") {
    return { ...active, currency: "USD", renews: true };
  }
  return undefined;
}

// ---- E1 Plan picker ----------------------------------------------------------------------------

/**
 * GET /api/billing/plans?currency= : E1's currency, prices, plan states and launch offer, all
 * decided on the server. Without a currency the server answers in the default for where the
 * person is (default_currency); while a plan is active, always in the currency it was paid in.
 */
export function fetchPlans(
  fetchFn?: typeof fetch,
  currency?: Currency,
): Promise<ApiResult<BillingPlansResponse>> {
  return apiRequest({
    method: "GET",
    path: currency === undefined ? "/api/billing/plans" : `/api/billing/plans?currency=${currency}`,
    response: BillingPlansResponse,
    fetchFn,
  });
}

export type PlanAction =
  | { kind: "link"; href: string; label: string; renew: boolean }
  | { kind: "disabled"; label: string };

export type PlanCard = {
  plan: SubscriptionPlan;
  name: string;
  caption: string;
  tag?: { kind: "offer" | "yourPlan"; label: string };
  price: string;
  notes: string[];
  action: PlanAction;
  /** Another plan while PRO is active: shown greyed until the current one ends. */
  waiting: boolean;
};

export type PlanPicker = {
  currency: Currency;
  /**
   * The NGN | USD switch: on the answer's currency. Fixed while a plan is active, because the
   * server then answers only in the currency that plan was paid in (PRD FR-46).
   */
  currencySwitch: { selected: Currency; fixed: boolean };
  /** Someone on a plan: "You're on Monthly. Other plans open when it ends." */
  planLine?: string;
  lead: string;
  cards: PlanCard[];
  spotsLine?: string;
  footnote: string;
};

/**
 * E1 for one person, exactly as GET /api/billing/plans says (14 Dec): the currency, every price,
 * each plan's state and the launch offer come from the server, so the page never offers a plan
 * that checkout would refuse. States: available (Choose), renew (the current plan, bought again),
 * current (a plan that renews itself, a switched-off "Current plan") and after_plan_ends (greyed,
 * Day Pass included, billing notes E1, 14 Dec). The launch offer also stays behind the same
 * setting as the homepage launch pill (`offerOn`), so it shows only when both say so, in naira or
 * dollars (17 Dec, PRD FR-58). Whether a plan renews is the server's `renews_itself` for what the
 * person would buy now: false for a launch offer or a Renew, which are one payment in either
 * currency (PRD FR-41). Order links carry the answer's currency, so E2 and checkout are priced in
 * the currency the person sees here.
 */
export function planPicker(input: { plans: BillingPlansResponse; offerOn: boolean }): PlanPicker {
  const { plans, offerOn } = input;
  const { currency } = plans;
  const current = plans.current_plan;
  const offerLive = offerOn && plans.launch_offer !== null;
  const plansText = text.plans;
  const price = (minor: number) => formatPrice(currency, minor);

  const cards = plans.plans.map((option): PlanCard => {
    const { plan } = option;
    const name = planLabel(plan);
    // A dollar Monthly or 3-Month bought now as one payment (the launch offer, or a Renew) does
    // not renew, so it says so rather than "Renews every month" (billing notes E1, 17 Dec).
    const caption =
      currency === "NGN"
        ? nairaCaptions[plan]
        : (plan === "monthly" || plan === "three_month") && !option.renews_itself
          ? plansText.captions.oneOff
          : dollarCaptions[plan];
    const offerPrice = offerLive ? option.launch_offer_price : null;
    const isCurrent = current?.plan === plan;

    const notes: string[] = [];
    if (offerPrice !== null) {
      notes.push(
        fillPlaceholders(plansText.offerNote, {
          percent: LAUNCH_OFFER_PERCENT,
          price: price(option.price),
        }),
      );
    } else if (isCurrent) {
      if (current.ends_at !== null) {
        notes.push(
          fillPlaceholders(current.renews ? plansText.renewsOn : plansText.endsOn, {
            date: dayMonthYear(current.ends_at),
          }),
        );
      }
    } else if (plan === "three_month" && currency === "NGN") {
      notes.push(
        fillPlaceholders(plansText.perMonth, { price: price(Math.round(option.price / 3)) }),
      );
    }

    let action: PlanAction;
    switch (option.state) {
      case "available":
        action = {
          kind: "link",
          href: orderPath(plan, currency),
          label: fillPlaceholders(plansText.choose, { plan: name }),
          renew: false,
        };
        break;
      case "renew":
        action = {
          kind: "link",
          href: orderPath(plan, currency),
          label: plansText.renew,
          renew: true,
        };
        break;
      case "current":
        action = { kind: "disabled", label: plansText.currentPlan };
        break;
      case "after_plan_ends":
        action = { kind: "disabled", label: plansText.afterEnds };
        break;
    }

    let tag: PlanCard["tag"];
    if (isCurrent) tag = { kind: "yourPlan", label: plansText.tags.yourPlan };
    else if (offerPrice !== null) tag = { kind: "offer", label: plansText.tags.offer };

    return {
      plan,
      name,
      caption,
      ...(tag === undefined ? {} : { tag }),
      price: price(offerPrice ?? option.price),
      notes,
      action,
      waiting: option.state === "after_plan_ends",
    };
  });

  const offerShown = cards.some((card) => card.tag?.kind === "offer");
  // "Cancel renewal any time" only while a plan on the page renews: never on a page where every
  // plan is one payment (naira, or dollars with the launch offer, PRD FR-41).
  const anyRenews = plans.plans.some((option) => option.renews_itself);
  const terms = anyRenews ? "renews" : "once";
  return {
    currency,
    currencySwitch: { selected: currency, fixed: current !== null },
    ...(current === null
      ? {}
      : { planLine: fillPlaceholders(plansText.onPlan, { plan: planLabel(current.plan) }) }),
    lead: plansText.lead[terms],
    cards,
    ...(offerShown && plans.launch_offer !== null
      ? {
          spotsLine: fillPlaceholders(plansText.spotsLeft, {
            left: plans.launch_offer.spots_left,
            cap: plans.launch_offer.cap,
          }),
        }
      : {}),
    footnote: plansText.footnote[terms],
  };
}

// ---- E2 Order summary --------------------------------------------------------------------------

export type OrderLine = { label: string; amount: string; offer: boolean };

export type OrderSummary = {
  name: string;
  caption: string;
  offerTag?: string;
  lines: OrderLine[];
  feeNote: string;
  totalLabel: string;
  total: string;
  term: string;
  nonRefundable: string;
  paysWith: string;
};

/**
 * E2 exactly as the server quoted it: no amount is worked out here. The offer line shows only
 * when the quote has a discount. There is no fee amount: the customer pays the processing fee on
 * Bachs's page, so the card ends with "Total before fee" (billing notes, 13 Dec).
 */
export function orderSummary(quote: BillingQuoteResponse): OrderSummary {
  const orderText = text.order;
  const price = (minor: number) => formatPrice(quote.currency, minor);
  const name = planLabel(quote.plan);
  const length = planLengths[quote.plan];
  const renewing =
    quote.renews_automatically && (quote.plan === "monthly" || quote.plan === "three_month");
  const caption =
    renewing && (quote.plan === "monthly" || quote.plan === "three_month")
      ? orderText.captionRenews[quote.plan]
      : fillPlaceholders(orderText.captionOnce, { length });

  const lines: OrderLine[] = [
    {
      label: fillPlaceholders(orderText.planLine, { plan: name }),
      amount: price(quote.plan_price),
      offer: false,
    },
  ];
  if (quote.launch_offer_discount !== null) {
    lines.push({
      label: fillPlaceholders(orderText.offerLine, { percent: LAUNCH_OFFER_PERCENT }),
      amount: fillPlaceholders(orderText.discount, { price: price(quote.launch_offer_discount) }),
      offer: true,
    });
  }

  return {
    name,
    caption,
    ...(quote.launch_offer_discount === null ? {} : { offerTag: text.plans.tags.offer }),
    lines,
    feeNote: orderText.feeNote,
    totalLabel: orderText.total,
    total: price(quote.total_before_fee),
    term: renewing
      ? fillPlaceholders(orderText.renewsOn, {
          date: dayMonthYear(quote.period_ends_at),
          price: price(quote.plan_price),
        })
      : fillPlaceholders(orderText.lastsOnce, { length }),
    nonRefundable: orderText.nonRefundable,
    paysWith: orderText.paysWith[quote.currency],
  };
}

// ---- E3 to E5 after Bachs ----------------------------------------------------------------------

/** The wait before the next payment-status check, after `checks` pending answers. */
export function pollDelay(checks: number): number {
  const { first, factor, max } = PAYMENT_STATUS_POLL;
  return Math.min(max, Math.round(first * factor ** Math.max(0, checks)));
}

/**
 * E4's line, once the server says the payment succeeded and the person is PRO. A plan that
 * renews itself (the server refuses a Renew for it) says when it renews; any other says when it
 * ends.
 */
export function successLine(current: CurrentPlan): string {
  const successText = text.success;
  return fillPlaceholders(current.renews ? successText.renewsOn : successText.onUntil, {
    plan: planLabel(current.plan),
    date: dayMonthYear(current.endsAt),
  });
}

export type PaymentCheck =
  | { kind: "pending" }
  | { kind: "success"; line: string }
  | { kind: "failed" }
  /** The checkout closed unpaid (17 Dec). Like failed, not final: a late payment still lands. */
  | { kind: "expired" }
  | { kind: "notFound" }
  | { kind: "signedOut" };

/**
 * One check on E3. Coming back from Bachs proves nothing (money-and-billing section 2): only the
 * server's payment status says success, and E4 shows only once the account itself is PRO, which
 * the verified webhook alone switches on. Until both are true the page keeps waiting. A network
 * or server problem is also "keep waiting", never a failure: the person may well have paid.
 * Failed and expired end the waiting at once (E5). Neither is final on the server, so any later
 * check that finds success still goes to E4. No reason for a failure is ever shown.
 */
export async function checkPayment(
  reference: string,
  steps: {
    fetchStatus: (reference: string) => Promise<ApiResult<BillingPaymentStatusResponse>>;
    fetchMe: () => Promise<ApiResult<{ user: AuthUser }>>;
    fetchQuote: (plan: SubscriptionPlan) => Promise<ApiResult<BillingQuoteResponse>>;
  },
): Promise<PaymentCheck> {
  const status = await steps.fetchStatus(reference);
  if (status.kind === "error" && status.code === "not_signed_in") return { kind: "signedOut" };
  if (status.kind === "error" && status.code === "not_found") return { kind: "notFound" };
  if (status.kind !== "ok" || status.data.status === "pending") return { kind: "pending" };
  if (status.data.status === "failed") return { kind: "failed" };
  if (status.data.status === "expired") return { kind: "expired" };

  const me = await steps.fetchMe();
  if (me.kind === "error" && me.code === "not_signed_in") return { kind: "signedOut" };
  if (me.kind !== "ok") return { kind: "pending" };
  const active = activePlan(me.data.user);
  if (active === undefined) return { kind: "pending" };
  // Renews itself or not is the server's answer; without one the plain "on until" line is true.
  const current = currentPlanFrom(active, await steps.fetchQuote(active.plan)) ?? {
    ...active,
    currency: "NGN",
    renews: false,
  };
  return { kind: "success", line: successLine(current) };
}

/** A settled answer: E4, E5, an unknown reference, or signed out. */
export type SettledCheck = Exclude<PaymentCheck, { kind: "pending" }>;

/**
 * On E5 (failed or expired): one more check each time the person comes back to the tab, for
 * example after sending a bank transfer, and E4 if the payment has now succeeded. Nothing runs
 * while the tab is hidden and nothing is scheduled, so it never polls. Returns a stop function.
 */
export function checkOnReturn(handlers: {
  page: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  check: () => Promise<PaymentCheck>;
  onSuccess: (answer: Extract<PaymentCheck, { kind: "success" }>) => void;
}): () => void {
  let live = true;
  let inFlight = false;
  const onChange = () => {
    if (!live || inFlight || handlers.page.visibilityState !== "visible") return;
    inFlight = true;
    void handlers.check().then((answer) => {
      inFlight = false;
      if (live && answer.kind === "success") handlers.onSuccess(answer);
    });
  };
  handlers.page.addEventListener("visibilitychange", onChange);
  return () => {
    live = false;
    handlers.page.removeEventListener("visibilitychange", onChange);
  };
}

export type PaymentWatch = {
  /** "Check again": one check now. After the end state it checks once and does not restart. */
  checkAgain: () => Promise<void>;
  /** Stops every timer (the page is closed or left). */
  stop: () => void;
};

/**
 * The waiting on E3: one check at once, then with backoff (pollDelay) while the answer is
 * pending. After PAYMENT_TAKING_LONGER_SECONDS it says so, and after PAYMENT_WAIT_LIMIT_MINUTES
 * it stops checking and ends calmly, because a payment that is never confirmed stays pending on
 * the server (AGENTS.md section 5: stop polling once there is nothing more to learn). A settled
 * answer at any time, also from Check again after the end, stops everything and is handed on.
 */
export function watchPayment(handlers: {
  check: () => Promise<PaymentCheck>;
  onSettled: (answer: SettledCheck) => void;
  onTakingLonger: () => void;
  onEnded: () => void;
}): PaymentWatch {
  let live = true;
  let ended = false;
  let checks = 0;
  let inFlight: Promise<void> | undefined;
  let next: ReturnType<typeof setTimeout> | undefined;

  const longer = setTimeout(handlers.onTakingLonger, PAYMENT_TAKING_LONGER_SECONDS * 1000);
  const limit = setTimeout(
    () => {
      ended = true;
      clearTimeout(next);
      handlers.onEnded();
    },
    PAYMENT_WAIT_LIMIT_MINUTES * 60 * 1000,
  );

  function stop() {
    live = false;
    clearTimeout(next);
    clearTimeout(longer);
    clearTimeout(limit);
  }

  function check(): Promise<void> {
    // A click while a check is running shares it, so one click never makes two requests.
    if (inFlight !== undefined) return inFlight;
    clearTimeout(next);
    inFlight = handlers.check().then((answer) => {
      inFlight = undefined;
      if (!live) return;
      if (answer.kind !== "pending") {
        stop();
        handlers.onSettled(answer);
        return;
      }
      if (ended) return;
      next = setTimeout(() => void check(), pollDelay(checks));
      checks += 1;
    });
    return inFlight;
  }

  void check();
  return { checkAgain: check, stop };
}
