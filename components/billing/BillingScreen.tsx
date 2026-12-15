"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { AuthUser } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import { fetchPlans } from "../../lib/billing";
import {
  accountPlan,
  afterCancel,
  cancelBody,
  cancelFailure,
  cancelRenewal,
  type AccountInput,
  type AccountPlan,
} from "../../lib/billing-account";
import { getContent } from "../../lib/content";
import { fetchHistory } from "../../lib/history";
import { MARKETING_PATHS } from "../../lib/marketing/links";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar, ScanCvButton } from "../app/AppTopBar";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./account.module.css";
import shared from "./billing.module.css";

type View =
  | { kind: "loading" }
  | { kind: "ready"; user: AuthUser; input: AccountInput; plan: AccountPlan }
  | { kind: "failed"; user?: AuthUser; message: string };

const FOCUSABLE = "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";
const PLAN_NAME_ID = "billing-plan-name";

/**
 * F6 Billing (Build Plan Phase 7, PRD Section 15) with F7 Cancel renewal. Signed-in only. GET
 * /api/auth/me, then GET /api/billing/plans for PRO or grace (currency, price, renewal) or GET
 * /api/history for Free (to tell Free from Expired): two requests a load. Payment history,
 * Resume renewal and Update card wait for their endpoints, so the history card and Update card
 * are not shown and Resume renewal is switched off. Cancelling changes nothing on this page until
 * the server says it is done, and PRO stays until the paid period ends (FR-42).
 */
