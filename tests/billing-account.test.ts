import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "../app/sitemap";
import { metadata as billingMetadata } from "../app/billing/page";
import {
  BillingBody,
  CancelRenewalPopup,
  PaymentHistory,
} from "../components/billing/BillingScreen";
import { ResultsPlanBanner } from "../components/results/ResultsScreen";
import { PlanEndingBanner, RenewalProblemBanner } from "../components/billing/PlanBanners";
import type { AuthUser, BillingHistoryResponse, BillingPlansResponse } from "../lib/api/shared";
import {
  accountPlan,
  afterCancel,
  cancelFailure,
  cancelRenewal,
  fetchBillingHistory,
  paymentRows,
  type AccountInput,
  type AccountPlan,
} from "../lib/billing-account";
import { getContent } from "../lib/content";
import { endingBanner, renewalProblemShown } from "../lib/plan-banners";

// F6 Billing, F7 Cancel renewal, E8 and E9 (Build Plan Phase 7). Fake server answers only.

const ROOT = join(__dirname, "..");
const noop = () => undefined;

const free: AuthUser = {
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

const pro = (plan: AuthUser["subscription_plan"], expires: string): AuthUser => ({
  ...free,
  subscription_status: "pro",
  subscription_plan: plan,
  subscription_expires_at: expires,
});

const PLAN_ORDER = ["day_pass", "weekly", "monthly", "three_month"] as const;

/** A plans answer with the current plan; odd prices so nothing can be worked out in the page. */
function plans(
  currency: "NGN" | "USD",
  current: BillingPlansResponse["current_plan"],
  state: BillingPlansResponse["plans"][number]["state"] = "renew",
): BillingPlansResponse {
  return {
    currency,
    default_currency: currency,
    current_plan: current,
    launch_offer: null,
    plans: PLAN_ORDER.map((plan) => ({
      plan,
      price: currency === "NGN" ? 412345 : 1234,
      duration_hours: 24,
      renews_itself: currency === "USD" && (plan === "monthly" || plan === "three_month"),
      state: plan === current?.plan ? state : "after_plan_ends",
      launch_offer_price: null,
    })),
  };
}

function must(input: AccountInput): AccountPlan {
  const plan = accountPlan(input);
  if (plan === undefined) throw new Error("no plan");
  return plan;
}

describe("F6 Billing", () => {
  it("Free: the Free plan and Get PRO to the plan picker", () => {
    const plan = must({ user: free, history: { pro_ended: false, saved_until: null } });
    expect(plan).toEqual({
      state: "free",
      name: "Free plan",
      line: "5 General scans and 1 Job-specific scan each month.",
      action: { href: "/billing/plans", label: "Get PRO" },
    });
  });

  it("Expired: locked results with the server's saved-until date, and Get PRO again", () => {
    const plan = must({
      user: free,
      history: { pro_ended: true, saved_until: "2027-11-12T10:00:00.000Z" },
    });
    expect(plan.state).toBe("expired");
    expect(plan.name).toBe("Your PRO has ended");
    expect(plan.line).toBe("Your past results are locked. They are saved until 12 Nov 2027.");
    expect(plan.action).toEqual({ href: "/billing/plans", label: "Get PRO again" });
    // No saved scans: no date is made up.
    expect(must({ user: free, history: { pro_ended: true, saved_until: null } }).line).toBe(
      "Your past results are locked.",
    );
  });

  it("a naira plan: Ends on, does not renew, and Renew to E2 for the same plan", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const plan = must({
      user: pro("monthly", ends),
      plans: plans("NGN", { plan: "monthly", ends_at: ends, renews: false }),
    });
    expect(plan).toEqual({
      state: "ends",
      name: "PRO Monthly",
      line: "Ends on 10 Dec 2026. This plan does not renew automatically.",
      action: { href: "/billing/order?plan=monthly", label: "Renew" },
    });
  });

  it("a dollar plan bought on the launch offer: Ends on and Renew, no next charge or Cancel renewal", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const answer = plans("USD", { plan: "monthly", ends_at: ends, renews: false });
    // As the server sends it: a Renew of a one-off plan is one payment (17 Dec).
    const once = {
      ...answer,
      plans: answer.plans.map((option) =>
        option.plan === "monthly" ? { ...option, renews_itself: false } : option,
      ),
    };
    const plan = must({ user: pro("monthly", ends), plans: once });
    expect(plan).toEqual({
      state: "ends",
      name: "PRO Monthly",
      line: "Ends on 10 Dec 2026. This plan does not renew automatically.",
      action: { href: "/billing/order?plan=monthly", label: "Renew" },
    });
    const html = renderToStaticMarkup(createElement(BillingBody, { plan, onCancelRenewal: noop }));
    expect(html).not.toContain("Cancel renewal");
    expect(html).not.toContain("next charge");
  });

  it("a Day Pass: the end has its time, in Lagos time", () => {
    const ends = "2026-11-11T13:30:00.000Z";
    const plan = must({
      user: pro("day_pass", ends),
      plans: plans("NGN", { plan: "day_pass", ends_at: ends, renews: false }),
    });
    expect(plan.name).toBe("PRO Day Pass");
    expect(plan.line).toBe(
      "Ends on 11 Nov 2026 at 2:30 pm. This plan does not renew automatically.",
    );
  });

  it("a dollar plan that renews: the server's price and date, Cancel renewal, no Renew", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const plan = must({
      user: pro("monthly", ends),
      plans: plans("USD", { plan: "monthly", ends_at: ends, renews: true }, "current"),
    });
    expect(plan.state).toBe("renews");
    expect(plan.line).toBe("Your next charge is $12.34 on 10 Dec 2026.");
    expect(plan.cancel).toEqual({ label: "Cancel renewal", until: ends });
    expect(plan.action).toBeUndefined();
  });

  it("a dollar plan with renewal off: PRO until, and nothing offers to undo it (15 Dec)", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const plan = must({
      user: pro("monthly", ends),
      plans: plans("USD", { plan: "monthly", ends_at: ends, renews: false }, "current"),
    });
    expect(plan).toEqual({
      state: "cancelled",
      name: "PRO Monthly",
      line: "PRO until 10 Dec 2026. Renewal is off.",
    });
  });

  it("a dollar Day Pass never renews: Ends on and Renew", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    expect(
      must({
        user: pro("day_pass", ends),
        plans: plans("USD", { plan: "day_pass", ends_at: ends, renews: false }),
      }).state,
    ).toBe("ends");
  });

  it("Grace: the notice, the end and the download deadline with times, and Renew", () => {
    const plan = must({
      user: {
        ...free,
        subscription_status: "grace",
        subscription_plan: "monthly",
        subscription_expires_at: "2026-11-10T09:00:00.000Z",
        grace_until: "2026-11-11T09:00:00.000Z",
      },
      plans: plans("NGN", null, "available"),
    });
    expect(plan.state).toBe("grace");
    expect(plan.line).toBe("Ended on 10 Nov 2026 at 10:00 am. Download only for 24 hours.");
    expect(plan.notice).toEqual({
      title: "Your PRO has ended",
      body: "You can view and download your saved results until 11 Nov 2026 at 10:00 am. Renew to use AutoFix, Magic Write and Re-score again.",
    });
    // The server says nothing can be bought for that plan right now: the plan picker instead.
    expect(plan.action).toEqual({ href: "/billing/plans", label: "Renew" });
  });

  it("offers a retry instead of guessing when an answer is missing", () => {
    expect(accountPlan({ user: free })).toBeUndefined();
    expect(accountPlan({ user: pro("monthly", "2026-12-10T12:00:00.000Z") })).toBeUndefined();
  });

  it("shows no Update card (not at launch), and no payment history before it has loaded", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const html = renderToStaticMarkup(
      createElement(BillingBody, {
        plan: must({
          user: pro("monthly", ends),
          plans: plans("USD", { plan: "monthly", ends_at: ends, renews: true }, "current"),
        }),
        onCancelRenewal: noop,
      }),
    );
    expect(html).not.toContain("Payment history");
    expect(html).not.toContain("No payments yet");
    expect(html).not.toContain("Update card");
    expect(html).toContain(">Cancel renewal</button>");
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Charged twice, or paid and no access?");

    const cancelled = renderToStaticMarkup(
      createElement(BillingBody, {
        plan: must({
          user: pro("monthly", ends),
          plans: plans("USD", { plan: "monthly", ends_at: ends, renews: false }, "current"),
        }),
        onCancelRenewal: noop,
      }),
    );
    // Resume renewal is not at launch (15 Dec): no button, switched off or not, and no promise.
    expect(cancelled).toContain("PRO until 10 Dec 2026. Renewal is off.");
    expect(cancelled).not.toMatch(/resum/i);
    expect(cancelled).not.toContain("<button");
    expect(cancelled).not.toContain('role="status"');
  });

  it("is private (noindex, not in the sitemap) and uses the plain app nav", () => {
    expect(billingMetadata.robots).toEqual({ index: false, follow: false });
    expect(sitemap().some(({ url }) => new URL(url).pathname.startsWith("/billing"))).toBe(false);
    const source = readFileSync(join(ROOT, "components", "billing", "BillingScreen.tsx"), "utf8");
    expect(source).toMatch(/<AppTopBar\s+variant="plain"/);
  });
});

