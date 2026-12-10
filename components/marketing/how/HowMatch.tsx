"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { MATCH_MS, matchFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { MatchCard } from "../smart/MatchCard";
import { HowSection } from "./HowSection";

const text = getContent("marketing/how-it-works").match;

/** G11 05: the Smart Target page's sample match card, with the same numbers and keywords. */
export function HowMatch() {
  const card = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(card, MATCH_MS);
  const frame = matchFrame(ms);
  return (
    <HowSection text={text}>
      <div ref={card}>
        <MatchCard key={stage} frame={frame.card} waiting={waiting || !frame.started} />
      </div>
    </HowSection>
  );
}
