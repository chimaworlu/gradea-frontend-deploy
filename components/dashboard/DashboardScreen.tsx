"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { DashboardResponse, UsageAllowance } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import { careerLevelLabel, fillPlaceholders, getContent } from "../../lib/content";
import {
  changeLabel,
  dashboardState,
  dayMonth,
  fetchDashboard,
  nearlyOut,
  openDashboard,
  planName,
  renewsLine,
  resetLine,
  ringTone,
  scansLeftLabel,
  scanTypeLabel,
  showsTopBarScan,
  type DashboardView,
} from "../../lib/dashboard";
import { historicalReviewPath } from "../../lib/historical-review";
import { renewalProblemShown } from "../../lib/plan-banners";
import { PROFILE_PATH } from "../../lib/profile";
import { fetchViewer, UPLOAD_PATH } from "../../lib/scan/upload";
import { AppTopBar, ScanCvButton } from "../app/AppTopBar";
import { RenewalProblemBanner } from "../billing/PlanBanners";
import { FieldIcon } from "../icons/FieldIcon";
import { GetProPopup } from "../results/GetPro";
import scanStyles from "../scan/scan.module.css";
import styles from "./dashboard.module.css";

/**
 * F1 Dashboard (Build Plan Phase 5, PRD Section 15). Signed-in people only: one GET /api/auth/me
 * for the avatar menu and one GET /api/dashboard for everything else, side by side on load.
 * Everything shown comes from the server as it is; Free is never sent locked data (FR-18).
 */
