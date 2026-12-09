import { getContent } from "../../../lib/content";
import { MarketingSection } from "../MarketingShell";
import { Reveal } from "../Reveal";
import styles from "./HomeHowItWorks.module.css";

const text = getContent("marketing/home").howItWorks;

/**
 * G1 How it works: a centred title and line, then four steps, each a numbered outlined circle,
 * a title and one short line, with a thin connector line behind the circles (G1 notes, "How it
 * works"). The steps fade and slide in once, in order, when about half visible (the How it works
 * reveal, design-system-rules section 7). Four in a row from tablet width; on phones they stack
 * and the connector runs down.
 */
export function HomeHowItWorks() {
  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <ol className={styles.steps}>
        {text.steps.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <Reveal index={index} className={styles.inner}>
              {/* The line from this circle to the next; the circles sit over it. */}
              {index < text.steps.length - 1 ? (
                <span className={styles.connector} aria-hidden="true" />
              ) : null}
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
              <div className={styles.text}>
                <h3 className={styles.title}>{step.title}</h3>
                <p className={styles.line}>{step.line}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </MarketingSection>
  );
}
