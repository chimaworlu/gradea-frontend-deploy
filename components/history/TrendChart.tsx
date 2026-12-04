"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import type { DashboardScan } from "../../lib/api/shared";
import { dayMonth } from "../../lib/dashboard";
import { chartPoints, chartSummary, dotDelays, labelIndexes, latestTone } from "../../lib/history";
import scanStyles from "../scan/scan.module.css";
import styles from "./history.module.css";

/** Dot sizes in the SVG's own units (the plot's CSS pixels): 8 across, the latest 12. */
const DOT_RADIUS = 4;
const LATEST_RADIUS = 6;

/**
 * The least space between two shown dates, in root font sizes: room for the widest ("30 Sept")
 * and a gap, so labels never overlap.
 */
const LABEL_SLOT_REM = 4;

type Size = { width: number; height: number; labelSlot: number };

/**
 * The F2 trend line: one dot per scan, oldest to newest, a 2 navy line, the latest dot larger
 * and amber or green. Remount it (a new key) to draw again, for example when the filter changes.
 */
export function TrendChart({ scans, animate }: { scans: DashboardScan[]; animate: boolean }) {
  const plot = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>();

  useLayoutEffect(() => {
    const element = plot.current;
    if (element === null) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      setSize({ width: box.width, height: box.height, labelSlot: rem * LABEL_SLOT_REM });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <TrendChartView scans={scans} animate={animate} size={size} plotRef={plot} />;
}

/**
 * The chart itself, given the plot's measured size (none before the first measure, when the dots
 * and lines show but not the path or the dates). Exported for tests.
 */
export function TrendChartView({
  scans,
  animate,
  size,
  plotRef,
}: {
  scans: DashboardScan[];
  animate: boolean;
  size: Size | undefined;
  plotRef?: Ref<HTMLDivElement>;
}) {
  const points = chartPoints(scans.map((scan) => scan.score));
  const delays =
    size === undefined ? points.map(() => 0) : dotDelays(points, size.width, size.height);
  const labels =
    size === undefined
      ? []
      : // Dates at both ends: as many as fit with a slot between each pair.
        labelIndexes(scans.length, Math.floor(size.width / size.labelSlot) + 1);
  const path =
    size === undefined || points.length < 2
      ? undefined
      : points
          .map(
            (point, index) =>
              `${index === 0 ? "M" : "L"}${(point.x * size.width).toFixed(1)} ${(point.y * size.height).toFixed(1)}`,
          )
          .join(" ");
  const motion = animate ? styles.animate : "";

  return (
    <div className={styles.chart}>
      <p className={scanStyles.visuallyHidden}>{chartSummary(scans)}</p>
      {/* The grid lines run the full width; the dots sit inside it, inset from both ends. */}
      <div className={styles.frame} aria-hidden="true">
        <div ref={plotRef} className={styles.plot}>
          <svg className={styles.plotSvg} width="100%" height="100%">
            {path === undefined ? null : (
              <path className={`${styles.line} ${motion}`} d={path} pathLength={1} />
            )}
            {points.map((point, index) => {
              const latest = index === points.length - 1;
              const scan = scans[index];
              const tone = latest && scan !== undefined ? latestTone(scan.score) : undefined;
              // Each dot appears as the line reaches it; the latest appears last.
              const delay: CSSProperties & Record<"--delay", number> = {
                "--delay": delays[index] ?? 0,
              };
              return (
                <circle
                  key={index}
                  className={`${styles.dot} ${tone === undefined ? "" : styles[tone]} ${motion}`}
                  data-tone={tone}
                  cx={`${(point.x * 100).toFixed(2)}%`}
                  cy={`${(point.y * 100).toFixed(2)}%`}
                  r={latest ? LATEST_RADIUS : DOT_RADIUS}
                  style={delay}
                />
              );
            })}
          </svg>
        </div>
      </div>
      {/* Dates under their dots, never animated. */}
      <div className={styles.dates} aria-hidden="true">
        {labels.map((index) => {
          const point = points[index];
          const scan = scans[index];
          if (point === undefined || scan === undefined) return null;
          return (
            <span
              key={index}
              className={styles.date}
              style={{ left: `${(point.x * 100).toFixed(2)}%` }}
            >
              {dayMonth(scan.scanned_at)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