describe("F6 Payment history and See plans", () => {
  const payment = (
    over: Partial<BillingHistoryResponse["payments"][number]>,
  ): BillingHistoryResponse["payments"][number] => ({
    reference: "ref_1",
    date: "2026-11-10T10:00:00.000Z",
    plan: "monthly",
    amount: 999,
    currency: "USD",
    method: null,
    status: "successful",
    ...over,
  });
  const card = (history: BillingHistoryResponse) =>
    renderToStaticMarkup(
      createElement(PaymentHistory, { payments: { kind: "ready", ...paymentRows(history) } }),
    );

  it("asks GET /api/billing/history and shows date, plan, amount in its currency and status", async () => {
    const history: BillingHistoryResponse = {
      payments: [
        payment({ reference: "r3" }),
        payment({
          reference: "r2",
          date: "2026-10-10T10:00:00.000Z",
          plan: "weekly",
          amount: 150000,
          currency: "NGN",
          status: "failed",
        }),
      ],
    };
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(history), { status: 200 }),
    );
    const answer = await fetchBillingHistory(fetchFn);
    expect(String(fetchFn.mock.calls[0]?.[0])).toMatch(/\/api\/billing\/history$/);
    if (answer.kind !== "ok") throw new Error("no answer");
    expect(paymentRows(answer.data)).toEqual({
      rows: [
        {
          reference: "r3",
          date: "10 Nov 2026",
          plan: "Monthly",
          amount: "$9.99",
          status: "Paid",
          failed: false,
        },
        {
          reference: "r2",
          date: "10 Oct 2026",
          plan: "Weekly",
          amount: "₦1,500",
          status: "Failed",
          failed: true,
        },
      ],
    });
    const html = card(answer.data);
    expect(html).toContain(">Payment history</h2>");
    expect(
      html.match(/<th scope="col"[^>]*>([^<]+)</g)?.map((th) => th.replace(/.*>|<$/g, "")),
    ).toEqual(["Date", "Plan", "Amount", "Status"]);
    expect(html).toContain(">$9.99</td>");
    expect(html).toContain(">₦1,500</td>");
    expect(html).toMatch(/data-status="failed"[^>]*>.*>Failed<\/td>/);
    expect(html).not.toContain("Method");
  });

  it("shows Card or Bank transfer as a small line under the plan, and nothing when it is empty", () => {
    const html = card({
      payments: [
        payment({ reference: "a", method: "card" }),
        payment({ reference: "b", method: "transfer", currency: "NGN", amount: 400000 }),
        payment({ reference: "c", method: null, currency: "NGN", amount: 400000 }),
      ],
    });
    // No new column: the method sits inside the plan cell.
    expect(html).not.toContain("Method");
    expect(html.match(/<th /g)).toHaveLength(4);
    expect(html).toMatch(/>Monthly<span class="[^"]*method[^"]*">Card<\/span><\/td>/);
    expect(html).toMatch(/>Monthly<span class="[^"]*method[^"]*">Bank transfer<\/span><\/td>/);
    // An older payment the provider did not describe shows nothing extra.
    expect(html).toMatch(
      /data-status="paid"><td[^>]*>[^<]+<\/td><td class="[^"]*cellPlan[^"]*">Monthly<\/td>/,
    );
    expect(html.match(/<span class="[^"]*method/g)).toHaveLength(2);
  });

  it("says No payments yet. when there are none, and offers Try again when it could not load", () => {
    const empty = card({ payments: [] });
    expect(empty).toContain(">No payments yet.</p>");
    expect(empty).not.toContain("<table");
    const failed = renderToStaticMarkup(
      createElement(PaymentHistory, { payments: { kind: "failed" }, onRetry: noop }),
    ).replaceAll("&#x27;", "'");
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("We couldn't load your payments just now.");
    expect(failed).toContain(">Try again</button>");
    // Nothing at all while it loads, so the card never flashes empty.
    expect(
      renderToStaticMarkup(createElement(PaymentHistory, { payments: { kind: "loading" } })),
    ).toBe("");
  });

  it("links See plans to the plan picker, except where the main button already goes there", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const renews = renderToStaticMarkup(
      createElement(BillingBody, {
        plan: must({
          user: pro("monthly", ends),
          plans: plans("USD", { plan: "monthly", ends_at: ends, renews: true }, "current"),
        }),
        onCancelRenewal: noop,
      }),
    );
    expect(renews).toMatch(/<a class="[^"]*quiet[^"]*" href="\/billing\/plans">See plans<\/a>/);
    const freePage = renderToStaticMarkup(
      createElement(BillingBody, {
        plan: must({ user: free, history: { pro_ended: false, saved_until: null } }),
        onCancelRenewal: noop,
      }),
    );
    expect(freePage).toMatch(/href="\/billing\/plans">Get PRO<\/a>/);
    expect(freePage).not.toContain("See plans");
  });
});

