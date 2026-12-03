"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  canDelete,
  deleteAccount,
  deleteBody,
  deleteOutcome,
  finishDeletion,
  googleReauthUrl,
  showsPlanLine,
} from "../../lib/account-delete";
import type { AuthUser } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import { getContent } from "../../lib/content";
import { FormError, PasswordField, TextField } from "../auth/FormPieces";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./delete-account.module.css";

const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

const CONFIRM_ID = "delete-confirm";
const PASSWORD_ID = "delete-password";
const GOOGLE_ID = "delete-google";

export type GoogleStart = { confirmed: boolean; message?: string };

/**
 * F8 Delete account (PRD FR-47), opened from "Delete my account" on Profile. Type DELETE, then
 * the password (email sign-in) or Confirm with Google (Google only). Red is used on the final
 * button only (design-system-rules section 6). Nothing typed here is stored, logged or sent to
 * analytics; there is no analytics event for deleting.
 */
export function DeleteAccountPopup({
  user,
  onClose,
  google = { confirmed: false },
}: {
  user: AuthUser;
  onClose: () => void;
  /** Google only: the state after coming back from Confirm with Google. */
  google?: GoogleStart;
}) {
  const text = getContent("app/delete-account");
  const method = user.sign_in_method;
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [googleConfirmed, setGoogleConfirmed] = useState(google.confirmed);
  const [googleMessage, setGoogleMessage] = useState<string | undefined>(google.message);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  // A ref as well as state, so a double click never sends twice.
  const inFlight = useRef(false);
  const focusAfter = useRef<string | undefined>(undefined);

  // Opens on the DELETE field; after a failed Google trip, on Confirm with Google.
  useEffect(() => {
    const first =
      method === "google" && google.message !== undefined && !google.confirmed
        ? GOOGLE_ID
        : CONFIRM_ID;
    document.getElementById(first)?.focus();
  }, [method, google.message, google.confirmed]);

  // After an error, focus goes to its field once the fields are enabled again.
  useEffect(() => {
    const id = focusAfter.current;
    if (busy || id === undefined) return;
    focusAfter.current = undefined;
    document.getElementById(id)?.focus();
  }, [busy, passwordError, googleMessage, googleConfirmed]);

  const ready = canDelete({ method, typed, password, googleConfirmed, busy });
  const locked = busy || leaving;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !ready) return;
    inFlight.current = true;
    setBusy(true);
    setPasswordError(undefined);
    setFormError(undefined);
    const outcome = deleteOutcome(await deleteAccount(deleteBody(method, password)));
    inFlight.current = false;
    switch (outcome.kind) {
      case "deleted":
        // The server has cleared the session cookie. Clear the browser's copies and leave.
        setLeaving(true);
        finishDeletion((path) => window.location.replace(path));
        return;
      case "signedOut":
        window.location.assign(LOGIN_PATH);
        return;
      case "passwordWrong":
        focusAfter.current = PASSWORD_ID;
        setPasswordError(outcome.message);
        break;
      case "googleExpired":
        // Too long since Google (or never): confirm again, then finish.
        focusAfter.current = GOOGLE_ID;
        setGoogleConfirmed(false);
        setGoogleMessage(outcome.message);
        break;
      case "failed":
        setFormError(outcome.message);
        break;
    }
    setBusy(false);
  }

  function close() {
    if (!locked) onClose();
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
        aria-labelledby="delete-title"
        aria-describedby="delete-erases"
      >
        <h2 id="delete-title" className={styles.title}>
          {text.heading}
        </h2>
        <div id="delete-erases" className={styles.body}>
          <div className={styles.erases}>
            <p>{text.erases}</p>
            <ul className={styles.list}>
              <li>{text.items.cv}</li>
              <li>{text.items.results}</li>
              <li>{text.items.history}</li>
              <li>{text.items.sessions}</li>
            </ul>
          </div>
          <p className={styles.final}>{text.cannotUndo}</p>
          {showsPlanLine(user) ? <p className={styles.plan}>{text.pro}</p> : null}
        </div>
        <form className={styles.form} noValidate onSubmit={(event) => void onSubmit(event)}>
          <TextField
            id={CONFIRM_ID}
            label={text.confirm.label}
            placeholder={text.confirm.placeholder}
            value={typed}
            onValueChange={setTyped}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            disabled={locked}
          />
          {method === "email" ? (
            <PasswordField
              id={PASSWORD_ID}
              label={text.password.label}
              placeholder={text.password.placeholder}
              autoComplete="current-password"
              value={password}
              onValueChange={(value) => {
                setPassword(value);
                setPasswordError(undefined);
              }}
              error={passwordError}
              disabled={locked}
            />
          ) : (
            <div className={styles.google}>
              {googleConfirmed ? (
                <p className={styles.confirmed} role="status">
                  <FieldIcon name="circleCheck" />
                  <span>{text.google.confirmed}</span>
                </p>
              ) : (
                <button
                  id={GOOGLE_ID}
                  type="button"
                  className={styles.secondary}
                  disabled={locked}
                  aria-describedby={googleMessage ? `${GOOGLE_ID}-error` : undefined}
                  // A full page visit: Google sends the browser back to /profile with the result.
                  onClick={() => window.location.assign(googleReauthUrl())}
                >
                  {text.google.confirm}
                </button>
              )}
              <p id={`${GOOGLE_ID}-error`} className={styles.error} aria-live="polite">
                {googleConfirmed ? "" : (googleMessage ?? "")}
              </p>
            </div>
          )}
          <FormError id="delete-error" message={formError} />
          <div className={styles.actions}>
            <button type="button" className={styles.cancel} disabled={locked} onClick={close}>
              {text.cancel}
            </button>
            <button
              type="submit"
              className={styles.destructive}
              disabled={!ready && !locked}
              aria-disabled={locked ? true : undefined}
              aria-busy={locked ? true : undefined}
            >
              {locked ? text.delete.loading : text.delete.default}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
