"use client";

import Link from "next/link";
import { useId, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { getContent } from "../../lib/content";
import { getStartedPath } from "../../lib/marketing/links";
import { FieldIcon } from "../icons/FieldIcon";
import { DemoPointer } from "./DemoPointer";
import { DropCard } from "./HeroUpload";
import { nextTab } from "./home/hero-tabs";
import { useTypingPlaceholder } from "./Typing";
import styles from "./home/HomeHero.module.css";

const text = getContent("marketing/home").hero.job;

export type JobSource = "paste" | "link";
const JOB_SOURCES: readonly JobSource[] = ["paste", "link"];

/** What a page's own demo shows in the composer while the visitor has not used it (G3 hero). */
export interface ComposerDemo {
  source: JobSource;
  /** Sample text typed so far. It is only a placeholder: the field itself stays empty. */
  typed: string;
  helperShown: boolean;
  pointer: { shown: boolean; pressed: boolean };
}

/**
 * The Job-specific composer, the same on the homepage and Smart Target: Paste text or From a
 * link, then Add your CV and Match my CV. Nothing typed or dropped is read or sent; every way in
 * goes to Contact until the app is linked.
 *
 * On the homepage the placeholders type themselves. A page with its own demo passes `demo` (or
 * null when it is over) and `onUse`, called as soon as the visitor clicks or focuses anything in
 * it; the composer then stays on the tab that was showing.
 */
export function JobComposer({ demo, onUse }: { demo?: ComposerDemo | null; onUse?: () => void }) {
  const [picked, setPicked] = useState<JobSource>("paste");
  const ids = useId();
  const tabId = (value: JobSource) => `${ids}-source-${value}`;
  const panelId = `${ids}-source`;
  const hasDemo = demo !== undefined;
  const source = demo?.source ?? picked;

  function use() {
    if (!demo) return;
    setPicked(demo.source);
    onUse?.();
  }

  function onSourceKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(JOB_SOURCES, source, event.key);
    if (next === undefined) return;
    event.preventDefault();
    setPicked(next);
    document.getElementById(tabId(next))?.focus();
  }

  const composer = (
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
            onClick={() => setPicked(value)}
          >
            {text.tabs[value]}
            {value === "link" && demo ? (
              <span
                className={styles.tabPointer}
                data-shown={demo.pointer.shown}
                data-pressed={demo.pointer.pressed}
              >
                <DemoPointer className={styles.tabPointerIcon ?? ""} />
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(source)}
        className={styles.sourcePanel}
      >
        {hasDemo ? (
          <SteadyFields>
            {source === "paste" ? (
              <PasteBox placeholder={demo?.typed ?? text.pastePlaceholder} />
            ) : (
              <LinkBox
                placeholder={demo?.typed ?? text.linkPlaceholder}
                helperShown={demo?.helperShown ?? true}
              />
            )}
          </SteadyFields>
        ) : source === "paste" ? (
          <TypingPasteBox />
        ) : (
          <TypingLinkBox />
        )}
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

  if (!hasDemo) return composer;
  return (
    <div className={styles.compact} onClickCapture={use} onFocusCapture={use}>
      {composer}
    </div>
  );
}

/** Keeps room for the taller of the two fields, so a tab change by the demo moves nothing. */
function SteadyFields({ children }: { children: ReactNode }) {
  return (
    <div className={styles.steady}>
      <div className={styles.steadyField}>{children}</div>
      <div className={`${styles.linkBlock} ${styles.steadyRoom}`} aria-hidden="true">
        <div className={styles.linkField} />
        <p className={styles.helper}>{text.linkHelper}</p>
      </div>
    </div>
  );
}

function PasteBox({ placeholder, ref }: { placeholder: string; ref?: Ref<HTMLTextAreaElement> }) {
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

/** One field with the helper line under it. */
function LinkBox({
  placeholder,
  helperShown = true,
  ref,
}: {
  placeholder: string;
  helperShown?: boolean;
  ref?: Ref<HTMLInputElement>;
}) {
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
      <p id={helperId} className={styles.helper} data-shown={helperShown}>
        {text.linkHelper}
      </p>
    </div>
  );
}

/** "Paste the job description here" types itself once, and stops when the box is focused. */
function TypingPasteBox() {
  const { ref, placeholder } = useTypingPlaceholder<HTMLTextAreaElement>(text.pastePlaceholder);
  return <PasteBox ref={ref} placeholder={placeholder} />;
}

/** "Paste the link to the job here" types itself once, the same way. */
function TypingLinkBox() {
  const { ref, placeholder } = useTypingPlaceholder<HTMLInputElement>(text.linkPlaceholder);
  return <LinkBox ref={ref} placeholder={placeholder} />;
}