describe("F7 Cancel renewal", () => {
  it("asks once with a POST and sends no plan, price or date", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ renews: false, pro_until: "2026-12-10T12:00:00.000Z" }), {
          status: 200,
        }),
    );
    const answer = await cancelRenewal(fetchFn);
    expect(answer).toEqual({
      kind: "ok",
      data: { renews: false, pro_until: "2026-12-10T12:00:00.000Z" },
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0]?.[0])).toMatch(/\/api\/billing\/cancel-renewal$/);
    expect(fetchFn.mock.calls[0]?.[1]?.method).toBe("POST");
    expect(fetchFn.mock.calls[0]?.[1]?.body).toBeUndefined();
  });

  it("moves the page to Renewal cancelled with a calm line, using the server's end date", () => {
    const ends = "2026-12-10T12:00:00.000Z";
    const input: AccountInput = {
      user: pro("monthly", ends),
      plans: plans("USD", { plan: "monthly", ends_at: ends, renews: true }, "current"),
    };
    expect(afterCancel(input, { renews: false, pro_until: ends })).toEqual({
      state: "cancelled",
      name: "PRO Monthly",
      line: "PRO until 10 Dec 2026. Renewal is off.",
      confirmation: "Your plan stays on until 10 Dec 2026. After that you can choose a plan again.",
    });
    // The server's pro_until wins over the date the page loaded with.
    const later = afterCancel(input, { renews: false, pro_until: "2026-12-12T12:00:00.000Z" });
    expect(later?.line).toBe("PRO until 12 Dec 2026. Renewal is off.");
    expect(later?.confirmation).toBe(
      "Your plan stays on until 12 Dec 2026. After that you can choose a plan again.",
    );
    const html = renderToStaticMarkup(
      createElement(BillingBody, {
        plan: afterCancel(input, { renews: false, pro_until: ends }) ?? must(input),
        onCancelRenewal: noop,
      }),
    );
    expect(html).toMatch(
      /<p[^>]*role="status"[^>]*>Your plan stays on until 10 Dec 2026\. After that you can choose a plan again\.<\/p>/,
    );
    expect(html).not.toMatch(/resum/i);
  });

  it("says the plan has not changed when cancelling fails, never the payment wording", () => {
    const failed =
      "We couldn't cancel your renewal just now. Your plan has not changed. Please try again soon.";
    expect(cancelFailure({ kind: "error", code: "payment_unavailable" })).toBe(failed);
    expect(cancelFailure({ kind: "error", code: "internal_error" })).toBe(failed);
    expect(cancelFailure({ kind: "error", code: "renewal_not_active" })).toBe(
      getContent("shared/errors").byCode.renewal_not_active,
    );
    expect(cancelFailure({ kind: "network" })).toBe(getContent("shared/errors").network);
  });

  it("shows the popup wording, with Keep my plan as the main button", () => {
    const html = renderToStaticMarkup(
      createElement(CancelRenewalPopup, {
        until: "2026-12-10T12:00:00.000Z",
        onClose: noop,
        onCancelled: noop,
      }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Cancel renewal?");
    expect(html).toContain(
      "You keep PRO until 10 Dec 2026. After that you won&#x27;t be charged, and your plan moves to Free.</p>",
    );
    expect(html).not.toMatch(/resum/i);
    expect(html).toMatch(/class="[^"]*quiet[^"]*"[^>]*>Cancel renewal<\/button>/);
    expect(html).toMatch(/class="[^"]*primary[^"]*"[^>]*>Keep my plan<\/button>/);
  });
});

