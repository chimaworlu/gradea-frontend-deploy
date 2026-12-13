"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { DashboardScan, HistoryResponse } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import { getContent } from "../../lib/content";
import { dayMonthYear } from "../../lib/dashboard";
import { historicalReviewPath } from "../../lib/historical-review";
import {
  HISTORY_FILTERS,
  HISTORY_PAGE_SIZE,
  changeLine,
  chartScans,
  endedLine,
  fetchHistory,
  filterScans,
  historyLoad,
  historyVersion,
  scanTypeName,
  showsTopBarScan,
  type HistoryFilter,
  type HistoryVersion,
  type HistoryView,
} from "../../lib/history";
import { fetchViewer } from "../../lib/scan/upload";
import { AppTopBar, ScanCvButton } from "../app/AppTopBar";
import { NoScansCard } from "../dashboard/DashboardScreen";
import dashStyles from "../dashboard/dashboard.module.css";
import { FieldIcon } from "../icons/FieldIcon";
import scanStyles from "../scan/scan.module.css";
import styles from "./history.module.css";
import { TrendChart } from "./TrendChart";

/**
 * F2 History (Build Plan Phase 5, PRD Section 15). Signed-in people only: GET /api/auth/me for
 * the avatar menu and GET /api/history for the rest, side by side on load.
 */
