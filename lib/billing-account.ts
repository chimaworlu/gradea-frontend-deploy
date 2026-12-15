import { apiRequest, type ApiResult } from "./api/client";
import {
  BillingCancelRenewalResponse,
  BillingHistoryResponse,
  type AuthUser,
  type BillingPlansResponse,
  type HistoryResponse,
  type SubscriptionPlan,
} from "./api/shared";
import { orderPath, planLabel, PLANS_PATH } from "./billing";
import { fillPlaceholders, getContent } from "./content";
import { dayMonthYear } from "./dashboard";
import { formatPrice } from "./marketing/pricing";

// F6 Billing and F7 Cancel renewal (Build Plan Phase 7, PRD Section 15, FR-41 to FR-43, billing
// notes 13 Dec). Every fact on the page is the server's: the plan and its dates from GET
// /api/auth/me, the currency, the price and whether it renews from GET /api/billing/plans, and
// whether PRO has ended from GET /api/history. Nothing is worked out here that the server did not
// say. Payment history and Update card wait for their endpoints (see the notes). Resume renewal
// is not at launch (15 Dec): Bachs cannot undo a cancel, so a cancelled plan is bought again.

export const BILLING_PATH = "/billing";

/** GET /api/billing/history: the person's own payments, newest first (F6, 15 Dec). */
export function fetchBillingHistory(
  fetchFn?: typeof fetch,
): Promise<ApiResult<BillingHistoryResponse>> {
  return apiRequest({
    method: "GET",
    path: "/api/billing/history",
    response: BillingHistoryResponse,
    fetchFn,
  });
}

export type PaymentRow = {
  reference: string;
  date: string;
  plan: string;
  /** In the currency it was charged in, as the server says (kobo or cents). */
  amount: string;
  status: string;
  failed: boolean;
  /** Only when the server says how it was paid. */
  method?: string;
};

/**
 * F6's payment history rows, exactly as the server sent them: the date, the plan, the amount in
 * the currency charged, and paid or failed. The method column shows only when the server named
 * the method for at least one payment; a naira payment the provider did not describe stays blank.
 */
export function paymentRows(history: BillingHistoryResponse): {
  rows: PaymentRow[];
  showMethod: boolean;
} {
  const rows = history.payments.map((payment): PaymentRow => {
    const row: PaymentRow = {
      reference: payment.reference,
      date: dayMonthYear(payment.date),
      plan: planLabel(payment.plan),
      amount: formatPrice(payment.currency, payment.amount),
      status: text.history.status[payment.status],
      failed: payment.status === "failed",
    };
    return payment.method === null ? row : { ...row, method: text.history.methods[payment.method] };
  });
  return { rows, showMethod: rows.some((row) => row.method !== undefined) };
}

const text = getContent("app/billing-account");

/** "10 Dec 2026 at 2:30 pm", in Lagos time like every other date the server counts. */
export function dateAtTime(iso: string): string {
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
  return fillPlaceholders(text.dateAtTime, { date: dayMonthYear(iso), time });
}

/** POST /api/billing/cancel-renewal (F7). Dollar Monthly and 3-Month only; PRO stays until pro_until. */
export function cancelRenewal(
  fetchFn?: typeof fetch,
): Promise<ApiResult<BillingCancelRenewalResponse>> {
  return apiRequest({
    method: "POST",
    path: "/api/billing/cancel-renewal",
    response: BillingCancelRenewalResponse,
    fetchFn,
  });
}

/** The seven F6 frames (billing notes F6). */
export type AccountState = "free" | "ends" | "renews" | "cancelled" | "grace" | "expired";

export type AccountPlan = {
  state: AccountState;
  name: string;
  line: string;
  /** Grace only: the "Your PRO has ended" notice above the card. */
  notice?: { title: string; body: string };
  /** The navy button: Get PRO, Renew or Get PRO again. */
  action?: { href: string; label: string };
  /** A dollar plan that renews: Cancel renewal opens F7, which needs the date PRO stays until. */
  cancel?: { label: string; until: string };
  /** Right after F7: the calm confirmation, with the end date from the server's answer. */
  confirmation?: string;
};

export type AccountInput = {
  user: AuthUser;
  /** GET /api/billing/plans, asked for anyone with PRO or in grace. */
  plans?: BillingPlansResponse;
  /** GET /api/history, asked for a Free account, to tell Free from Expired. */
  history?: Pick<HistoryResponse, "pro_ended" | "saved_until">;
};

function proName(plan: SubscriptionPlan): string {
  return fillPlaceholders(text.proPlan, { plan: planLabel(plan) });
}

/**
 * Renew goes to E2 for the same plan only when the server says that plan can be bought now
 * (renew or available); otherwise to the plan picker, which shows what can.
 */
function renewHref(plan: SubscriptionPlan, plans: BillingPlansResponse | undefined): string {
  const state = plans?.plans.find((option) => option.plan === plan)?.state;
  return state === "renew" || state === "available" ? orderPath(plan) : PLANS_PATH;
}