describe("E8 Plan ending", () => {
  const ends = "2026-12-15T12:00:00.000Z";
  const at = (iso: string) => new Date(iso);

  it("warns a Day Pass in its last hour only", () => {
    const user = pro("day_pass", ends);
    expect(endingBanner(user, at("2026-12-15T10:59:00.000Z"), false)).toBeUndefined();
    expect(endingBanner(user, at("2026-12-15T11:00:00.000Z"), false)?.kind).toBe("ending");
    expect(endingBanner(user, at("2026-12-15T11:59:00.000Z"), false)).toMatchObject({
      kind: "ending",
      title: "Your Day Pass ends in 1 hour.",
      body: "Renew to keep AutoFix, Magic Write and your saved results.",
    });
    expect(endingBanner(user, at("2026-12-15T12:00:00.000Z"), false)).toBeUndefined();
    // Other plans have their reminder email instead.
    expect(endingBanner(pro("weekly", ends), at("2026-12-15T11:30:00.000Z"), false)).toBe(
      undefined,
    );
  });

  it("in grace: the download deadline from the server, with its time", () => {
    const banner = endingBanner(
      { ...free, subscription_status: "grace", grace_until: "2026-11-11T09:00:00.000Z" },
      at("2026-11-10T12:00:00.000Z"),
      true,
    );
    expect(banner).toEqual({
      kind: "grace",
      title: "Your PRO has ended",
      body: "You can view and download your saved results until 11 Nov 2026 at 10:00 am.",
      action: "Renew",
    });
  });

  it("after grace: saved results locked; a Free account that never had PRO sees nothing", () => {
    expect(endingBanner(free, at("2026-12-15T10:00:00.000Z"), true)).toEqual({
      kind: "locked",
      title: "Your PRO has ended",
      body: "Your saved results are locked. They open again when you get PRO.",
    });
    expect(endingBanner(free, at("2026-12-15T10:00:00.000Z"), false)).toBeUndefined();
  });

  it("shows Renew only when the page gives it somewhere to go, and close only on the warning", () => {
    const warning = endingBanner(pro("day_pass", ends), at("2026-12-15T11:30:00.000Z"), false);
    if (warning === undefined) throw new Error("no banner");
    const unlinked = renderToStaticMarkup(createElement(PlanEndingBanner, { banner: warning }));
    expect(unlinked).not.toContain(">Renew<");
    expect(unlinked).toContain('aria-label="Close this message"');
    const linked = renderToStaticMarkup(
      createElement(PlanEndingBanner, { banner: warning, renewHref: "/billing/plans" }),
    );
    expect(linked).toMatch(/<a[^>]*href="\/billing\/plans"[^>]*>Renew<\/a>/);

    const locked = endingBanner(free, at("2026-12-15T10:00:00.000Z"), true);
    if (locked === undefined) throw new Error("no banner");
    const html = renderToStaticMarkup(
      createElement(PlanEndingBanner, { banner: locked, renewHref: "/billing/plans" }),
    );
    expect(html).not.toContain("<a");
    expect(html).not.toContain("<button");
  });
});

