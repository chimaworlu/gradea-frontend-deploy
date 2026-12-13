"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  googleReturn,
  googleStateFor,
  withoutGoogleReturn,
  type GoogleReturn,
} from "../../lib/account-delete";
import type { AuthUser, CareerLevel } from "../../lib/api/shared";
import { LOGIN_PATH, isCareerLevel } from "../../lib/auth/forms";
import { getContent } from "../../lib/content";
import {
  EMPTY_PASSWORDS,
  changePassword,
  checkPasswordChange,
  firstProblemPlace,
  hasPasswordProblems,
  passwordOutcome,
  passwordProblemMessage,
  passwordSection,
  profileLoad,
  saveCareerLevel,
  saveOutcome,
  type PasswordPlace,
  type PasswordProblems,
  type PasswordValues,
  type ProfileLoad,
} from "../../lib/profile";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar, ScanCvButton } from "../app/AppTopBar";
import { CareerLevelPicker } from "../auth/CareerLevelPicker";
import { FormError, PasswordField } from "../auth/FormPieces";
import { FieldIcon } from "../icons/FieldIcon";
import { DeleteAccountPopup } from "./DeleteAccountPopup";
import styles from "./profile.module.css";

type View = { kind: "loading" } | ProfileLoad;

/**
 * F5 Profile at /profile, for signed-in people only. The session is checked once on load and the
 * answer is shared with the top bar (AGENTS.md section 5). A signed-out visitor goes to log in,
 * as the other signed-in pages do.
 */
