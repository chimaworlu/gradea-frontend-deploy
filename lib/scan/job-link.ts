import { apiRequest, type ApiResult } from "../api/client";
import { JOB_LINK_MAX_LENGTH, JobLinkResponse, type JobLinkRequest } from "../api/shared";
import { errorMessage, getContent } from "../content";

// A1 and B6 "From a link" (Build Plan Phase 3, SRS Section 4). The server reads the job post and
// answers with its text, which goes into the paste box; the scan itself still sends that text,
// never the link. The link and the text live in the page's memory only: never in browser
// storage, the address, a log or an analytics event (PRD FR-54).

/** The two ways to add the job description. */
export type JobWay = "paste" | "link";

/** The four states of the link tab in the design: empty, reading, found and failed. */
export type LinkStatus =
  | { kind: "empty" }
  | { kind: "reading" }
  | { kind: "found"; cut: boolean }
  | { kind: "failed"; message: string; offerPaste: boolean };

export type JobDescriptionState = {
  way: JobWay;
  /** The paste box. A found job post is put here, so Review text shows it. */
  pasteText: string;
  link: string;
  status: LinkStatus;
  /** Raised on every new read or cancel, so a late answer for an old read is dropped. */
  readId: number;
};

export const initialJobDescription: JobDescriptionState = {
  way: "paste",
  pasteText: "",
  link: "",
  status: { kind: "empty" },
  readId: 0,
};

/**
 * What was typed in the link box: nothing, plainly not a link, or the link to send. Only the
 * obvious cases are caught here; the server checks again and its answer wins. A link with no
 * scheme gets https:// in front, as a browser's address bar would.
 */
export function linkToRead(
  input: string,
): { kind: "empty" } | { kind: "invalid" } | { kind: "ok"; link: string } {
  const trimmed = input.trim();
  if (trimmed === "") return { kind: "empty" };
  if (trimmed.length > JOB_LINK_MAX_LENGTH || /\s/.test(trimmed)) return { kind: "invalid" };
  const link = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!URL.canParse(link)) return { kind: "invalid" };
  const parsed = new URL(link);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return { kind: "invalid" };
  if (!parsed.hostname.includes(".")) return { kind: "invalid" };
  return { kind: "ok", link };
}

const invalidLink: LinkStatus = {
  kind: "failed",
  message: errorMessage("job_link_invalid"),
  offerPaste: false,
};

/** A read that took too long counts as failed (A1 dev notes), with the paste box offered. */
export const linkTimedOut: LinkStatus = {
  kind: "failed",
  message: errorMessage("job_link_unreadable"),
  offerPaste: true,
};

/**
 * The answer as the screen shows it. A site Gradea cannot read and a page it could not read show
 * the failed message with "Paste text" (A1 dev notes); not a link, the rate limit and no
 * connection show their own wording, with no button.
 */
export function jobLinkOutcome(
  result: ApiResult<JobLinkResponse>,
): { kind: "found"; text: string; cut: boolean } | Extract<LinkStatus, { kind: "failed" }> {
  if (result.kind === "ok") {
    return { kind: "found", text: result.data.job_description, cut: result.data.cut };
  }
  if (result.kind === "network") {
    return { kind: "failed", message: getContent("shared/errors").network, offerPaste: false };
  }
  const offerPaste =
    result.code === "job_link_not_supported" || result.code === "job_link_unreadable";
  return { kind: "failed", message: errorMessage(result.code), offerPaste };
}

export type JobDescriptionAction =
  | { type: "choose"; way: JobWay }
  | { type: "pasteText"; value: string }
  | { type: "link"; value: string }
  | { type: "read" }
  | { type: "answer"; readId: number; outcome: ReturnType<typeof jobLinkOutcome> }
  | { type: "timeout"; readId: number };

function isCurrentRead(state: JobDescriptionState, readId: number): boolean {
  return state.status.kind === "reading" && state.readId === readId;
}

/** One step of the job description block. Pure, so every state can be tested without a page. */
export function jobDescriptionStep(
  state: JobDescriptionState,
  action: JobDescriptionAction,
): JobDescriptionState {
  switch (action.type) {
    case "choose":
      if (action.way === state.way) return state;
      // Leaving the link tab while it reads cancels the read; everything typed is kept.
      if (state.status.kind === "reading") {
        return { ...state, way: action.way, status: { kind: "empty" }, readId: state.readId + 1 };
      }
      return { ...state, way: action.way };
    case "pasteText":
      return { ...state, pasteText: action.value };
    case "link":
      // A changed link is a new link: any read, result or message for the old one goes.
      if (state.status.kind === "empty") return { ...state, link: action.value };
      return { ...state, link: action.value, status: { kind: "empty" }, readId: state.readId + 1 };
    case "read": {
      const checked = linkToRead(state.link);
      if (checked.kind === "empty") return state;
      const readId = state.readId + 1;
      if (checked.kind === "invalid") return { ...state, status: invalidLink, readId };
      return { ...state, status: { kind: "reading" }, readId };
    }
    case "answer":
      if (!isCurrentRead(state, action.readId)) return state;
      if (action.outcome.kind === "found") {
        return {
          ...state,
          pasteText: action.outcome.text,
          status: { kind: "found", cut: action.outcome.cut },
        };
      }
      return { ...state, status: action.outcome };
    case "timeout":
      if (!isCurrentRead(state, action.readId)) return state;
      return { ...state, status: linkTimedOut, readId: state.readId + 1 };
  }
}

/**
 * The text the scan sends: the paste box on the paste tab; on the link tab, the found job post
 * (in the paste box) and nothing before one is found.
 */
export function jobTextForScan(state: JobDescriptionState): string {
  if (state.way === "paste" || state.status.kind === "found") return state.pasteText;
  return "";
}

/**
 * True when the link tab is reading or failed: its own line says why there is no text yet, so the
 * "Add a job description" note beside the scan button is left out (A1 reading and failed frames).
 */
export function linkLineExplains(state: JobDescriptionState): boolean {
  return (
    state.way === "link" && (state.status.kind === "reading" || state.status.kind === "failed")
  );
}

/**
 * POST /api/job/read-link. A guest sends the bot token, as the scan upload does; a signed-in
 * user sends none (SRS Section 4).
 */
export function readJobLink(
  link: string,
  botToken: string | undefined,
  fetchFn?: typeof fetch,
): Promise<ApiResult<JobLinkResponse>> {
  const body: JobLinkRequest = botToken === undefined ? { link } : { link, bot_token: botToken };
  return apiRequest({
    method: "POST",
    path: "/api/job/read-link",
    body,
    response: JobLinkResponse,
    fetchFn,
  });
}
