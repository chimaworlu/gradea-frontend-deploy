"use client";

import Link from "next/link";
import { useState } from "react";
import type { SubscriptionPlan } from "../../../lib/api/shared";
import { MARKETING_LAUNCH_OFFER_SHOWN } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { MARKETING_PATHS, getStartedPath } from "../../../lib/marketing/links";
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  DEFAULT_PLAN,
  PLANS,
  formatAmount,
  launchOfferShown,
  planPrice,
  type Currency,
} from "../../../lib/marketing/pricing";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import styles from "./HomePricing.module.css";

const text = getContent("marketing/home").pricing;

/**
 * G1 Free and PRO: the NGN / USD switch, then the Free card (white) and the PRO card (the demo's
 * navy gradient) side by side, the same height. The page starts on naira and Monthly. Switching
 * the currency or a plan chip swaps the price, its unit, the launch offer pill and the Free
 * card's symbol with a short fade (G1 notes, "Free and PRO"). Prices are display only and come
 * from one config until the plans endpoint (Phase 7). Both buttons go to Contact until the app
 * is linked: Start free then goes to the upload flow, Get PRO to the plan picker.
 */
export function HomePricing({
  initialCurrency = DEFAULT_CURRENCY,
  initialPlan = DEFAULT_PLAN,
  offerLive = MARKETING_LAUNCH_OFFER_SHOWN,
}: {
  initialCurrency?: Currency;
  initialPlan?: SubscriptionPlan;
  offerLive?: boolean;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const [plan, setPlan] = useState(initialPlan);
  // Nothing fades on the first paint; only a switch the visitor makes does.
  const [switched, setSwitched] = useState(false);

  const symbol = text.currencies[currency].symbol;
  const price = (minor: number) =>
    fillPlaceholders(text.price, { symbol, amount: formatAmount(minor) });
  const offer = launchOfferShown(plan, offerLive);
  const swap = `${currency}-${plan}`;

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <div className={styles.switch} role="group" aria-label={text.currencyLabel}>
        {CURRENCIES.map((value) => (
          <button
            key={value}
            type="button"
            className={styles.currency}
            aria-pressed={currency === value}
            onClick={() => {
              setCurrency(value);
              setSwitched(true);
            }}
          >
            {text.currencies[value].label}
          </button>
        ))}
      </div>

      <div className={styles.cards}>
        <article className={`${styles.card} ${styles.free}`}>
          <h3 className={styles.name}>{text.free.name}</h3>
          <p className={styles.priceRow} aria-live="polite">
            <span key={currency} className={styles.price} data-swap={switched}>
              {price(0)}
            </span>{" "}
            <span className={styles.unit}>{text.free.unit}</span>
          </p>
          <ul className={styles.lines}>
            {text.free.lines.map((line) => (
              <li key={line} className={styles.line}>
                <FieldIcon name="check" className={styles.check} />
                {line}
              </li>
            ))}
          </ul>
          <Link className={`${styles.button} ${styles.outlined}`} href={getStartedPath()}>
            {text.free.button}
          </Link>
        </article>

        <article className={`${styles.card} ${styles.pro}`}>
          <h3 className={styles.name}>{text.pro.name}</h3>
          <div className={styles.plans} role="group" aria-label={text.pro.plansLabel}>
            {PLANS.map((value) => (
              <button
                key={value}
                type="button"
                className={styles.plan}
                aria-pressed={plan === value}
                onClick={() => {
                  setPlan(value);
                  setSwitched(true);
                }}
              >
                {text.pro.plans[value].name}
              </button>
            ))}
          </div>
          <p className={styles.priceRow} aria-live="polite">
            <span key={swap} className={styles.swapped} data-swap={switched}>
              <span className={styles.price}>{price(planPrice(currency, plan))}</span>{" "}
              <span className={styles.unit}>{text.pro.plans[plan].unit}</span>
            </span>
          </p>
          {offer ? (
            <p key={swap} className={styles.offer} data-swap={switched}>
              {text.pro.offer}
            </p>
          ) : null}
          <ul className={styles.lines}>
            {text.pro.lines.map((line) => (
              <li key={line} className={styles.line}>
                <FieldIcon name="check" className={styles.check} />
                {line}
              </li>
            ))}
          </ul>
          {/* The plan picker (Phase 7) once the app is linked; Contact until then. */}
          <Link className={`${styles.button} ${styles.light}`} href={MARKETING_PATHS.contact}>
            {text.pro.button}
          </Link>
        </article>
      </div>
    </MarketingSection>
  );
}
