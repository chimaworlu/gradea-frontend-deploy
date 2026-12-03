import type { CvPanelLine, CvPanelSection } from "../../lib/api/shared";
import { getContent } from "../../lib/content";
import type { AddedBullet } from "../../lib/scan/magic-write";
import { cvDisplayText, hasDatedEntries, splitEntryHeading } from "../../lib/scan/result";
import { FieldIcon } from "../icons/FieldIcon";
import scanStyles from "../scan/scan.module.css";
import styles from "./results.module.css";

/** The id of a line in the CV panel, so a line card can scroll to it. */
export function cvLineId(lineId: string): string {
  return `cv-line-${lineId}`;
}

/**
 * Which lines get the flagged highlight (amber tint, dashed underline and flag):
 * - "flagged" (B3, open category): the lines the server flagged; the line picked from a card is
 *   outlined on top.
 * - "none" (B3, other categories): no highlight; the picked line is still outlined.
 * - "picked" (C1): only the line picked from a tailor card, with the same highlight as B3 and no
 *   outline. The rest of the CV is plain (C1 dev notes).
 */
export type CvHighlight = "flagged" | "none" | "picked";

const NO_CHANGES: ReadonlyMap<string, string> = new Map();
const NO_BULLETS: ReadonlyMap<string, AddedBullet[]> = new Map();
const NO_LINES: ReadonlySet<string> = new Set();

/**
 * The CV page inside the CV panel, section by section (B3 and C1). A line with an approved change
 * shows the working copy text with a check, in place of its own (C4 Applied); the CV itself is
 * never changed. A Magic Write bullet shows right after the line its placement names, marked the
 * same way. With "flagged", flaggedIds names the lines to highlight: the selected category's.
 */
export function CvPage({
  cv,
  highlight,
  activeLine,
  flaggedIds,
  changed = NO_CHANGES,
  added = NO_BULLETS,
  skillsLines = NO_LINES,
}: {
  cv: readonly CvPanelSection[];
  highlight: CvHighlight;
  activeLine: string | undefined;
  flaggedIds?: ReadonlySet<string>;
  changed?: ReadonlyMap<string, string>;
  added?: ReadonlyMap<string, AddedBullet[]>;
  /** Skills lines with a word from Add to Skills: the soft green tint (C2 After Add to Skills). */
  skillsLines?: ReadonlySet<string>;
}) {
  const text = getContent("app/results").cvPanel;
  return (
    <div className={styles.cvPage}>
      {cv.map((group, groupIndex) => (
        <div key={`${group.section}-${groupIndex}`} className={styles.cvSection}>
          {group.lines.map((line, index) => [
            <CvLine
              key={line.line_id}
              line={line}
              isName={group.section === "contact" && groupIndex === 0 && index === 0}
              isSectionHeading={
                group.section !== "contact" && index === 0 && line.kind === "heading"
              }
              flagged={
                !changed.has(line.line_id) &&
                (highlight === "flagged"
                  ? (flaggedIds?.has(line.line_id) ?? line.flagged)
                  : highlight === "picked" && line.line_id === activeLine)
              }
              active={highlight !== "picked" && line.line_id === activeLine}
              changedText={changed.get(line.line_id)}
              skills={skillsLines.has(line.line_id)}
              flaggedLabel={text.flaggedLine}
              updatedLabel={text.updatedLine}
            />,
            ...(added.get(line.line_id) ?? []).map((bullet) => (
              <p
                key={bullet.id}
                id={cvLineId(bullet.id)}
                className={`${styles.cvLine} ${styles.cvBullet}`}
                data-changed="true"
              >
                <span className={`${styles.cvFlag} ${styles.cvChanged}`}>
                  <FieldIcon name="check" />
                  <span className={scanStyles.visuallyHidden}>{text.addedLine}</span>
                </span>
                <span className={styles.cvLineText}>{bullet.text}</span>
              </p>
            )),
          ])}
        </div>
      ))}
    </div>
  );
}

function CvLine({
  line,
  isName,
  isSectionHeading,
  flagged,
  active,
  changedText,
  skills,
  flaggedLabel,
  updatedLabel,
}: {
  line: CvPanelLine;
  isName: boolean;
  isSectionHeading: boolean;
  flagged: boolean;
  active: boolean;
  changedText: string | undefined;
  skills: boolean;
  flaggedLabel: string;
  updatedLabel: string;
}) {
  const kindClass = isName
    ? styles.cvName
    : isSectionHeading
      ? styles.cvSectionHeading
      : line.kind === "heading"
        ? styles.cvHeading
        : line.kind === "bullet"
          ? styles.cvBullet
          : styles.cvText;
  // A job, project or study heading: the title bold on the left, its dates on the right.
  const entry =
    changedText === undefined &&
    !isName &&
    !isSectionHeading &&
    line.kind === "heading" &&
    hasDatedEntries(line.section)
      ? splitEntryHeading(line.text)
      : undefined;
  if (entry !== undefined) {
    return (
      <p
        id={cvLineId(line.line_id)}
        className={`${styles.cvLine} ${styles.cvHeading} ${styles.cvEntry}`}
        data-flagged={flagged ? "true" : undefined}
        data-active={active ? "true" : undefined}
      >
        {flagged ? (
          <span className={styles.cvFlag}>
            <FieldIcon name="flag" />
            <span className={scanStyles.visuallyHidden}>{flaggedLabel}</span>
          </span>
        ) : null}
        <span className={styles.cvLineText}>{entry.title}</span>
        <span className={styles.cvDates}>{entry.dates}</span>
      </p>
    );
  }
  return (
    <p
      id={cvLineId(line.line_id)}
      className={`${styles.cvLine} ${kindClass}`}
      data-flagged={flagged ? "true" : undefined}
      data-changed={changedText !== undefined ? "true" : undefined}
      data-skills={skills && changedText !== undefined ? "true" : undefined}
      data-active={active ? "true" : undefined}
    >
      {changedText !== undefined ? (
        <span className={`${styles.cvFlag} ${styles.cvChanged}`}>
          <FieldIcon name="check" />
          <span className={scanStyles.visuallyHidden}>{updatedLabel}</span>
        </span>
      ) : null}
      {flagged ? (
        <span className={styles.cvFlag}>
          <FieldIcon name="flag" />
          <span className={scanStyles.visuallyHidden}>{flaggedLabel}</span>
        </span>
      ) : null}
      <span className={styles.cvLineText}>
        {changedText ?? cvDisplayText(line, isSectionHeading)}
      </span>
    </p>
  );
}
