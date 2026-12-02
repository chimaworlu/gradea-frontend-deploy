"use client";

import { useEffect, useState } from "react";
import { fillPlaceholders, getContent, keywordGroupLabel } from "../../lib/content";
import {
  LINES_SHOWN_FIRST,
  keywordRows,
  keywordTotals,
  tailorView,
  type KeywordRow,
  type ScoredJobResult,
  type TailorCard,
  type TailorView,
} from "../../lib/scan/result";
import { FieldIcon } from "../icons/FieldIcon";
import scanStyles from "../scan/scan.module.css";
import { ChangesMadeButton, DontKnowNote, LineCard, type AutoFixContext } from "./AutoFix";
import type { MissingKeywordInfo } from "./MagicWrite";
import { CvPage, cvLineId } from "./CvPage";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import { MagicWriteRow } from "./MagicWrite";
import mwStyles from "./magic-write.module.css";
import { ScoreRing } from "./ScoreRing";
import styles from "./results.module.css";

/**
 * C1 Job-specific results (Build Plan Phases 3 and 4, PRD FR-36). The server sends a Free user no
 * missing keyword, only counts. A PRO answer carries them: each opens the C2 missing keyword
 * popup, which leads to Magic Write. PRO gets AutoFix on the lines to tailor, Magic Write and
 * Changes made (C1 PRO); the Free design has
 * neither. Magic Write and "Unlock with PRO" come later.
 */
export function JobResults({
  result,
  autofix,
}: {
  result: ScoredJobResult;
  autofix?: AutoFixContext;
}) {
  const text = getContent("app/job-results");
  const rows = keywordRows(result.keyword_groups);
  const totals = keywordTotals(rows);
  const score = result.relevancy_score;
  const missing = text.missingKeywords;
  const tailor = tailorView(result);
  // PRO with missing keywords to show: each opens the C2 popup (Free never gets their names).
  const pickKeyword =
    autofix?.plan === "pro" && !result.missing_locked && rows.some((row) => row.missing.length > 0)
      ? (info: MissingKeywordInfo, opener: HTMLElement) => autofix.openKeyword(info, opener)
      : undefined;
  // The line picked from a tailor card, outlined and scrolled to in the CV panel, as on B3.
  const [activeLine, setActiveLine] = useState<string | undefined>(undefined);

  // Scrolls the CV panel to the picked line (instant with reduced motion).
  useEffect(() => {
    if (activeLine === undefined) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(cvLineId(activeLine))
      ?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  }, [activeLine]);

  return (
    <div className={styles.layout}>
      <div className={styles.mainColumns}>
        <aside className={styles.rail}>
          <div className={styles.overall}>
            <ScoreRing
              score={score}
              shown={fillPlaceholders(text.rail.percent, { score })}
              label={fillPlaceholders(text.rail.scoreLabel, { score })}
              small
            />
            <p className={styles.overallLabel}>{text.rail.relevancyScore}</p>
          </div>
          {autofix?.plan === "pro" ? (
            <div className={mwStyles.railRows}>
              <MagicWriteRow
                plan="pro"
                open={autofix.magicWriteOpen}
                chevron={false}
                paused={autofix.paused}
                onOpen={(opener) => autofix.openMagicWrite({ entryPoint: "rail" }, opener)}
              />
              <ChangesMadeButton context={autofix} />
            </div>
          ) : null}
        </aside>
        <section
          className={`${styles.detail} ${styles.jobDetail}`}
          aria-labelledby="keyword-match-heading"
        >
          <h1 id="keyword-match-heading" className={styles.detailHeading}>
            {text.keywordMatch.heading}
          </h1>
          <p className={styles.matchHeadline}>
            {fillPlaceholders(
              totals.total === 1
                ? text.keywordMatch.headline.one
                : text.keywordMatch.headline.other,
              { matched: totals.matched, total: totals.total },
            )}
            {pickKeyword !== undefined ? <> {text.keywordMatch.tapMissing}</> : null}
          </p>
          <ul className={styles.keywordGroups}>
            {rows.map((row) => (
              <KeywordGroupRow
                key={row.group}
                row={row}
                locked={result.missing_locked}
                onPick={pickKeyword}
                paused={autofix?.paused}
              />
            ))}
          </ul>

          {tailor !== undefined ? (
            <TailorSection
              view={tailor}
              activeLine={activeLine}
              onLineSelect={setActiveLine}
              autofix={autofix}
            />
          ) : null}

          {result.missing_locked && totals.missing > 0 ? (
            <>
              <h2 className={styles.sectionTitle}>
                {missing.heading}
                <ProTag />
              </h2>
              <p className={styles.detailBody}>
                {fillPlaceholders(totals.missing === 1 ? missing.body.one : missing.body.other, {
                  count: totals.missing,
                })}
              </p>
              {/* Grey shapes only: there is no name behind them (the server sent none). */}
              <div className={`${styles.lockedCard} ${styles.missingCard}`} aria-hidden="true">
                <span className={styles.lockedBar} />
                <span className={styles.lockedBar} />
                <span className={styles.lockedBar} />
                <span className={styles.lockedBar} />
                <span className={styles.lockedIcon}>
                  <FieldIcon name="lock" />
                </span>
              </div>
            </>
          ) : null}
        </section>
      </div>
      {result.cv.length > 0 ? (
        <section className={styles.cvPanel} aria-label={getContent("app/results").cvPanel.label}>
          <p className={styles.cvAts}>{getContent("app/results").cvPanel.atsReads}</p>
          {/* Plain: highlights would need the locked breakdown (C1 dev notes). Only the line
              picked from a tailor card gets the General highlight. */}
          <CvPage
            cv={result.cv}
            highlight="picked"
            activeLine={activeLine}
            changed={autofix?.changed}
            added={autofix?.added}
          />
        </section>
      ) : null}
    </div>
  );
}

