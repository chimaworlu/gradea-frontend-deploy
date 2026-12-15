import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, createRef, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SavedScanTopBar } from "../components/history/HistoricalReviewScreen";
import {
  DownloadPopup,
  DownloadPopupBody,
  type DownloadStep,
} from "../components/results/Download";
import { MoreMenu } from "../components/results/MoreMenu";
import type { AuthUser } from "../lib/api/shared";
import { errorMessage, getContent } from "../lib/content";
import { downloadCv, failureView, type CvFile } from "../lib/scan/download";

// B8 CV download (Build Plan Phase 8, PRD Section 14, FR-16).

const text = getContent("app/download");
const menu = getContent("app/rescore").topBar.more;
const ROOT = join(__dirname, "..");
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replaceAll("&#x27;", "'");

/** A stand-in fetch that answers once, and remembers what it was asked. */
function answer(status: number, body: BodyInit, headers: Record<string, string>) {
  return vi.fn<typeof fetch>(async () => Promise.resolve(new Response(body, { status, headers })));
}

function fileHeaders(type: string, name: string, extra: Record<string, string> = {}) {
  return {
    "content-type": type,
    "content-disposition": `attachment; filename="${name}"`,
    ...extra,
  };
}

const errorBody = (code: string) => JSON.stringify({ code, message: "x" });

describe("the download request", () => {
  it("both headers: the server's file name, the approved changes and the left-out symbols", async () => {
    const fetchFn = answer(
      200,
      "%PDF",
      fileHeaders(PDF, "gradea-cv-2026-12-08.pdf", {
        "x-approved-changes": "2",
        "x-skipped-symbols": "1",
      }),
    );
    const result = await downloadCv("scan 1", fetchFn);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.file).toMatchObject({
      fileName: "gradea-cv-2026-12-08.pdf",
      format: "pdf",
      approvedChanges: 2,
      skippedSymbols: true,
    });
    expect(await result.file.blob.text()).toBe("%PDF");
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/scan\/scan%201\/download$/);
    expect(init?.credentials).toBe("include");
    expect(init?.method).toBe("GET");
  });

  it("neither header: no approved changes and nothing left out", async () => {
    const result = await downloadCv(
      "s1",
      answer(200, "doc", fileHeaders(DOCX, "gradea-cv-2026-12-08.docx")),
    );
    expect(result.kind === "ok" ? result.file : undefined).toMatchObject({
      format: "docx",
      approvedChanges: 0,
      skippedSymbols: false,
    });
  });

  it("a DOCX never says symbols were left out, and 0 changes is no changes", async () => {
    const result = await downloadCv(
      "s1",
      answer(
        200,
        "doc",
        fileHeaders(DOCX, "gradea-cv-2026-12-08.docx", {
          "x-approved-changes": "0",
          "x-skipped-symbols": "1",
        }),
      ),
    );
    expect(result.kind === "ok" ? result.file : undefined).toMatchObject({
      approvedChanges: 0,
      skippedSymbols: false,
    });
  });

  it("never saves a file that breaks the contract", async () => {
    for (const headers of [
      fileHeaders("text/html", "gradea-cv-2026-12-08.pdf"),
      fileHeaders(PDF, "Ada Example CV.pdf"),
      fileHeaders(PDF, "gradea-cv-2026-12-08.docx"),
      fileHeaders(PDF, "gradea-cv-2026-12-08.pdf", { "x-approved-changes": "two" }),
      { "content-type": PDF },
    ]) {
      expect(await downloadCv("s1", answer(200, "x", headers))).toEqual({
        kind: "error",
        code: "internal_error",
      });
    }
  });

  it("errors come back by their code, and a dropped connection as network", async () => {
    const json = { "content-type": "application/json" };
    for (const [status, code] of [
      [409, "download_not_available"],
      [429, "rate_limited"],
      [401, "not_signed_in"],
      [404, "not_found"],
    ] as const) {
      expect(await downloadCv("s1", answer(status, errorBody(code), json))).toEqual({
        kind: "error",
        code,
      });
    }
    expect(await downloadCv("s1", answer(502, "<html>", {}))).toEqual({
      kind: "error",
      code: "internal_error",
    });
    const offline = vi.fn(async () => Promise.reject(new TypeError("offline")));
    expect(await downloadCv("s1", offline)).toEqual({ kind: "network" });
  });

  it("past Free scans and a lost session say why, with no Try again; the rest can retry", () => {
    expect(failureView({ kind: "error", code: "download_not_available" })).toEqual({
      body: errorMessage("download_not_available"),
      canRetry: false,
    });
    expect(failureView({ kind: "error", code: "not_signed_in" })).toEqual({
      body: errorMessage("not_signed_in"),
      canRetry: false,
    });
    expect(failureView({ kind: "error", code: "rate_limited" })).toEqual({
      body: errorMessage("rate_limited"),
      canRetry: true,
    });
    for (const failure of [
      { kind: "network" as const },
      { kind: "error" as const, code: "internal_error" as const },
    ]) {
      expect(failureView(failure)).toEqual({ body: text.failed.body, canRetry: true });
    }
  });
});

function file(overrides: Partial<CvFile>): CvFile {
  return {
    blob: new Blob(["%PDF"]),
    fileName: "gradea-cv-2026-12-08.pdf",
    format: "pdf",
    approvedChanges: 0,
    skippedSymbols: false,
    ...overrides,
  };
}

const popup = (step: DownloadStep) =>
  html(
    createElement(DownloadPopup, {
      step,
      onAgain: () => undefined,
      onRetry: () => undefined,
      onClose: () => undefined,
    }),
  );

