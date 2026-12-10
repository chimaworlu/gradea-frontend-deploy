"use client";

import { HOW_STEP_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { FieldIcon } from "../../icons/FieldIcon";
import { RevealGroup, RevealItem, revealItemProps } from "../Reveal";
import { HowSection } from "./HowSection";
import { ShownButton } from "./ShownButton";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").download;
/** The panel starts after the text column, whose points come in at about the same pace. */
const FIRST = text.points.length;

/**
 * G11 09: the two files a CV can come back as. They rise one after another, then their
 * "ATS-friendly" lines fade in. Plain fades, so no GSAP. Download is a picture, not live.
 */
export function HowDownload() {
  return (
    <HowSection text={text} wide>
      <RevealGroup className={styles.white}>
        <ul className={styles.files}>
          {text.files.map((file, index) => (
            <li
              key={file}
              {...revealItemProps(FIRST + index, {
                effect: "lift",
                staggerMs: HOW_STEP_STAGGER_MS,
              })}
            >
              <div className={styles.fileRow}>
                <FieldIcon name="file" className={styles.fileIcon} />
                <div className={styles.fileText}>
                  <p className={styles.fileName}>{file}</p>
                  <RevealItem
                    index={FIRST + text.files.length + 1}
                    effect="fade"
                    staggerMs={HOW_STEP_STAGGER_MS}
                  >
                    <p className={styles.friendly}>{text.friendly}</p>
                  </RevealItem>
                </div>
                <ShownButton primary>{text.button}</ShownButton>
              </div>
            </li>
          ))}
        </ul>
        <p className={styles.filesNote}>{text.note}</p>
      </RevealGroup>
    </HowSection>
  );
}
