"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AuthUser } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import {
  activePlan,
  currencyForRegion,
  currentPlanFrom,
  fetchQuote,
  planPicker,
  type PlanCard,
  type PlanPicker,
} from "../../lib/billing";
import { LAUNCH_OFFER_SPOTS_LEFT, MARKETING_LAUNCH_OFFER_SHOWN } from "../../lib/config";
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
 * E1 Plan picker (Build Plan Phase 7, PRD FR-41 to FR-44). Signed-in only. One GET
 * /api/auth/me, and for someone with PRO one quote for their current plan, so the server says
 * whether it can be renewed (AGENTS.md section 5). No currency switch here (founder, 13 Dec):
 * the page shows the currency the server prices in. The offer and the spots line stay off until
 * the plans endpoint can say they are true (content-and-copy section 3).
 */
export function PlanPickerScreen() {
  const text = getContent("app/billing").plans;
  const errors = getContent("shared/errors");
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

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
      const active = activePlan(user);
      const plan =
        active === undefined ? undefined : currentPlanFrom(active, await fetchQuote(active.plan));
      if (!current) return;
      if (active !== undefined && plan === undefined) {
        setView({ kind: "failed", user, message: errors.byCode.internal_error });
        return;
      }
      setView({
        kind: "ready",
        user,
        picker: planPicker({
          currency: plan?.currency ?? currencyForRegion(user.region),
          ...(plan === undefined ? {} : { current: plan }),
          offerLive: MARKETING_LAUNCH_OFFER_SHOWN,
          spotsLeft: LAUNCH_OFFER_SPOTS_LEFT,
        }),
      });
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
      />
      <main className={styles.page}>
        <div className={styles.picker}>
          <h1 className={styles.heading}>{text.heading}</h1>
          {view.kind === "ready" ? <PickerBody picker={view.picker} /> : null}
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

export function PickerBody({ picker }: { picker: PlanPicker }) {
  const text = getContent("app/billing").plans;
  return (
    <>
      <p className={styles.lead}>{picker.lead}</p>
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
