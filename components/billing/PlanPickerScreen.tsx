"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AuthUser, Currency } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import {
  fetchPlans,
  planPicker,
  plansPath,
  type PlanCard,
  type PlanPicker,
} from "../../lib/billing";
import { MARKETING_LAUNCH_OFFER_SHOWN } from "../../lib/config";
import { getContent } from "../../lib/content";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar } from "../app/AppTopBar";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./billing.module.css";

type View =
  | { kind: "loading" }
  | { kind: "ready"; user: AuthUser; picker: PlanPicker }
  | { kind: "failed"; user?: AuthUser; message: string };

/**
 * E1 Plan picker (Build Plan Phase 7, PRD FR-41 to FR-44 and FR-58). Signed-in only. GET
 * /api/auth/me (for the account menu) and GET /api/billing/plans, asked together once per load
 * (AGENTS.md section 5). The plans answer decides the currency, the prices, each plan's state and
 * the launch offer; nothing is worked out here. The NGN | USD switch (15 Dec, PRD FR-21) starts
 * on the answer's currency (default_currency, for where the person is, unless the address names
 * one) and asks the server again for the other; while a plan is active it is fixed on the paid
 * currency (PRD FR-46). The offer also stays behind the homepage launch pill setting
 * (MARKETING_LAUNCH_OFFER_SHOWN).
 */
