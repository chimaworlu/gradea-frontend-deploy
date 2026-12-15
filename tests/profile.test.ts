import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "../app/profile/page";
import { AccountMenu } from "../components/app/AppTopBar";
import { PasswordSection, ProfileCard, ProfileScreen } from "../components/profile/ProfileScreen";
import type { AuthUser } from "../lib/api/shared";
import { getContent } from "../lib/content";
import {
  changePassword,
  checkPasswordChange,
  firstProblemPlace,
  passwordOutcome,
  passwordProblemMessage,
  passwordSection,
  placeForPasswordCode,
  profileLoad,
  saveCareerLevel,
  saveOutcome,
} from "../lib/profile";

// F5 Profile (Build Plan Phase 5).

const text = getContent("app/profile");
const errors = getContent("shared/errors");
const ROOT = join(__dirname, "..");

const emailUser: AuthUser = {
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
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

const fakeFetch = (status: number, body: unknown) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

const card = (user: AuthUser) =>
  renderToStaticMarkup(createElement(ProfileCard, { user, onUserChange: () => undefined }));

describe("route guard", () => {
  it("only a real signed-out answer goes to log in; a failure shows a retry", () => {
    expect(profileLoad({ kind: "ok", data: { user: emailUser } })).toEqual({
      kind: "ready",
      user: emailUser,
    });
    expect(profileLoad({ kind: "error", code: "not_signed_in" })).toEqual({ kind: "signedOut" });
    expect(profileLoad({ kind: "network" })).toEqual({ kind: "failed" });
    expect(profileLoad({ kind: "error", code: "internal_error" })).toEqual({ kind: "failed" });
    const screen = readFileSync(join(ROOT, "components", "profile", "ProfileScreen.tsx"), "utf8");
    expect(screen).toMatch(
      /next\.kind === "signedOut"\) \{\s+window\.location\.assign\(LOGIN_PATH\)/,
    );
  });

  it("shows nothing of the account until the session is checked, and stays out of search", () => {
    const page = renderToStaticMarkup(createElement(ProfileScreen));
    expect(page).toContain(text.loading);
    expect(page).not.toContain(text.email.label);
    expect(page).not.toContain('aria-haspopup="menu"');
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("is reached from the avatar menu's Profile item, which is switched on", () => {
    const menu = renderToStaticMarkup(
      createElement(AccountMenu, { email: emailUser.email, initiallyOpen: true }),
    );
    const profile = [...menu.matchAll(/<button[^>]*role="menuitem"[^>]*>.*?<\/button>/g)]
      .map(([item]) => item)
      .find((item) => item.includes(`>${getContent("shared/account-menu").menu.profile}<`));
    expect(profile).toBeDefined();
    expect(profile).not.toContain("aria-disabled");
  });
});

describe("default career level", () => {
  it("sends one PATCH with only the level, and shows the saved user", async () => {
    const fetchFn = fakeFetch(200, { user: { ...emailUser, career_level: "senior" } });
    const result = await saveCareerLevel("senior", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/profile\/career-level$/);
    expect(init?.method).toBe("PATCH");
    expect(init?.credentials).toBe("include");
    expect(init?.body).toBe(JSON.stringify({ career_level: "senior" }));
    const outcome = saveOutcome(result);
    expect(outcome.kind === "saved" && outcome.user.career_level).toBe("senior");
  });

  it("a failure keeps the page and says why; signed out goes to log in", () => {
    expect(saveOutcome({ kind: "network" })).toEqual({ kind: "failed", message: errors.network });
    expect(saveOutcome({ kind: "error", code: "rate_limited" })).toEqual({
      kind: "failed",
      message: errors.byCode.rate_limited,
    });
    expect(saveOutcome({ kind: "error", code: "not_signed_in" })).toEqual({ kind: "signedOut" });
  });

  it("starts from the saved default, with the label, help line and Save", () => {
    const page = card({ ...emailUser, career_level: "senior" });
    expect(page).toContain(`>${text.careerLevel.label}</label>`);
    expect(page).toContain(`>${getContent("shared/forms").careerLevel.options.senior}</button>`);
    expect(page).toContain(`>${text.careerLevel.helper}</p>`);
    expect(page).toContain(`>${text.careerLevel.save.default}</button>`);
    expect(page).toContain('aria-describedby="profile-career-level-helper"');
    // The upload page starts its career level from the same saved default.
    const upload = readFileSync(join(ROOT, "components", "scan", "UploadFlow.tsx"), "utf8");
    expect(upload).toContain("setCareerLevel(found.user.career_level)");
  });
});

describe("change password", () => {
  it("checks before sending: current filled, at least 8 characters, the two match", () => {
    expect(checkPasswordChange({ current: "", next: "short", confirm: "other" })).toEqual({
      current: "password_required",
      next: "password_too_short",
      confirm: "passwords_mismatch",
    });
    expect(
      checkPasswordChange({ current: "old", next: "longenough1", confirm: "longenough1" }),
    ).toEqual({});
    // Never trimmed: a trailing space makes a different password.
    expect(
      checkPasswordChange({ current: "old", next: "longenough1", confirm: "longenough1 " }),
    ).toEqual({ confirm: "passwords_mismatch" });
    expect(passwordProblemMessage("passwords_mismatch")).toBe("Passwords do not match.");
    expect(firstProblemPlace({ confirm: "passwords_mismatch", next: "password_too_short" })).toBe(
      "next",
    );
  });

  it("sends the current and new password only, never the confirmation", async () => {
    const fetchFn = fakeFetch(200, { ok: true });
    const result = await changePassword(
      { current: "old password", next: "new password 1", confirm: "new password 1" },
      fetchFn,
    );
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/auth\/change-password$/);
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(
      JSON.stringify({ current_password: "old password", new_password: "new password 1" }),
    );
    expect(passwordOutcome(result)).toEqual({ kind: "updated" });
  });

  it("puts each server error under its field, in the shared wording", () => {
    const wrong = passwordOutcome({ kind: "error", code: "current_password_wrong" });
    expect(wrong).toEqual({ kind: "problems", problems: { current: "current_password_wrong" } });
    expect(passwordProblemMessage("current_password_wrong")).toBe(
      errors.byCode.current_password_wrong,
    );
    expect(placeForPasswordCode("password_unchanged")).toBe("next");
    expect(placeForPasswordCode("password_too_common")).toBe("next");
    expect(placeForPasswordCode("rate_limited")).toBe("form");
    expect(passwordOutcome({ kind: "network" })).toEqual({
      kind: "problems",
      problems: { form: "network" },
    });
    // Only a real signed-out answer leaves the page; a wrong password is a 400, never sign-out.
    expect(passwordOutcome({ kind: "error", code: "not_signed_in" })).toEqual({
      kind: "signedOut",
    });
  });

  it("opens to three labelled fields with Update password and Cancel", () => {
    const open = renderToStaticMarkup(createElement(PasswordSection, { initiallyOpen: true }));
    for (const label of [text.password.current, text.password.new, text.password.confirm])
      expect(open).toContain(`>${label}</label>`);
    expect(open).toContain(`placeholder="${text.password.newPlaceholder}"`);
    expect(open).toContain('autoComplete="current-password"');
    expect(open).toContain(`<button type="submit"`);
    expect(open).toContain(`>${text.password.update.default}</button>`);
    expect(open).toContain(`>${text.password.cancel}</button>`);
    expect(open).not.toContain(`>${text.password.row}</span>`);
  });
});

describe("the sign-in section follows sign_in_method", () => {
  it("email sign-in: the Change password row, no Google line", () => {
    expect(passwordSection(emailUser)).toBe("password");
    const page = card(emailUser);
    expect(page).toContain(emailUser.email);
    expect(page).toMatch(/<button type="button"[^>]*>.*?Change password<\/span>/);
    expect(page).not.toContain(text.google.status);
  });

  it("Google only: no password row, the check icon and the Google lines", () => {
    expect(passwordSection(googleUser)).toBe("google");
    const page = card(googleUser);
    expect(page).not.toContain(text.password.row);
    expect(page).not.toContain('type="password"');
    expect(page).toContain(`>${text.google.label}</h2>`);
    expect(page).toContain(`<span>${text.google.status}</span>`);
    expect(page).toContain(`>${text.google.note}</p>`);
    expect(page).toContain("m9 12 2 2 4-4"); // circleCheck
  });

  it("the card itself holds no delete control: the F8 link sits under it", () => {
    expect(card(emailUser)).not.toMatch(/delete/i);
  });
});

describe("phone layout", () => {
  const css = (...parts: string[]) => readFileSync(join(ROOT, ...parts), "utf8");
  const phone = (text: string) => text.slice(text.indexOf("@media (width < 640px)"));

  it("the column is never wider than the screen, and Save wraps when the field gets too narrow", () => {
    expect(css("components", "profile", "profile.module.css")).toMatch(
      /\.column \{\s+width: min\(var\(--layout-max-width-form\), 100%\);/,
    );
    const form = css("components", "auth", "form.module.css");
    expect(form).toMatch(/\.withAction \{\s+display: flex;\s+flex-wrap: wrap;/);
    expect(form).toMatch(/\.withAction > \.control \{\s+flex: 1 1 10rem;\s+min-width: 0;/);
  });

  it("phones: the smaller headline token, and the results top bar pattern for Scan a CV", () => {
    expect(phone(css("components", "profile", "profile.module.css"))).toMatch(
      /\.headline \{\s+font: var\(--font-headline-medium\);/,
    );
    const bar = phone(css("components", "app", "AppTopBar.module.css"));
    expect(bar).toMatch(
      /\.withButton \.avatar \{\s+position: relative;\s+width: var\(--size-button-small\);/,
    );
    expect(bar).toMatch(/\.scanCv \{\s+position: relative;\s+height: var\(--size-button-small\);/);
    expect(bar).toMatch(/\.scanCv::after \{/);
  });
});