function KeywordGroupRow({
  row,
  locked,
  onPick,
  paused = false,
}: {
  row: KeywordRow;
  locked: boolean;
  onPick: ((info: MissingKeywordInfo, opener: HTMLElement) => void) | undefined;
  /** The PRO fair-use pause (D2): the chips, which lead to Magic Write, are off. */
  paused?: boolean;
}) {
  const text = getContent("app/job-results").keywordMatch;
  const name = keywordGroupLabel(row.group);
  return (
    <li className={styles.keywordGroup}>
      <h2 className={styles.keywordGroupTitle}>
        <span>{name}</span>
        <span className={styles.keywordCount}>
          {fillPlaceholders(text.groupCount, { matched: row.matchedCount, total: row.total })}
        </span>
      </h2>
      {row.matched.length > 0 ? (
        <ul
          className={styles.chips}
          aria-label={fillPlaceholders(text.matchedLabel, { group: name })}
        >
          {row.matched.map((keyword) => (
            <li key={keyword} className={styles.chip}>
              {/* Green only means matched; the list's label says it in words too. */}
              <span className={styles.chipIcon}>
                <FieldIcon name="check" />
              </span>
              {keyword}
            </li>
          ))}
        </ul>
      ) : null}
      {onPick !== undefined && row.missing.length > 0 ? (
        <>
          <h3 className={mwStyles.missingTitle}>{text.missingFromCv}</h3>
          <ul
            className={styles.chips}
            aria-label={fillPlaceholders(text.missingLabel, { group: name })}
          >
            {row.missing.map((item) => (
              <li key={item.keyword}>
                <button
                  type="button"
                  className={`${mwStyles.missingChip} ${paused ? pauseStyles.paused : ""}`}
                  aria-haspopup="dialog"
                  aria-disabled={paused ? true : undefined}
                  aria-describedby={paused ? PAUSE_REASON_ID : undefined}
                  onClick={(event) =>
                    onPick(
                      { keyword: item.keyword, group: row.group, reason: item.reason },
                      event.currentTarget,
                    )
                  }
                >
                  {fillPlaceholders(text.addKeyword, { keyword: item.keyword })}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : row.missingCount > 0 ? (
        <p className={styles.missingRow}>
          {/* The lock sits close to its count (4); the PRO tag is further off (8). */}
          <span className={styles.missingCount}>
            {locked ? <FieldIcon name="lock" /> : null}
            {fillPlaceholders(text.missing, { count: row.missingCount })}
          </span>
          {locked ? <ProTag /> : null}
        </p>
      ) : null}
    </li>
  );
}

/**
 * "Lines to tailor for this job" (PRD FR-36). Free sees the lines of its one open group and
 * nothing of the locked ones (C1 Free design); PRO sees every group, each under its name.
 * "AutoFix this line" comes with AutoFix (Build Plan Phase 4). The line text is shown only, never
 * logged or stored.
 */
function TailorSection({
  view,
  activeLine,
  onLineSelect,
  autofix,
}: {
  view: TailorView;
  activeLine: string | undefined;
  onLineSelect: (lineId: string) => void;
  autofix: AutoFixContext | undefined;
}) {
  const text = getContent("app/job-results").tailor;
  // Group names only when more than one group shows; the Free design is one plain list.
  const named = view.open.length > 1;
  return (
    <>
      <h2 className={styles.sectionTitle}>{text.heading}</h2>
      {autofix !== undefined ? <DontKnowNote context={autofix} /> : null}
      {view.open.map((item) => (
        <TailorGroup
          key={item.group}
          name={named ? keywordGroupLabel(item.group) : undefined}
          cards={item.cards}
          activeLine={activeLine}
          onLineSelect={onLineSelect}
          autofix={autofix}
        />
      ))}
      <span id="tailor-show-on-cv" className={scanStyles.visuallyHidden}>
        {text.showOnCv}
      </span>
    </>
  );
}

function TailorGroup({
  name,
  cards,
  activeLine,
  onLineSelect,
  autofix,
}: {
  name: string | undefined;
  cards: readonly TailorCard[];
  activeLine: string | undefined;
  onLineSelect: (lineId: string) => void;
  autofix: AutoFixContext | undefined;
}) {
  const text = getContent("app/job-results").tailor;
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? cards : cards.slice(0, LINES_SHOWN_FIRST);
  const hidden = cards.length - shown.length;
  return (
    <>
      {name !== undefined ? <h3 className={styles.tailorGroupName}>{name}</h3> : null}
      <ul className={styles.lines}>
        {shown.map((card) => {
          const line = { lineId: card.lineId, meta: card.meta, text: card.text };
          return (
            // The whole card picks the line: the CV panel scrolls to it and outlines it.
            <LineCard
              key={card.lineId}
              line={line}
              reason={card.reason}
              pressed={activeLine === card.lineId}
              describedBy="tailor-show-on-cv"
              onSelect={() => onLineSelect(card.lineId)}
              changedText={autofix?.changed.get(card.lineId)}
              button={autofix?.plan === "pro" ? "ready" : "none"}
              onAutoFix={(opener) => autofix?.start(line, opener)}
              paused={autofix?.paused}
            />
          );
        })}
      </ul>
      {hidden > 0 ? (
        <button type="button" className={styles.showMore} onClick={() => setShowAll(true)}>
          {fillPlaceholders(text.showMore, { count: hidden })}
        </button>
      ) : null}
    </>
  );
}

function ProTag() {
  const text = getContent("app/job-results").missingKeywords;
  return (
    <span className={styles.proTag}>
      <FieldIcon name="lock" />
      <span aria-hidden="true">{text.pro}</span>
      <span className={scanStyles.visuallyHidden}>{text.proLabel}</span>
    </span>
  );
}