/**
 * F6 for one account, or undefined when an answer the page needs is missing (the page then offers
 * a retry instead of guessing). Naira plans and dollar Day Pass and Weekly never renew, so they
 * show "Ends on" and Renew; only a dollar Monthly or 3-Month whose renewal is on shows the next
 * charge and Cancel renewal (billing notes section 1, PRD FR-41).
 */
export function accountPlan(input: AccountInput): AccountPlan | undefined {
  const { user, plans, history } = input;

  if (user.subscription_status === "grace") {
    const plan = user.subscription_plan;
    if (plan === null || user.subscription_expires_at === null || user.grace_until === null) {
      return undefined;
    }
    return {
      state: "grace",
      name: proName(plan),
      line: fillPlaceholders(text.grace.line, { date: dateAtTime(user.subscription_expires_at) }),
      notice: {
        title: text.grace.noticeTitle,
        body: fillPlaceholders(text.grace.noticeBody, { date: dateAtTime(user.grace_until) }),
      },
      action: { href: renewHref(plan, plans), label: text.grace.action },
    };
  }

  if (user.subscription_status === "free") {
    if (history === undefined) return undefined;
    if (!history.pro_ended) {
      return {
        state: "free",
        name: text.free.name,
        line: text.free.line,
        action: { href: PLANS_PATH, label: text.free.action },
      };
    }
    const lines = [text.expired.locked];
    if (history.saved_until !== null) {
      lines.push(
        fillPlaceholders(text.expired.savedUntil, { date: dayMonthYear(history.saved_until) }),
      );
    }
    return {
      state: "expired",
      name: text.expired.name,
      line: lines.join(" "),
      action: { href: PLANS_PATH, label: text.expired.action },
    };
  }

  // PRO: the server's plans answer says the currency, the price and whether it renews.
  const plan = plans?.current_plan?.plan ?? user.subscription_plan;
  const endsAt = plans?.current_plan?.ends_at ?? user.subscription_expires_at;
  if (plans === undefined || plan === null || endsAt === null) return undefined;
  const option = plans.plans.find((entry) => entry.plan === plan);
  if (option === undefined) return undefined;
  const renewing = plans.current_plan?.renews ?? false;

  if (renewing) {
    return {
      state: "renews",
      name: proName(plan),
      line: fillPlaceholders(text.renews.line, {
        price: formatPrice(plans.currency, option.price),
        date: dayMonthYear(endsAt),
      }),
      cancel: { label: text.renews.cancel, until: endsAt },
    };
  }
  if (option.renews_itself) {
    // A dollar Monthly or 3-Month with its renewal cancelled.
    return {
      state: "cancelled",
      name: proName(plan),
      line: fillPlaceholders(text.cancelled.line, { date: dayMonthYear(endsAt) }),
    };
  }
  return {
    state: "ends",
    name: proName(plan),
    line: fillPlaceholders(text.ends.line, {
      // A Day Pass lasts 24 hours, so its end has the time as well (F6 Day Pass frame).
      date: plan === "day_pass" ? dateAtTime(endsAt) : dayMonthYear(endsAt),
    }),
    action: { href: renewHref(plan, plans), label: text.ends.action },
  };
}

/**
 * After F7 succeeds: the same page in the Renewal cancelled state, from the server's answer (PRO
 * stays until pro_until), without asking again, with the confirmation line. Nothing offers to
 * undo the cancel: it is final with Bachs (15 Dec), so the person chooses a plan again later.
 */
export function afterCancel(
  input: AccountInput,
  answer: BillingCancelRenewalResponse,
): AccountPlan | undefined {
  const { plans } = input;
  if (plans?.current_plan == null) return undefined;
  const until = answer.pro_until ?? plans.current_plan.ends_at;
  const plan = accountPlan({
    ...input,
    plans: {
      ...plans,
      current_plan: {
        ...plans.current_plan,
        renews: answer.renews,
        ends_at: until,
      },
    },
  });
  if (plan === undefined || until === null) return plan;
  return {
    ...plan,
    confirmation: fillPlaceholders(text.cancelled.confirmation, { date: dayMonthYear(until) }),
  };
}

/** F7's line: "You keep PRO until 10 Dec 2026. ..." */
export function cancelBody(until: string): string {
  return fillPlaceholders(text.cancelPopup.body, { date: dayMonthYear(until) });
}

/**
 * F7's message when cancelling did not go through. Offline, or nothing to cancel: the shared
 * wording fits. Anything else (the provider refused, a server problem) gets F7's own line, never
 * the payment wording, and the plan is unchanged.
 */
export function cancelFailure(
  answer: Exclude<ApiResult<BillingCancelRenewalResponse>, { kind: "ok" }>,
): string {
  const errors = getContent("shared/errors");
  if (answer.kind === "network") return errors.network;
  if (answer.code === "renewal_not_active") return errors.byCode.renewal_not_active;
  return text.cancelPopup.failed;
}
