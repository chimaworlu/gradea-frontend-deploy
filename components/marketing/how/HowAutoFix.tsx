"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { AUTOFIX_MS, autofixFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { ChangeArrow, ChangeBlock } from "../BeforeAfter";
import { HowSection } from "./HowSection";
import { ShownButton } from "./ShownButton";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").autofix;

/** G11 06: a flagged line and its rewrite. Approve and Reject are a picture, not live. */
export function HowAutoFix() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, AUTOFIX_MS);
  const frame = autofixFrame(ms);
  return (
    <HowSection text={text} panelSide="left" wide>
      <div ref={panel} className={styles.white}>
        <div
          key={stage}
          className={`${styles.change} ${styles.live}`}
          data-reveal={waiting ? "waiting" : "shown"}
        >
          <ChangeBlock kind="before" compact {...text.before} typedMs={frame.beforeTypedMs} />
          <ChangeArrow down shown={frame.arrowShown} />
          <ChangeBlock
            kind="after"
            compact
            {...text.after}
            shown={frame.afterShown}
            typedMs={frame.afterTypedMs}
          />
        </div>
        <div className={styles.buttons}>
          <ShownButton primary highlight={frame.highlight}>
            {text.approve}
          </ShownButton>
          <ShownButton>{text.reject}</ShownButton>
        </div>
      </div>
    </HowSection>
  );
}
