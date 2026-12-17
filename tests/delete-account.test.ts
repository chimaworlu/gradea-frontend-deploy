import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeleteAccountPopup } from "../components/profile/DeleteAccountPopup";
import { DeleteAccount } from "../components/profile/ProfileScreen";
import {
  DELETE_WORD,
  canDelete,
  confirmMatches,
  deleteAccount,
  deleteBody,
  deleteOutcome,
  finishDeletion,
  googleReturn,
  googleStateFor,
  showsPlanLine,
  withoutGoogleReturn,
} from "../lib/account-delete";
import type { AuthUser } from "../lib/api/shared";
import { getContent } from "../lib/content";

// F8 Delete account (PRD FR-47, Build Plan Phase 5).

const text = getContent("app/delete-account");
const errors = getContent("shared/errors");
const ROOT = join(__dirname, "..");

const emailUser: AuthUser = {
  id: "u1",
  email: "someone@example.test",
  career_level: "mid",
  subscription_status: "free",
  subscription_plan: null,
  subscription_expires_at: null,
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
  created_at: "2026-11-01T00:00:00.000Z",
};
const googleUser: AuthUser = { ...emailUser, sign_in_method: "google" };
const proUser: AuthUser = {
  ...emailUser,
  subscription_status: "pro",
  subscription_plan: "monthly",
  subscription_expires_at: "2026-12-31T00:00:00.000Z",
};

const popup = (user: AuthUser, google?: { confirmed: boolean; message?: string }) =>
  renderToStaticMarkup(
    createElement(DeleteAccountPopup, { user, onClose: () => undefined, google }),
  );

describe("typing DELETE", () => {
  it("matches only DELETE exactly: capitals, nothing around it", () => {
    expect(DELETE_WORD).toBe("DELETE");
    expect(confirmMatches("DELETE")).toBe(true);
    for (const typed of ["delete", "Delete", " DELETE", "DELETE ", "DELETED", ""])
      expect(confirmMatches(typed)).toBe(false);
  });

  it("the button works only with DELETE and the re-confirmation, never while deleting", () => {
    const base = { typed: "DELETE", password: "secret", googleConfirmed: false, busy: false };
    expect(canDelete({ ...base, method: "email" })).toBe(true);
    expect(canDelete({ ...base, method: "email", password: "" })).toBe(false);
    expect(canDelete({ ...base, method: "email", typed: "delete" })).toBe(false);
    expect(canDelete({ ...base, method: "email", busy: true })).toBe(false);
    expect(canDelete({ ...base, method: "google" })).toBe(false);
    expect(canDelete({ ...base, method: "google", googleConfirmed: true })).toBe(true);
    expect(canDelete({ ...base, method: "google", googleConfirmed: true, typed: "DELET" })).toBe(
      false,
    );
  });

  it("starts with the red button faded and switched off", () => {
    expect(popup(emailUser)).toMatch(
      new RegExp(`<button type="submit"[^>]*disabled=""[^>]*>${text.delete.default}</button>`),
    );
  });
});

describe("the popup", () => {
  it("lists what is erased and says it cannot be undone", () => {
    const page = popup(emailUser);
    expect(page).toContain('role="dialog" aria-modal="true"');
    expect(page).toContain(`>${text.heading}</h2>`);
    for (const item of Object.values(text.items)) expect(page).toContain(`<li>${item}</li>`);
    expect(page).toContain(`>${text.cannotUndo}</p>`);
  });

  it("the plan line is for PRO only", () => {
    expect(showsPlanLine(proUser)).toBe(true);
    expect(showsPlanLine(emailUser)).toBe(false);
    expect(popup(proUser)).toContain(`>${text.pro}</p>`);
    expect(popup(emailUser)).not.toContain(text.pro);
  });

  it("email sign-in: a password field, no Google button", () => {
    const page = popup(emailUser);
    expect(page).toContain(`>${text.password.label}</label>`);
    expect(page).toContain('type="password"');
    expect(page).not.toContain(text.google.confirm);
  });

  it("Google only: Confirm with Google instead of a password, then the confirmed line", () => {
    const page = popup(googleUser);
    expect(page).not.toContain('type="password"');
    expect(page).toContain(`>${text.google.confirm}</button>`);
    const confirmed = popup(googleUser, { confirmed: true });
    expect(confirmed).not.toContain(`>${text.google.confirm}</button>`);
    expect(confirmed).toContain(`<span>${text.google.confirmed}</span>`);
  });

  it("red only on the delete button", () => {
    const css = readFileSync(
      join(ROOT, "components", "profile", "delete-account.module.css"),
      "utf8",
    );
    const reds = css.match(/background: var\(--color-error\)/g) ?? [];
    expect(reds).toHaveLength(1);
    expect(css).toMatch(/\.destructive \{[^}]*background: var\(--color-error\);/);
  });
});

