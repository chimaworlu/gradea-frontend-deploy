"use client";

import { useRef, useState, type CSSProperties } from "react";
import { getContent } from "../../../lib/content";
import { UPLOAD_MS, uploadFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { HeroUpload } from "../HeroUpload";
import { LevelSwitch } from "../LevelSwitch";
import { HowSection } from "./HowSection";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").upload;

/**
 * G11 01: the shared upload box and the career level switch. A sample file slides into the box and
 * the box shows it, then Entry-Level is highlighted once. Any click stops it. Picking a level only
 * changes the choice. Before it plays the box is the normal empty one.
 */
export function HowUpload() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, finish } = usePanelSequence(panel, UPLOAD_MS);
  const [level, setLevel] = useState(0);
  const frame = uploadFrame(waiting ? 0 : ms);
  const slide: CSSProperties & Record<"--slide", number> = { "--slide": frame.slide ?? 0 };

  function pick(index: number) {
    finish();
    setLevel(index);
  }

  return (
    <HowSection text={text} wide>
      <div ref={panel} className={styles.white} onClickCapture={finish}>
        <div className={styles.upload}>
          <HeroUpload addedFile={frame.added ? text.sampleFile : undefined} />
          {frame.slide === undefined ? null : (
            <div className={styles.fileLane} aria-hidden="true">
              <span className={styles.file} style={slide}>
                <FieldIcon name="file" className={styles.icon} />
                {text.sampleFile}
              </span>
            </div>
          )}
        </div>
        <p className={styles.levelLabel}>{text.levelLabel}</p>
        <div className={styles.level}>
          <LevelSwitch index={level} highlight={frame.highlight} onPick={pick} />
        </div>
      </div>
    </HowSection>
  );
}
