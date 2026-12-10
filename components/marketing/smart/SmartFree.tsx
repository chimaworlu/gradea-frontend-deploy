"use client";

import { fillPlaceholders, getContent } from "../../../lib/content";
import { FREE_OPEN } from "../../../lib/marketing/free-demo";
import { SMART_FREE_MS, smartFreeFrame } from "../../../lib/marketing/smart-target";
import { FieldIcon } from "../../icons/FieldIcon";
import { FreeLines, FreeLocked, FreePanel, FreeTeaser, PaneHead, useFreeDemo } from "../FreeDemo";
import free from "../general/GeneralFree.module.css";
import { MarketingSection } from "../MarketingShell";
import styles from "./SmartFree.module.css";

const { free: text } = getContent("marketing/smart-target");
const groupName = (index: number) => text.groups[index]?.name ?? "";
const LINES = text.lines.map((line) => ({ label: groupName(FREE_OPEN), ...line }));
/** "1 of 3", with or without the words round it. */
const counts = (template: string, { found, total }: { found: number; total: number }) =>
  fillPlaceholders(template, { found, total });
/** The blurred preview names two locked groups, as drawn; a locked group's own pane repeats its name. */
const TEASER_GROUPS = [1, text.groups.length - 1];
const TEASER = text.blurred.map((line, index) => ({
  label: groupName(TEASER_GROUPS[index] ?? 1),
  ...line,
}));

/**
 * G3 What Free shows: the sample's four keyword groups, the lowest open, the others locked (G3
 * notes; PRD Section 12.2, FR-36). Free sees counts and the keywords it has. Missing keywords are
 * a number and "Locked" chips: their names are not in this section's content at all. Plays once
 * when about half visible, ending with the picture's pointer trying a locked group; any click
 * stops it. Reduced motion: no demo, click only.
 */
export function SmartFree() {
  const { panel, frame, open, reveal, stop, pick } = useFreeDemo(SMART_FREE_MS, smartFreeFrame);
  const lowest = text.groups[FREE_OPEN];
  const group = text.groups[open];
  if (lowest === undefined || group === undefined) return null;
  const missing = lowest.total - lowest.found;

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <FreePanel
        panel={panel}
        head={text.head}
        listLabel={text.listLabel}
        lockedLabel={text.locked}
        rows={text.groups.map((item, index) => ({
          key: item.key,
          name: item.name,
          detail:
            item.found === item.total
              ? text.allFound
              : fillPlaceholders(text.missingCount, { count: item.total - item.found }),
          lowest: item.lowest,
          value: (
            <span
              className={`${free.score} ${styles.part}`}
              data-reveal={reveal}
              data-shown={index < frame.counts}
            >
              {counts(text.count, item)}
            </span>
          ),
        }))}
        open={open}
        pointer={frame.pointer}
        onStop={stop}
        onPick={pick}
        openView={
          <div className={styles.open} data-reveal={reveal} data-shown={frame.openShown}>
            <PaneHead title={lowest.name} line={counts(text.openDetail, lowest)} />
            <p className={styles.label}>{text.keywordsLabel}</p>
            <div className={`${styles.keywords} ${styles.part}`} data-shown={frame.foundShown}>
              <p className={styles.kind} data-kind="found">
                {text.foundLabel} {lowest.found}
              </p>
              {text.foundKeywords.map((keyword) => (
                <span key={keyword} className={styles.chip} data-kind="found">
                  {keyword}
                </span>
              ))}
            </div>
            <div className={`${styles.keywords} ${styles.part}`} data-shown={frame.missingShown}>
              <p className={styles.kind} data-kind="missing">
                {text.missingLabel} {missing}
              </p>
              {/* One placeholder for each missing keyword; only the number is known here. */}
              {Array.from({ length: missing }, (_, index) => (
                <span key={index} className={styles.chip} data-kind="locked">
                  <FieldIcon name="lock" className={styles.chipIcon} />
                  {text.lockedChip}
                </span>
              ))}
              <p className={styles.note}>{text.missingNote}</p>
            </div>
            <p className={styles.label}>{text.linesLabel}</p>
            <FreeLines
              lines={LINES}
              frames={frame.lines}
              autofix={text.autofix}
              highlight={frame.highlight}
              reveal={reveal}
            />
            <FreeTeaser lines={TEASER} unlock={text.unlock} shown={frame.teaserShown} />
          </div>
        }
        lockedView={
          <>
            <PaneHead title={group.name} line={counts(text.lockedDetail, group)} />
            <FreeLocked
              lines={text.blurred.map((line) => ({ label: group.name, ...line }))}
              text={text}
            />
          </>
        }
      />
    </MarketingSection>
  );
}