export function PlanPickerScreen({ currency: asked }: { currency?: Currency } = {}) {
  const text = getContent("app/billing").plans;
  const errors = getContent("shared/errors");
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [switching, setSwitching] = useState<Currency | undefined>(undefined);
  const [switchError, setSwitchError] = useState<string | undefined>(undefined);
  // Only the latest switch counts, however fast the taps.
  const latest = useRef(0);

  async function onSwitch(next: Currency) {
    if (view.kind !== "ready" || view.picker.currencySwitch.fixed) return;
    if (next === view.picker.currency || switching !== undefined) return;
    const ticket = ++latest.current;
    setSwitching(next);
    setSwitchError(undefined);
    const answer = await fetchPlans(undefined, next);
    if (ticket !== latest.current) return;
    setSwitching(undefined);
    if (answer.kind === "error" && answer.code === "not_signed_in") {
      window.location.assign(LOGIN_PATH);
      return;
    }
    if (answer.kind !== "ok") {
      // The prices stay as they were, in the currency still shown on the switch.
      setSwitchError(text.switchFailed);
      return;
    }
    setView({
      ...view,
      picker: planPicker({ plans: answer.data, offerOn: MARKETING_LAUNCH_OFFER_SHOWN }),
    });
    // Back from E2 comes back to the same currency.
    window.history.replaceState(null, "", plansPath(answer.data.currency));
  }

  useEffect(() => {
    let current = true;
    void (async () => {
      const [me, plans] = await Promise.all([fetchViewer(), fetchPlans(undefined, asked)]);
      if (!current) return;
      for (const answer of [me, plans]) {
        if (answer.kind === "error" && answer.code === "not_signed_in") {
          window.location.assign(LOGIN_PATH);
          return;
        }
      }
      if (me.kind !== "ok") {
        setView({
          kind: "failed",
          message: me.kind === "network" ? errors.network : errors.byCode[me.code],
        });
        return;
      }
      const user = me.data.user;
      if (plans.kind !== "ok") {
        setView({
          kind: "failed",
          user,
          message: plans.kind === "network" ? errors.network : errors.byCode[plans.code],
        });
        return;
      }
      setView({
        kind: "ready",
        user,
        picker: planPicker({ plans: plans.data, offerOn: MARKETING_LAUNCH_OFFER_SHOWN }),
      });
    })();
    return () => {
      current = false;
    };
  }, [attempt, errors, asked]);

  const user = view.kind === "loading" ? undefined : view.user;
  return (
    <>
      <AppTopBar
        variant="plain"
        viewer={user === undefined ? undefined : { kind: "signedIn", user }}
      />
      <main className={`${styles.page} ${styles.pickerPage}`}>
        <div className={styles.picker}>
          <h1 className={styles.heading}>{text.heading}</h1>
          {view.kind === "ready" ? (
            <PickerBody
              picker={view.picker}
              switching={switching}
              switchError={switchError}
              onSwitch={(next) => void onSwitch(next)}
            />
          ) : null}
          {view.kind === "failed" ? (
            <div className={styles.loadError} role="alert">
              <p>{view.message}</p>
              <button
                type="button"
                className={styles.outline}
                onClick={() => {
                  setView({ kind: "loading" });
                  setAttempt((count) => count + 1);
                }}
              >
                {text.retry}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </>
  );
}

export function PickerBody({
  picker,
  switching,
  switchError,
  onSwitch,
}: {
  picker: PlanPicker;
  switching?: Currency;
  switchError?: string;
  onSwitch?: (currency: Currency) => void;
}) {
  const text = getContent("app/billing").plans;
  return (
    <>
      <p className={styles.lead}>{picker.lead}</p>
      <CurrencySwitch
        selected={picker.currencySwitch.selected}
        fixed={picker.currencySwitch.fixed}
        switching={switching}
        onSwitch={onSwitch}
      />
      {picker.planLine === undefined ? null : <p className={styles.planLine}>{picker.planLine}</p>}
      <p className={styles.switchError} role="alert">
        {switchError ?? ""}
      </p>
      <ul className={styles.cards}>
        {picker.cards.map((card) => (
          <PlanCardView key={card.plan} card={card} />
        ))}
      </ul>
      {picker.spotsLine === undefined ? null : (
        <p className={`${styles.small} ${styles.spots}`}>{picker.spotsLine}</p>
      )}
      <section className={styles.includes} aria-labelledby="pro-includes">
        <h2 id="pro-includes" className={styles.includesHeading}>
          {text.includes.heading}
        </h2>
        <ul className={styles.includesList}>
          {text.includes.items.map((item) => (
            <li key={item}>
              <FieldIcon name="check" />
              {item}
            </li>
          ))}
        </ul>
      </section>
      <p className={`${styles.small} ${styles.footnote}`}>{picker.footnote}</p>
    </>
  );
}

const CURRENCIES = ["NGN", "USD"] as const satisfies readonly Currency[];

/**
 * E1's NGN | USD switch (E1 frames): two outlined buttons, the picked one tinted. Fixed on the
 * paid currency while a plan is active: the other is switched off, so it never offers prices the
 * server would not charge.
 */
export function CurrencySwitch({
  selected,
  fixed,
  switching,
  onSwitch,
}: {
  selected: Currency;
  fixed: boolean;
  switching?: Currency;
  onSwitch?: (currency: Currency) => void;
}) {
  const text = getContent("app/billing").plans.currency;
  return (
    <div className={styles.currencySwitch} role="group" aria-label={text.label}>
      {CURRENCIES.map((value) => (
        <button
          key={value}
          type="button"
          className={styles.currencyOption}
          aria-pressed={value === selected}
          aria-busy={value === switching ? true : undefined}
          disabled={fixed && value !== selected}
          onClick={() => onSwitch?.(value)}
        >
          {text.options[value]}
        </button>
      ))}
    </div>
  );
}

function PlanCardView({ card }: { card: PlanCard }) {
  const nameId = `plan-${card.plan}`;
  return (
    <li className={styles.card} aria-labelledby={nameId} data-plan={card.plan}>
      <div className={styles.tagSlot}>
        {card.tag === undefined ? null : (
          <span className={styles.tag} data-tag={card.tag.kind}>
            {card.tag.label}
          </span>
        )}
      </div>
      <h2 id={nameId} className={styles.name}>
        {card.name}
      </h2>
      <p className={styles.caption}>{card.caption}</p>
      <p className={styles.price}>{card.price}</p>
      {card.notes.map((note) => (
        <p key={note} className={styles.note}>
          {note}
        </p>
      ))}
      <div className={styles.cardAction}>
        {card.action.kind === "link" ? (
          <Link className={styles.primary} href={card.action.href}>
            {card.action.label}
          </Link>
        ) : (
          <button type="button" className={styles.waiting} disabled>
            {card.action.label}
          </button>
        )}
      </div>
    </li>
  );
}
