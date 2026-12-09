"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type DragEvent, type KeyboardEvent } from "react";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS, getStartedPath } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import { useTypingPlaceholder } from "../Typing";
import styles from "./HomeHero.module.css";

/** The hero's two modes (G1 "Hero"). The demo below follows it. */
export type HeroMode = "general" | "jobSpecific";
export type JobSource = "paste" | "link";

export const HERO_MODES: readonly HeroMode[] = ["general", "jobSpecific"];
const JOB_SOURCES: readonly JobSource[] = ["paste", "link"];

/** The control "Try it with your CV" focuses in the hero's composer, whichever mode it is in. */
export const HERO_FOCUS_ATTRIBUTE = "data-hero-focus";

/** Moves focus to the hero's upload box (the first control of the composer showing). */
export function focusHeroUpload(): void {
  document.querySelector<HTMLElement>(`[${HERO_FOCUS_ATTRIBUTE}]`)?.focus();
}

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

/**
 * G1 Hero: the title and line, the General and Job-specific switch, the composer for the mode
 * (it fades in on a switch, with no fade under reduced motion), then the reassurance line and
 * the Privacy link. Until the app is linked every way in (choosing or dropping a file, Add your
 * CV, Match my CV) goes to Contact (Marketing dev notes, "Temporary destinations"); nothing typed
 * or dropped is read or sent.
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
        {text.title}
      </h1>
      <p className={styles.line}>{text.line}</p>

      <div
        className={styles.modes}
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
    </section>
  );
}

/** General: the drop zone. Dragging a file over it highlights it; a drop goes to Contact. */
function GeneralComposer() {
  const text = getContent("marketing/home").hero.general;
  const router = useRouter();
  const [dragging, setDragging] = useState(false);

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(true);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    // The file is never read: until the app is linked, a drop only leads to Contact.
    event.preventDefault();
    setDragging(false);
    router.push(getStartedPath());
  }

  return (
    <div
      className={`${styles.dropZone} ${dragging ? styles.dragging : ""}`}
      role="group"
      aria-label={text.label}
      onDragOver={onDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <FieldIcon name="upload" className={styles.dropIcon} />
      <p className={styles.dropTitle}>{text.drop}</p>
      <Link className={styles.secondary} href={getStartedPath()} data-hero-focus>
        {text.choose}
      </Link>
      <p className={styles.rules}>{text.rules}</p>
    </div>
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
    <div className={styles.jobCard}>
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
    </div>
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
      rows={4}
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
