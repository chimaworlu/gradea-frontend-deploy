import type { SubscriptionPlan } from "../api/shared";
import {
  LAUNCH_OFFER_PERCENT,
  MARKETING_LAUNCH_OFFER_SHOWN,
  MARKETING_PLAN_DAYS,
  MARKETING_PLAN_PRICES,
} from "../config";
import { fillPlaceholders, getContent } from "../content";

/**
 * G1 "Free and PRO" and G4 Pricing: which currency and plan are picked, and the text for them. The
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

/** An amount with its symbol: ₦4,000 or $9.99. */
export function formatPrice(currency: Currency, minor: number): string {
  const { price, currencies } = getContent("marketing/home").pricing;
  return fillPlaceholders(price, {
    symbol: currencies[currency].symbol,
    amount: formatAmount(minor),
  });
}

/** In dollars (card only) Monthly and 3-Month renew; nothing else does (G4 notes). */
export function planRenews(currency: Currency, plan: SubscriptionPlan): boolean {
  return currency === "USD" && (plan === "monthly" || plan === "three_month");
}

/** "Lasts 24 hours", "Lasts 30 days" or "Renews every 30 days". */
export function planTerm(currency: Currency, plan: SubscriptionPlan): string {
  const { hero } = getContent("marketing/pricing");
  const days = MARKETING_PLAN_DAYS[plan];
  if (plan === "day_pass") return fillPlaceholders(hero.lastsHours, { hours: days * 24 });
  return fillPlaceholders(planRenews(currency, plan) ? hero.renews : hero.lasts, { days });
}

/**
 * The plan's price for one day, rounded: to the naira, or to the cent. Worked out from the price
 * and the length, so it follows a price change.
 */
export function pricePerDay(currency: Currency, plan: SubscriptionPlan): number {
  const smallest = currency === "NGN" ? 100 : 1;
  const perDay = planPrice(currency, plan) / MARKETING_PLAN_DAYS[plan];
  return Math.round(perDay / smallest) * smallest;
}

/**
 * "about ₦133 a day". The Day Pass says "One payment" instead, in both currencies: a price per
 * day for a plan that lasts one day only repeats its price.
 */
export function planPerDay(currency: Currency, plan: SubscriptionPlan): string {
  const { hero } = getContent("marketing/pricing");
  if (plan === "day_pass") return hero.onePayment;
  return fillPlaceholders(hero.perDay, {
    price: formatPrice(currency, pricePerDay(currency, plan)),
  });
}

/** The first cycle's price with the launch offer, for display only. */
export function launchPrice(currency: Currency, plan: SubscriptionPlan): number {
  return Math.round((planPrice(currency, plan) * (100 - LAUNCH_OFFER_PERCENT)) / 100);
}
