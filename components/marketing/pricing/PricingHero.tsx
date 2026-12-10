"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { SubscriptionPlan } from "../../../lib/api/shared";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { MARKETING_PATHS, getStartedPath } from "../../../lib/marketing/links";
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  PLANS,
  formatPrice,
  launchOfferShown,
  planPerDay,
  planPrice,
  planTerm,
  type Currency,
} from "../../../lib/marketing/pricing";
import { FieldIcon } from "../../icons/FieldIcon";
import { CurrencySwitch } from "../CurrencySwitch";
import layout from "../general/GeneralHero.module.css";
import home from "../home/HomePricing.module.css";
import { MarketingSection } from "../MarketingShell";
import styles from "./PricingHero.module.css";

const { hero: text } = getContent("marketing/pricing");
const shared = getContent("marketing/home").pricing;

/** A place in the page's entrance; the CSS turns it into a delay. */
function order(place: number): CSSProperties & Record<"--order", number> {
  return { "--order": place };
}

/**
 * G4 Hero: the heading, the NGN / USD switch, the four PRO plans and the Free bar (G4 notes,
 * "Hero"). It starts in naira for everyone; there is no location lookup yet. On load the heading,
 * then the cards 0.1s apart, then the bar fade in: CSS only, so nothing waits for a script. Prices
 * are display only, from one config until the plans endpoint (Phase 7). The buttons go to Contact
 * until the app is linked: Start free then goes to the upload flow, Get PRO to checkout.
 */
export function PricingHero({
  initialCurrency = DEFAULT_CURRENCY,
  offerLive,
}: {
  initialCurrency?: Currency;
  offerLive: boolean;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  return (
    <MarketingSection label={text.title}>
      <div className={`${layout.intro} ${styles.enter}`} style={order(0)}>
        <p className={layout.eyebrow}>{text.eyebrow}</p>
        <h1 className={layout.title}>{text.title}</h1>
        <p className={layout.line}>{text.line}</p>
        <div className={styles.switch}>
          <CurrencySwitch currency={currency} onChange={setCurrency} />
        </div>
      </div>

      <ul className={styles.plans} aria-label={text.plansLabel}>
        {PLANS.map((plan, index) => (
          <li key={plan} className={`${styles.plan} ${styles.enter}`} style={order(index + 1)}>
            <PlanCard plan={plan} currency={currency} offerLive={offerLive} />
          </li>
        ))}
      </ul>

      <div className={`${styles.free} ${styles.enter}`} style={order(PLANS.length + 1)}>
        <h2 className={styles.freeName}>{shared.free.name}</h2>
        <p className={styles.freePrice}>
          <InCurrency current={currency}>{(value) => formatPrice(value, 0)}</InCurrency>
          <span className={home.unit}>{shared.free.unit}</span>
        </p>
        <ul className={styles.freeLines}>
          {text.freeLines.map((line) => (
            <li key={line} className={styles.freeLine}>
              <FieldIcon name="check" className={styles.check} />
              {line}
            </li>
          ))}
        </ul>
        <Link className={`${home.button} ${home.outlined} ${styles.start}`} href={getStartedPath()}>
          {shared.free.button}
        </Link>
      </div>
    </MarketingSection>
  );
}

function PlanCard({
  plan,
  currency,
  offerLive,
}: {
  plan: SubscriptionPlan;
  currency: Currency;
  offerLive: boolean;
}) {
  const { name } = shared.pro.plans[plan];
  const { button, offer } = shared.pro;
  return (
    <>
      <h2 className={styles.name}>{name}</h2>
      <p className={`${home.price} ${styles.price}`}>
        <InCurrency current={currency}>
          {(value) => formatPrice(value, planPrice(value, plan))}
        </InCurrency>
      </p>
      <p className={styles.term}>
        <InCurrency current={currency}>{(value) => planTerm(value, plan)}</InCurrency>
      </p>
      <p className={styles.perDay}>
        <InCurrency current={currency}>{(value) => planPerDay(value, plan)}</InCurrency>
      </p>
      {launchOfferShown(plan, offerLive) ? <p className={styles.offer}>{offer}</p> : null}
      {/* Checkout (Phase 7) once the app is linked; Contact until then. */}
      <Link
        className={styles.getPro}
        href={MARKETING_PATHS.contact}
        aria-label={fillPlaceholders(text.getProLabel, { button, plan: name })}
      >
        {button}
      </Link>
    </>
  );
}

/**
 * One piece of text in each currency, in the same spot. The two cross-fade on a switch, and the
 * spot is always as big as the larger one, so no card moves or resizes. The one not picked is
 * hidden from everyone, screen readers included.
 */
function InCurrency({
  current,
  children,
}: {
  current: Currency;
  children: (currency: Currency) => ReactNode;
}) {
  return (
    <span className={styles.currencies}>
      {CURRENCIES.map((value) => (
        <span key={value} data-currency={value} data-shown={value === current}>
          {children(value)}
        </span>
      ))}
    </span>
  );
}
