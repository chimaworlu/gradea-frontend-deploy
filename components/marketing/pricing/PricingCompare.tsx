"use client";

import { PRICING_ROW_STAGGER_MS, PRO_FAIR_USE } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection, SectionTitle } from "../MarketingShell";
import motion from "../motion.module.css";
import { RevealGroup, RevealItem, revealItemProps } from "../Reveal";
import styles from "./PricingCompare.module.css";

const { compare: text } = getContent("marketing/pricing");
type Value = (typeof text.rows)[number]["free"];

const FOOTNOTE_ID = "fair-use";
const fade = (index: number) =>
  revealItemProps(index, { effect: "fade", staggerMs: PRICING_ROW_STAGGER_MS });

/**
 * G4 Compare Free and PRO: a real table, three columns at every width (G4 notes). "Unlimited" scans
 * carry an asterisk to the fair-use footnote, whose numbers come from config. The title, then the
 * rows top to bottom 0.06s apart, fade in once about half visible; the footnote comes with the
 * last row. If a limit changes, change this and the plan cards together.
 */
export function PricingCompare() {
  const last = text.rows.length + 1;
  return (
    <MarketingSection label={text.title} centred>
      <RevealGroup>
        <RevealItem index={0} effect="fade">
          <SectionTitle title={text.title} line={text.line} />
        </RevealItem>
        <table className={styles.table}>
          <thead>
            <tr {...fade(1)}>
              <th scope="col">
                <span className={motion.visuallyHidden}>{text.feature}</span>
              </th>
              <th scope="col">{text.free}</th>
              <th scope="col">{text.pro}</th>
            </tr>
          </thead>
          <tbody>
            {text.rows.map((row, index) => (
              <tr key={row.feature} {...fade(index + 2)}>
                <th scope="row">{row.feature}</th>
                <Cell value={row.free} />
                <Cell value={row.pro} />
              </tr>
            ))}
          </tbody>
        </table>
        <div {...fade(last)}>
          <p id={FOOTNOTE_ID} className={styles.footnote}>
            {text.footnoteMark} {fillPlaceholders(text.footnote, PRO_FAIR_USE)}
          </p>
        </div>
      </RevealGroup>
    </MarketingSection>
  );
}

function Cell({ value }: { value: Value }) {
  if (value.kind === "check") {
    return (
      <td>
        <FieldIcon name="check" className={styles.check} />
        <span className={motion.visuallyHidden}>{text.included}</span>
      </td>
    );
  }
  const fairUse = value.kind === "fairUse";
  return (
    <td data-kind={value.kind} aria-describedby={fairUse ? FOOTNOTE_ID : undefined}>
      {value.text}
      {fairUse ? text.footnoteMark : null}
    </td>
  );
}
