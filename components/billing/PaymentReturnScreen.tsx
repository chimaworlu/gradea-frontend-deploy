"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AuthUser } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import {
  checkOnReturn,
  checkPayment,
  fetchPaymentStatus,
  fetchQuote,
  PLANS_PATH,
  watchPayment,
  type PaymentCheck,
} from "../../lib/billing";
import { getContent } from "../../lib/content";
import { DASHBOARD_PATH } from "../../lib/dashboard";
import { MARKETING_PATHS } from "../../lib/marketing/links";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar } from "../app/AppTopBar";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./billing.module.css";

type Settled = Exclude<PaymentCheck, { kind: "pending" } | { kind: "signedOut" }>;

/**
 * E3 Confirming your payment, then E4 success or E5 failed (Build Plan Phase 7, SRS Section 9),
 * where Bachs sends the browser back. It only reads: GET /api/billing/payment-status, with
 * backoff, until the payment is settled or the waiting time ends (AGENTS.md section 5). Coming back here never turns PRO
 * on; the verified webhook does (money-and-billing section 2), and E4 shows only once the server
 * says the account is PRO. Failed or expired shows E5 at once; a later success (a late bank
 * transfer) still reaches E4 when the page is reopened or the person comes back to the tab.
 */
export function PaymentReturnScreen({ reference }: { reference: string }) {
  const [user, setUser] = useState<AuthUser | undefined>(undefined);
  const [settled, setSettled] = useState<Settled | undefined>(undefined);
  const [takingLonger, setTakingLonger] = useState(false);
  const [ended, setEnded] = useState(false);
  const [checking, setChecking] = useState(false);
  /** Asks now, instead of waiting for the next scheduled check ("Check again"). */
  const checkNow = useRef<(() => Promise<void>) | undefined>(undefined);

  const settledKind = settled?.kind;
  useEffect(() => {
    if (settledKind !== "failed" && settledKind !== "expired") return;
    return checkOnReturn({
      page: document,
      check: () =>
        checkPayment(reference, {
          fetchStatus: (ref) => fetchPaymentStatus(ref),
          fetchMe: () => fetchViewer(),
          fetchQuote: (plan) => fetchQuote(plan),
        }),
      onSuccess: (answer) => setSettled(answer),
    });
  }, [settledKind, reference]);

  useEffect(() => {
    let live = true;
    void fetchViewer().then((me) => {
      if (live && me.kind === "ok") setUser(me.data.user);
    });
    const watch = watchPayment({
      check: () =>
        checkPayment(reference, {
          fetchStatus: (ref) => fetchPaymentStatus(ref),
          fetchMe: async () => {
            const me = await fetchViewer();
            if (live && me.kind === "ok") setUser(me.data.user);
            return me;
          },
          fetchQuote: (plan) => fetchQuote(plan),
        }),
      onSettled: (answer) => {
        if (answer.kind === "signedOut") {
          window.location.assign(LOGIN_PATH);
          return;
        }
        setSettled(answer);
      },
      onTakingLonger: () => setTakingLonger(true),
      onEnded: () => setEnded(true),
    });
    checkNow.current = watch.checkAgain;
    return () => {
      live = false;
      checkNow.current = undefined;
      watch.stop();
    };
  }, [reference]);

  async function checkAgain() {
    setChecking(true);
    await checkNow.current?.();
    setChecking(false);
  }

  return (
    <>
      <AppTopBar
        variant="plain"
        viewer={user === undefined ? undefined : { kind: "signedIn", user }}
      />
      <main className={styles.page}>
        <div className={styles.column}>
          {settled === undefined ? (
            <Confirming
              takingLonger={takingLonger}
              ended={ended}
              checking={checking}
              onCheckAgain={() => void checkAgain()}
            />
          ) : (
            <SettledView settled={settled} />
          )}
        </div>
      </main>
    </>
  );
}

/**
 * E3 while waiting, with the "taking longer" line after a minute. Once the waiting time ends
 * (PAYMENT_WAIT_LIMIT_MINUTES) the spinner gives way to a still navy information icon and a calm
 * end state: nothing is known to have failed, so no red and no "not charged" promise.
 */
export function Confirming({
  takingLonger,
  ended,
  checking,
  onCheckAgain,
}: {
  takingLonger: boolean;
  ended: boolean;
  checking: boolean;
  onCheckAgain: () => void;
}) {
  const text = getContent("app/billing").confirming;
  return (
    <section aria-live="polite">
      {ended ? (
        <FieldIcon name="info" className={styles.statusIcon} />
      ) : (
        <FieldIcon name="loader" className={`${styles.statusIcon} ${styles.spin}`} />
      )}
      <h1 className={styles.heading}>{ended ? text.ended.heading : text.heading}</h1>
      <p className={styles.lead}>{ended ? text.ended.body : text.lead}</p>
      {takingLonger && !ended ? <p className={styles.longer}>{text.takingLonger}</p> : null}
      {takingLonger || ended ? (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.outline}
            onClick={onCheckAgain}
            disabled={checking}
            aria-busy={checking ? true : undefined}
          >
            {checking ? text.checkAgain.loading : text.checkAgain.default}
          </button>
          {ended ? (
            <Link className={styles.textLink} href={PLANS_PATH}>
              {text.choosePlan}
            </Link>
          ) : null}
          <Link className={styles.textLink} href={MARKETING_PATHS.contact}>
            {text.contact}
          </Link>
        </div>
      ) : null}
    </section>
  );
}

/** E4, E5, or a reference that is not this person's (or not known at all). */
export function SettledView({ settled }: { settled: Settled }) {
  const text = getContent("app/billing");
  // Nothing about the payment is kept in the browser (only the waiting scan and the file line
  // are, see the auth-forms test), so E4 goes to the Dashboard and E5's Try again to the picker.
  const backHref = DASHBOARD_PATH;
  const tryAgainHref = PLANS_PATH;
  if (settled.kind === "success") {
    return (
      <section>
        <FieldIcon name="circleCheck" className={styles.statusIcon} />
        <h1 className={styles.heading}>{text.success.heading}</h1>
        <p className={styles.lead}>{settled.line}</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href={backHref}>
            {text.success.back}
          </Link>
        </div>
      </section>
    );
  }
  if (settled.kind === "failed" || settled.kind === "expired") {
    // Expired keeps E5's layout and buttons with its own two lines (billing notes E5, 17 Dec).
    const words = settled.kind === "failed" ? text.failed : text.expired;
    return (
      <section>
        <FieldIcon name="alert" className={`${styles.statusIcon} ${styles.failedIcon}`} />
        <h1 className={styles.heading}>{words.heading}</h1>
        <p className={styles.lead}>{words.body}</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href={tryAgainHref}>
            {text.failed.tryAgain}
          </Link>
          <Link className={styles.textLink} href={PLANS_PATH}>
            {text.failed.another}
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section>
      <FieldIcon name="alert" className={styles.statusIcon} />
      <h1 className={styles.heading}>{text.confirming.heading}</h1>
      <p className={styles.lead}>{text.confirming.notFound}</p>
      <div className={styles.actions}>
        <Link className={styles.outline} href={MARKETING_PATHS.contact}>
          {text.confirming.contact}
        </Link>
        <Link className={styles.textLink} href={PLANS_PATH}>
          {text.confirming.choosePlan}
        </Link>
      </div>
    </section>
  );
}
