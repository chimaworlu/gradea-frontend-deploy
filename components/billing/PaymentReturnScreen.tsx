"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AuthUser } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import {
  checkPayment,
  fetchPaymentStatus,
  fetchQuote,
  PLANS_PATH,
  pollDelay,
  type PaymentCheck,
} from "../../lib/billing";
import { PAYMENT_TAKING_LONGER_SECONDS } from "../../lib/config";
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
 * backoff, until the payment is settled (AGENTS.md section 5). Coming back here never turns PRO
 * on; the verified webhook does (money-and-billing section 2), and E4 shows only once the server
 * says the account is PRO.
 */
export function PaymentReturnScreen({ reference }: { reference: string }) {
  const [user, setUser] = useState<AuthUser | undefined>(undefined);
  const [settled, setSettled] = useState<Settled | undefined>(undefined);
  const [takingLonger, setTakingLonger] = useState(false);
  const [checking, setChecking] = useState(false);
  /** Asks now, instead of waiting for the next scheduled check ("Check again"). */
  const checkNow = useRef<(() => Promise<void>) | undefined>(undefined);

  useEffect(() => {
    let live = true;
    let busy = false;
    let checks = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check(): Promise<void> {
      if (busy) return;
      busy = true;
      clearTimeout(timer);
      const answer = await checkPayment(reference, {
        fetchStatus: (ref) => fetchPaymentStatus(ref),
        fetchMe: async () => {
          const me = await fetchViewer();
          if (live && me.kind === "ok") setUser(me.data.user);
          return me;
        },
        fetchQuote: (plan) => fetchQuote(plan),
      });
      busy = false;
      if (!live) return;
      if (answer.kind === "signedOut") {
        window.location.assign(LOGIN_PATH);
        return;
      }
      if (answer.kind !== "pending") {
        // Settled: no more checks.
        setSettled(answer);
        return;
      }
      timer = setTimeout(() => void check(), pollDelay(checks));
      checks += 1;
    }

    checkNow.current = check;
    void fetchViewer().then((me) => {
      if (live && me.kind === "ok") setUser(me.data.user);
    });
    void check();
    const longer = setTimeout(() => setTakingLonger(true), PAYMENT_TAKING_LONGER_SECONDS * 1000);
    return () => {
      live = false;
      checkNow.current = undefined;
      clearTimeout(timer);
      clearTimeout(longer);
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

export function Confirming({
  takingLonger,
  checking,
  onCheckAgain,
}: {
  takingLonger: boolean;
  checking: boolean;
  onCheckAgain: () => void;
}) {
  const text = getContent("app/billing").confirming;
  return (
    <section aria-live="polite">
      <FieldIcon name="loader" className={`${styles.statusIcon} ${styles.spin}`} />
      <h1 className={styles.heading}>{text.heading}</h1>
      <p className={styles.lead}>{text.lead}</p>
      {takingLonger ? (
        <>
          <p className={styles.longer}>{text.takingLonger}</p>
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
            <Link className={styles.textLink} href={MARKETING_PATHS.contact}>
              {text.contact}
            </Link>
          </div>
        </>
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
  if (settled.kind === "failed") {
    return (
      <section>
        <FieldIcon name="alert" className={`${styles.statusIcon} ${styles.failedIcon}`} />
        <h1 className={styles.heading}>{text.failed.heading}</h1>
        <p className={styles.lead}>{text.failed.body}</p>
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