export function DashboardScreen() {
  const text = getContent("app/dashboard");
  const [view, setView] = useState<DashboardView>({ kind: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void openDashboard({
      forward: (path) => window.location.replace(path),
      onLoading: () => setView((now) => (now.kind === "checking" ? { kind: "loading" } : now)),
      fetchMe: () => fetchViewer(),
      fetchDashboard: () => fetchDashboard(),
    }).then((next) => {
      if (!current || next.kind === "forwarded") return;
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
      <DashboardTopBar view={view} />
      <DashboardRenewalBanner view={view} />
      <main className={styles.page}>
        <div className={styles.column}>
          {view.kind === "checking" ? null : <h1 className={styles.headline}>{text.headline}</h1>}
          {view.kind === "ready" ? <DashboardCards dashboard={view.dashboard} /> : null}
          {view.kind === "loading" || view.kind === "signedOut" ? <Loading /> : null}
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
 * The app top bar: the avatar once the person is known, and "Scan a CV" only for someone with
 * scans (not New user, and not while checking or loading).
 */
export function DashboardTopBar({ view }: { view: DashboardView }) {
  return (
    <AppTopBar
      variant="plain"
      viewer={view.kind === "ready" ? { kind: "signedIn", user: view.user } : undefined}
      beforeAccount={showsTopBarScan(view) ? <ScanCvButton /> : null}
    />
  );
}

/** E9 under the top bar when the session says a dollar renewal failed (billing notes E9). */
export function DashboardRenewalBanner({ view }: { view: DashboardView }) {
  return view.kind === "ready" && renewalProblemShown(view.user) ? <RenewalProblemBanner /> : null;
}

/** Empty card shapes where the first row will be, so the page does not jump when it arrives. */
function Loading() {
  const text = getContent("app/dashboard");
  return (
    <div className={styles.rowThree}>
      <p className={scanStyles.visuallyHidden} role="status">
        {text.loading}
      </p>
      {[0, 1, 2].map((key) => (
        <div key={key} className={`${styles.card} ${styles.skeleton}`} aria-hidden="true" />
      ))}
    </div>
  );
}

/** Opens B7 Get PRO with the button that was pressed, so closing it gives focus back. */
type OpenGetPro = (opener: HTMLButtonElement) => void;

/**
 * The cards of the state the server's answer is in: New user, Free or PRO. Every Get PRO opens
 * B7, whose See PRO plans goes to the plan picker (Build Plan Phase 7).
 */
export function DashboardCards({ dashboard }: { dashboard: DashboardResponse }) {
  const state = dashboardState(dashboard);
  const [getProFrom, setGetProFrom] = useState<HTMLButtonElement | undefined>(undefined);
  const onGetPro: OpenGetPro = (opener) => setGetProFrom(opener);
  const getPro =
    getProFrom !== undefined && state !== "pro" ? (
      <GetProPopup
        onClose={() => {
          setGetProFrom(undefined);
          getProFrom.focus();
        }}
      />
    ) : null;
  if (state === "newUser") {
    return (
      <>
        <NoScansCard />
        <div className={styles.rowTwo}>
          <ScansLeftCard dashboard={dashboard} onGetPro={onGetPro} />
          <TrialCard used={dashboard.autofix_trial_used} />
        </div>
        <ProBand onGetPro={onGetPro} />
        {getPro}
      </>
    );
  }
  const pro = state === "pro";
  return (
    <>
      <div className={styles.rowThree}>
        <LatestScoreCard latest={dashboard.latest_score} />
        {pro ? (
          <PlanCard plan={dashboard.plan} />
        ) : (
          <ScansLeftCard dashboard={dashboard} onGetPro={onGetPro} />
        )}
        {pro ? (
          <UsageCard fairUse={dashboard.usage.fair_use_applies} />
        ) : (
          <TrialCard used={dashboard.autofix_trial_used} />
        )}
      </div>
      <div className={styles.rowWide}>
        <RecentScansCard scans={dashboard.recent_scans} pro={pro} onGetPro={onGetPro} />
        <CareerLevelCard level={dashboard.career_level} />
      </div>
      {pro ? null : <ProBand onGetPro={onGetPro} />}
      {getPro}
    </>
  );
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className={styles.card} aria-label={label}>
      <h2 className={styles.cardLabel}>{label}</h2>
      {children}
    </section>
  );
}

/** Get PRO as a text link: opens B7. */
function GetProLink({ label, onGetPro }: { label: string; onGetPro: OpenGetPro }) {
  return (
    <button
      type="button"
      className={styles.textLink}
      aria-haspopup="dialog"
      onClick={(event) => onGetPro(event.currentTarget)}
    >
      {label}
    </button>
  );
}

/**
 * "No scans yet" with "Scan my CV" (F9 empty state), on the Dashboard and on History. History
 * cards have no outline, so it passes flat.
 */
export function NoScansCard({ flat = false }: { flat?: boolean }) {
  const text = getContent("app/dashboard").newUser;
  return (
    <section
      className={`${styles.card} ${styles.empty} ${flat ? styles.cardFlat : ""}`}
      aria-labelledby="no-scans-title"
    >
      <FieldIcon name="file" className={styles.emptyIcon} />
      <h2 id="no-scans-title" className={styles.emptyTitle}>
        {text.title}
      </h2>
      <p className={styles.muted}>{text.body}</p>
      <Link className={styles.primary} href={UPLOAD_PATH}>
        {text.scan}
      </Link>
    </section>
  );
}

function LatestScoreCard({ latest }: { latest: DashboardResponse["latest_score"] }) {
  const text = getContent("app/dashboard").latestScore;
  if (latest === null) return null;
  const change = changeLabel(latest.change);
  // The arc's length is the score; the custom property feeds the CSS conic gradient.
  const ringStyle: CSSProperties & Record<"--score", number> = { "--score": latest.score };
  const tone = ringTone(latest.score);
  return (
    <Card label={text.label}>
      <div className={styles.scoreRow}>
        <div
          className={`${styles.ring} ${tone === "strong" ? styles.ringStrong : ""}`}
          style={ringStyle}
          data-tone={tone}
          role="img"
          aria-label={fillPlaceholders(text.ring, { score: latest.score })}
        >
          <span className={styles.ringNumber} aria-hidden="true">
            {latest.score}
          </span>
        </div>
        {/* Hidden with only one scan of that kind: the server sends no change. */}
        {change === undefined ? null : (
          <p className={styles.change}>
            <span className={styles.strong}>{change}</span>
            <span className={styles.muted}>{text.since}</span>
          </p>
        )}
      </div>
    </Card>
  );
}

function ScansLeftCard({
  dashboard,
  onGetPro,
}: {
  dashboard: DashboardResponse;
  onGetPro: OpenGetPro;
}) {
  const text = getContent("app/dashboard").scansLeft;
  const rows: { key: string; label: string; allowance: UsageAllowance }[] = [
    { key: "general", label: text.general, allowance: dashboard.usage.general },
    { key: "job", label: text.jobSpecific, allowance: dashboard.usage.job_specific },
  ];
  return (
    <Card label={text.label}>
      <dl className={styles.allowances}>
        {rows.map(({ key, label, allowance }) => (
          <div key={key} className={styles.allowance}>
            <div className={styles.allowanceRow}>
              <dt>{label}</dt>
              <dd className={styles.strong}>{scansLeftLabel(allowance)}</dd>
            </div>
            {/* Nearly out: a short line, never red (F1 dev notes). */}
            {nearlyOut(allowance) ? (
              <dd className={styles.nearlyOut}>
                {resetLine(dashboard.usage.reset_at)}{" "}
                <GetProLink label={text.getPro} onGetPro={onGetPro} />
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
    </Card>
  );
}

function TrialCard({ used }: { used: boolean }) {
  const text = getContent("app/dashboard").autofixTrial;
  return (
    <Card label={text.label}>
      <p className={styles.body}>{used ? text.used : text.notUsed}</p>
    </Card>
  );
}

function PlanCard({ plan }: { plan: DashboardResponse["plan"] }) {
  const text = getContent("app/dashboard").plan;
  const renews = renewsLine(plan);
  return (
    <Card label={text.label}>
      <p className={styles.value}>{planName(plan)}</p>
      {/* No date until billing exists: no line at all rather than an empty one. */}
      {renews === undefined ? null : <p className={styles.muted}>{renews}</p>}
    </Card>
  );
}

function UsageCard({ fairUse }: { fairUse: boolean }) {
  const text = getContent("app/dashboard").usage;
  return (
    <Card label={text.label}>
      <p className={styles.value}>{text.unlimited}</p>
      {fairUse ? <p className={styles.muted}>{text.fairUse}</p> : null}
    </Card>
  );
}

/**
 * The last scans: date, type and score. Free rows are a score log only, with no chevron and no
 * click (FR-18). PRO rows carry the chevron and open Historical Review (F4). A row opens only with
 * the id the server sends, which it sends only on an active plan.
 */
/** A row's date, type and score. */
function ScanCells({ scan }: { scan: DashboardResponse["recent_scans"][number] }) {
  return (
    <>
      <span className={styles.scanDate}>{dayMonth(scan.scanned_at)}</span>
      <span className={styles.scanType}>{scanTypeLabel(scan)}</span>
      <span className={styles.scanScore}>{scan.score}</span>
    </>
  );
}

function RecentScansCard({
  scans,
  pro,
  onGetPro,
}: {
  scans: DashboardResponse["recent_scans"];
  pro: boolean;
  onGetPro: OpenGetPro;
}) {
  const text = getContent("app/dashboard").recentScans;
  return (
    <Card label={text.label}>
      <ul className={styles.scans}>
        {scans.map((scan, index) => (
          // A fixed list from one answer; Free rows have no id to key by.
          <li key={index}>
            {pro && scan.scan_session_id !== null ? (
              <Link
                className={`${styles.scan} ${styles.scanLink}`}
                href={historicalReviewPath(scan.scan_session_id)}
              >
                <ScanCells scan={scan} />
                <FieldIcon name="chevronRight" className={styles.chevron} />
              </Link>
            ) : (
              <div className={styles.scan}>
                <ScanCells scan={scan} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {pro ? null : (
        <p className={styles.upgrade}>
          {text.upgrade} <GetProLink label={text.getPro} onGetPro={onGetPro} />
        </p>
      )}
    </Card>
  );
}

function CareerLevelCard({ level }: { level: DashboardResponse["career_level"] }) {
  const text = getContent("app/dashboard").careerLevel;
  return (
    <Card label={text.label}>
      <p className={styles.value}>{careerLevelLabel(level)}</p>
      <p className={styles.muted}>{text.body}</p>
      <Link className={styles.edit} href={PROFILE_PATH}>
        {text.edit}
      </Link>
    </Card>
  );
}

/** Free and New user: what PRO adds, with Get PRO opening B7. */
function ProBand({ onGetPro }: { onGetPro: OpenGetPro }) {
  const text = getContent("app/dashboard").proBand;
  return (
    <section className={styles.band} aria-labelledby="pro-band-title">
      <FieldIcon name="lock" className={styles.bandIcon} />
      <div className={styles.bandText}>
        <h2 id="pro-band-title" className={styles.bandTitle}>
          {text.title}
        </h2>
        <p className={styles.muted}>{text.body}</p>
      </div>
      <button
        type="button"
        className={styles.primary}
        aria-haspopup="dialog"
        onClick={(event) => onGetPro(event.currentTarget)}
      >
        {text.getPro}
      </button>
    </section>
  );
}