describe("E8 on the result screens", () => {
  const ends = "2026-12-15T12:00:00.000Z";
  const at = (iso: string) => new Date(iso);
  const banner = (user: AuthUser | undefined, now: string) =>
    renderToStaticMarkup(
      createElement(ResultsPlanBanner, {
        viewer: user === undefined ? { kind: "guest" } : { kind: "signedIn", user },
        now: at(now),
      }),
    );

  it("a Day Pass in its last hour: the warning with Renew to the plan picker", () => {
    const page = banner(pro("day_pass", ends), "2026-12-15T11:30:00.000Z");
    expect(page).toContain('data-banner="ending"');
    expect(page).toMatch(/<a class="[^"]*" href="\/billing\/plans">Renew<\/a>/);
  });

  it("the 24-hour grace: the download-only line with Renew to the plan picker", () => {
    const grace: AuthUser = {
      ...free,
      subscription_status: "grace",
      subscription_plan: "monthly",
      grace_until: "2026-12-16T12:00:00.000Z",
    };
    const page = banner(grace, "2026-12-15T13:00:00.000Z");
    expect(page).toContain('data-banner="grace"');
    expect(page).toMatch(/<a class="[^"]*" href="\/billing\/plans">Renew<\/a>/);
  });

  it("nothing for a guest, Free, a PRO plan with time left, or before the session answers", () => {
    expect(banner(undefined, "2026-12-15T11:30:00.000Z")).toBe("");
    expect(banner(free, "2026-12-15T11:30:00.000Z")).toBe("");
    expect(banner(pro("day_pass", ends), "2026-12-15T10:00:00.000Z")).toBe("");
    expect(banner(pro("monthly", ends), "2026-12-15T11:30:00.000Z")).toBe("");
    expect(
      renderToStaticMarkup(
        createElement(ResultsPlanBanner, {
          viewer: undefined,
          now: at("2026-12-15T11:30:00.000Z"),
        }),
      ),
    ).toBe("");
  });
});

