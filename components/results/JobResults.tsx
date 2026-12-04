"use client";

import { useEffect, useMemo, useState } from "react";
import { fillPlaceholders, getContent, keywordGroupLabel } from "../../lib/content";
import {
  LINES_SHOWN_FIRST,
  allKeywordsMatched,
  keywordRows,
  nothingToTailor,
  keywordTotals,
  tailorView,
  type KeywordRow,
  type ScoredJobResult,
  type TailorCard,
  type TailorView,
} from "../../lib/scan/result";
import {
  NO_ADDITIONS,
  addedPlace,
  keywordKey,
  matchedDetail,
  type AddedKeyword,
  type MatchedKeywordInfo,
  type MissingKeywordInfo,
} from "../../lib/scan/keywords";
import type { MissingKeyword } from "../../lib/api/shared";
import { FieldIcon } from "../icons/FieldIcon";
import scanStyles from "../scan/scan.module.css";
import { ChangesMadeButton, DontKnowNote, LineCard, type AutoFixContext } from "./AutoFix";
import { CvPage, cvLineId } from "./CvPage";
import { GoodNewsCard } from "./GoodNewsCard";
import { JobDescriptionRow } from "./JobDescriptionRow";
import kpStyles from "./keyword-popups.module.css";
import { MatchedKeywordPopup } from "./KeywordPopups";
import { MagicWriteRow } from "./MagicWrite";
import mwStyles from "./magic-write.module.css";
import { ScoreRing } from "./ScoreRing";
import styles from "./results.module.css";

/**
 * C1 Job-specific results (Build Plan Phases 3 and 4, PRD FR-36). The server sends a Free user no
 * missing keyword, only counts. Every keyword chip opens its C2 popup: a matched one on every
 * tier, a missing one on PRO only (Add to Skills, or Magic Write for a role or project). PRO gets AutoFix on the lines to tailor, Magic Write and
 * Changes made (C1 PRO); the Free design has
 * neither. Magic Write and "Unlock with PRO" come later.
 *
 * A saved copy (F4, autofix.readOnly) is the PRO page with nothing to act on: missing keywords
 * are plain chips, a matched chip opens its popup only when the saved copy has its detail, the
 * lines to tailor have no button, and the rail keeps Changes made alone.
 */
