"use client";

import { useState } from "react";
import { HomeHero, type HeroMode } from "./HomeHero";

/**
 * The top of G1: the hero, then (next) the demo. The hero's mode lives here so the hero can
 * drive the demo; the demo's own tabs never change the hero (G1 notes, "Hero").
 */
export function HomeTop() {
  const [mode, setMode] = useState<HeroMode>("general");
  return <HomeHero mode={mode} onModeChange={setMode} />;
}
