"use client";

import { useEffect, useRef, useState } from "react";
import type { AddToSkillsResponse, FitPlace } from "../../lib/api/shared";
import { fillPlaceholders, getContent, keywordKindLabel } from "../../lib/content";
import { problemText } from "../../lib/scan/autofix";
import {
  mentionText,
  orderedPlaces,
  placeAction,
  requestAddToSkills,
  type MatchedKeywordInfo,
  type MissingKeywordInfo,
} from "../../lib/scan/keywords";
import uploadStyles from "../scan/upload.module.css";
import styles from "./autofix.module.css";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import kpStyles from "./keyword-popups.module.css";
import { ActionError, Popup } from "./MagicWrite";
import mwStyles from "./magic-write.module.css";

// C2 Keyword breakdown (Build Plan Phase 4): the popups a keyword chip opens on the Job-specific
// results page. A line whose data is missing (no quote, no mention) is left out, never shown
// empty. The quotes are the CV's and the job's own words, found by the server in code.

/** A quote box with its label above it; nothing at all when there is no quote. */
function Quote({ label, text }: { label: string; text: string | null | undefined }) {
  if (text === null || text === undefined || text.trim() === "") return null;
  return (
    <>
      <h3 className={kpStyles.label}>{label}</h3>
      <p className={kpStyles.quote}>{text}</p>
    </>
  );
}

function Mentioned({ count }: { count: number }) {
  const text = mentionText(count);
  return text === undefined ? null : <p className={kpStyles.mentioned}>{text}</p>;
}

/** C2 Matched: where the CV shows the keyword and where the job asks for it. Every tier. */
export function MatchedKeywordPopup({
  info,
  onClose,
}: {
  info: MatchedKeywordInfo;
  onClose: () => void;
}) {
  const text = getContent("app/job-results").keywordPopup;
  const detail = info.detail;
  return (
    <Popup labelledBy="keyword-title" onClose={onClose} focusKey="matched">
      <h2 id="keyword-title" className={styles.title}>
        {info.keyword}
      </h2>
      <p className={mwStyles.keywordKind}>
        {fillPlaceholders(info.added === true ? text.kindAdded : text.kindMatched, {
          group: keywordKindLabel(info.group),
        })}
      </p>
      {/* An added word counts toward the score only after a re-score (C2 Added keyword popup). */}
      {info.added === true ? <p className={kpStyles.countedAfter}>{text.countedAfter}</p> : null}
      <Quote label={text.foundOnCv} text={detail?.cv_quote?.text} />
      <Quote
        label={text.inJob}
        text={
          detail?.jd_quote === null || detail?.jd_quote === undefined
            ? null
            : fillPlaceholders(text.jdQuote, { quote: detail.jd_quote })
        }
      />
      <Mentioned count={detail?.mention_count ?? 0} />
      <div className={`${styles.buttons} ${mwStyles.endButtons}`}>
        <button type="button" className={uploadStyles.primary} onClick={onClose} data-autofocus>
          {text.close}
        </button>
      </div>
    </Popup>
  );
}

/**
 * C2 Missing (PRO only: Free is never sent a missing keyword): the job's quote, then where it
 * could fit on the CV. A skills place adds the word itself (Add to Skills, no AI call, never
 * paused); a role or project opens Magic Write, which the fair-use pause turns off (D2).
 */
