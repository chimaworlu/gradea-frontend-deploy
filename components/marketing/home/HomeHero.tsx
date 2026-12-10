"use client";

import Link from "next/link";
import { Fragment, useId } from "react";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { HeroUpload } from "../HeroUpload";
import { JobComposer } from "../JobComposer";
import { HeroModeToggle } from "./HeroModeToggle";
import { entranceOrder, type HeroMode } from "./hero-tabs";
import styles from "./HomeHero.module.css";

/** The control "Try it with your CV" focuses in the hero's composer, whichever mode it is in. */
export const HERO_FOCUS_ATTRIBUTE = "data-hero-focus";

/** The heading's words, split into those before the marked phrase and the phrase's own. */
export function heroTitleWords(title: string, marked: string) {
  const words = (part: string) => part.split(" ").filter((word) => word !== "");
  const at = title.lastIndexOf(marked);
  if (at < 0) return { before: words(title), phrase: [] };
  return { before: words(title.slice(0, at)), phrase: words(title.slice(at)) };
}

/** Words that rise one after another, with ordinary spaces between, so lines break as before. */
function HeroWords({ words, from }: { words: readonly string[]; from: number }) {
  return words.map((word, index) => (
    <Fragment key={from + index}>
      {index > 0 ? " " : null}
      <span className={styles.word} style={entranceOrder(from + index)}>
        {word}
      </span>
    </Fragment>
  ));
}

/**
 * G1 Hero: the title and line, the General and Job-specific switch, the composer for the mode
 * (it fades in on a switch, with no fade under reduced motion), then the reassurance line and
 * the Privacy link. On load the heading's words fade up in turn, the rest follows, and a
 * peach marker stroke paints on behind the last phrase: CSS only, so nothing waits for a script, and
 * finished from the start under reduced motion. Until the app is linked every way in (choosing or
 * dropping a file, Add your CV, Match my CV) goes to Contact (Marketing dev notes, "Temporary
 * destinations"); nothing typed or dropped is read or sent.
 */
export function HomeHero({
  mode,
  onModeChange,
}: {
  mode: HeroMode;
  onModeChange: (mode: HeroMode) => void;
}) {
  const text = getContent("marketing/home").hero;
  const ids = useId();
  const tabId = (value: HeroMode) => `${ids}-mode-${value}`;
  const panelId = `${ids}-composer`;
  const { before, phrase } = heroTitleWords(text.title, text.titleMarked);
  const wordCount = before.length + phrase.length;

  return (
    <section className={styles.hero} aria-labelledby={`${ids}-title`}>
      <h1 id={`${ids}-title`} className={styles.title}>
        <HeroWords words={before} from={0} />{" "}
        <span className={styles.marked} style={entranceOrder(wordCount - 1)}>
          <HeroWords words={phrase} from={before.length} />
        </span>
      </h1>
      <p className={`${styles.line} ${styles.follow}`} style={entranceOrder(wordCount)}>
        {text.line}
      </p>

      <HeroModeToggle
        mode={mode}
        onModeChange={onModeChange}
        tabId={tabId}
        panelId={panelId}
        order={wordCount + 1}
      />

      {/* The upload box and the line under it arrive together, on load only. */}
      <div className={`${styles.upload} ${styles.follow}`} style={entranceOrder(wordCount + 2)}>
        {/* Keyed by mode, so a switch draws the new composer fading in (about 250ms). */}
        <div
          key={mode}
          id={panelId}
          role="tabpanel"
          aria-labelledby={tabId(mode)}
          className={styles.composer}
          data-hero-mode={mode}
        >
          {mode === "general" ? <HeroUpload /> : <JobComposer />}
        </div>

        <p className={styles.reassurance}>
          <span>{text.reassurance}</span>{" "}
          <Link className={styles.privacy} href={MARKETING_PATHS.privacy}>
            {text.privacyLink}
          </Link>
        </p>
      </div>
    </section>
  );
}
