"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useId,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getContent } from "../../../lib/content";
import type { DemoKind } from "../../../lib/marketing/demo";
import { MARKETING_PATHS, getStartedPath } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import { useTypingPlaceholder } from "../Typing";
import styles from "./HomeHero.module.css";

/** The hero's two modes (G1 "Hero"), the same two as the demo below, which follows it. */
export type HeroMode = DemoKind;
export type JobSource = "paste" | "link";

export const HERO_MODES: readonly HeroMode[] = ["general", "jobSpecific"];
const JOB_SOURCES: readonly JobSource[] = ["paste", "link"];

/** The control "Try it with your CV" focuses in the hero's composer, whichever mode it is in. */
export const HERO_FOCUS_ATTRIBUTE = "data-hero-focus";

/**
 * Left and right arrows move between the tabs of a switch and pick the one reached, as in every
 * tab list; Home and End go to the first and last.
 */
export function nextTab<T>(tabs: readonly T[], current: T, key: string): T | undefined {
  const at = tabs.indexOf(current);
  if (key === "ArrowRight") return tabs[(at + 1) % tabs.length];
  if (key === "ArrowLeft") return tabs[(at - 1 + tabs.length) % tabs.length];
  if (key === "Home") return tabs[0];
  if (key === "End") return tabs[tabs.length - 1];
  return undefined;
}

/** The heading's words, split into those before the underlined phrase and the phrase's own. */
export function heroTitleWords(title: string, underlined: string) {
  const words = (part: string) => part.split(" ").filter((word) => word !== "");
  const at = title.lastIndexOf(underlined);
  if (at < 0) return { before: words(title), phrase: [] };
  return { before: words(title.slice(0, at)), phrase: words(title.slice(at)) };
}