export function HistoryScreen() {
  const text = getContent("app/history");
  const [view, setView] = useState<HistoryView>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void Promise.all([fetchViewer(), fetchHistory()]).then(([me, history]) => {
      if (!current) return;
      const next = historyLoad(me, history);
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
        beforeAccount={showsTopBarScan(view) ? <ScanCvButton variant="secondary" /> : null}
      />
      <main className={styles.page}>
        <div className={styles.column}>
          <h1 className={styles.headline}>{text.headline}</h1>
          {view.kind === "ready" ? <HistoryContent history={view.history} /> : null}
          {view.kind === "loading" || view.kind === "signedOut" ? <Loading /> : null}
          {view.kind === "failed" ? (
            <div className={styles.card} role="alert">
              <p>{text.loadError.message}</p>
              <button
                type="button"
                className={`${dashStyles.secondary} ${styles.retry}`}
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

/** The two cards' shapes while loading, so nothing jumps when they arrive. */
function Loading() {
  const text = getContent("app/history");
  return (
    <>
      <p className={scanStyles.visuallyHidden} role="status">
        {text.loading}
      </p>
      <div className={`${styles.card} ${styles.skeletonTrend}`} aria-hidden="true" />
      <div className={`${styles.card} ${styles.skeletonList}`} aria-hidden="true" />
    </>
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The motion setting (design-system-rules section 7). The cards mount only once the answer has
 * arrived in the browser, so it is read at once: the chart never draws once still and then again.
 */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia(REDUCED_MOTION).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const change = () => setReduced(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return reduced;
}

/** Everything under the headline for a loaded answer: the filter and how many rows show. */
function HistoryContent({ history }: { history: HistoryResponse }) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [count, setCount] = useState(HISTORY_PAGE_SIZE);
  const animate = !useReducedMotion();
  return (
    <HistoryCards
      history={history}
      filter={filter}
      count={count}
      animate={animate}
      onFilter={(next) => {
        setFilter(next);
        setCount(HISTORY_PAGE_SIZE);
      }}
      onShowMore={() => setCount((shown) => shown + HISTORY_PAGE_SIZE)}
    />
  );
}

/**
 * The cards for one answer, filter and row count: No scans yet, or the ended banner (when the
 * server says so), the trend card and the list. Exported for tests.
 */
export function HistoryCards({
  history,
  filter,
  count,
  animate,
  onFilter = () => undefined,
  onShowMore = () => undefined,
}: {
  history: HistoryResponse;
  filter: HistoryFilter;
  count: number;
  animate: boolean;
  onFilter?: (filter: HistoryFilter) => void;
  onShowMore?: () => void;
}) {
  const version = historyVersion(history);
  if (version === "empty") return <NoScansCard flat />;
  const shown = filterScans(history.scans, filter);
  return (
    <>
      {version === "ended" ? <EndedBanner savedUntil={history.saved_until} /> : null}
      <TrendCard shown={shown} filter={filter} animate={animate} onFilter={onFilter} />
      <ScanList
        shown={shown}
        filter={filter}
        version={version}
        count={count}
        onShowMore={onShowMore}
      />
    </>
  );
}

/** PRO ended: what is kept and until when. Get PRO again is off until billing exists. */
function EndedBanner({ savedUntil }: { savedUntil: string | null }) {
  const text = getContent("app/history").ended;
  return (
    <section className={styles.banner} aria-labelledby="pro-ended-title">
      <FieldIcon name="lock" className={styles.bannerIcon} />
      <div className={styles.bannerText}>
        <h2 id="pro-ended-title" className={styles.bannerTitle}>
          {text.title}
        </h2>
        <p className={styles.muted}>{endedLine(savedUntil)}</p>
      </div>
      <button type="button" className={dashStyles.primary} disabled>
        {text.getProAgain}
      </button>
    </section>
  );
}

function TrendCard({
  shown,
  filter,
  animate,
  onFilter,
}: {
  shown: DashboardScan[];
  filter: HistoryFilter;
  animate: boolean;
  onFilter: (filter: HistoryFilter) => void;
}) {
  const text = getContent("app/history").trend;
  const change = changeLine(shown);
  const points = chartScans(shown);
  return (
    <section className={styles.card} aria-labelledby="trend-title">
      <div className={styles.trendHead}>
        <div>
          <h2 id="trend-title" className={styles.cardTitle}>
            {text.title}
          </h2>
          {/* Hidden with fewer than two scans of the chosen kind. */}
          {change === undefined ? null : <p className={styles.change}>{change}</p>}
        </div>
        <FilterSwitch value={filter} onChange={onFilter} />
      </div>
      {points.length === 0 ? (
        <p className={styles.none}>{text.none[filter]}</p>
      ) : (
        // A new key draws the line again for the new set.
        <TrendChart key={filter} scans={points} animate={animate} />
      )}
    </section>
  );
}

/** All, General, Job-specific: a radio group, arrow keys move and choose. */
export function FilterSwitch({
  value,
  onChange,
}: {
  value: HistoryFilter;
  onChange: (filter: HistoryFilter) => void;
}) {
  const text = getContent("app/history").trend;
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = HISTORY_FILTERS.indexOf(value);
    const last = HISTORY_FILTERS.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : undefined;
    const filter = next === undefined ? undefined : HISTORY_FILTERS[next];
    if (next === undefined || filter === undefined) return;
    event.preventDefault();
    onChange(filter);
    buttons.current[next]?.focus();
  };
  return (
    <div className={styles.switch} role="radiogroup" aria-label={text.filterLabel} onKeyDown={move}>
      {HISTORY_FILTERS.map((filter, index) => (
        <button
          key={filter}
          ref={(button) => {
            buttons.current[index] = button;
          }}
          type="button"
          role="radio"
          aria-checked={filter === value}
          tabIndex={filter === value ? 0 : -1}
          className={styles.switchOption}
          onClick={() => onChange(filter)}
        >
          {text.filters[filter]}
        </button>
      ))}
    </div>
  );
}

/**
 * Every scan of the chosen kind, newest first, 20 at a time. PRO rows with an id carry the
 * chevron and open Historical Review (F4). Free rows are a score log only (FR-18). Ended PRO rows
 * are muted with a lock and do not open. The id comes only from the server, on an active plan.
 */
function ScanList({
  shown,
  filter,
  version,
  count,
  onShowMore,
}: {
  shown: DashboardScan[];
  filter: HistoryFilter;
  version: Exclude<HistoryVersion, "empty">;
  count: number;
  onShowMore: () => void;
}) {
  const text = getContent("app/history").list;
  const rows = shown.slice(0, count);
  return (
    <section className={styles.card} aria-labelledby="scan-list-title">
      <h2 id="scan-list-title" className={styles.cardTitle}>
        {text.titles[filter]}
      </h2>
      {rows.length === 0 ? (
        <p className={styles.none}>{getContent("app/history").trend.none[filter]}</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((scan, index) => {
            const id = version === "pro" ? scan.scan_session_id : null;
            const cells: ReactNode = (
              <>
                <span className={styles.rowDate}>{dayMonthYear(scan.scanned_at)}</span>
                <span className={styles.rowType}>{scanTypeName(scan)}</span>
                <span className={styles.rowScore}>{scan.score}</span>
                {version === "ended" ? (
                  <>
                    <FieldIcon name="lock" className={styles.rowIcon} />
                    <span className={scanStyles.visuallyHidden}>{text.locked}</span>
                  </>
                ) : null}
                {id !== null ? <FieldIcon name="chevronRight" className={styles.rowIcon} /> : null}
              </>
            );
            return (
              // A fixed list from one answer; Free rows have no id to key by.
              <li
                key={index}
                className={`${styles.rowItem} ${version === "ended" ? styles.rowLocked : ""}`}
              >
                {id !== null ? (
                  <Link
                    className={`${styles.row} ${styles.rowLink}`}
                    href={historicalReviewPath(id)}
                  >
                    {cells}
                  </Link>
                ) : (
                  <div className={styles.row}>{cells}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length < shown.length ? (
        <button
          type="button"
          className={`${dashStyles.secondary} ${styles.showMore}`}
          onClick={onShowMore}
        >
          {text.showMore}
        </button>
      ) : null}
      {version === "free" ? (
        <p className={styles.upgrade}>
          {text.upgrade}{" "}
          {/* Billing is not built (Build Plan Phase 7): Get PRO is shown switched off. */}
          <button type="button" className={dashStyles.textLink} disabled>
            {text.getPro}
          </button>
        </p>
      ) : null}
    </section>
  );
}