describe("the request", () => {
  it("sends DELETE and the password for email sign-in, DELETE alone for Google", async () => {
    expect(deleteBody("email", "my password 1")).toEqual({
      confirm: "DELETE",
      password: "my password 1",
    });
    expect(deleteBody("google", "ignored")).toEqual({ confirm: "DELETE" });
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const result = await deleteAccount(deleteBody("email", "my password 1"), fetchFn);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/account$/);
    expect(init?.method).toBe("DELETE");
    expect(init?.credentials).toBe("include");
    expect(init?.body).toBe(JSON.stringify({ confirm: "DELETE", password: "my password 1" }));
    expect(deleteOutcome(result)).toEqual({ kind: "deleted" });
  });

  it("a wrong password goes under the password field, in the shared wording", () => {
    expect(deleteOutcome({ kind: "error", code: "password_wrong" })).toEqual({
      kind: "passwordWrong",
      message: errors.byCode.password_wrong,
    });
    const page = popup(emailUser);
    expect(page).toContain('id="delete-password-error"');
  });

  it("an expired Google confirmation asks to confirm again", () => {
    expect(deleteOutcome({ kind: "error", code: "google_reauth_required" })).toEqual({
      kind: "googleExpired",
      message: errors.byCode.google_reauth_required,
    });
  });

  it("network and server errors keep the popup open with the shared wording", () => {
    expect(deleteOutcome({ kind: "network" })).toEqual({ kind: "failed", message: errors.network });
    expect(deleteOutcome({ kind: "error", code: "rate_limited" })).toEqual({
      kind: "failed",
      message: errors.byCode.rate_limited,
    });
    expect(deleteOutcome({ kind: "error", code: "not_signed_in" })).toEqual({ kind: "signedOut" });
  });

  it("says the account was not deleted when the renewal could not be turned off", () => {
    expect(deleteOutcome({ kind: "error", code: "renewal_cancel_failed" })).toEqual({
      kind: "failed",
      message:
        "We couldn't turn off your plan's renewal, so your account was not deleted. Please try again in a few minutes, or contact us.",
    });
  });
});

describe("Confirm with Google: coming back to /profile", () => {
  it("reads only the results the contract defines, then takes them out of the address", () => {
    expect(googleReturn("?google_confirm=done")).toBe("done");
    expect(googleReturn("?google_confirm=failed")).toBe("failed");
    expect(googleReturn("?google_confirm=cancelled")).toBe("cancelled");
    expect(googleReturn("?google_confirm=other")).toBeUndefined();
    expect(googleReturn("")).toBeUndefined();
    expect(withoutGoogleReturn("/profile", "?google_confirm=done")).toBe("/profile");
    expect(withoutGoogleReturn("/profile", "?a=1&google_confirm=failed", "#x")).toBe(
      "/profile?a=1#x",
    );
  });

  it("done opens confirmed; failed and cancelled say why and ask again", () => {
    expect(googleStateFor("done")).toEqual({ confirmed: true });
    expect(googleStateFor("failed")).toEqual({ confirmed: false, message: text.google.failed });
    expect(googleStateFor("cancelled")).toEqual({
      confirmed: false,
      message: text.google.cancelled,
    });
    const reopened = renderToStaticMarkup(
      createElement(DeleteAccount, { user: googleUser, cameBack: "cancelled" }),
    );
    expect(reopened).toContain('role="dialog"');
    expect(reopened).toContain(text.google.cancelled);
    const closed = renderToStaticMarkup(createElement(DeleteAccount, { user: googleUser }));
    expect(closed).toContain(`>${text.link}</button>`);
    expect(closed).not.toContain('role="dialog"');
  });
});

describe("after deleting", () => {
  const storage = (entries: Record<string, string>): Storage => {
    const map = new Map(Object.entries(entries));
    return {
      get length() {
        return map.size;
      },
      key: (index) => [...map.keys()][index] ?? null,
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => void map.set(key, value),
      removeItem: (key) => void map.delete(key),
      clear: () => map.clear(),
    };
  };

  it("forgets the waiting scan and every file line, then loads the signed-out home page", () => {
    const session = storage({
      "gradea.waitingScan": "x",
      "gradea.scanFile.s1": "y",
      "gradea.scanFile.s2": "y",
      other: "z",
    });
    const go = vi.fn();
    finishDeletion(go, session);
    expect(session.getItem("gradea.waitingScan")).toBeNull();
    expect(session.getItem("gradea.scanFile.s1")).toBeNull();
    expect(session.getItem("gradea.scanFile.s2")).toBeNull();
    expect(session.getItem("other")).toBe("z");
    expect(go).toHaveBeenCalledWith("/");
  });

  it("no analytics event for deleting, and the page is left with replace", () => {
    const source = readFileSync(
      join(ROOT, "components", "profile", "DeleteAccountPopup.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/track\(/);
    expect(source).toContain("window.location.replace(path)");
  });
});
