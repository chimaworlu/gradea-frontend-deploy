"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AuthUser, Currency, SubscriptionPlan } from "../../lib/api/shared";
import type { ApiResult } from "../../lib/api/client";
import { LOGIN_PATH } from "../../lib/auth/forms";
import {
  fetchQuote,
  orderSummary,
  PLANS_PATH,
  plansPath,
  startCheckout,
  type OrderSummary,
} from "../../lib/billing";
import { getContent } from "../../lib/content";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar } from "../app/AppTopBar";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./billing.module.css";

type View =
  | { kind: "loading" }
  | { kind: "ready"; summary: OrderSummary }
  /** retry: a network or server problem; without it the server said no (go back to plans). */
  | { kind: "failed"; message: string; retry: boolean };

/** A problem's wording: the shared network line, or the server code's own message. */
function problem(result: Exclude<ApiResult<unknown>, { kind: "ok" }>): string {
  const errors = getContent("shared/errors");
  return result.kind === "network" ? errors.network : errors.byCode[result.code];
}

/**
 * E2 Order summary (Build Plan Phase 7, PRD FR-46), for everyone, every plan and both
 * currencies. Every amount and line is the server's quote, never worked out here (money-and-
 * billing section 4). "Continue to payment" sends only the plan and the currency picked on E1;
 * the server prices it, starts the payment and answers with Bachs's page, and the button locks
 * after one tap so it cannot start two.
 */
export function OrderSummaryScreen({
  plan,
  currency,
}: {
  plan: SubscriptionPlan | undefined;
  /** From E1's switch, in the address. Without it the server uses its default. */
  currency?: Currency;
}) {
  const text = getContent("app/billing").order;
  const [user, setUser] = useState<AuthUser | undefined>(undefined);
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | undefined>(undefined);
  const locked = useRef(false);

  useEffect(() => {
    // No plan, or not a plan, in the address: back to the picker.
    if (plan === undefined) {
      window.location.replace(PLANS_PATH);
      return undefined;
    }
    let current = true;
    void Promise.all([fetchViewer(), fetchQuote(plan, undefined, currency)]).then(([me, quote]) => {
      if (!current) return;
      const signedOut = (result: ApiResult<unknown>) =>
        result.kind === "error" && result.code === "not_signed_in";
      if (signedOut(me) || signedOut(quote)) {
        window.location.assign(LOGIN_PATH);
        return;
      }
      if (me.kind === "ok") setUser(me.data.user);
      if (quote.kind === "ok") {
        setView({ kind: "ready", summary: orderSummary(quote.data) });
        return;
      }
      setView({
        kind: "failed",
        message: problem(quote),
        retry: quote.kind === "network" || quote.code === "internal_error",
      });
    });
    return () => {
      current = false;
    };
  }, [plan, currency, attempt]);

  async function onContinue() {
    if (plan === undefined || locked.current) return;
    locked.current = true;
    setPaying(true);
    setPayError(undefined);
    const answer = await startCheckout(plan, undefined, currency);
    if (answer.kind === "ok") {
      window.location.assign(answer.data.checkout_url);
      return;
    }
    // Nothing was charged: say why and let them try once more.
    locked.current = false;
    setPaying(false);
    setPayError(problem(answer));
  }

  return (
    <>
      <AppTopBar
        variant="plain"
        viewer={user === undefined ? undefined : { kind: "signedIn", user }}
      />
      <main className={styles.page}>
        <div className={styles.column}>
          <Link className={`${styles.textLink} ${styles.back}`} href={plansPath(currency)}>
            <FieldIcon name="chevronLeft" />
            {text.back}
          </Link>
          <h1 className={styles.heading}>{text.heading}</h1>
          {view.kind === "ready" ? (
            <OrderBody
              summary={view.summary}
              paying={paying}
              error={payError}
              onContinue={() => void onContinue()}
            />
          ) : null}
          {view.kind === "failed" ? (
            <div className={styles.loadError} role="alert">
              <p>{view.message}</p>
              {view.retry ? (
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
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
    </>
  );
}

export function OrderBody({
  summary,
  paying,
  error,
  onContinue,
}: {
  summary: OrderSummary;
  paying: boolean;
  error: string | undefined;
  onContinue: () => void;
}) {
  const text = getContent("app/billing").order;
  return (
    <>
      <section className={styles.orderCard} aria-labelledby="order-plan">
        {summary.offerTag === undefined ? null : (
          <span className={styles.tag} data-tag="offer">
            {summary.offerTag}
          </span>
        )}
        <h2 id="order-plan" className={styles.name}>
          {summary.name}
        </h2>
        <p className={styles.caption}>{summary.caption}</p>
        <dl className={styles.lines} aria-label={text.linesLabel}>
          {summary.lines.map((line) => (
            <div
              key={line.label}
              className={`${styles.line} ${line.offer ? styles.offerLine : ""}`}
              data-offer={line.offer ? "true" : undefined}
            >
              <dt>{line.label}</dt>
              <dd>{line.amount}</dd>
            </div>
          ))}
        </dl>
        <p className={`${styles.small} ${styles.fee}`}>{summary.feeNote}</p>
        <dl className={styles.totalLine}>
          <dt>{summary.totalLabel}</dt>
          <dd>{summary.total}</dd>
        </dl>
      </section>
      <div className={styles.terms}>
        <p className={styles.small}>{summary.term}</p>
        <p className={styles.small}>{summary.nonRefundable}</p>
      </div>
      <button
        type="button"
        className={`${styles.primary} ${styles.continue}`}
        onClick={onContinue}
        disabled={paying}
        aria-busy={paying ? true : undefined}
      >
        {paying ? text.continue.loading : text.continue.default}
      </button>
      <p className={styles.error} role="alert">
        {error ?? ""}
      </p>
      <p className={`${styles.small} ${styles.paysWith}`}>{summary.paysWith}</p>
    </>
  );
}