describe("E9 Renewal problem", () => {
  it("shows only while PRO is on, set to renew and the server says the charge failed", () => {
    const on: AuthUser = { ...pro("monthly", "2026-12-20T10:00:00.000Z"), auto_renew: true };
    expect(renewalProblemShown({ ...on, renewal_failed: true })).toBe(true);
    expect(renewalProblemShown(on)).toBe(false);
    expect(renewalProblemShown({ ...on, renewal_failed: true, auto_renew: false })).toBe(false);
    expect(renewalProblemShown({ ...on, renewal_failed: true, subscription_status: "grace" })).toBe(
      false,
    );
    expect(renewalProblemShown({ ...free, renewal_failed: true })).toBe(false);
  });

  it("keeps its wording, with no Update card button or popup (removed from the backend)", () => {
    const banner = renderToStaticMarkup(createElement(RenewalProblemBanner));
    expect(banner).toContain("We couldn&#x27;t charge your card for PRO");
    expect(banner).toContain("Fix your payment method to keep PRO. We will try again.");
    expect(banner).not.toContain("<button");
    expect(banner).not.toContain("dialog");
    expect(banner).not.toContain("Update your card");
    expect(JSON.stringify(getContent("app/plan-banners"))).not.toMatch(
      /Update your card|Fix payment method/,
    );
  });

  it("adds the Bachs card link line after the message, as plain text with no button (18 Dec)", () => {
    const banner = renderToStaticMarkup(createElement(RenewalProblemBanner)).replaceAll(
      "&#x27;",
      "'",
    );
    const line =
      "Our payment partner Bachs has emailed you a secure link to update your card. The link works for 30 days.";
    expect(banner).toContain(`We will try again.</p><p class="`);
    expect(banner.match(/<p class="[^"]*body[^"]*">([^<]+)<\/p>/g)).toEqual([
      expect.stringContaining("Fix your payment method to keep PRO. We will try again."),
      expect.stringContaining(line),
    ]);
    expect(banner).not.toMatch(/<button|<a /);
    expect(getContent("app/plan-banners").renewal.cardLink).not.toMatch(/[:;\u2014]/);
  });
});

describe("F6, F7, E8 and E9 copy", () => {
  it("has no em dashes, colons or semicolons", () => {
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (value !== null && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk(getContent("app/billing-account"));
    walk(getContent("app/plan-banners"));
    const banned = new RegExp(`[${String.fromCharCode(0x2014)};:]`);
    expect(strings.filter((value) => banned.test(value))).toEqual([]);
  });
});