/** A place in the hero's entrance; the CSS turns it into a delay. */
function entranceOrder(order: number): CSSProperties & Record<"--order", number> {
  return { "--order": order };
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
 * dashed amber underline fades in under the last phrase: CSS only, so nothing waits for a script, and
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
  const { before, phrase } = heroTitleWords(text.title, text.titleUnderlined);
  const wordCount = before.length + phrase.length;

  function onModeKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(HERO_MODES, mode, event.key);
    if (next === undefined) return;
    event.preventDefault();
    onModeChange(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <section className={styles.hero} aria-labelledby={`${ids}-title`}>
      <h1 id={`${ids}-title`} className={styles.title}>
        <HeroWords words={before} from={0} /> <HeroWords words={phrase} from={before.length} />
        {/* The underline only: CSS lays the same line over the words, transparent. */}
        <span
          aria-hidden="true"
          className={styles.underline}
          style={entranceOrder(wordCount - 1)}
          data-before={`${before.join(" ")} `}
          data-phrase={phrase.join(" ")}
        />
      </h1>
      <p className={`${styles.line} ${styles.follow}`} style={entranceOrder(wordCount)}>
        {text.line}
      </p>

      <div
        className={`${styles.modes} ${styles.follow}`}
        style={entranceOrder(wordCount + 1)}
        role="tablist"
        aria-label={text.modeLabel}
        onKeyDown={onModeKey}
      >
        {HERO_MODES.map((value) => (
          <button
            key={value}
            id={tabId(value)}
            type="button"
            role="tab"
            className={styles.mode}
            aria-selected={mode === value}
            aria-controls={panelId}
            tabIndex={mode === value ? 0 : -1}
            onClick={() => onModeChange(value)}
          >
            {text.modes[value]}
          </button>
        ))}
      </div>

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
          {mode === "general" ? <GeneralComposer /> : <JobComposer />}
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

/**
 * The one white box both composers sit in. While a file is dragged over it the dashed border
 * turns navy with a light tint; a dropped file goes to Contact. Dragged text is left alone, so
 * it can still be dropped into the job description.
 */
function DropCard({
  className,
  label,
  children,
}: {
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    // Moving between the things inside the box is not leaving it.
    const to = event.relatedTarget;
    if (to instanceof Node && event.currentTarget.contains(to)) return;
    setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    // The file is never read: until the app is linked, a drop only leads to Contact.
    event.preventDefault();
    setDragging(false);
    router.push(getStartedPath());
  }

  return (
    <div
      className={`${styles.card} ${className ?? ""}`}
      data-dragging={dragging}
      role={label === undefined ? undefined : "group"}
      aria-label={label}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}
    </div>
  );
}

/** General: drag a CV onto the box, or choose a file. */
function GeneralComposer() {
  const text = getContent("marketing/home").hero.general;
  return (
    <DropCard className={styles.dropZone} label={text.label}>
      <FieldIcon name="upload" className={styles.dropIcon} />
      <p className={styles.dropTitle}>{text.drop}</p>
      <Link className={styles.secondary} href={getStartedPath()} data-hero-focus>
        {text.choose}
      </Link>
      <p className={styles.rules}>{text.rules}</p>
    </DropCard>
  );
}

/** Job-specific: Paste text or From a link, then Add your CV and Match my CV. */
function JobComposer() {
  const text = getContent("marketing/home").hero.job;
  const [source, setSource] = useState<JobSource>("paste");
  const ids = useId();
  const tabId = (value: JobSource) => `${ids}-source-${value}`;
  const panelId = `${ids}-source`;

  function onSourceKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(JOB_SOURCES, source, event.key);
    if (next === undefined) return;
    event.preventDefault();
    setSource(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <DropCard className={styles.jobCard}>
      <div
        className={styles.sources}
        role="tablist"
        aria-label={text.sourceLabel}
        onKeyDown={onSourceKey}
      >
        {JOB_SOURCES.map((value) => (
          <button
            key={value}
            id={tabId(value)}
            type="button"
            role="tab"
            className={styles.source}
            aria-selected={source === value}
            aria-controls={panelId}
            tabIndex={source === value ? 0 : -1}
            onClick={() => setSource(value)}
          >
            {text.tabs[value]}
          </button>
        ))}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(source)}
        className={styles.sourcePanel}
      >
        {source === "paste" ? <PasteField /> : <LinkField />}
      </div>
      <div className={styles.jobActions}>
        <div className={styles.addCvRow}>
          <Link className={styles.secondary} href={getStartedPath()}>
            <FieldIcon name="paperclip" className={styles.buttonIcon} />
            {text.addCv}
          </Link>
          <span className={styles.rules}>{text.rules}</span>
        </div>
        <Link className={styles.primary} href={getStartedPath()}>
          {text.match}
          <FieldIcon name="arrowRight" className={styles.buttonIcon} />
        </Link>
      </div>
    </DropCard>
  );
}

/** "Paste the job description here" types itself once, and stops when the box is focused. */
function PasteField() {
  const text = getContent("marketing/home").hero.job;
  const { ref, placeholder } = useTypingPlaceholder<HTMLTextAreaElement>(text.pastePlaceholder);
  return (
    <textarea
      ref={ref}
      className={styles.paste}
      aria-label={text.pasteLabel}
      placeholder={placeholder}
      rows={3}
      data-hero-focus
    />
  );
}

/** "Paste the link to the job here" types itself once, with the helper line under the field. */
function LinkField() {
  const text = getContent("marketing/home").hero.job;
  const { ref, placeholder } = useTypingPlaceholder<HTMLInputElement>(text.linkPlaceholder);
  const helperId = useId();
  return (
    <div className={styles.linkBlock}>
      <div className={styles.linkField}>
        <FieldIcon name="link" className={styles.linkIcon} />
        <input
          ref={ref}
          type="url"
          inputMode="url"
          className={styles.linkInput}
          aria-label={text.linkLabel}
          aria-describedby={helperId}
          placeholder={placeholder}
          data-hero-focus
        />
      </div>
      <p id={helperId} className={styles.helper}>
        {text.linkHelper}
      </p>
    </div>
  );
}
