import type { SubscriptionPlan } from "../api/shared";
import { MARKETING_LAUNCH_OFFER_SHOWN, MARKETING_PLAN_PRICES } from "../config";

/**
 * G1 "Free and PRO": which currency and plan are picked, and the price text for them. The
 * amounts come from one config (kobo and cents) until the plans endpoint gives them live in
 * Phase 7; nothing here is sent to the server as a price (AGENTS.md section 2, rule 3).
 */

export type Currency = keyof typeof MARKETING_PLAN_PRICES;

export const CURRENCIES: readonly Currency[] = ["NGN", "USD"];

/** The plan chips in order: Day Pass, Weekly, Monthly, 3-Month. */
export const PLANS: readonly SubscriptionPlan[] = ["day_pass", "weekly", "monthly", "three_month"];

/**
 * The page starts on naira. There is no location lookup yet (Build Plan Phase 9 wires the
 * toggle to the Phase 7 location service), so a visitor picks USD by hand.
 */
export const DEFAULT_CURRENCY: Currency = "NGN";

/** Monthly is selected by default (G1 notes). */
export const DEFAULT_PLAN: SubscriptionPlan = "monthly";

const GROUPING = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const DECIMALS = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * An amount in kobo or cents as shown on the card: whole amounts with no decimals (4,000 and 0),
 * the rest with two (9.99).
 */
export function formatAmount(minor: number): string {
  const major = minor / 100;
  return Number.isInteger(major) ? GROUPING.format(major) : DECIMALS.format(major);
}

/** The price of one PRO plan in the chosen currency, in kobo or cents. */
export function planPrice(currency: Currency, plan: SubscriptionPlan): number {
  return MARKETING_PLAN_PRICES[currency][plan];
}

/**
 * The launch offer pill: Monthly and 3-Month only, and only while the offer is real. It is off
 * until the plans endpoint can say so (MARKETING_LAUNCH_OFFER_SHOWN, Phase 7).
 */
export function launchOfferShown(
  plan: SubscriptionPlan,
  offerLive: boolean = MARKETING_LAUNCH_OFFER_SHOWN,
): boolean {
  return offerLive && (plan === "monthly" || plan === "three_month");
}
