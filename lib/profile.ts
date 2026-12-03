import { apiRequest, type ApiResult } from "./api/client";
import {
  CareerLevelUpdateResponse,
  ChangePasswordResponse,
  newPasswordProblem,
  type AuthUser,
  type CareerLevel,
  type ChangePasswordRequest,
  type CareerLevelUpdateRequest,
  type ErrorCode,
  type MeResponse,
} from "./api/shared";
import { errorMessage, getContent } from "./content";

// F5 Profile (Build Plan Phase 5): the rules behind the page, kept apart from the screen so they
// can be tested without a browser. The server stays the judge of every value (SRS Section 4).

export const PROFILE_PATH = "/profile";

/** What the page shows after its one GET /api/auth/me on load (AGENTS.md section 5). */
export type ProfileLoad =
  { kind: "ready"; user: AuthUser } | { kind: "signedOut" } | { kind: "failed" };

/**
 * Signed-in people only. Only a real "not signed in" answer sends the person to log in; a
 * network or server failure is shown with a retry, so a bad connection never signs anyone out.
 */
export function profileLoad(result: ApiResult<MeResponse>): ProfileLoad {
  if (result.kind === "ok") return { kind: "ready", user: result.data.user };
  if (result.kind === "error" && result.code === "not_signed_in") return { kind: "signedOut" };
  return { kind: "failed" };
}

/** Which section the page shows under the career level: Change password, or Google sign-in. */
export function passwordSection(user: AuthUser): "password" | "google" {
  return user.sign_in_method === "email" ? "password" : "google";
}

// ---- Default career level --------------------------------------------------------------------

export function careerLevelBody(level: CareerLevel): CareerLevelUpdateRequest {
  return { career_level: level };
}

/**
 * PATCH /api/profile/career-level. It changes the default for new scans only; scores already
 * given are never changed (PRD Section 15, F5 dev notes).
 */
export function saveCareerLevel(
  level: CareerLevel,
  fetchFn?: typeof fetch,
): Promise<ApiResult<CareerLevelUpdateResponse>> {
  return apiRequest({
    method: "PATCH",
    path: "/api/profile/career-level",
    body: careerLevelBody(level),
    response: CareerLevelUpdateResponse,
    fetchFn,
  });
}

export type SaveOutcome =
  { kind: "saved"; user: AuthUser } | { kind: "signedOut" } | { kind: "failed"; message: string };

export function saveOutcome(result: ApiResult<CareerLevelUpdateResponse>): SaveOutcome {
  if (result.kind === "ok") return { kind: "saved", user: result.data.user };
  if (result.kind === "network")
    return { kind: "failed", message: getContent("shared/errors").network };
  if (result.code === "not_signed_in") return { kind: "signedOut" };
  return { kind: "failed", message: errorMessage(result.code) };
}

// ---- Change password -------------------------------------------------------------------------

export type PasswordValues = { current: string; next: string; confirm: string };

/** Where an error shows: under one of the three fields, or one line above the buttons. */
export type PasswordPlace = "current" | "next" | "confirm" | "form";

export type PasswordProblem = ErrorCode | "password_required" | "passwords_mismatch" | "network";

export type PasswordProblems = Partial<Record<PasswordPlace, PasswordProblem>>;

export const EMPTY_PASSWORDS: PasswordValues = { current: "", next: "", confirm: "" };

/**
 * Checked before sending, in field order. The new password uses the shared sign-up rules (at
 * least 8 characters); Confirm new password is checked on the screen only, as the contract says.
 * Passwords are never trimmed.
 */
export function checkPasswordChange(values: PasswordValues): PasswordProblems {
  const problems: PasswordProblems = {};
  if (values.current === "") problems.current = "password_required";
  const rule = newPasswordProblem(values.next);
  if (rule !== undefined) problems.next = rule;
  if (values.confirm !== values.next) problems.confirm = "passwords_mismatch";
  return problems;
}

export function hasPasswordProblems(problems: PasswordProblems): boolean {
  return Object.keys(problems).length > 0;
}

/** The first field with a problem, in screen order, to move focus to. */
export function firstProblemPlace(problems: PasswordProblems): PasswordPlace | undefined {
  const order: readonly PasswordPlace[] = ["current", "next", "confirm", "form"];
  return order.find((place) => problems[place] !== undefined);
}

/** The server's code goes under the field it is about; anything else above the buttons. */
export function placeForPasswordCode(code: ErrorCode): PasswordPlace {
  if (code === "current_password_wrong") return "current";
  if (code === "password_unchanged" || code.startsWith("password_too_")) return "next";
  return "form";
}

export function passwordProblemMessage(problem: PasswordProblem): string {
  if (problem === "password_required") return getContent("shared/forms").password.required;
  if (problem === "passwords_mismatch") return getContent("app/profile").password.mismatch;
  if (problem === "network") return getContent("shared/errors").network;
  return errorMessage(problem);
}

export function changePasswordBody(values: PasswordValues): ChangePasswordRequest {
  return { current_password: values.current, new_password: values.next };
}

/**
 * POST /api/auth/change-password. The server ends every other session and gives this browser a
 * new session cookie in the same answer (SRS Section 5, token_version), so the person stays
 * signed in here and the page does nothing more about the session.
 */
export function changePassword(
  values: PasswordValues,
  fetchFn?: typeof fetch,
): Promise<ApiResult<ChangePasswordResponse>> {
  return apiRequest({
    method: "POST",
    path: "/api/auth/change-password",
    body: changePasswordBody(values),
    response: ChangePasswordResponse,
    fetchFn,
  });
}

export type PasswordOutcome =
  { kind: "updated" } | { kind: "signedOut" } | { kind: "problems"; problems: PasswordProblems };

export function passwordOutcome(result: ApiResult<ChangePasswordResponse>): PasswordOutcome {
  if (result.kind === "ok") return { kind: "updated" };
  if (result.kind === "network") return { kind: "problems", problems: { form: "network" } };
  if (result.code === "not_signed_in") return { kind: "signedOut" };
  return { kind: "problems", problems: { [placeForPasswordCode(result.code)]: result.code } };
}
