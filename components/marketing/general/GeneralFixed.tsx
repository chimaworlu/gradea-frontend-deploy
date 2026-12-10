"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { FIXED_MS, fixedFrame } from "../../../lib/marketing/general";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { BeforeAfter } from "../BeforeAfter";
import { MarketingSection } from "../MarketingShell";

const { fixed: text } = getContent("marketing/general-analysis");
const EXAMPLES = text.examples.map(({ category, ...example }) => ({ name: category, ...example }));

/**
 * G2 From flagged to fixed: three Before and After rows (G2 notes). The After notes say where the
 * facts came from: AutoFix never invents experience. Plays once when about half visible, the rows
 * 500ms apart: name, Before, arrow, After with its line typing, note. Reduced motion shows it
 * finished.
 */
export function GeneralFixed() {
  const list = useRef<HTMLUListElement>(null);
  const { ms, waiting } = useSequence(list, FIXED_MS);

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <BeforeAfter
        ref={list}
        labels={text}
        examples={EXAMPLES}
        frames={fixedFrame(ms)}
        waiting={waiting}
      />
    </MarketingSection>
  );
}