export function BillingScreen() {
  const text = getContent("app/billing-account");
  const errors = getContent("shared/errors");
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      const me = await fetchViewer();
      if (!current) return;
      if (me.kind === "error" && me.code === "not_signed_in") {
        window.location.assign(LOGIN_PATH);
        return;
      }
      if (me.kind !== "ok") {
        setView({
          kind: "failed",
          message: me.kind === "network" ? errors.network : errors.byCode[me.code],
        });
        return;
      }
      const user = me.data.user;
      const answer =
        user.subscription_status === "free" ? await fetchHistory() : await fetchPlans();
      if (!current) return;
      if (answer.kind === "error" && answer.code === "not_signed_in") {
        window.location.assign(LOGIN_PATH);
        return;
      }
      if (answer.kind !== "ok") {
        setView({
          kind: "failed",
          user,
          message: answer.kind === "network" ? errors.network : errors.byCode[answer.code],
        });
        return;
      }
      const input: AccountInput =
        "pro_ended" in answer.data ? { user, history: answer.data } : { user, plans: answer.data };
      const plan = accountPlan(input);
      setView(
        plan === undefined
          ? { kind: "failed", user, message: errors.byCode.internal_error }
          : { kind: "ready", user, input, plan },
      );
    })();
    return () => {
      current = false;
    };
  }, [attempt, errors]);

  const user = view.kind === "loading" ? undefined : view.user;
  return (
    <>
      <AppTopBar
        variant="plain"
        viewer={user === undefined ? undefined : { kind: "signedIn", user }}
        beforeAccount={view.kind === "ready" ? <ScanCvButton variant="secondary" /> : null}
      />
      <main className={shared.page}>
        <div className={styles.column}>
          <h1 className={shared.heading}>{text.heading}</h1>
          {view.kind === "ready" ? (
            <BillingBody
              plan={view.plan}
              onCancelRenewal={() => {
                setConfirming(true);
              }}
            />
          ) : null}
          {view.kind === "failed" ? (
            <div className={shared.loadError} role="alert">
              <p>{view.message}</p>
              <button
                type="button"
                className={shared.outline}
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
      {confirming && view.kind === "ready" && view.plan.cancel !== undefined ? (
        <CancelRenewalPopup
          until={view.plan.cancel.until}
          onClose={() => {
            setConfirming(false);
          }}
          onCancelled={(answer) => {
            const plan = afterCancel(view.input, answer);
            setConfirming(false);
            if (plan === undefined) {
              setView({ kind: "loading" });
              setAttempt((count) => count + 1);
              return;
            }
            setView({ ...view, plan });
            // The button that opened the popup is gone, so focus moves to the plan's name.
            requestAnimationFrame(() => document.getElementById(PLAN_NAME_ID)?.focus());
          }}
        />
      ) : null}
    </>
  );
}

/** The plan card (one of the seven F6 frames) and the help line. */
export function BillingBody({
  plan,
  onCancelRenewal,
}: {
  plan: AccountPlan;
  onCancelRenewal: () => void;
}) {
  const text = getContent("app/billing-account");
  return (
    <>
      {plan.notice === undefined ? null : (
        <div className={styles.notice} data-state={plan.state}>
          <FieldIcon name="clock" />
          <div>
            <p className={styles.noticeTitle}>{plan.notice.title}</p>
            <p className={styles.noticeBody}>{plan.notice.body}</p>
          </div>
        </div>
      )}
      <section className={styles.card} aria-labelledby={PLAN_NAME_ID} data-state={plan.state}>
        <p className={styles.label}>{text.yourPlan}</p>
        <h2 id={PLAN_NAME_ID} className={styles.name} tabIndex={-1}>
          {plan.name}
        </h2>
        <p className={styles.line}>{plan.line}</p>
        {plan.action === undefined &&
        plan.cancel === undefined &&
        plan.resume === undefined ? null : (
          <div className={styles.actions}>
            {plan.action === undefined ? null : (
              <Link className={shared.primary} href={plan.action.href}>
                {plan.action.label}
              </Link>
            )}
            {plan.cancel === undefined ? null : (
              <button type="button" className={styles.quiet} onClick={onCancelRenewal}>
                {plan.cancel.label}
              </button>
            )}
            {plan.resume === undefined ? null : (
              // No resume endpoint yet, so the button is shown switched off (billing notes F6).
              <button type="button" className={shared.waiting} disabled>
                {plan.resume.label}
              </button>
            )}
          </div>
        )}
      </section>
      <p className={styles.help}>
        {text.help.question}{" "}
        <Link className={shared.textLink} href={MARKETING_PATHS.contact}>
          {text.help.contact}
        </Link>
      </p>
    </>
  );
}

/**
 * F7 Cancel renewal. "Keep my plan" is the main button and has the focus first, so the safe
 * choice is the easy one; "Cancel renewal" is the quiet text button that confirms. One request at
 * a time, and the server's answer decides what happens next.
 */
export function CancelRenewalPopup({
  until,
  onClose,
  onCancelled,
}: {
  until: string;
  onClose: () => void;
  onCancelled: (answer: { renews: false; pro_until: string | null }) => void;
}) {
  const text = getContent("app/billing-account").cancelPopup;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    keep.current?.focus();
  }, []);

  async function confirm() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const answer = await cancelRenewal();
    inFlight.current = false;
    if (answer.kind === "ok") {
      onCancelled(answer.data);
      return;
    }
    if (answer.kind === "error" && answer.code === "not_signed_in") {
      window.location.assign(LOGIN_PATH);
      return;
    }
    setBusy(false);
    setError(cancelFailure(answer));
  }

  function close() {
    if (!busy) onClose();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab" || dialog.current === null) return;
    // Focus stays inside: Tab from the last control goes to the first, and back.
    const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first === undefined || last === undefined) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className={styles.scrim}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialog}
        className={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-renewal-title"
        aria-describedby="cancel-renewal-body"
      >
        <h2 id="cancel-renewal-title" className={styles.popupTitle}>
          {text.heading}
        </h2>
        <p id="cancel-renewal-body" className={styles.popupBody}>
          {cancelBody(until)}
        </p>
        <p className={shared.error} role="alert">
          {error}
        </p>
        <div className={styles.popupActions}>
          <button
            type="button"
            className={styles.quiet}
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? text.confirm.loading : text.confirm.default}
          </button>
          <button
            ref={keep}
            type="button"
            className={shared.primary}
            disabled={busy}
            onClick={close}
          >
            {text.keep}
          </button>
        </div>
      </div>
    </div>
  );
}