export function ProfileScreen() {
  const text = getContent("app/profile");
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  // Back from Confirm with Google (F8): read once, then taken out of the address so a reload
  // does not reopen the popup.
  const [cameBack] = useState<GoogleReturn | undefined>(() =>
    typeof window === "undefined" ? undefined : googleReturn(window.location.search),
  );

  useEffect(() => {
    if (cameBack === undefined) return;
    const { pathname, search, hash } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      withoutGoogleReturn(pathname, search, hash),
    );
  }, [cameBack]);

  useEffect(() => {
    let current = true;
    void fetchViewer().then((result) => {
      if (!current) return;
      const next = profileLoad(result);
      if (next.kind === "signedOut") {
        window.location.assign(LOGIN_PATH);
        return;
      }
      setView(next);
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  return (
    <>
      <AppTopBar
        variant="plain"
        viewer={view.kind === "ready" ? { kind: "signedIn", user: view.user } : undefined}
        beforeAccount={view.kind === "ready" ? <ScanCvButton variant="secondary" /> : null}
      />
      <main className={styles.page}>
        <div className={styles.column}>
          <h1 className={styles.headline}>{text.headline}</h1>
          {view.kind === "ready" ? (
            <>
              <ProfileCard
                user={view.user}
                onUserChange={(user) => setView({ kind: "ready", user })}
              />
              <DeleteAccount
                user={view.user}
                cameBack={view.user.sign_in_method === "google" ? cameBack : undefined}
              />
            </>
          ) : null}
          {view.kind === "loading" || view.kind === "signedOut" ? (
            <p className={styles.quiet} role="status">
              {text.loading}
            </p>
          ) : null}
          {view.kind === "failed" ? (
            <div className={styles.loadError} role="alert">
              <p>{text.loadError.message}</p>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  setView({ kind: "loading" });
                  setAttempt((count) => count + 1);
                }}
              >
                {text.loadError.retry}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </>
  );
}

/**
 * "Delete my account": a quiet muted link under the card, not a button look and not red (F5 dev
 * notes). It opens F8; closing puts focus back on it. A Google user coming back from Confirm
 * with Google finds the popup open again, in the state Google left it.
 */
export function DeleteAccount({ user, cameBack }: { user: AuthUser; cameBack?: GoogleReturn }) {
  const text = getContent("app/delete-account");
  const [open, setOpen] = useState(cameBack !== undefined);
  const link = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (open) opened.current = true;
    else if (opened.current) link.current?.focus();
  }, [open]);

  return (
    <>
      <button
        ref={link}
        type="button"
        className={styles.deleteLink}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {text.link}
      </button>
      {open ? (
        <DeleteAccountPopup
          user={user}
          google={cameBack === undefined ? undefined : googleStateFor(cameBack)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/**
 * The one white card: Email, Default career level, then Password (email sign-in) or Sign-in
 * (Google only). No outline and no dividers, by design (F5 dev notes); the inputs keep theirs.
 */
export function ProfileCard({
  user,
  onUserChange,
}: {
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
}) {
  const text = getContent("app/profile");
  return (
    <div className={styles.card}>
      <section className={styles.section} aria-labelledby="profile-email">
        <h2 id="profile-email" className={styles.sectionLabel}>
          {text.email.label}
        </h2>
        {/* Read only: changing the email is deferred (PRD Section 15, F5 dev notes). */}
        <p className={styles.value}>{user.email}</p>
      </section>
      <CareerLevelSection saved={user.career_level} onUserChange={onUserChange} />
      {passwordSection(user) === "password" ? <PasswordSection /> : <GoogleSection />}
    </div>
  );
}

function CareerLevelSection({
  saved,
  onUserChange,
}: {
  saved: CareerLevel;
  onUserChange: (user: AuthUser) => void;
}) {
  const text = getContent("app/profile").careerLevel;
  const [level, setLevel] = useState<CareerLevel>(saved);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  async function onSave() {
    // One request at a time: a second press while saving does nothing.
    if (saving) return;
    setSaving(true);
    setDone(false);
    setError(undefined);
    const outcome = saveOutcome(await saveCareerLevel(level));
    if (outcome.kind === "signedOut") {
      window.location.assign(LOGIN_PATH);
      return;
    }
    setSaving(false);
    if (outcome.kind === "failed") {
      setError(outcome.message);
      return;
    }
    // New scans only: the scores already given never change (F5 dev notes).
    setLevel(outcome.user.career_level);
    setDone(true);
    onUserChange(outcome.user);
  }

  return (
    <section className={`${styles.section} ${styles.career}`}>
      <CareerLevelPicker
        id="profile-career-level"
        label={text.label}
        helper={text.helper}
        value={level}
        disabled={saving}
        error={error}
        onValueChange={(value) => {
          if (!isCareerLevel(value)) return;
          setLevel(value);
          setDone(false);
          setError(undefined);
        }}
        action={
          <button
            type="button"
            className={styles.primary}
            disabled={saving}
            aria-busy={saving ? true : undefined}
            onClick={() => void onSave()}
          >
            {saving ? text.save.loading : text.save.default}
          </button>
        }
      />
      <p className={styles.status} role="status">
        {done ? text.saved : ""}
      </p>
    </section>
  );
}

const FIELD_IDS: Record<Exclude<PasswordPlace, "form">, string> = {
  current: "profile-current-password",
  next: "profile-new-password",
  confirm: "profile-confirm-password",
};

/** Email sign-in only: the "Change password" row, which opens the three fields in place. */
export function PasswordSection({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const text = getContent("app/profile").password;
  const [open, setOpen] = useState(initiallyOpen);
  const [values, setValues] = useState<PasswordValues>(EMPTY_PASSWORDS);
  const [problems, setProblems] = useState<PasswordProblems>({});
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  const focusPlace = useRef<PasswordPlace | undefined>(undefined);

  // Opening moves focus to Current password; closing puts it back on the row.
  useEffect(() => {
    if (open) {
      opened.current = true;
      document.getElementById(FIELD_IDS.current)?.focus();
    } else if (opened.current) {
      row.current?.focus();
    }
  }, [open]);

  // Focus goes to the first field with an error once the fields are enabled again; a disabled
  // field cannot take focus.
  useEffect(() => {
    const place = focusPlace.current;
    if (busy || place === undefined) return;
    focusPlace.current = undefined;
    if (place !== "form") document.getElementById(FIELD_IDS[place])?.focus();
  }, [busy, problems]);

  function close() {
    setOpen(false);
    setValues(EMPTY_PASSWORDS);
    setProblems({});
  }

  function change(place: Exclude<PasswordPlace, "form">, value: string) {
    setValues((current) => ({ ...current, [place]: value }));
    setProblems((current) => ({ ...current, [place]: undefined, form: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const found = checkPasswordChange(values);
    if (hasPasswordProblems(found)) {
      setProblems(found);
      focusPlace.current = firstProblemPlace(found);
      return;
    }
    setBusy(true);
    setProblems({});
    const outcome = passwordOutcome(await changePassword(values));
    if (outcome.kind === "signedOut") {
      window.location.assign(LOGIN_PATH);
      return;
    }
    setBusy(false);
    if (outcome.kind === "problems") {
      setProblems(outcome.problems);
      focusPlace.current = firstProblemPlace(outcome.problems);
      return;
    }
    // The server gave this browser a new session cookie, so the person stays signed in here.
    close();
    setUpdated(true);
  }

  const message = (place: PasswordPlace) => {
    const problem = problems[place];
    return problem === undefined ? undefined : passwordProblemMessage(problem);
  };

  return (
    <section className={styles.section}>
      {open ? (
        <>
          <h2 className={styles.sectionLabel}>{text.heading}</h2>
          <form className={styles.form} noValidate onSubmit={(event) => void onSubmit(event)}>
            <PasswordField
              id={FIELD_IDS.current}
              label={text.current}
              autoComplete="current-password"
              value={values.current}
              onValueChange={(value) => change("current", value)}
              error={message("current")}
              disabled={busy}
            />
            <PasswordField
              id={FIELD_IDS.next}
              label={text.new}
              autoComplete="new-password"
              placeholder={text.newPlaceholder}
              value={values.next}
              onValueChange={(value) => change("next", value)}
              error={message("next")}
              disabled={busy}
            />
            <PasswordField
              id={FIELD_IDS.confirm}
              label={text.confirm}
              autoComplete="new-password"
              value={values.confirm}
              onValueChange={(value) => change("confirm", value)}
              error={message("confirm")}
              disabled={busy}
            />
            <FormError id="profile-password-error" message={message("form")} />
            <div className={styles.actions}>
              <button
                type="submit"
                className={styles.primary}
                disabled={busy}
                aria-busy={busy ? true : undefined}
              >
                {busy ? text.update.loading : text.update.default}
              </button>
              <button type="button" className={styles.cancel} disabled={busy} onClick={close}>
                {text.cancel}
              </button>
            </div>
          </form>
        </>
      ) : (
        <button
          ref={row}
          type="button"
          className={styles.row}
          onClick={() => {
            setUpdated(false);
            setOpen(true);
          }}
        >
          <span className={styles.rowLabel} aria-hidden="true">
            {text.label}
          </span>
          <span className={styles.rowAction}>{text.row}</span>
          <span className={styles.rowChevron}>
            <FieldIcon name="chevronRight" />
          </span>
        </button>
      )}
      <p className={styles.status} role="status">
        {updated ? text.updated : ""}
      </p>
    </section>
  );
}

/** Google only: no password here to change, so no row (F5 "Google user"). */
export function GoogleSection() {
  const text = getContent("app/profile").google;
  return (
    <section className={styles.section} aria-labelledby="profile-sign-in">
      <h2 id="profile-sign-in" className={styles.sectionLabel}>
        {text.label}
      </h2>
      <p className={styles.google}>
        <FieldIcon name="circleCheck" />
        <span>{text.status}</span>
      </p>
      <p className={styles.note}>{text.note}</p>
    </section>
  );
}
