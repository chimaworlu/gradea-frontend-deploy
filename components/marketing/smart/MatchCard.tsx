import { getContent } from "../../../lib/content";
import type { matchCardFrame } from "../../../lib/marketing/smart-target";
import layout from "../general/GeneralHero.module.css";
import { SampleRing } from "../general/SampleScore";
import { MatchKeywords } from "./MatchKeywords";
import styles from "./SmartHero.module.css";

const { match } = getContent("marketing/smart-target");

/**
 * The navy sample match card (G3 hero, G11 section 05), at one point of its sequence. Its text and
 * headings are always there, so it never looks empty; only the ring and the rows wait.
 */
export function MatchCard({
  frame,
  waiting,
}: {
  frame: ReturnType<typeof matchCardFrame>;
  waiting: boolean;
}) {
  return (
    <div className={layout.card}>
      <div className={layout.cardHead}>
        <p className={layout.cardLabel}>{match.label}</p>
        <p className={layout.cardNote}>{match.note}</p>
      </div>
      <p className={styles.job}>{match.job}</p>
      <div className={layout.cardBody}>
        <div className={layout.grade}>
          {/* Not drawn until it has something to show: no bare 0 and no stray tick. */}
          <div
            className={styles.ring}
            data-reveal={waiting || frame.score === 0 ? "waiting" : "shown"}
          >
            <SampleRing score={frame.score} track={frame.track} final={match.score} />
          </div>
          <div>
            <p className={layout.statusTitle}>{match.status}</p>
            <p className={layout.statusLine}>{match.detail}</p>
          </div>
        </div>
        <MatchKeywords
          found={frame.found}
          missing={frame.missing}
          highlight={frame.highlight}
          headingsStay
          waiting={waiting}
        />
      </div>
    </div>
  );
}