export function JobResults({
  result,
  autofix,
  jobDescription,
}: {
  result: ScoredJobResult;
  autofix?: AutoFixContext;
  /** The job description saved with the scan (F4), in place of the result's own. */
  jobDescription?: string | null;
}) {
  const readOnly = autofix?.readOnly === true;
  const text = getContent("app/job-results");
  const rows = keywordRows(result.keyword_groups);
  const totals = keywordTotals(rows);
  const score = result.relevancy_score;
  const missing = text.missingKeywords;
  const tailor = tailorView(result);
  // F9 empty states, from the server's counts only: every keyword matched, and no line to
  // tailor. They are separate checks, so either can show without the other.
  const allMatched = allKeywordsMatched(totals);
  const noTailoring = tailor === undefined && nothingToTailor(result);
  const all = text.keywordMatch.allMatched;
  // Add to Skills (C2 After Add to Skills): an added word shows with the matched chips and counts
  // in its group, worked out from the working copy. The score and the headline stay the server's
  // until a re-score.
  const additions = autofix?.additions ?? NO_ADDITIONS;
  const skillsLines = useMemo(
    () => new Set([...additions.values()].map((item) => item.lineId)),
    [additions],
  );
  // PRO with missing keywords to show: each opens the C2 popup (Free never gets their names).
  const pickKeyword =
    autofix?.plan === "pro" &&
    !readOnly &&
    !result.missing_locked &&
    rows.some((row) => row.missing.length > 0)
      ? (info: MissingKeywordInfo, opener: HTMLElement) => autofix.openKeyword(info, opener)
      : undefined;
  // The C2 matched popup (every tier), and the chip it goes back to when it closes.
  const [matched, setMatched] = useState<
    { info: MatchedKeywordInfo; opener: HTMLElement } | undefined
  >(undefined);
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
          {autofix !== undefined && readOnly ? (
            <div className={mwStyles.railRows}>
              <ChangesMadeButton context={autofix} />
            </div>
          ) : null}
          {autofix?.plan === "pro" && !readOnly ? (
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
            {allMatched
              ? fillPlaceholders(totals.total === 1 ? all.headline.one : all.headline.other, {
                  total: totals.total,
                })
              : fillPlaceholders(
                  totals.total === 1
                    ? text.keywordMatch.headline.one
                    : text.keywordMatch.headline.other,
                  { matched: totals.matched, total: totals.total },
                )}
            {pickKeyword !== undefined && !allMatched ? <> {text.keywordMatch.tapMissing}</> : null}
          </p>
          {/* F9 All keywords matched: the card, then the groups with their matched chips only.
              The frame shows the card alone, but the notes keep the chips because they are the
              only way into the C2 Matched popup. No group has a missing word, so no "Missing
              from your CV" row is drawn. */}
          {allMatched ? (
            <GoodNewsCard
              title={fillPlaceholders(totals.total === 1 ? all.title.one : all.title.other, {
                total: totals.total,
              })}
              body={all.body}
            />
          ) : null}
          <ul className={styles.keywordGroups}>
            {rows.map((row) => (
              <KeywordGroupRow
                key={row.group}
                row={row}
                added={row.missing.flatMap((item) => {
                  const place = addedPlace(item, additions);
                  return place === undefined ? [] : [{ item, place }];
                })}
                locked={result.missing_locked}
                readOnly={readOnly}
                onPick={pickKeyword}
                onMatched={(info, opener) => setMatched({ info, opener })}
              />
            ))}
          </ul>

          {/* F9 Nothing to tailor: the heading and one card, with no AutoFix and no Show more. */}
          {noTailoring ? (
            <>
              <h2 className={styles.sectionTitle}>{text.tailor.heading}</h2>
              <GoodNewsCard title={text.tailor.nothing.title} body={text.tailor.nothing.body} />
            </>
          ) : null}
          {tailor !== undefined ? (
            <TailorSection
              view={tailor}
              activeLine={activeLine}
              onLineSelect={setActiveLine}
              autofix={autofix}
            />
          ) : null}

          {/* PRO only (C1 PRO): the server sends Free no job description, and a PRO scan none
              until it is scored; with no text the row is not drawn at all. */}
          {autofix?.plan === "pro" || readOnly ? (
            <JobDescriptionRow
              text={jobDescription === undefined ? result.job_description : jobDescription}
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
            skillsLines={skillsLines}
          />
        </section>
      ) : null}
      {matched !== undefined ? (
        <MatchedKeywordPopup
          info={matched.info}
          onClose={() => {
            setMatched(undefined);
            matched.opener.focus();
          }}
        />
      ) : null}
    </div>
  );
}

/** A missing keyword Add to Skills put on the CV, and where. */
type AddedChip = { item: MissingKeyword; place: AddedKeyword };

function KeywordGroupRow({
  row,
  added,
  locked,
  readOnly = false,
  onPick,
  onMatched,
}: {
  row: KeywordRow;
  /** Added by Add to Skills and not yet re-scored: shown as matched, marked as added. */
  added: readonly AddedChip[];
  locked: boolean;
  /** A saved copy (F4): missing keywords are plain chips, and a matched one opens only with detail. */
  readOnly?: boolean;
  /** PRO only: a missing keyword opens the C2 Missing popup. */
  onPick: ((info: MissingKeywordInfo, opener: HTMLElement) => void) | undefined;
  /** Every tier: a matched keyword opens the C2 Matched popup. */
  onMatched: (info: MatchedKeywordInfo, opener: HTMLElement) => void;
}) {
  const text = getContent("app/job-results").keywordMatch;
  const name = keywordGroupLabel(row.group);
  const addedWords = new Set(added.map(({ item }) => item.keyword));
  const stillMissing = row.missing.filter((item) => !addedWords.has(item.keyword));
  return (
    <li className={styles.keywordGroup}>
      <h2 className={styles.keywordGroupTitle}>
        <span>{name}</span>
        <span className={styles.keywordCount}>
          {fillPlaceholders(text.groupCount, {
            matched: row.matchedCount + added.length,
            total: row.total,
          })}
        </span>
      </h2>
      {row.matched.length + added.length > 0 ? (
        <ul
          className={styles.chips}
          aria-label={fillPlaceholders(text.matchedLabel, { group: name })}
        >
          {row.matched.map((keyword, index) => {
            const detail = matchedDetail(row.matchedDetails, keyword, index);
            // Green only means matched; the list's label says it in words too.
            const icon = (
              <span className={styles.chipIcon}>
                <FieldIcon name="check" />
              </span>
            );
            return (
              <li key={keyword}>
                {readOnly && detail === undefined ? (
                  // A saved copy without this word's detail: nothing to open.
                  <span className={styles.chip} data-plain-chip="">
                    {icon}
                    {keyword}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={`${styles.chip} ${kpStyles.chipButton}`}
                    aria-haspopup="dialog"
                    onClick={(event) =>
                      onMatched({ keyword, group: row.group, detail }, event.currentTarget)
                    }
                  >
                    {icon}
                    {keyword}
                  </button>
                )}
              </li>
            );
          })}
          {added.map(({ item, place }) => (
            <li key={item.keyword}>
              <button
                type="button"
                className={`${styles.chip} ${kpStyles.chipButton}`}
                aria-haspopup="dialog"
                aria-label={fillPlaceholders(text.addedChip, { keyword: item.keyword })}
                data-added-keyword={keywordKey(row.group, item.keyword)}
                onClick={(event) =>
                  onMatched(
                    {
                      keyword: item.keyword,
                      group: row.group,
                      added: true,
                      // The CV line is the skills line as the working copy has it now.
                      detail: {
                        keyword: item.keyword,
                        jd_quote: item.jd_quote,
                        mention_count: item.mention_count,
                        cv_quote: { line_id: place.lineId, text: place.text },
                      },
                    },
                    event.currentTarget,
                  )
                }
              >
                {/* The check in a small navy circle: added by you, not yet re-scored. */}
                <span className={`${styles.chipIcon} ${kpStyles.addedIcon}`}>
                  <FieldIcon name="check" />
                </span>
                {item.keyword}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {onPick !== undefined && stillMissing.length > 0 ? (
        <>
          <h3 className={mwStyles.missingTitle}>{text.missingFromCv}</h3>
          <ul
            className={styles.chips}
            aria-label={fillPlaceholders(text.missingLabel, { group: name })}
          >
            {stillMissing.map((item) => (
              <li key={item.keyword}>
                <button
                  type="button"
                  className={mwStyles.missingChip}
                  aria-haspopup="dialog"
                  onClick={(event) => onPick({ ...item, group: row.group }, event.currentTarget)}
                >
                  {fillPlaceholders(text.addKeyword, { keyword: item.keyword })}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : readOnly && !locked && stillMissing.length > 0 ? (
        <>
          <h3 className={mwStyles.missingTitle}>{text.missingFromCv}</h3>
          <ul
            className={styles.chips}
            aria-label={fillPlaceholders(text.missingLabel, { group: name })}
          >
            {/* A saved copy (F4): the words as plain chips, not buttons. */}
            {stillMissing.map((item) => (
              <li key={item.keyword}>
                <span className={`${mwStyles.missingChip} ${styles.plainChip}`} data-plain-chip="">
                  {fillPlaceholders(text.addKeyword, { keyword: item.keyword })}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : row.missingCount > 0 && onPick === undefined ? (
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
      {autofix !== undefined && autofix.readOnly !== true ? (
        <DontKnowNote context={autofix} />
      ) : null}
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
              button={autofix?.plan === "pro" && autofix.readOnly !== true ? "ready" : "none"}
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
