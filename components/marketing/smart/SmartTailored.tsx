"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { TAILORED_MS, tailoredFrame } from "../../../lib/marketing/smart-target";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { BeforeAfter } from "../BeforeAfter";
import { MarketingSection } from "../MarketingShell";

const { tailored: text } = getContent("marketing/smart-target");

/**
 * G3 From generic to tailored: three Before and After rows, each named after the keyword it picks
 * up (G3 notes). The rewrites change wording only, never facts. Plays once when about half visible,
 * one row after another: the Before line types, then the After. Reduced motion shows it finished.
 */
export function SmartTailored() {
  const list = useRef<HTMLUListElement>(null);
  const { ms, waiting } = useSequence(list, TAILORED_MS);
  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <BeforeAfter
        ref={list}
        labels={text}
        examples={text.examples}
        frames={tailoredFrame(ms)}
        waiting={waiting}
      />
    </MarketingSection>
  );
}