export function MissingKeywordPopup({
  scanSessionId,
  info,
  paused = false,
  onMagicWrite,
  onAdded,
  onClose,
  fetchFn,
}: {
  scanSessionId: string;
  info: MissingKeywordInfo;
  paused?: boolean;
  /** "Add with Magic Write", with the picked role or project. */
  onMagicWrite: (place: FitPlace) => void;
  /** Add to Skills answered: the page updates the working copy and closes the popup. */
  onAdded: (answer: AddToSkillsResponse) => void;
  onClose: () => void;
  fetchFn?: typeof fetch;
}) {
  const text = getContent("app/job-results").keywordPopup;
  const places = orderedPlaces(info.fit_places);
  const [selectedId, setSelectedId] = useState<string | undefined>(places[0]?.id);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  // A second tap while the first request runs sends nothing.
  const inFlight = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const selected = places.find((place) => place.id === selectedId);
  const action = selected === undefined ? undefined : placeAction(selected);
  const magicOff = action === "magic_write" && paused;

  async function addToSkills(place: FitPlace) {
    if (inFlight.current) return;
    inFlight.current = true;
    setAdding(true);
    setError(undefined);
    const result = await requestAddToSkills(scanSessionId, info.keyword, place.id, fetchFn);
    inFlight.current = false;
    if (!open.current) return;
    setAdding(false);
    if (result.kind === "ok") {
      onAdded(result.data);
      return;
    }
    setError(problemText(result));
  }

  function primary() {
    if (selected === undefined) return;
    if (placeAction(selected) === "skills") {
      void addToSkills(selected);
    } else if (!paused) {
      onMagicWrite(selected);
    }
  }

  return (
    <Popup labelledBy="keyword-title" onClose={onClose} closeDisabled={adding} focusKey="missing">
      <h2 id="keyword-title" className={styles.title}>
        {info.keyword}
      </h2>
      <p className={mwStyles.keywordKind}>
        {fillPlaceholders(text.kind, { group: keywordKindLabel(info.group) })}
      </p>
      <Quote
        label={text.inJob}
        text={
          info.jd_quote === null ? null : fillPlaceholders(text.jdQuote, { quote: info.jd_quote })
        }
      />
      <Mentioned count={info.mention_count} />
      {places.length > 0 ? (
        <fieldset className={kpStyles.places} aria-disabled={adding ? true : undefined}>
          <legend className={kpStyles.label}>{text.whereFits}</legend>
          <p className={kpStyles.hint}>{text.pickWhere}</p>
          <div className={kpStyles.placeList}>
            {places.map((place) => (
              <label
                key={place.id}
                className={`${kpStyles.place} ${place.id === selectedId ? kpStyles.placeSelected : ""}`}
              >
                <input
                  type="radio"
                  name="fit-place"
                  className={kpStyles.radio}
                  value={place.id}
                  checked={place.id === selectedId}
                  onChange={() => {
                    if (adding) return;
                    setSelectedId(place.id);
                    setError(undefined);
                  }}
                  data-autofocus={place.id === selectedId ? true : undefined}
                />
                <span className={kpStyles.placeLabel}>{place.label}</span>
                {place.best_fit ? <span className={kpStyles.bestFit}>{text.bestFit}</span> : null}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <p className={mwStyles.onlyIfTrue}>{text.onlyIfTrue}</p>
      <ActionError message={error} />
      <div className={`${styles.buttons} ${mwStyles.endButtons}`}>
        <button
          type="button"
          className={uploadStyles.textButton}
          onClick={() => {
            if (!adding) onClose();
          }}
          aria-disabled={adding ? true : undefined}
          data-autofocus={places.length === 0 ? true : undefined}
        >
          {text.close}
        </button>
        {action !== undefined ? (
          <button
            type="button"
            className={`${uploadStyles.primary} ${magicOff ? pauseStyles.paused : ""}`}
            onClick={primary}
            aria-busy={adding ? true : undefined}
            // While paused (D2) Magic Write starts nothing; Add to Skills is never paused. While
            // adding, the button stays focusable (a disabled one would drop focus out of the
            // popup) and a second press sends nothing.
            aria-disabled={magicOff || adding ? true : undefined}
            aria-describedby={magicOff ? PAUSE_REASON_ID : undefined}
            data-action={action}
          >
            {action === "skills" ? (adding ? text.adding : text.addToSkills) : text.add}
          </button>
        ) : null}
      </div>
    </Popup>
  );
}
