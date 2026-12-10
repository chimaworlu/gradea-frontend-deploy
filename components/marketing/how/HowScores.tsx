"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { SCORES_MS, scoresFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { ScoreCard } from "../general/ScoreCard";
import { HowSection } from "./HowSection";

const text = getContent("marketing/how-it-works").scores;

/** G11 02: the General page's sample card, with the same numbers. */
export function HowScores() {
  const card = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(card, SCORES_MS);
  const frame = scoresFrame(ms);
  return (
    <HowSection text={text} panelSide="left">
      <div ref={card}>
        <ScoreCard key={stage} frame={frame.card} waiting={waiting || !frame.started} />
      </div>
    </HowSection>
  );
}
