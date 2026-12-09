import {
  HOME_TRUST_CARD_MS,
  HOME_TRUST_CARD_STAGGER_MS,
  HOME_TRUST_PILL_MS,
  HOME_TRUST_PILL_STAGGER_MS,
  HOME_TRUST_STRIKE_MS,
  HOME_TRUST_STRIKE_PAUSE_MS,
  MARKETING_TYPING_MS_PER_CHARACTER,
} from "../config";
import { getContent } from "../content";

/**
 * The G1 Trust section's animation (G1 notes, "Trust section"), as plain data: what the pills
 * show and the order everything moves in. The component draws the state and GSAP only times the
 * moves, so the order is tested here.
 *
 * Before it plays, and with reduced motion or no JavaScript, the section is finished: struck
 * lines already struck and the rewrite already typed.
 */

const cards = getContent("marketing/home").trust.cards;

export type TrustCard = (typeof cards)[number];
export type TrustPill = TrustCard["pills"][number];

/** The pill whose text types itself (Real fixes: "Ran 6 events for 300 guests"). */
const typedPill = cards.flatMap((card) => card.pills).find((pill) => pill.typed);
const TYPED_TEXT = typedPill?.text ?? "";
/** Characters, not UTF-16 units, so the count matches what types. */
export const TYPED_LENGTH = Array.from(TYPED_TEXT).length;

export type TrustPhase = "waiting" | "playing" | "done";

export interface TrustState {
  phase: TrustPhase;
  /** Keys (`card-pill`) of the struck pills that are struck so far. */
  struck: readonly string[];
  /** How many characters of the typed pill are showing. */
  typed: number;
}

export type TrustAction =
  | { type: "start" }
  | { type: "strike"; pill: string }
  | { type: "type"; characters: number }
  | { type: "finish" };

/** The key a pill goes by in the state, the schedule and the markup. */
export function pillKey(card: string, index: number): string {
  return `${card}-${index}`;
}

const STRUCK_KEYS: readonly string[] = cards.flatMap((card) =>
  card.pills.flatMap((pill, index) => (pill.struck ? [pillKey(card.key, index)] : [])),
);

/** The finished section: every struck line struck, the rewrite typed in full. */
export const TRUST_FINISHED: TrustState = {
  phase: "done",
  struck: STRUCK_KEYS,
  typed: TYPED_LENGTH,
};

/** Waiting to be half visible, drawn finished underneath (the CSS hides it until it plays). */
export const TRUST_WAITING: TrustState = { ...TRUST_FINISHED, phase: "waiting" };

export function trustReducer(state: TrustState, action: TrustAction): TrustState {
  switch (action.type) {
    case "start":
      // Plays once (G1 notes): a second start changes nothing.
      if (state.phase !== "waiting") return state;
      return { phase: "playing", struck: [], typed: 0 };
    case "strike":
      if (state.phase !== "playing" || state.struck.includes(action.pill)) return state;
      return { ...state, struck: [...state.struck, action.pill] };
    case "type":
      if (state.phase !== "playing") return state;
      return { ...state, typed: Math.min(TYPED_LENGTH, Math.max(0, action.characters)) };
    case "finish":
      return TRUST_FINISHED;
  }
}

/** The text of the typed pill showing at this point. */
export function typedPillText(state: TrustState): string {
  return Array.from(TYPED_TEXT).slice(0, state.typed).join("");
}

/** True while the rewrite is typing, for the caret. */
export function isTyping(state: TrustState): boolean {
  return state.phase === "playing" && state.typed < TYPED_LENGTH;
}

/** One timed move: a card or pill fades and slides in, a pill is struck, or a character types. */
export type TrustStep =
  | { at: number; kind: "card"; card: string }
  | { at: number; kind: "pill"; card: string; pill: string }
  | { at: number; kind: "strike"; card: string; pill: string }
  | { at: number; kind: "type"; card: string; pill: string; characters: number }
  | { at: number; kind: "finish" };

/**
 * When everything moves, in ms from the start (G1 notes, "Trust section"): the cards fade and
 * slide up 150 apart; once a card is in, its pills come one after another. A struck pill is
 * struck after a short pause and the pill after it waits for the strike; a typed pill types once
 * it is in. "finish" comes when the last move ends.
 */
export function trustSchedule(): TrustStep[] {
  const steps: TrustStep[] = [];
  let end = 0;

  cards.forEach((card, cardIndex) => {
    const cardAt = cardIndex * HOME_TRUST_CARD_STAGGER_MS;
    steps.push({ at: cardAt, kind: "card", card: card.key });
    let next = cardAt + HOME_TRUST_CARD_MS;
    end = Math.max(end, next);

    card.pills.forEach((pill, index) => {
      const key = pillKey(card.key, index);
      const pillAt = next;
      steps.push({ at: pillAt, kind: "pill", card: card.key, pill: key });
      let pillEnd = pillAt + HOME_TRUST_PILL_MS;
      next = pillAt + HOME_TRUST_PILL_STAGGER_MS;

      if (pill.typed) {
        Array.from(pill.text).forEach((_, character) => {
          steps.push({
            at: pillEnd + (character + 1) * MARKETING_TYPING_MS_PER_CHARACTER,
            kind: "type",
            card: card.key,
            pill: key,
            characters: character + 1,
          });
        });
        pillEnd += Array.from(pill.text).length * MARKETING_TYPING_MS_PER_CHARACTER;
        next = Math.max(next, pillEnd);
      }

      if (pill.struck) {
        const strikeAt = pillEnd + HOME_TRUST_STRIKE_PAUSE_MS;
        steps.push({ at: strikeAt, kind: "strike", card: card.key, pill: key });
        pillEnd = strikeAt + HOME_TRUST_STRIKE_MS;
        // The next pill waits for the strike ("gets struck through, then ... types in").
        next = pillEnd;
      }
      end = Math.max(end, pillEnd);
    });
  });

  steps.sort((first, second) => first.at - second.at);
  steps.push({ at: end, kind: "finish" });
  return steps;
}