describe("the B8 popups", () => {
  it("Generating: spinner, title and line, with no button and no close", () => {
    const markup = popup({ kind: "generating" });
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-labelledby="download-title"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain(`>${text.generating.title}<`);
    expect(markup).toContain(`>${text.generating.body}<`);
    expect(markup).not.toContain("<button");
  });

  it("Done with both headers: every line, Download again and Close", () => {
    const markup = popup({
      kind: "done",
      file: file({ approvedChanges: 3, skippedSymbols: true }),
      url: "blob:1",
    });
    for (const line of [
      text.done.title,
      text.done.downloading,
      text.done.expectation,
      text.done.approvedChanges,
      text.done.skippedSymbols,
      text.done.downloadAgain,
      text.done.close,
    ]) {
      expect(markup).toContain(`>${line}<`);
    }
  });

  it("Done with neither header: the expectation line only, never the other two", () => {
    const markup = popup({ kind: "done", file: file({}), url: "blob:1" });
    expect(markup).toContain(`>${text.done.downloading}<`);
    expect(markup).toContain(`>${text.done.expectation}<`);
    expect(markup).not.toContain(text.done.approvedChanges);
    expect(markup).not.toContain(text.done.skippedSymbols);
  });

  it("Failed: the reason, with Try again only when trying again can help", () => {
    const retry = popup({ kind: "failed", body: text.failed.body, canRetry: true });
    expect(retry).toContain(`>${text.failed.title}<`);
    expect(retry).toContain(`>${text.failed.body}<`);
    expect(retry).toContain(`>${text.failed.tryAgain}<`);
    const gone = popup({
      kind: "failed",
      body: errorMessage("download_not_available"),
      canRetry: false,
    });
    expect(gone).toContain(errorMessage("download_not_available"));
    expect(gone).not.toContain(text.failed.tryAgain);
    expect(gone).toContain(`>${text.failed.close}<`);
    // Never an error code on screen (B8 dev notes).
    expect(gone).not.toContain("download_not_available");
  });

  it("the buttons do what they say", () => {
    const onAgain = vi.fn();
    const onRetry = vi.fn();
    const onClose = vi.fn();
    const press = (step: DownloadStep, label: string) => {
      const body = DownloadPopupBody({ step, onAgain, onRetry, onClose });
      const found = findButton(body, label);
      found({ currentTarget: {} });
    };
    press({ kind: "done", file: file({}), url: "blob:1" }, text.done.downloadAgain);
    press({ kind: "done", file: file({}), url: "blob:1" }, text.done.close);
    press({ kind: "failed", body: "x", canRetry: true }, text.failed.tryAgain);
    expect(onAgain).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

/** The click handler of the button with this label, looking through children only. */
function findButton(node: unknown, label: string): (event: object) => void {
  const found: unknown[] = [];
  const walk = (item: unknown) => {
    if (Array.isArray(item)) return item.forEach(walk);
    if (!isValidElement<Record<string, unknown>>(item)) return;
    const props = item.props;
    if (props.children === label && typeof props.onClick === "function") found.push(props.onClick);
    walk(props.children);
  };
  walk(node);
  const [onClick] = found;
  if (found.length !== 1 || typeof onClick !== "function") throw new Error(`no ${label}`);
  return (event) => onClick(event);
}

const user = (status: AuthUser["subscription_status"]): AuthUser => ({
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
  subscription_status: status,
  subscription_plan: status === "pro" ? "monthly" : null,
  subscription_expires_at: status === "pro" ? "2026-12-10T10:00:00.000Z" : null,
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
  created_at: "2026-10-01T00:00:00.000Z",
});

/** The Download CV row of a rendered menu: switched on, or off (aria-disabled). */
const downloadRow = (markup: string) =>
  new RegExp(`<button[^>]*role="menuitem"[^>]*>.{0,600}?<span>${menu.download}</span>`).exec(
    markup,
  )?.[0];

describe("where Download CV is on", () => {
  it("on in the More menu once the page gives it a download, off without one", () => {
    const on = html(
      createElement(MoreMenu, {
        onFeedback: () => undefined,
        onDownload: () => undefined,
        button: createRef<HTMLButtonElement>(),
      }),
    );
    expect(downloadRow(on)).not.toContain("aria-disabled");
    const off = html(
      createElement(MoreMenu, {
        onFeedback: () => undefined,
        button: createRef<HTMLButtonElement>(),
      }),
    );
    expect(downloadRow(off)).toContain('aria-disabled="true"');
  });

  it("the live results page: on for the signed-in viewer's own scan", () => {
    const bar = readFileSync(join(ROOT, "components", "results", "ResultsTopBar.tsx"), "utf8");
    expect(bar).toContain("useCvDownload(scanSessionId, moreButton)");
    expect(bar).toContain("onDownload={download.start}");
  });

  it("Historical Review: on for PRO once loaded, with no Dashboard row; off for Free", () => {
    const bar = (status: AuthUser["subscription_status"], loaded: boolean) =>
      html(
        createElement(SavedScanTopBar, {
          viewer: { kind: "signedIn", user: user(status) },
          scanType: "general",
          scanSessionId: "s1",
          loaded,
        }),
      );
    expect(downloadRow(bar("pro", true))).not.toContain("aria-disabled");
    expect(downloadRow(bar("pro", false))).toContain('aria-disabled="true"');
    expect(downloadRow(bar("free", true))).toContain('aria-disabled="true"');
    // The More menu only: the avatar menu keeps its own Dashboard row.
    const more = bar("pro", true).split('id="more-menu"')[1]?.split("</ul>")[0] ?? "";
    expect(more).toContain(`<span>${menu.download}</span>`);
    expect(more).not.toContain(`<span>${menu.dashboard}</span>`);
  });
});
