"use client";

import { useCallback, useReducer, useState } from "react";
import { flushSync } from "react-dom";
import { demoReducer, initialDemoState, type DemoKind } from "../../../lib/marketing/demo";
import { REDUCED_MOTION_QUERY } from "../../../lib/marketing/motion";
import { HomeDemo } from "./HomeDemo";
import { HERO_FOCUS_ATTRIBUTE, HomeHero, type HeroMode } from "./HomeHero";
import { SectionDivider } from "../SectionDivider";

/**
 * Scrolls up to the hero's upload box (smoothly, or a jump with reduced motion) and focuses it.
 * Returns false when there is no upload box on the page.
 */
export function goToHeroUpload(): boolean {
  const target = document.querySelector<HTMLElement>(`[${HERO_FOCUS_ATTRIBUTE}]`);
  if (target === null) return false;
  const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  return true;
}

/**
 * The top of G1: the hero, then the demo. The hero's mode drives the demo (a switch restarts it
 * and it plays when about half visible); the demo's own tabs never change the hero (G1 notes,
 * "Hero" and "Demo").
 */
export function HomeTop() {
  const [mode, setMode] = useState<HeroMode>("general");
  const [demo, dispatch] = useReducer(demoReducer, "general", initialDemoState);

  const onModeChange = useCallback((next: HeroMode) => {
    setMode(next);
    dispatch({ type: "heroMode", kind: next });
  }, []);

  // "Try it with your CV": the hero takes the demo's mode, then the page scrolls up to the upload
  // box (smoothly, or a jump with reduced motion) and focuses it.
  const onTryIt = useCallback(
    (kind: DemoKind) => {
      // Drawn at once, so the upload box of the demo's mode is there to focus.
      flushSync(() => onModeChange(kind));
      goToHeroUpload();
    },
    [onModeChange],
  );

  return (
    <>
      <HomeHero mode={mode} onModeChange={onModeChange} />
      <SectionDivider />
      <HomeDemo state={demo} dispatch={dispatch} onTryIt={onTryIt} />
    </>
  );
}
