"use client";

import { fillPlaceholders, getContent } from "../../../lib/content";
import { FREE_MS, freeFrame } from "../../../lib/marketing/general";
import { FREE_OPEN } from "../../../lib/marketing/free-demo";
import { FreeLines, FreeLocked, FreePanel, FreeTeaser, PaneHead, useFreeDemo } from "../FreeDemo";
import { MarketingSection } from "../MarketingShell";
import { ScoreForReaders } from "./SampleScore";
import styles from "./GeneralFree.module.css";

const { free: text, sample } = getContent("marketing/general-analysis");
const flagged = <T,>(line: T) => ({ label: text.flagged, ...line });
const LINES = text.lines.map(flagged);
const BLURRED = text.blurred.map(flagged);

function issues(count: number): string {
  return count === 1 ? text.oneIssue : fillPlaceholders(text.issues, { count });
}

/**
 * G2 What Free shows: the sample's four categories, the lowest open, the others locked (G2 notes).
 * Plays once when about half visible: the scores count, the open lines type, AutoFix is
 * highlighted once, then the picture's pointer clicks a locked category and comes back. Any click
 * stops that. Every category can be clicked at any time. Reduced motion: no demo, click only.
 */
export function GeneralFree() {
  const { panel, frame, open, reveal, stop, pick } = useFreeDemo(FREE_MS, freeFrame);
  const lowest = sample.categories[FREE_OPEN];
  const category = sample.categories[open];
  const detail = category?.issues === 1 ? text.lockedDetailOne : text.lockedDetail;

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <FreePanel
        panel={panel}
        head={sample}
        listLabel={text.listLabel}
        lockedLabel={text.locked}
        rows={sample.categories.map((item, index) => ({
          key: item.key,
          name: item.name,
          detail: issues(item.issues),
          lowest: item.lowest,
          value: (
            <>
              <ScoreForReaders score={item.score} />
              <span className={styles.score} data-reveal={reveal} aria-hidden="true">
                {frame.scores[index]}
              </span>
            </>
          ),
        }))}
        open={open}
        pointer={frame.pointer}
        onStop={stop}
        onPick={pick}
        openView={
          <>
            <PaneHead
              title={lowest?.name ?? ""}
              line={fillPlaceholders(text.openDetail, { score: lowest?.score ?? 0 })}
            />
            <FreeLines
              lines={LINES}
              frames={frame.lines}
              autofix={{ button: text.autofix, note: text.autofixNote }}
              highlight={frame.highlight}
              reveal={reveal}
            />
            <FreeTeaser lines={BLURRED} unlock={text.unlock} />
          </>
        }
        lockedView={
          <>
            <PaneHead
              title={category?.name ?? ""}
              line={fillPlaceholders(detail, {
                score: category?.score ?? 0,
                count: category?.issues ?? 0,
              })}
            />
            <FreeLocked lines={BLURRED} text={text} />
          </>
        }
      />
    </MarketingSection>
  );
}
