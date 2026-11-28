import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { JobDescriptionField } from "../components/scan/JobDescriptionField";
import { ScanAction } from "../components/scan/ScanAction";
import { errorMessage, getContent } from "../lib/content";
import {
  initialJobDescription,
  jobDescriptionStep,
  jobLinkOutcome,
  jobTextForScan,
  linkLineExplains,
  linkToRead,
  readJobLink,
  type JobDescriptionAction,
  type JobDescriptionState,
} from "../lib/scan/job-link";
import { checkJobDescription } from "../lib/scan/upload";
import { jobField } from "./job-field";

const text = getContent("app/upload").jobDescription;
const errors = getContent("shared/errors");
const ROOT = join(__dirname, "..");
const LINK = "https://boards.greenhouse.io/example/jobs/1234567";
const POST = `Product designer. ${"We design clear tools for job seekers. ".repeat(4)}`;

function run(...actions: JobDescriptionAction[]): JobDescriptionState {
  return actions.reduce(jobDescriptionStep, initialJobDescription);
}

const toLink: JobDescriptionAction = { type: "choose", way: "link" };
const typeLink: JobDescriptionAction = { type: "link", value: LINK };
const found = (readId: number, cut = false): JobDescriptionAction => ({
  type: "answer",
  readId,
  outcome: { kind: "found", text: POST, cut },
});

function render(state: Partial<JobDescriptionState>) {
  return renderToStaticMarkup(
    createElement(JobDescriptionField, { job: jobField(state, undefined) }),
  );
}

describe("linkToRead", () => {
  it("does not start on empty or plainly invalid input", () => {
    expect(linkToRead("   ")).toEqual({ kind: "empty" });
    expect(linkToRead("product designer")).toEqual({ kind: "invalid" });
    expect(linkToRead("localhost")).toEqual({ kind: "invalid" });
    expect(linkToRead("ftp://example.com/job")).toEqual({ kind: "invalid" });
    expect(linkToRead(LINK)).toEqual({ kind: "ok", link: LINK });
    expect(linkToRead(" jobs.lever.co/acme/1 ")).toEqual({
      kind: "ok",
      link: "https://jobs.lever.co/acme/1",
    });
  });
});

describe("the four link states (A1 Job-specific link frames)", () => {
  it("Empty: the link box, its placeholder and the sites line; the scan has no text", () => {
    const state = run(toLink);
    expect(jobTextForScan(state)).toBe("");
    const html = render(state);
    expect(html).toContain(`placeholder="${text.link.placeholder}"`);
    expect(html).toContain(text.link.helper);
    expect(html).toMatch(/aria-pressed="true"><span>From a link/);
    expect(html).not.toContain("<textarea");
    // Not kept by the browser's form restore or sent to an online spell checker (PRD FR-54).
    expect(html).toMatch(/<input[^>]*autoComplete="off"[^>]*spellcheck="false"/i);
  });

  it("an invalid link shows the not-a-link wording and never reads", () => {
    const state = run(toLink, { type: "link", value: "not a link" }, { type: "read" });
    expect(state.status).toEqual({
      kind: "failed",
      message: errorMessage("job_link_invalid"),
      offerPaste: false,
    });
    expect(run(toLink, { type: "read" })).toEqual(run(toLink));
  });

  it("Reading: the status with the box and tabs still there; Paste text cancels it", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    expect(reading.status.kind).toBe("reading");
    const html = render(reading);
    expect(html).toContain(text.link.reading);
    expect(html).toContain(`value="${LINK}"`);
    expect(html).toContain(">Paste text<");
    expect(html).not.toContain(text.link.helper);

    const cancelled = jobDescriptionStep(reading, { type: "choose", way: "paste" });
    expect(cancelled.status.kind).toBe("empty");
    // The answer for the cancelled read is dropped.
    expect(jobDescriptionStep(cancelled, found(reading.readId))).toBe(cancelled);
    expect(cancelled.link).toBe(LINK);
  });

  it("Found: the line and Review text; the text goes in the paste box for the scan", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    const done = jobDescriptionStep(reading, found(reading.readId));
    expect(done.status).toEqual({ kind: "found", cut: false });
    expect(jobTextForScan(done)).toBe(POST);
    // The same 100 to 15,000 character checks as pasted text.
    expect(checkJobDescription(jobTextForScan(done)).kind).toBe("ok");
    const html = render(done);
    expect(html).toContain(text.link.found);
    expect(html).toContain(`>${text.link.reviewText}<`);
    expect(html).not.toContain(text.link.cut);
    expect(render({ ...done, status: { kind: "found", cut: true } })).toContain(text.link.cut);
  });

  it("Review text: the paste tab, with the found text filled in to check or edit", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    const review = jobDescriptionStep(jobDescriptionStep(reading, found(reading.readId)), {
      type: "choose",
      way: "paste",
    });
    expect(review.way).toBe("paste");
    const html = render(review);
    expect(html).toMatch(/<textarea[^>]*>Product designer\./);
    const edited = jobDescriptionStep(review, { type: "pasteText", value: `${POST} Remote.` });
    expect(jobTextForScan(edited)).toBe(`${POST} Remote.`);
  });

  it("Failed: the failed message and Paste text for an unsupported or unreadable link", () => {
    for (const code of ["job_link_not_supported", "job_link_unreadable"] as const) {
      const outcome = jobLinkOutcome({ kind: "error", code });
      expect(outcome).toEqual({
        kind: "failed",
        message: "We couldn't read that link. Paste the job description text instead.",
        offerPaste: true,
      });
      const reading = run(toLink, typeLink, { type: "read" });
      const failed = jobDescriptionStep(reading, {
        type: "answer",
        readId: reading.readId,
        outcome,
      });
      expect(jobTextForScan(failed)).toBe("");
      const html = render(failed);
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('role="alert"');
      expect(html).toContain(`>${text.link.pasteText}<`);
    }
  });

  it("not a link, the rate limit and no connection use the shared wording, no button", () => {
    expect(jobLinkOutcome({ kind: "error", code: "job_link_invalid" })).toEqual({
      kind: "failed",
      message: errorMessage("job_link_invalid"),
      offerPaste: false,
    });
    expect(jobLinkOutcome({ kind: "error", code: "rate_limited" })).toEqual({
      kind: "failed",
      message: errorMessage("rate_limited"),
      offerPaste: false,
    });
    expect(jobLinkOutcome({ kind: "network" })).toEqual({
      kind: "failed",
      message: errors.network,
      offerPaste: false,
    });
  });

  it("a read that takes too long fails, and its late answer is dropped", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    const late = jobDescriptionStep(reading, { type: "timeout", readId: reading.readId });
    expect(late.status).toMatchObject({ kind: "failed", offerPaste: true });
    expect(jobDescriptionStep(late, found(reading.readId))).toBe(late);
  });

  it("a changed link drops the old result", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    const done = jobDescriptionStep(reading, found(reading.readId));
    const changed = jobDescriptionStep(done, { type: "link", value: `${LINK}8` });
    expect(changed.status.kind).toBe("empty");
    expect(jobTextForScan(changed)).toBe("");
  });
});

