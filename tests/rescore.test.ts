import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { RescorePopup, type RescorePopupProps } from "../components/results/RescorePopup";
import { GUEST_TOKEN_HEADER, type UsageResponse } from "../lib/api/shared";
import { errorMessage, getContent } from "../lib/content";
import { workingCopyOffered } from "../components/results/ResultsScreen";
import {
  currentScoreLabel,
  rescoreCheck,
  rescoreWorkingCopy,
  sendRescore,
  switchAction,
} from "../lib/scan/rescore";
import { rescanCv, uploadOutcome } from "../lib/scan/upload";

const text = getContent("app/rescore");
const upload = getContent("app/upload");
const ROOT = join(__dirname, "..");
const JOB = "Product Designer on a payments team. ".repeat(5);

function answer(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

/** The path, form and headers of the one request sent. */
function sent(fetchFn: ReturnType<typeof answer>) {
  const [url, init] = fetchFn.mock.calls[0] ?? [];
  const body = init?.body;
  if (!(body instanceof FormData)) throw new Error("not a form");
  return { path: new URL(String(url)).pathname, form: body, headers: new Headers(init?.headers) };
}

describe("the top bar switch opens the popup and never scans by itself", () => {
  it("Job-specific to General: the popup on General, and no request until Scan my CV", () => {
    expect(
      switchAction({ option: "general", pageType: "smart_target", popupMode: undefined }),
    ).toEqual({ kind: "open", mode: "general" });
    // General to Job-specific is unchanged: the popup on Job-specific.
    expect(
      switchAction({ option: "smart_target", pageType: "general", popupMode: undefined }),
    ).toEqual({ kind: "open", mode: "smart_target" });
    // The page's own mode, or the popup's mode while it is open: nothing.
    expect(
      switchAction({ option: "smart_target", pageType: "smart_target", popupMode: undefined }),
    ).toEqual({ kind: "none" });
    expect(
      switchAction({ option: "general", pageType: "smart_target", popupMode: "general" }),
    ).toEqual({ kind: "none" });
    // The top bar has no way to send a scan: only the popup's Scan my CV does.
    const topBar = readFileSync(join(ROOT, "components", "results", "ResultsTopBar.tsx"), "utf8");
    expect(topBar).not.toMatch(/rescanCv|uploadCv|sendRescore|apiRequest|fetch\(/);
  });

  it("Scan my CV with no file: one request, the scan id alone, to /api/scan/general", async () => {
    const fetchFn = answer(201, { scan_session_id: "scan2", guest: null });
    const result = await sendRescore("scan1", undefined, { careerLevel: "mid" }, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const { path, form, headers } = sent(fetchFn);
    expect(path).toBe("/api/scan/general");
    expect(form.get("scan_session_id")).toBe("scan1");
    expect(form.has("file")).toBe(false);
    expect(form.has("job_description")).toBe(false);
    expect(headers.has(GUEST_TOKEN_HEADER)).toBe(false);
    expect(uploadOutcome(result)).toEqual({
      kind: "processing",
      path: "/scan/scan2",
      scanSessionId: "scan2",
    });
  });

  it("Scan my CV with a new file: one request with the file and no scan id", async () => {
    const fetchFn = answer(201, { scan_session_id: "scan4", guest: null });
    await sendRescore("scan1", new File(["x"], "new-cv.pdf"), { careerLevel: "mid" }, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const { path, form } = sent(fetchFn);
    expect(path).toBe("/api/scan/general");
    expect(form.has("file")).toBe(true);
    expect(form.has("scan_session_id")).toBe(false);
  });

  it("no scans left: the limit answer, for the limit popup", async () => {
    const result = await sendRescore(
      "scan1",
      undefined,
      {},
      answer(403, {
        code: "scan_limit_reached",
        message: "x",
        reset_at: "2026-11-30T23:00:00.000Z",
      }),
    );
    expect(uploadOutcome(result)).toEqual({ kind: "limit", resetAt: "2026-11-30T23:00:00.000Z" });
  });

  it("to Job-specific: the scan id and the job description, to /api/scan/smart-target", async () => {
    const fetchFn = answer(201, { scan_session_id: "scan3", guest: null });
    await rescanCv("scan1", { jobDescription: JOB, careerLevel: "mid" }, fetchFn);
    const { path, form } = sent(fetchFn);
    expect(path).toBe("/api/scan/smart-target");
    expect(form.get("scan_session_id")).toBe("scan1");
    expect(form.get("job_description")).toBe(JOB);
    expect(form.get("career_level")).toBe("mid");
    expect(form.has("file")).toBe(false);
  });

  it("a guest sends the scan's token in its header, never in the address or the form", async () => {
    const fetchFn = answer(201, { scan_session_id: "scan2", guest: null });
    await rescanCv("scan1", { guestToken: "guest-token" }, fetchFn);
    const { form, headers } = sent(fetchFn);
    const [url] = fetchFn.mock.calls[0] ?? [];
    expect(headers.get(GUEST_TOKEN_HEADER)).toBe("guest-token");
    expect(String(url)).not.toContain("guest-token");
    expect([...form.values()]).not.toContain("guest-token");
  });

  it("a scan that is gone is not found, with the error wording and the upload page offered", async () => {
    const result = await rescanCv("gone", {}, answer(404, { code: "not_found", message: "x" }));
    expect(uploadOutcome(result)).toEqual({
      kind: "scanNotFound",
      message: errorMessage("not_found"),
    });
  });
});

describe("B6 Re-score popup: when Scan my CV is on", () => {
  it("re-scoring the page's own mode needs a new CV", () => {
    const base = { pageType: "general", mode: "general", jobText: "" } as const;
    expect(rescoreCheck({ ...base, hasFile: false })).toEqual({ kind: "blocked", reason: "file" });
    expect(rescoreCheck({ ...base, hasFile: true })).toEqual({ kind: "ready" });
  });

  it("the other mode can use the CV from these results; Job-specific needs the job description", () => {
    const toJob = { pageType: "general", mode: "smart_target", hasFile: false } as const;
    expect(rescoreCheck({ ...toJob, jobText: "  " })).toEqual({
      kind: "blocked",
      reason: "jobDescription",
    });
    expect(rescoreCheck({ ...toJob, jobText: JOB })).toEqual({ kind: "ready" });
    // Too short is said when the button is pressed, as on A1, so the button stays on.
    expect(rescoreCheck({ ...toJob, jobText: "Too short." })).toEqual({ kind: "ready" });
    const toGeneral = { pageType: "smart_target", mode: "general", hasFile: false } as const;
    expect(rescoreCheck({ ...toGeneral, jobText: "" })).toEqual({ kind: "ready" });
  });

  it("the chip names the score's mode once the popup is on the other one", () => {
    expect(currentScoreLabel("74", "general", "general")).toBe("Current score: 74");
    expect(currentScoreLabel("74", "general", "smart_target")).toBe("Current score: 74 (General)");
    expect(currentScoreLabel("72%", "smart_target", "general")).toBe(
      "Current score: 72% (Job-specific)",
    );
  });
});

describe("B6 Re-score popup: what it shows", () => {
  const usage: UsageResponse = {
    general: { used: 1, limit: 5, remaining: 4 },
    job_specific: { used: 0, limit: 1, remaining: 1 },
    reset_at: "2026-11-30T23:00:00.000Z",
    pause_until: null,
  };
  const render = (changes: Partial<RescorePopupProps>) =>
    renderToStaticMarkup(
      createElement(RescorePopup, {
        pageType: "general",
        scanSessionId: "scan1",
        score: "74",
        mode: "general",
        onModeChange: () => undefined,
        careerLevel: "entry",
        usage,
        onClose: () => undefined,
        onStarted: () => undefined,
        onLimit: () => undefined,
        ...changes,
      }),
    );

  it("General: the A1 box and the scans line, and the button off until a CV is chosen", () => {
    const html = render({});
    expect(html).toContain(text.popup.title);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain(upload.modeSwitch.generalHelper);
    expect(html).toContain("Current score: 74<");
    expect(html).toContain(upload.uploadBox.title);
    expect(html).toContain("Career level: <span");
    expect(html).toContain("Entry level");
    expect(html).toContain("4 of 5 General scans left this month.");
    expect(html).toContain(text.popup.fileMissing);
    expect(html).toMatch(/disabled=""[^>]*aria-describedby="rescore-note"/);
    expect(html).not.toContain(upload.jobDescription.label);
    expect(html).not.toContain(text.popup.sameCv);
  });

  it("Job-specific from General: the job description box, From a link on, and no file needed", () => {
    const html = render({ mode: "smart_target" });
    expect(html).toContain(upload.jobDescription.label);
    expect(html).toContain(upload.modeSwitch.jobSpecificHelper);
    // The link tab is live, as on A1 (same component).
    expect(html).toMatch(/aria-pressed="false"><span>From a link/);
    expect(html).toContain("Current score: 74 (General)");
    expect(html).toContain(text.popup.sameCv);
    expect(html).toContain("1 of 1 Job-specific scan left this month.");
    expect(html).toContain(upload.jobDescription.missing);
    expect(html).not.toContain(text.popup.fileMissing);
    // The text area never offers to keep the text (PRD FR-54).
    expect(html).toMatch(/<textarea[^>]*autoComplete="off"[^>]*spellcheck="false"/i);
  });

  it("General from Job-specific shows the empty box with the same-CV line, button on", () => {
    const html = render({ pageType: "smart_target", mode: "general", score: "72%" });
    expect(html).toContain(upload.uploadBox.title);
    expect(html).toContain(text.popup.sameCv);
    expect(html).not.toContain(text.popup.fileMissing);
    expect(html).not.toMatch(/disabled=""[^>]*aria-describedby="rescore-note"/);
  });

  it("PRO: no scans line", () => {
    const pro: UsageResponse = {
      general: { used: 9, limit: null, remaining: null },
      job_specific: { used: 2, limit: null, remaining: null },
      reset_at: usage.reset_at,
      pause_until: null,
    };
    expect(render({ usage: pro })).not.toContain("left this month");
  });
});

const baseContext: AutoFixContext = {
  plan: "pro",
  trial: "available",
  changed: new Map(),
  dontKnow: false,
  dontKnowMagicWrite: false,
  changesOpen: false,
  workingCopyCount: 0,
  fixed: new Map(),
  paused: false,
  added: new Map(),
  magicWriteOpen: false,
  start: () => undefined,
  dismissDontKnow: () => undefined,
  openChanges: () => undefined,
  openMagicWrite: () => undefined,
  magicWriteFromDontKnow: () => undefined,
  openKeyword: () => undefined,
  openGetPro: () => undefined,
};

describe("Re-score my working copy (PRO, PRD FR-39)", () => {
  const usage: UsageResponse = {
    general: { used: 1, limit: null, remaining: null },
    job_specific: { used: 0, limit: null, remaining: null },
    reset_at: "2026-12-31T23:00:00.000Z",
    pause_until: null,
  };
  const render = (changes: Partial<RescorePopupProps>) =>
    renderToStaticMarkup(
      createElement(RescorePopup, {
        pageType: "general",
        scanSessionId: "scan1",
        score: "74",
        mode: "general",
        onModeChange: () => undefined,
        careerLevel: "entry",
        usage,
        onClose: () => undefined,
        onStarted: () => undefined,
        onLimit: () => undefined,
        ...changes,
      }),
    );

  it("offers the link only on PRO with at least one approved change; never on Free", () => {
    const context = (plan: "pro" | "free" | "none", workingCopyCount: number) => ({
      plan,
      workingCopyCount,
    });
    // Only these two fields decide it.
    const offered = (plan: "pro" | "free" | "none", count: number) =>
      workingCopyOffered({ ...baseContext, ...context(plan, count) });
    expect(offered("pro", 1)).toBe(true);
    expect(offered("pro", 0)).toBe(false);
    expect(offered("free", 3)).toBe(false);
    expect(offered("none", 3)).toBe(false);
    expect(render({ workingCopyAvailable: true })).toContain(text.popup.workingCopy.link);
    // Free (and PRO with no change) keep the popup as it was: no link.
    const free = render({ workingCopyAvailable: false });
    expect(free).not.toContain(text.popup.workingCopy.link);
    expect(free).not.toContain(text.popup.workingCopy.title);
    expect(render({})).not.toContain(text.popup.workingCopy.link);
  });

  it("sends use_working_copy with the scan id and no file, to the mode's own endpoint", async () => {
    const fetchFn = answer(201, { scan_session_id: "scan9", guest: null });
    const result = await rescoreWorkingCopy("scan1", "general", { careerLevel: "mid" }, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const { path, form } = sent(fetchFn);
    expect(path).toBe("/api/scan/general");
    expect(form.get("use_working_copy")).toBe("true");
    expect(form.get("scan_session_id")).toBe("scan1");
    expect(form.get("career_level")).toBe("mid");
    expect(form.has("file")).toBe(false);
    expect(form.has("job_description")).toBe(false);
    // The same scan flow after that: the processing screen of the new scan.
    expect(uploadOutcome(result)).toMatchObject({ kind: "processing", scanSessionId: "scan9" });
  });

  it("Job-specific sends the job description typed, and none to use the kept one", async () => {
    const typed = answer(201, { scan_session_id: "scan9", guest: null });
    await rescoreWorkingCopy("scan1", "smart_target", { jobDescription: JOB }, typed);
    expect(sent(typed).path).toBe("/api/scan/smart-target");
    expect(sent(typed).form.get("job_description")).toBe(JOB);
    expect(sent(typed).form.get("use_working_copy")).toBe("true");
    expect(sent(typed).form.has("file")).toBe(false);
    const kept = answer(201, { scan_session_id: "scan9", guest: null });
    await rescoreWorkingCopy("scan1", "smart_target", {}, kept);
    expect(sent(kept).path).toBe("/api/scan/smart-target");
    expect(sent(kept).form.has("job_description")).toBe(false);
  });

  it("needs no file; on Job-specific the box may be empty only for a Job-specific scan", () => {
    const check = (
      pageType: "general" | "smart_target",
      mode: "general" | "smart_target",
      jobText: string,
    ) => rescoreCheck({ pageType, mode, hasFile: false, jobText, workingCopy: true });
    expect(check("general", "general", "")).toEqual({ kind: "ready" });
    expect(check("smart_target", "smart_target", "")).toEqual({ kind: "ready" });
    // A General scan keeps no job description, so one must be typed (the B6 frame).
    expect(check("general", "smart_target", "")).toEqual({
      kind: "blocked",
      reason: "jobDescription",
    });
    expect(check("general", "smart_target", JOB)).toEqual({ kind: "ready" });
    // Without the working copy a re-score of the same mode still needs a file.
    expect(
      rescoreCheck({ pageType: "general", mode: "general", hasFile: false, jobText: "" }),
    ).toEqual({
      kind: "blocked",
      reason: "file",
    });
  });
});
