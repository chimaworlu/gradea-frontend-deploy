"use client";

import { useRef, type CSSProperties } from "react";
import { ABOUT_TEXT_STAGGER_MS } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { CV_LINES, STACK_MS, stackFrame } from "../../../lib/marketing/about";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { why: text } = getContent("marketing/about");

type CardPlace = CSSProperties & Record<"--card", number>;
type LineWidth = CSSProperties & Record<"--line", number>;

function item(index: number, className: string | undefined) {
  const props = revealItemProps(index, { staggerMs: ABOUT_TEXT_STAGGER_MS });
  return { ...props, className: `${props.className} ${className ?? ""}` };
}

/**
 * G8 Why I built it: the founder's story and, beside it, the CV cards (the main animation of the
 * page, G8 notes "cvStack"). The cards land one after another, each over the lower right of the one
 * before, later cards in front; each one's lines fill in as it lands; then the front card's score
 * counts up to 78. They do not move after landing. A picture: hidden from screen readers.
 */
export function AboutWhy() {
  const stack = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(stack, STACK_MS);
  const frame = stackFrame(ms);
  const last = text.cards.length - 1;
  return (
    <MarketingSection label={text.label}>
      <div className={styles.why}>
        <RevealGroup className={styles.story}>
          <p {...item(0, styles.label)}>{text.label}</p>
          <h2 {...item(1, styles.storyTitle)}>{text.title}</h2>
          {text.paragraphs.map((paragraph, index) => (
            <p key={paragraph} {...item(2 + index, styles.paragraph)}>
              {paragraph}
            </p>
          ))}
        </RevealGroup>

        <div ref={stack} className={styles.stackBox} aria-hidden="true">
          <div key={stage} className={styles.stack} data-reveal={waiting ? "waiting" : "shown"}>
            {text.cards.map((name, card) => {
              const shown = frame.cards[card];
              const place: CardPlace = { "--card": card };
              return (
                <div key={name} className={styles.cv} style={place} data-shown={shown?.shown}>
                  <p className={styles.cvName}>{name}</p>
                  <p className={styles.cvCaption}>{text.caption}</p>
                  <div className={styles.cvLines}>
                    {CV_LINES.map((width, line) => {
                      const size: LineWidth = { "--line": width };
                      return (
                        <span
                          key={line}
                          className={styles.cvLine}
                          style={size}
                          data-shown={shown?.lines[line]}
                        />
                      );
                    })}
                  </div>
                  {card === last ? (
                    <p className={styles.cvScore} data-shown={frame.pillShown}>
                      <FieldIcon name="check" className={styles.cvCheck} />
                      {fillPlaceholders(text.score, { score: frame.score })}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}