describe("POST /api/job/read-link", () => {
  const ok = () =>
    vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ job_description: POST, cut: false }), { status: 200 }),
    );

  it("a guest sends the bot token, a signed-in user none", async () => {
    const guest = ok();
    await readJobLink(LINK, "token-1", guest);
    const [url, init] = guest.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/job\/read-link$/);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ link: LINK, bot_token: "token-1" });

    const signedIn = ok();
    await readJobLink(LINK, undefined, signedIn);
    expect(JSON.parse(String(signedIn.mock.calls[0]?.[1]?.body))).toEqual({ link: LINK });
  });

  it("the upload page passes the scan's bot token to guests only and refreshes it after", () => {
    const source = readFileSync(join(ROOT, "components", "scan", "UploadFlow.tsx"), "utf8");
    expect(source).toMatch(/botToken: viewer\?\.kind === "guest" \? botToken : undefined/);
    expect(source).toMatch(/onBotTokenUsed: \(\) => setBotResetKey/);
    const popup = readFileSync(join(ROOT, "components", "results", "RescorePopup.tsx"), "utf8");
    expect(popup).toMatch(/useJobDescription\(\)/);
  });
});

describe("privacy (PRD FR-54)", () => {
  it("the link and the job text are never stored, logged, put in the address or sent to analytics", () => {
    for (const file of [
      join("components", "scan", "JobDescriptionField.tsx"),
      join("lib", "scan", "job-link.ts"),
    ]) {
      const source = readFileSync(join(ROOT, file), "utf8");
      expect(source).not.toMatch(
        /localStorage|sessionStorage|indexedDB|document\.cookie|console\.|lib\/analytics|track\(|router\.|location\.|history\.|searchParams/,
      );
    }
  });
});

describe("the note beside the scan button", () => {
  it("is left out while the link line explains (reading or failed), kept when empty", () => {
    const reading = run(toLink, typeLink, { type: "read" });
    const failed = jobDescriptionStep(reading, {
      type: "answer",
      readId: reading.readId,
      outcome: jobLinkOutcome({ kind: "error", code: "job_link_unreadable" }),
    });
    expect(linkLineExplains(run(toLink))).toBe(false);
    expect(linkLineExplains(reading)).toBe(true);
    expect(linkLineExplains(failed)).toBe(true);
    expect(linkLineExplains(jobDescriptionStep(failed, { type: "choose", way: "paste" }))).toBe(
      false,
    );
    const viewer = { kind: "guest" } as const;
    const button = (hideMissingNote: boolean) =>
      renderToStaticMarkup(
        createElement(ScanAction, {
          viewer,
          scanType: "smart_target",
          hasFile: true,
          status: "idle",
          jobDescriptionMissing: true,
          hideMissingNote,
          onScan: () => undefined,
        }),
      );
    expect(button(true)).toMatch(/disabled=""/);
    expect(button(true)).not.toContain(text.missing);
    expect(button(false)).toContain(text.missing);
  });
});
