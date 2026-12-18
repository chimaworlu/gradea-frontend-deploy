// Generated from gradea-backend src/shared/api-contract.ts. Do not edit here.
// Change the source in gradea-backend and run npm run generate:api.
import { z } from "zod";

// The shared API contract (SRS Section 2, api-contract.md section 1). The single source of the
// shapes the frontend and the backend exchange, plus the shared analytics event list.
// It imports only zod, because `npm run generate:api` copies it as it is into the frontend
// (shared/api.generated.ts here, lib/api/shared.ts there). Never import backend code here.
// Rules that need server data (the common-password list, the database) stay on the server and
// are added on top of these schemas there; they never loosen them.

// ---- Errors (SRS Section 12) ----------------------------------------------------------------

export const ErrorCode = z.enum([
  "validation_failed",
  "bot_check_failed",
  "rate_limited",
  "not_found",
  "internal_error",
  // Sign-up and login (SRS Section 4).
  "email_disposable",
  "email_domain_not_found",
  "email_taken",
  "password_too_short",
  "password_too_long",
  "password_too_common",
  "career_level_required",
  "invalid_credentials",
  "not_signed_in",
  "origin_not_allowed",
  // Claiming a guest scan (SRS Section 5). One code for every reason, so it never shows which.
  "guest_session_invalid",
  // Setting a new password from an emailed link. One code for every reason the link fails.
  "reset_token_invalid",
  // Google sign-in (SRS Section 5).
  "google_not_configured",
  "google_pending_invalid",
  "wrong_password",
  // Uploading a CV (SRS Section 8, PRD Section 9.6).
  "file_required",
  "file_too_large",
  "file_type_not_supported",
  "file_unreadable",
  "file_not_english",
  "extraction_failed",
  // The job description of a Job-specific scan (PRD Section 12.2).
  "job_description_required",
  "job_description_too_short",
  "job_description_too_long",
  // The Free monthly limit (SRS Section 7). The answer also carries `reset_at`.
  "scan_limit_reached",
  // POST /api/scan/:id/retry-detail before the scan has its scores.
  "scan_not_scored",
  // The feedback form (D4).
  "feedback_message_required",
  "feedback_message_too_long",
  // Reading a job from a link (26 Nov). The A1 screen shows its own text for each: not a link;
  // a site Gradea cannot read yet; and could not read it, for every other reason. The last two
  // offer the paste box instead.
  "job_link_invalid",
  "job_link_not_supported",
  "job_link_unreadable",
  // AutoFix (29 Nov, C3 to C6). autofix_failed: no safe draft could be written (the AI failed, or
  // both drafts failed the never-fabricate check); nothing changed and no free try was used.
  // autofix_trial_used: a Free user's one AutoFix (and its one other version) is spent.
  // autofix_line_changed: the line already has an approved change in the working copy.
  // autofix_draft_closed: the change was already decided the other way, or was replaced.
  // autofix_line_not_fixable (30 Nov): no longer sent. Every flagged line can be AutoFixed (a
  // line Gradea flags, AutoFix fixes), so no line is refused for its issue type. The code stays
  // so the contract the frontend already reads does not change.
  "autofix_failed",
  "autofix_trial_used",
  "autofix_line_changed",
  "autofix_draft_closed",
  "autofix_line_not_fixable",
  // AutoFix's address boxes for a link word with no address (1 Dec). autofix_link_invalid: the
  // address typed in one box is not a web address; the answer's `field` names that box.
  // autofix_link_required: every box was left empty.
  "autofix_link_invalid",
  "autofix_link_required",
  // AutoFix draft first (18 Dec). draft_has_blanks: the draft still has an unresolved blank part,
  // so it cannot be approved into the CV copy or put in a download. autofix_add_fact_used: "Add a
  // fact" reopens a line's questions once, and it was already used for this line.
  "draft_has_blanks",
  "autofix_add_fact_used",
  // The PRO fair-use pause (1 Dec, FR-29): too many scans or AutoFix and Magic Write drafts in a
  // rolling 24 hours. The answer carries `pause_until`, when the person can keep going.
  "fair_use_paused",
  // Undo (30 Nov, B3 Changes made): the change is not in the working copy (a draft or a rejected
  // version), so there is nothing to undo.
  "change_not_applied",
  // A PRO feature asked for without PRO access (1 Dec, Magic Write, C9). Checked before any AI
  // call. The Free locked preview is the frontend's own content.
  "pro_required",
  // Magic Write (1 Dec, C8). magic_write_failed: no safe bullet could be written (the AI failed,
  // or both bullets failed the never-fabricate check); nothing was stored. The answers are kept
  // by the screen so the person can try again without retyping.
  // magic_write_draft_closed: the bullet was already decided the other way, or was replaced.
  "magic_write_failed",
  "magic_write_draft_closed",
  // Magic Write from a line (4 Dec), checked in code with no AI call. magic_write_same_as_line:
  // the typed facts say nothing the line does not already say (no new number, date, scale or
  // outcome), so the AI is not called. magic_write_no_improvement: the bullet written is almost
  // the line again, so it is not offered. Neither stores a bullet or counts toward fair use.
  "magic_write_same_as_line",
  "magic_write_no_improvement",
  // Changing the password from Profile (3 Dec, F5). current_password_wrong: the current password
  // typed is wrong (400, not 401, so the screen never reads it as signed out).
  // password_managed_by_google: the account has no password of its own (Google only).
  // password_unchanged: the new password is the same as the current one.
  "current_password_wrong",
  "password_managed_by_google",
  "password_unchanged",
  // A saved copy (3 Dec, F4 Historical Review): the user has a newer finished scan, so this one is
  // read-only. AutoFix, Magic Write, approve, reject, Undo and Re-score refuse it.
  "scan_read_only",
  // Deleting the account (3 Dec, F8, FR-47). password_wrong: the password typed is not the
  // account's (400, not 401, and nothing about any lockout). google_reauth_required: a Google-only
  // account has not confirmed with Google in the last few minutes (GET /api/auth/google/reauth).
  "password_wrong",
  "google_reauth_required",
  // Adding a missing keyword (3 Dec, C2 "Add to Skills" and Magic Write from a missing keyword).
  // keyword_not_missing: the word is not one of this scan's missing keywords (or the scan is not
  // a scored Job-specific scan). place_not_found: the place is not one of that keyword's places
  // for this action (a skills place for Add to Skills, a role or project for Magic Write).
  "keyword_not_missing",
  "place_not_found",
  // Downloading the CV (8 Dec, B8, PRD Section 14): this scan's CV content is not kept for this
  // user any more (a Free user's past scan keeps its score and date only, FR-18; any scan past
  // 12 months or whose content was removed), so there is nothing to build the file from.
  "download_not_available",
  // Billing (13 Dec, Phase 7, PRD FR-41 to FR-46, SRS Section 9).
  // While PRO is active only the current plan can be bought (Renew). Other plans wait.
  "plan_change_not_available",
  // A dollar Monthly or 3-Month renews by itself, so there is nothing to Renew.
  "plan_renews_itself",
  // The payment provider could not start the payment, or is not set up here. Nothing was charged.
  "payment_unavailable",
  // A webhook with a bad signature or a body that is not a payment event. Nothing changed.
  "webhook_invalid",
  // Cancel renewal: this account has no automatic renewal to cancel.
  "renewal_not_active",
  // Update card: not built until Bachs confirms how a saved card is changed.
  // Account deletion (17 Dec): the plan's automatic renewal could not be cancelled with the
  // payment provider, so the account was not deleted and nothing was removed.
  "renewal_cancel_failed",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

// The HTTP statuses each code is sent with. validation_failed is 400, or 413 when an auth body
// is too large, or 415 when the body is not JSON (SRS Section 12).
export const ERROR_STATUSES = {
  validation_failed: [400, 413, 415],
  bot_check_failed: [400],
  rate_limited: [429],
  not_found: [404],
  internal_error: [500],
  email_disposable: [400],
  email_domain_not_found: [400],
  email_taken: [409],
  password_too_short: [400],
  password_too_long: [400],
  password_too_common: [400],
  career_level_required: [400],
  invalid_credentials: [401],
  not_signed_in: [401],
  origin_not_allowed: [403],
  guest_session_invalid: [404],
  reset_token_invalid: [400],
  google_not_configured: [503],
  google_pending_invalid: [401],
  wrong_password: [401],
  file_required: [400],
  file_too_large: [413],
  file_type_not_supported: [415],
  file_unreadable: [422],
  file_not_english: [422],
  extraction_failed: [503],
  job_description_required: [400],
  job_description_too_short: [400],
  job_description_too_long: [400],
  scan_limit_reached: [403],
  scan_not_scored: [409],
  feedback_message_required: [400],
  feedback_message_too_long: [400],
  job_link_invalid: [400],
  job_link_not_supported: [422],
  job_link_unreadable: [422],
  autofix_failed: [503],
  autofix_trial_used: [403],
  autofix_line_changed: [409],
  autofix_line_not_fixable: [422],
  autofix_draft_closed: [409],
  draft_has_blanks: [422],
  autofix_add_fact_used: [409],
  change_not_applied: [409],
  pro_required: [403],
  magic_write_failed: [503],
  magic_write_draft_closed: [409],
  magic_write_same_as_line: [422],
  magic_write_no_improvement: [422],
  autofix_link_invalid: [400],
  autofix_link_required: [400],
  fair_use_paused: [429],
  current_password_wrong: [400],
  password_managed_by_google: [403],
  password_unchanged: [400],
  scan_read_only: [409],
  password_wrong: [400],
  google_reauth_required: [403],
  keyword_not_missing: [400],
  place_not_found: [400],
  download_not_available: [409],
  plan_change_not_available: [409],
  plan_renews_itself: [409],
  payment_unavailable: [503],
  webhook_invalid: [400],
  renewal_not_active: [409],
  renewal_cancel_failed: [503],
} as const satisfies Record<ErrorCode, readonly number[]>;

// Every error from every route has this body. `message` is safe to show, but the frontend
// shows its own wording chosen by `code`.
// `reset_at` is set only with scan_limit_reached: when the monthly allowance starts again (the
// 1st of next month, 00:00 Lagos time), so the upgrade modal can show the date.
// `pause_until` (1 Dec) is set only with fair_use_paused: the time the PRO fair-use pause ends.
// `field` (1 Dec) is set only with autofix_link_invalid: the key of the address box whose address
// is not valid, so the message can be shown under that box.
export const ErrorResponse = z.object({
  code: ErrorCode,
  message: z.string(),
  reset_at: z.iso.datetime().optional(),
  field: z.string().optional(),
  // Only with fair_use_paused (1 Dec): when the pause ends (also the Retry-After header).
  pause_until: z.iso.datetime().optional(),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;

// ---- Shared enums (SRS Section 3) -----------------------------------------------------------

export const CareerLevel = z.enum(["entry", "mid", "senior", "executive"]);
export type CareerLevel = z.infer<typeof CareerLevel>;

// The four Keyword Gap groups of a Job-specific scan (PRD Section 12.2).
export const KeywordGroup = z.enum([
  "hard_skills",
  "soft_skills",
  "titles_certifications_tools",
  "industry_language",
]);
export type KeywordGroup = z.infer<typeof KeywordGroup>;

// The sections of a CV, the four General Analysis categories (PRD Section 12.1) and the issue
// types a flagged line can have. Used by lib/ai/ and by the results answer.
export const CvSection = z.enum([
  "contact",
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "other",
]);
export type CvSection = z.infer<typeof CvSection>;

export const ScoreCategory = z.enum([
  "impact_achievements",
  "brevity_style",
  "leadership_growth",
  "ats_formatting",
]);
export type ScoreCategory = z.infer<typeof ScoreCategory>;

// Every issue type a flagged line can have. Each belongs to exactly one category
// (CATEGORY_ISSUES below), and a flagged line always uses a type of its own category.
export const LineIssue = z.enum([
  // impact_achievements
  "no_numbers",
  "weak_verb",
  "duty_not_result",
  "vague_claim",
  // brevity_style
  "too_long",
  "filler_words",
  "cliche",
  "spelling_grammar",
  "repetition",
  // brevity_style, set by Gradea's own code checks (22 Nov), never by the AI. too_long above is
  // code only too (24 Nov); bullet_too_long is no longer set and stays for stored results.
  "repeated_phrase",
  "repeated_opener",
  "bullet_too_long",
  "first_person",
  "mixed_tenses",
  // leadership_growth
  "no_leadership_signal",
  "no_growth_shown",
  "no_ownership",
  // ats_formatting
  "date_format_inconsistent",
  "unusual_symbols",
  "contact_details_unclear",
  "section_name_nonstandard",
  "layout_not_machine_readable",
  "role_details_missing",
  // ats_formatting, set by Gradea's own code checks (22 Nov), never by the AI
  "link_without_address",
  "date_ambiguous",
]);
export type LineIssue = z.infer<typeof LineIssue>;

// The issue types of each category (decided 21 Nov). A test checks these lists together are
// exactly LineIssue, with no type in two categories.
export const CATEGORY_ISSUES = {
  impact_achievements: ["no_numbers", "weak_verb", "duty_not_result", "vague_claim"],
  brevity_style: [
    "too_long",
    "filler_words",
    "cliche",
    "spelling_grammar",
    "repetition",
    "repeated_phrase",
    "repeated_opener",
    "bullet_too_long",
    "first_person",
    "mixed_tenses",
  ],
  leadership_growth: ["no_leadership_signal", "no_growth_shown", "no_ownership"],
  ats_formatting: [
    "date_format_inconsistent",
    "unusual_symbols",
    "contact_details_unclear",
    "section_name_nonstandard",
    "layout_not_machine_readable",
    "role_details_missing",
    "link_without_address",
    "date_ambiguous",
  ],
} as const satisfies Record<ScoreCategory, readonly LineIssue[]>;

// The issue types only Gradea's own code checks set, exactly and with no AI (21 and 22 Nov).
// The AI is never offered them, and a flag of one from the AI is dropped.
export const CODE_CHECK_ISSUES: readonly LineIssue[] = [
  "date_format_inconsistent",
  "too_long",
  // Section heading names are checked against a fixed list (22 Nov, src/config/section-headings.ts).
  "section_name_nonstandard",
  "repeated_phrase",
  "repeated_opener",
  "bullet_too_long",
  "first_person",
  "mixed_tenses",
  "link_without_address",
  "date_ambiguous",
];

// ATS issues in the uploaded file itself, found by Gradea's own code with no AI (22 Nov, PRD
// Section 12.1). They belong to ats_formatting, are not tied to a CV line, and each counts as one
// issue in that category's flagged_count and score, except thin_cv, which is a message only.
//   columns        text laid out in columns side by side
//   tables         text in a table (a ruled grid, or many aligned cells)
//   images         a picture or graphic bigger than an icon
//   text_boxes     text in a text box (DOCX)
//   header_footer  contact details in the page header or footer (PDF), or any text there (DOCX)
//   fonts          many font families, or a decorative one (PDF)
//   thin_cv        too little text or too few bullets for the career level (24 Nov); it changes
//                  no count and no score
export const FileIssue = z.enum([
  "columns",
  "tables",
  "images",
  "text_boxes",
  "header_footer",
  "fonts",
  "thin_cv",
]);
export type FileIssue = z.infer<typeof FileIssue>;

export function issueBelongsTo(category: ScoreCategory, issue: LineIssue): boolean {
  const allowed: readonly LineIssue[] = CATEGORY_ISSUES[category];
  return allowed.includes(issue);
}

export const SubscriptionStatus = z.enum(["free", "pro", "grace"]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatus>;

export const SubscriptionPlan = z.enum(["day_pass", "weekly", "monthly", "three_month"]);
export type SubscriptionPlan = z.infer<typeof SubscriptionPlan>;

export const Region = z.enum(["nigeria", "international"]);
export type Region = z.infer<typeof Region>;

export const Role = z.enum(["user", "admin"]);
export type Role = z.infer<typeof Role>;

// ---- Field rules ----------------------------------------------------------------------------

export const EMAIL_MAX_LENGTH = 254;
// Cloudflare Turnstile tokens are at most 2048 characters.
export const BOT_TOKEN_MAX_LENGTH = 2048;
// Login and link only bound the size; the sign-up rules decide what a valid password is.
export const LOGIN_PASSWORD_MAX_LENGTH = 1024;
// Long enough for any real reset token; anything longer is refused without hashing it.
export const RESET_TOKEN_MAX_LENGTH = 256;

// Password rules (SRS Section 5): at least 8 characters, at most 72 bytes, no symbol or capital
// rules. The password is never trimmed or changed; spaces count like any other character.
export const PASSWORD_MIN_CHARACTERS = 8;
// bcrypt only reads the first 72 bytes, so anything longer would be silently ignored.
// Counted in UTF-8 bytes, not characters: "é" is 2 bytes.
export const PASSWORD_MAX_BYTES = 72;

// Characters as a person sees them: an accented letter or an emoji counts as one.
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

export function passwordCharacterCount(password: string): number {
  return Array.from(graphemes.segment(password)).length;
}

const utf8 = new TextEncoder();

export function passwordByteLength(password: string): number {
  return utf8.encode(password).length;
}

const trim = (value: unknown) => (typeof value === "string" ? value.trim() : value);

// Invisible and blank-looking characters, by one general rule (eighth review, 18 Dec), applied the
// same way to AI answers, typed results, typed facts and CV text at extraction, so none can reach a
// draft, an approval or a download:
// - removed: every format character (Unicode category Cf: zero-width, bidi, soft hyphen, word
//   joiner, BOM, tags, interlinear annotation), every variation selector, the combining grapheme
//   joiner, the Khmer inherent vowels, the Mongolian selectors and the object replacement mark;
// - made a normal space: every control character, line and paragraph separator and other space
//   (no-break, ideographic, hair), and the letters that look blank (Hangul fillers, braille blank).
// A normal space stays. Text that is empty once cleaned is empty. `keepTabs` (CV text only) leaves
// a tab as it is, since lines are grouped by them.
// Since the ninth review (18 Dec) a removed character that separates text (the zero-width space,
// the Mongolian vowel separator and the bidi marks) leaves one normal space when it sits between
// two letters or digits, so "saved" + zero-width space + "time" is "saved time", never
// "savedtime". Next to a space or a punctuation mark, or at the start or end, it is simply
// removed. Every other one (the word joiner and byte order mark, which mean no break, the soft
// hyphen, the joiners, the variation selectors, tags) sits inside a word and is always removed, so
// "manage" + soft hyphen + "ment" stays one word.
const INVISIBLE_CHARACTERS =
  /[\p{Cf}\u034F\u17B4\u17B5\u180B-\u180F\uFE00-\uFE0F\uFFFC\u{E0100}-\u{E01EF}]+/gu;
const SEPARATING_CHARACTERS = /[\u200B\u180E\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/u;
const BLANK_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}\p{Zs}\u115F\u1160\u2800\u3164\uFFA0]/gu;
export function cleanTypedText(text: string, keepTabs = false): string {
  return text
    .replace(BLANK_CHARACTERS, (character) => (keepTabs && character === "\t" ? "\t" : " "))
    .replace(INVISIBLE_CHARACTERS, (run: string, at: number, whole: string) => {
      const between =
        /[\p{L}\p{N}]/u.test(whole[at - 1] ?? "") &&
        /[\p{L}\p{N}]/u.test(whole[at + run.length] ?? "");
      return between && SEPARATING_CHARACTERS.test(run) ? " " : "";
    });
}
// Whether text holds a bidi control character: a left-to-right or right-to-left mark, the Arabic
// letter mark, an embedding, an override or an isolate. A link answer with one is refused before it
// is cleaned (tenth review, 18 Dec): cleaning would remove it and accept a different address from
// the one the person saw.
export function hasBidiControls(text: string): boolean {
  return /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/u.test(text);
}
// Whether text holds a character the cleaning rule removes or makes a space, other than a normal
// space: a web address with one is refused (ninth review, 18 Dec).
export function hasHiddenCharacters(text: string): boolean {
  return /[\p{Cf}\p{Cc}\p{Zl}\p{Zp}\u034F\u17B4\u17B5\u180B-\u180F\uFE00-\uFE0F\uFFFC\u{E0100}-\u{E01EF}\u115F\u1160\u2800\u3164\uFFA0]|(?! )\p{Zs}/u.test(
    text,
  );
}
// A request value cleaned, then trimmed.
const cleanTrim = (value: unknown) =>
  typeof value === "string" ? cleanTypedText(value).trim() : value;

// Trimmed and lowercased before it is checked, so " Foo@X.com" and "foo@x.com" are one account.
export const Email = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email().max(EMAIL_MAX_LENGTH),
);

// The first password rule a new password breaks, as an error code, checked in this order.
// The server adds one more rule after these: the common-password list (password_too_common).
export function newPasswordProblem(password: string): ErrorCode | undefined {
  if (passwordCharacterCount(password) < PASSWORD_MIN_CHARACTERS) return "password_too_short";
  if (passwordByteLength(password) > PASSWORD_MAX_BYTES) return "password_too_long";
  // bcrypt stops reading at a zero byte, so a password containing one is refused outright.
  if (password.includes("\0")) return "validation_failed";
  return undefined;
}

// Each broken rule reports its error code as the issue message.
export const NewPassword = z.string().superRefine((password, ctx) => {
  const problem = newPasswordProblem(password);
  if (problem !== undefined) ctx.addIssue({ code: "custom", message: problem });
});

// Required when the bot check is on. The server checks that, because it knows the setting.
const BotToken = z.preprocess(trim, z.string().min(1).max(BOT_TOKEN_MAX_LENGTH)).optional();

// The `{ ok: true }` answer of routes that return nothing else.
export const OkResponse = z.strictObject({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof OkResponse>;

// ---- Health ---------------------------------------------------------------------------------

// GET /health
export const HealthResponse = z.object({ status: z.literal("ok") });
export type HealthResponse = z.infer<typeof HealthResponse>;

// ---- Auth (SRS Section 4) -------------------------------------------------------------------

// What the API shows about the signed-in user. Never the password hash, the Google id, the
// token version or the consent time. strictObject makes a stray field fail loudly.
export const AuthUser = z.strictObject({
  id: z.string(),
  email: z.string(),
  career_level: CareerLevel,
  subscription_status: SubscriptionStatus,
  subscription_plan: SubscriptionPlan.nullable(),
  subscription_expires_at: z.iso.datetime().nullable(),
  grace_until: z.iso.datetime().nullable(),
  region: Region,
  role: Role,
  created_at: z.iso.datetime(),
  // How the person signs in (3 Dec, F5 Profile). "email": the account has a password of its own
  // (also when Google is linked), so Profile offers Change password. "google": Google only, so
  // Profile shows "Signed in with Google" and no Change password.
  sign_in_method: z.enum(["email", "google"]),
  // 15 Dec. auto_renew: the current plan renews by itself and its renewal is on (a dollar Monthly
  // or 3-Month). False when the renewal was cancelled, and always false for a naira plan, a Day
  // Pass or Weekly, and Free. renewal_failed: the last renewal charge failed and the payment
  // provider will try again (E9); it clears when a renewal is paid or the renewal ends.
  // renewal_retry_at: when the provider says it will try again, null when it has not said.
  auto_renew: z.boolean(),
  renewal_failed: z.boolean(),
  renewal_retry_at: z.iso.datetime().nullable(),
});
export type AuthUser = z.infer<typeof AuthUser>;

// Answer of sign-up (201), login, GET /api/auth/me and Google complete (201).
export const AuthUserResponse = z.strictObject({ user: AuthUser });
export type AuthUserResponse = z.infer<typeof AuthUserResponse>;

// POST /api/auth/signup. Inputs are trimmed (never the password) and the email lowercased;
// unknown fields are refused.
export const SignupRequest = z.strictObject({
  email: Email,
  password: NewPassword,
  career_level: z.preprocess(trim, z.enum(CareerLevel.options, { error: "career_level_required" })),
  // The consent line on the sign-up form must be ticked.
  consent: z.literal(true),
  bot_token: BotToken,
});
export type SignupRequest = z.input<typeof SignupRequest>;

// POST /api/auth/login
export const LoginRequest = z.strictObject({
  email: Email,
  password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.input<typeof LoginRequest>;
export const LoginResponse = AuthUserResponse;
export type LoginResponse = z.infer<typeof LoginResponse>;

// POST /api/auth/logout (no body)
export const LogoutResponse = OkResponse;
export type LogoutResponse = z.infer<typeof LogoutResponse>;

// GET /api/auth/me
export const MeResponse = AuthUserResponse;
export type MeResponse = z.infer<typeof MeResponse>;

// POST /api/auth/password-reset, step 1: send a reset link. Always answers 200 { ok: true }.
export const PasswordResetRequest = z.strictObject({
  email: Email,
  bot_token: BotToken,
});
export type PasswordResetRequest = z.input<typeof PasswordResetRequest>;

// POST /api/auth/password-reset, step 2: set the new password with the token from the link.
export const PasswordResetComplete = z.strictObject({
  // Never trimmed: the token is used exactly as it came in the link.
  token: z.string().max(RESET_TOKEN_MAX_LENGTH),
  // The same rules and error codes as sign-up.
  password: NewPassword,
});
export type PasswordResetComplete = z.input<typeof PasswordResetComplete>;

export const PasswordResetResponse = OkResponse;
export type PasswordResetResponse = z.infer<typeof PasswordResetResponse>;

// POST /api/auth/change-password (3 Dec, F5). The new password follows the sign-up rules and
// codes. Confirm new password is checked on the screen only. Neither password is ever trimmed.
export const ChangePasswordRequest = z.strictObject({
  current_password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
  new_password: NewPassword,
});
export type ChangePasswordRequest = z.input<typeof ChangePasswordRequest>;

export const ChangePasswordResponse = OkResponse;
export type ChangePasswordResponse = z.infer<typeof ChangePasswordResponse>;

// ---- Profile (SRS Section 4) ----------------------------------------------------------------

// DELETE /api/account (3 Dec, F8, PRD FR-47). Signed-in owner only; the account is always the
// caller's own, never an id from the request. `confirm` must be exactly DELETE (else
// validation_failed). An account with a password (sign_in_method email, a linked Google login
// included) sends `password`; a missing or wrong one is 400 password_wrong. A Google-only account
// sends no password and must have confirmed with Google (GET /api/auth/google/reauth) within the
// last ACCOUNT_DELETE_REAUTH_MAX_AGE_SECONDS, else 403 google_reauth_required. Every attempt counts
// toward a limit per user and per IP (429 rate_limited). On success everything the person owns is
// erased in one transaction, payment records are kept with no link to the person, the session
// cookie is cleared and the H6 email goes out after the answer.
export const AccountDeleteRequest = z.strictObject({
  confirm: z.literal("DELETE"),
  password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH).optional(),
});
export type AccountDeleteRequest = z.input<typeof AccountDeleteRequest>;

export const AccountDeleteResponse = OkResponse;
export type AccountDeleteResponse = z.infer<typeof AccountDeleteResponse>;

// PATCH /api/profile/career-level (3 Dec, F5): the default career level for new scans. The same
// values and code as sign-up. Answers with the updated user, as GET /api/auth/me does.
export const CareerLevelUpdateRequest = z.strictObject({
  career_level: z.preprocess(trim, z.enum(CareerLevel.options, { error: "career_level_required" })),
});
export type CareerLevelUpdateRequest = z.input<typeof CareerLevelUpdateRequest>;

export const CareerLevelUpdateResponse = AuthUserResponse;
export type CareerLevelUpdateResponse = z.infer<typeof CareerLevelUpdateResponse>;

// ---- Google sign-in (SRS Section 4 and 5) ---------------------------------------------------

// Where the API sends the browser after Google, on the site (APP_URL). The frontend serves them.
// signedIn is the Dashboard, as after an email log in (changed 4 Dec; it was /, the coming-soon
// page). A waiting guest scan is kept only in the tab's sessionStorage, so the API never sees it:
// the Dashboard page sends the browser on to /upload, where it is claimed. A new Google account
// goes to finishSignup, and the frontend sends it to /upload after POST /api/auth/google/complete.
export const GOOGLE_FRONTEND_PATHS = {
  signedIn: "/dashboard",
  finishSignup: "/signup/google",
  confirmLink: "/link-google",
  failed: "/login?error=google_failed",
  cancelled: "/login?error=google_cancelled",
  // Confirm with Google before deleting the account (3 Dec, F8): back to Profile, where the
  // delete popup reads the result.
  reauthConfirmed: "/profile?google_confirm=done",
  reauthFailed: "/profile?google_confirm=failed",
  reauthCancelled: "/profile?google_confirm=cancelled",
} as const;

// GET /api/auth/google/callback, sent by Google, not by the frontend. Google adds its own
// fields (scope, authuser, prompt, iss), so unknown fields are allowed.
export const GoogleCallbackQuery = z.object({
  code: z.string().min(1).max(2048).optional(),
  state: z.string().min(1).max(256).optional(),
  error: z.string().max(256).optional(),
});

// GET /api/auth/google/pending
export const GooglePendingResponse = z.strictObject({
  flow: z.enum(["signup", "link"]),
  // Shown on the next screen ("chima@example.com already has a Gradea account").
  email: z.string(),
});
export type GooglePendingResponse = z.infer<typeof GooglePendingResponse>;

// POST /api/auth/google/complete: career level and consent, with the sign-up rules and codes.
// Answers 201 AuthUserResponse.
export const GoogleCompleteRequest = SignupRequest.pick({ career_level: true, consent: true });
export type GoogleCompleteRequest = z.input<typeof GoogleCompleteRequest>;

// POST /api/auth/google/link
export const GoogleLinkRequest = z.strictObject({
  password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
});
export type GoogleLinkRequest = z.input<typeof GoogleLinkRequest>;

// Answer of POST /api/auth/google/link and POST /api/auth/google/cancel.
export const GoogleOkResponse = OkResponse;
export type GoogleOkResponse = z.infer<typeof GoogleOkResponse>;

// ---- Scan (SRS Section 4) -------------------------------------------------------------------

// The header that carries the guest scan token on POST /api/scan/:id/claim.
export const GUEST_TOKEN_HEADER = "x-guest-token";

// POST /api/scan/:id/claim. Session ids are cuids; anything else is refused like an unknown id.
export const ScanIdParams = z.strictObject({ id: z.string().regex(/^[a-z0-9]{1,64}$/) });
export type ScanIdParams = z.infer<typeof ScanIdParams>;
export const ClaimParams = ScanIdParams;
export type ClaimParams = ScanIdParams;

// 200 as soon as the scan is attached. Scoring then runs in the background; the processing
// screen polls GET /api/scan/:id/status. A Free user at the monthly limit gets 403
// scan_limit_reached with reset_at instead, and keeps the scan (status waiting).
export const ClaimResponse = OkResponse;
export type ClaimResponse = z.infer<typeof ClaimResponse>;

// Where a scan's scoring is. failed means scoring failed after its retry: the upload is kept
// and the person can retry with POST /api/scan/:id/retry; no scan was used.
export const ScanStatus = z.enum(["waiting", "working", "done", "failed"]);
export type ScanStatus = z.infer<typeof ScanStatus>;

// Why a scan is failed: the AI step failed twice, or the monthly limit was reached by the time
// scoring finished (two scans at once).
export const ScanFailure = z.enum(["scoring_failed", "scan_limit_reached"]);
export type ScanFailure = z.infer<typeof ScanFailure>;

// GET /api/scan/:id/status, and the answer of POST /api/scan/:id/retry. retry_after (seconds,
// also sent as the Retry-After header) is how long to wait before asking again; null once the
// scan is done or failed. Signed-in owner only.
// scan_type is there from the upload on, so the processing screen and the result view can be chosen
// before scoring ends.
export const ScanType = z.enum(["general", "smart_target"]);
export type ScanType = z.infer<typeof ScanType>;
export const ScanStatusResponse = z.strictObject({
  scan_session_id: z.string(),
  scan_type: ScanType,
  status: ScanStatus,
  retry_after: z.int().min(1).nullable(),
  failure: ScanFailure.nullable(),
});
export type ScanStatusResponse = z.infer<typeof ScanStatusResponse>;

// GET /api/scan/:id/result, and the answer of POST /api/scan/:id/retry-detail. Signed-in owner
// only. It answers as soon as the overview is scored; line detail follows, with its own status,
// so the screen polls this every retry_after seconds until line_detail is done or failed. Tier
// gating is done here, never in the browser (PRD Section 12.1): Free sees the lines of the one
// open category, and a locked category carries only its score and issue count, never a line.
// PRO (30 Nov, B3 PRO) sees the lines of all four categories, none locked, in the same shape.
export const ResultCategory = z.strictObject({
  category: ScoreCategory,
  score: z.int().min(0).max(100),
  flagged_count: z.int().min(0),
  locked: z.boolean(),
});
export type ResultCategory = z.infer<typeof ResultCategory>;

// The job or project a line belongs to, as a short label such as "Product Designer at Acme".
// Built in code from the entry's own heading line above it, never by the AI. Left out when the
// entry has no clear heading, and on lines outside an experience or project entry.
export const ROLE_LABEL_MAX_LENGTH = 80;
const RoleLabel = z.string().min(1).max(ROLE_LABEL_MAX_LENGTH);

// A flagged line of a category the caller may see. index and index_in_section place it on the
// CV (from 0). autofixable (30 Nov): always true, since every flagged line can be AutoFixed (a
// line Gradea flags, AutoFix fixes; a failure is only a technical one). It stays so the contract
// the frontend already reads does not change.
export const FlaggedLine = z.strictObject({
  line_id: z.string(),
  section: CvSection,
  index: z.int().min(0),
  index_in_section: z.int().min(0),
  text: z.string(),
  role: RoleLabel.optional(),
  issue: LineIssue,
  reason: z.string(),
  autofixable: z.boolean(),
});
export type FlaggedLine = z.infer<typeof FlaggedLine>;

// An ATS issue in the file itself, sent only when ats_formatting is the open category. It marks
// no CV line.
export const FlaggedFileIssue = z.strictObject({
  issue: FileIssue,
  reason: z.string(),
});
export type FlaggedFileIssue = z.infer<typeof FlaggedFileIssue>;

// The line detail of one category the caller may see (30 Nov): its flagged lines, the file's own
// ATS issues (ats_formatting only) and its one-sentence summary, as for the open category below.
export const CategoryLineDetail = z.strictObject({
  category: ScoreCategory,
  lines: z.array(FlaggedLine),
  file_issues: z.array(FlaggedFileIssue),
  summary: z.string().min(1).nullable(),
});
export type CategoryLineDetail = z.infer<typeof CategoryLineDetail>;

// Where a Magic Write bullet goes (1 Dec): under the job or project `entry_id` (an entry of the
// CV, see MagicWriteResponse `placements`), right after the CV line `after_line_id` (that
// entry's last line). Several bullets after the same line come in the order they were approved.
export const BulletPlacement = z.strictObject({
  entry_id: z.string().min(1),
  after_line_id: z.string().min(1),
});
export type BulletPlacement = z.infer<typeof BulletPlacement>;

// One approved change in the working copy (30 Nov, B3 Changes made). The original CV is never
// changed. AutoFix: `text` is shown in place of the line `line_id`, whose own text stays as it
// is in `cv`; `placement` is null. Magic Write (1 Dec): `text` is a new bullet, `line_id` is its
// own id (never a CV line's), and it is shown at `placement`; one approved in place of its line
// (4 Dec) is like AutoFix: `line_id` is that CV line, `placement` null, and `category` the flag it
// fixed. Add to Skills (3 Dec): `line_id` is
// the skills line, and `text` is that line's whole text in the working copy (its AutoFix
// rewrite if any, with every keyword added and not undone); every skills_add change of a line
// carries the same text, so show it in place of the line. `change_id` is what
// POST /api/scan/:id/changes/:changeId/undo takes. `category` (1 Dec): for AutoFix, the category
// whose flag the change fixed (the one asked for, or the one the server picked), so the screen can
// lower that category's count; the server's own scores and counts never change. The same for a
// Magic Write bullet that replaced its flagged line (4 Dec). Null for a new Magic Write line, for
// a Job-specific line to tailor and for changes made before it was stored. `keyword`
// (3 Dec): for Add to Skills, the missing keyword the change added, as the scan names it (its main
// name), so the screen can tell which keyword is already added after a reload; null for every other
// change.
export const ChangeSource = z.enum(["autofix", "magic_write", "skills_add"]);
export type ChangeSource = z.infer<typeof ChangeSource>;
export const WorkingCopyChange = z.strictObject({
  change_id: z.string().min(1),
  line_id: z.string().min(1),
  source: ChangeSource,
  text: z.string().min(1),
  placement: BulletPlacement.nullable(),
  category: ScoreCategory.nullable(),
  keyword: z.string().min(1).nullable(),
});
export type WorkingCopyChange = z.infer<typeof WorkingCopyChange>;

// One line of the CV panel, in document order. It is the person's own CV, so every line is sent
// on every tier, with its personal details as written. `flagged` is true only for a flagged line
// of the open category once line detail is done; a line flagged only in a locked category is
// never marked, so the panel never shows what a locked category found (PRD Section 12.1).
export const CvLineKind = z.enum(["heading", "bullet", "text"]);
export type CvLineKind = z.infer<typeof CvLineKind>;
export const CvPanelLine = z.strictObject({
  line_id: z.string(),
  section: CvSection,
  index_in_section: z.int().min(0),
  kind: CvLineKind,
  text: z.string(),
  role: RoleLabel.optional(),
  flagged: z.boolean(),
});
export type CvPanelLine = z.infer<typeof CvPanelLine>;

// The lines grouped by section, each run of lines in one section as one group, in CV order.
export const CvPanelSection = z.strictObject({
  section: CvSection,
  lines: z.array(CvPanelLine).min(1),
});
export type CvPanelSection = z.infer<typeof CvPanelSection>;

// Checks the CV passes, verified in code from the stored CV with no AI call (PRD Section 12.1).
// Ids only: the wording is in the frontend. A check that cannot be verified, or that a kept
// flagged line contradicts, is never listed.
//   contact_details_present    an email and a phone number in the contact lines
//   standard_section_headings  every section after the contact lines opens with a heading on the
//                              standard list (src/config/section-headings.ts)
//   consistent_date_format     two or more dated roles, all in one date style
//   every_role_has_dates       every job in experience has a start date
export const PassedCheck = z.enum([
  "contact_details_present",
  "standard_section_headings",
  "consistent_date_format",
  "every_role_has_dates",
]);
export type PassedCheck = z.infer<typeof PassedCheck>;

export const ScanResultResponse = z.strictObject({
  scan_session_id: z.string(),
  // The scan's own status (scoring of the overview), as on GET /api/scan/:id/status.
  status: ScanStatus,
  failure: ScanFailure.nullable(),
  career_level_used: CareerLevel.nullable(),
  // Null and empty until the overview is scored.
  overall_score: z.int().min(0).max(100).nullable(),
  categories: z.array(ResultCategory),
  line_detail: z.strictObject({
    status: ScanStatus,
    // The open category, once scored: the lowest scoring with at least one flagged issue (ties
    // in the fixed category order), or the lowest scoring when none has one (zero lines).
    category: ScoreCategory.nullable(),
    // Only the open category's lines, only once line detail is done.
    lines: z.array(FlaggedLine),
    // The file's own ATS issues (22 Nov), only when ats_formatting is the open category and line
    // detail is done; empty otherwise. Each one also counts in that category's flagged_count,
    // except thin_cv, a message only.
    file_issues: z.array(FlaggedFileIssue),
    // One short plain sentence about the open category's flagged lines, from the same line
    // detail answer, once line detail is done. Null when that category has no flagged line or
    // the server's checks dropped it. A locked category never has one.
    summary: z.string().min(1).nullable(),
    // Every category the caller may see, once line detail is done (empty before), in the fixed
    // category order: Free only the open category, PRO all four (30 Nov). The open category's
    // entry holds the same lines, file issues and summary as the fields above.
    categories: z.array(CategoryLineDetail),
  }),
  // The whole CV for the CV panel, once the overview is scored (empty before).
  cv: z.array(CvPanelSection),
  // Once line detail is done (empty before).
  passed_checks: z.array(PassedCheck),
  // The approved changes in the working copy, oldest first, once the overview is scored (empty
  // before). The person's own changes, on every tier.
  working_copy: z.array(WorkingCopyChange),
  // True once a signed-in Free user's lifetime AutoFix try is spent (30 Nov, FR-25): a try is
  // spent only when a checked draft is stored and shown, the AutoFix route's own rule. Always
  // false on PRO. Sent from the first answer, before scoring. The one other version of that same
  // line may still be left (C3); the AutoFix route decides.
  autofix_trial_used: z.boolean(),
  // Seconds to wait before asking again while the overview or line detail is still running;
  // null once both are settled. Also sent as the Retry-After header.
  retry_after: z.int().min(1).nullable(),
});
export type ScanResultResponse = z.infer<typeof ScanResultResponse>;

// GET /api/scan/:id/result for a Job-specific scan (PRD Section 12.2). Signed-in owner only. The
// Relevancy Score, and what the job asks for in four groups, matched or missing. Tier gating is
// done here, never in the browser: Free gets the counts and the matched keywords, and `missing` is
// empty with missing_locked true, so a missing keyword's name or reason is never sent.
//
// Keyword details (3 Dec, C2 Keyword breakdown): found in code from the CV and the job
// description, with no AI call, so every quote is the CV's or the job's own words. jd_quote is
// the first job description sentence that has the keyword, cut to about 200 characters around it
// with "…" where text was left out; null (and mention_count 0) when the job words it differently.
// mention_count is how many times the job description says it.
export const CvQuote = z.strictObject({
  // The CV line's id in `cv`, and its text as in the CV.
  line_id: z.string(),
  text: z.string().min(1),
});
export type CvQuote = z.infer<typeof CvQuote>;
export const MatchedKeywordDetail = z.strictObject({
  keyword: z.string().min(1),
  jd_quote: z.string().min(1).nullable(),
  mention_count: z.int().min(0),
  // The CV line that shows it; null when it runs from one line into the next.
  cv_quote: CvQuote.nullable(),
});
export type MatchedKeywordDetail = z.infer<typeof MatchedKeywordDetail>;
// A place on the CV a missing keyword could go (C2 "Where it could fit on your CV"). A skills
// group is a "Design:" line of the skills area, or a line with no label there; skills_section is
// the whole area when it is one flat list; role and project are an experience or projects entry.
export const FitPlaceKind = z.enum(["skills_group", "skills_section", "role", "project"]);
export type FitPlaceKind = z.infer<typeof FitPlaceKind>;
export const FitPlace = z.strictObject({
  id: z.string().min(1),
  // Ready to show: "Skills section, Build and tools", "Your Tools section", "Your role at Acme".
  label: z.string().min(1),
  kind: FitPlaceKind,
  // The skills area's own name as the CV writes it ("Tools"); null on a role or project, or when
  // the area has no heading.
  section_name: z.string().min(1).nullable(),
  // The target: a skills place names the CV line to add to, a role or project names its entry
  // (an entry_id of PlacementTarget). Exactly one of the two is set.
  line_id: z.string().nullable(),
  entry_id: z.string().nullable(),
  // True on exactly one place, which is listed first.
  best_fit: z.boolean(),
});
export type FitPlace = z.infer<typeof FitPlace>;
export const MissingKeyword = z.strictObject({
  keyword: z.string().min(1),
  // Two short plain sentences: what the job asks for, and how to show it if the person has it.
  reason: z.string().min(1),
  jd_quote: z.string().min(1).nullable(),
  mention_count: z.int().min(0),
  // Best fit first: the skills groups (or the flat skills list), then up to two roles or
  // projects. Empty when the CV has neither.
  fit_places: z.array(FitPlace),
});
export type MissingKeyword = z.infer<typeof MissingKeyword>;
export const JobKeywordGroup = z.strictObject({
  group: KeywordGroup,
  matched_count: z.int().min(0),
  missing_count: z.int().min(0),
  matched: z.array(z.string().min(1)),
  // The matched keywords again, in the same order, with their details (3 Dec), on every tier.
  matched_details: z.array(MatchedKeywordDetail),
  missing: z.array(MissingKeyword),
});
export type JobKeywordGroup = z.infer<typeof JobKeywordGroup>;
// Lines to tailor for this job (26 Nov, FR-36), in the four keyword groups. A line is named by its
// id in `cv`, with a reason of two short plain sentences. Free sees the lines of the first group, in
// the fixed order, that has any; the others are locked and carry only their count, like the missing
// keywords. A reason Free sees never names a missing keyword. autofixable (30 Nov) is always
// true, as on a General flagged line.
export const TailorLine = z.strictObject({
  line_id: z.string(),
  reason: z.string().min(1),
  autofixable: z.boolean(),
});
export type TailorLine = z.infer<typeof TailorLine>;
export const JobTailorGroup = z.strictObject({
  group: KeywordGroup,
  line_count: z.int().min(0),
  locked: z.boolean(),
  lines: z.array(TailorLine),
});
export type JobTailorGroup = z.infer<typeof JobTailorGroup>;
export const JobResultResponse = z.strictObject({
  // Only a Job-specific result has this field, so the two result shapes are told apart by it.
  scan_type: z.literal("smart_target"),
  scan_session_id: z.string(),
  status: ScanStatus,
  failure: ScanFailure.nullable(),
  career_level_used: CareerLevel.nullable(),
  // Null and empty until the scan is scored.
  relevancy_score: z.int().min(0).max(100).nullable(),
  // One short plain sentence beside the score. It never names a missing keyword.
  summary: z.string().min(1).nullable(),
  // Every group, in the fixed order of KeywordGroup, once scored.
  keyword_groups: z.array(JobKeywordGroup),
  missing_locked: z.boolean(),
  // Every group, in the fixed order of KeywordGroup, once scored (empty before).
  tailor_groups: z.array(JobTailorGroup),
  // The whole CV for the CV panel, once the scan is scored (empty before), built as for General.
  // Nothing is flagged in a Job-specific result, so every line has flagged false.
  cv: z.array(CvPanelSection),
  // The approved changes in the working copy (30 Nov), the same shape and rules as on a General
  // result: oldest first, once scored (empty before), on every tier.
  working_copy: z.array(WorkingCopyChange),
  // As on a General result: true once a Free user's lifetime AutoFix try is spent.
  autofix_trial_used: z.boolean(),
  retry_after: z.int().min(1).nullable(),
  // The job description saved with the scan (3 Dec, the C2 "Job description" row), owner only.
  // PRO only: FR-36 gives Free the score, the counts, the matched keywords and one group of lines,
  // and the text would show the locked missing keywords. Null for Free and until the scan is scored.
  job_description: z.string().nullable(),
});
export type JobResultResponse = z.infer<typeof JobResultResponse>;

// POST /api/scan/general. A multipart form (not JSON) with exactly one file field and these
// text fields. The file is a PDF or DOCX of at most CV_FILE_MAX_BYTES; the server decides the
// type from the file's content, not its name.
export const CV_FILE_MAX_BYTES = 2 * 1024 * 1024;
export const SCAN_UPLOAD_FILE_FIELD = "file";
export const ScanUploadFields = z.strictObject({
  // Optional. A guest chooses it on the signup wall; a signed-in user defaults to their stored
  // level, and this override applies to this scan only (FR-24).
  career_level: z.preprocess(trim, CareerLevel).optional(),
  // Required for guests when the bot check is on. Signed-in users skip it.
  bot_token: BotToken,
  // In place of the file (26 Nov, FR-28, the General / Job-specific switch): the
  // scan_session_id of an earlier scan by the same person, whose stored CV is used again.
  // Exactly one of the file and this. A guest also sends that scan's token in
  // GUEST_TOKEN_HEADER. Another person's scan, an expired one or an unknown id is 404 not_found.
  scan_session_id: z.preprocess(trim, ScanIdParams.shape.id).optional(),
  // Re-score my working copy (1 Dec, FR-39), PRO only: "true" scores the scan named in
  // scan_session_id as it is with its approved changes (AutoFix rewrites and placed Magic Write
  // bullets), with no upload. Needs scan_session_id and no file (else validation_failed). A guest is
  // 401 not_signed_in and a Free user 403 pro_required, before the scan is looked at. It is one
  // scan like any other; the original CV is never changed and the file is not checked again, so the
  // new scan has no ATS file issues. Leaving it out, or "false", is an ordinary scan.
  use_working_copy: z
    .preprocess(trim, z.enum(["true", "false"]))
    .transform((value) => value === "true")
    .optional(),
});
export type ScanUploadFields = z.input<typeof ScanUploadFields>;

// POST /api/scan/smart-target (Job-specific scan). The same form and the same one file, with the
// pasted job description as one more text field. Line ends are made plain, control characters and
// the space around the text are removed, and then its length is checked.
export const JOB_DESCRIPTION_MIN_LENGTH = 100;
export const JOB_DESCRIPTION_MAX_LENGTH = 15_000;
export const JobDescription = z
  .string({ error: "job_description_required" })
  .transform((text) =>
    text
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
      .trim(),
  )
  .pipe(
    z
      .string()
      .min(1, { error: "job_description_required", abort: true })
      .min(JOB_DESCRIPTION_MIN_LENGTH, { error: "job_description_too_short" })
      .max(JOB_DESCRIPTION_MAX_LENGTH, { error: "job_description_too_long" }),
  );
// The job description is required (job_description_required) except on a working-copy re-score,
// where leaving it out uses the one kept with the named Job-specific scan; a General scan named
// there keeps none, so one must be sent.
export const SmartTargetUploadFields = ScanUploadFields.extend({
  job_description: JobDescription.optional(),
});
export type SmartTargetUploadFields = z.input<typeof SmartTargetUploadFields>;

// 201. `guest` is set only for an upload without a login: the token is shown this once and is
// sent back in GUEST_TOKEN_HEADER to claim the scan after signup, before `expires_at`.
export const ScanUploadResponse = z.strictObject({
  scan_session_id: z.string(),
  guest: z.strictObject({ token: z.string(), expires_at: z.iso.datetime() }).nullable(),
});
export type ScanUploadResponse = z.infer<typeof ScanUploadResponse>;

// ---- Feedback (D4, SRS Section 4) -----------------------------------------------------------

// POST /api/feedback. Guests and signed-in users. `message` is required; the server also refuses
// one longer than its limit (FEEDBACK_MESSAGE_MAX_LENGTH, about 2,000 characters) with
// feedback_message_too_long. `page` is the screen it was sent from, from a fixed list. The
// message is never logged and never sent back. Answers 201 { ok: true }.
export const FeedbackPage = z.enum([
  "upload",
  "processing",
  "results_general",
  "results_job_specific",
  "dashboard",
  "history",
  "billing",
  "profile",
  "other",
]);
export type FeedbackPage = z.infer<typeof FeedbackPage>;
export const FeedbackMessage = z
  .string({ error: "feedback_message_required" })
  .transform((text) =>
    text
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
      .trim(),
  )
  .pipe(z.string().min(1, { error: "feedback_message_required" }));
export const FeedbackRequest = z.strictObject({
  message: FeedbackMessage,
  page: FeedbackPage.optional(),
  // Required for guests when the bot check is on. Signed-in users skip it.
  bot_token: BotToken,
});
export type FeedbackRequest = z.input<typeof FeedbackRequest>;
export const FeedbackResponse = OkResponse;
export type FeedbackResponse = z.infer<typeof FeedbackResponse>;

// ---- Job description from a link (A1, 26 Nov, SRS Section 4) -------------------------------

// POST /api/job/read-link. Guests and signed-in users. The server reads the job post at `link`
// (an https link on an allowed job board) and answers with its text, for the paste box, where
// the person checks it; the scan itself is still POST /api/scan/smart-target with that text.
// Nothing is stored, and the link and the text are never logged. A link that is not a link is
// 400 job_link_invalid, a site not on the list 422 job_link_not_supported, and any other failure
// 422 job_link_unreadable; an error never carries the link or the page.
export const JOB_LINK_MAX_LENGTH = 2_048;
export const JobLinkRequest = z.strictObject({
  link: z.preprocess(
    trim,
    z
      .string({ error: "job_link_invalid" })
      .min(1, { error: "job_link_invalid" })
      .max(JOB_LINK_MAX_LENGTH, { error: "job_link_invalid" }),
  ),
  // Required for guests when the bot check is on. Signed-in users skip it.
  bot_token: BotToken,
});
export type JobLinkRequest = z.input<typeof JobLinkRequest>;
// 200. `job_description` is 100 to 15,000 characters, cleaned as a pasted one is. `cut` is true
// when the page had more and the text was cut at a line end, so the screen can ask the person to
// check it.
export const JobLinkResponse = z.strictObject({
  job_description: z.string().min(JOB_DESCRIPTION_MIN_LENGTH).max(JOB_DESCRIPTION_MAX_LENGTH),
  cut: z.boolean(),
});
export type JobLinkResponse = z.infer<typeof JobLinkResponse>;

// ---- AutoFix (C3 to C6, 29 Nov, PRD Section 13, SRS Section 4) -----------------------------

// The scan and one of its flagged lines: a General scan's flagged line, or a Job-specific scan's
// line to tailor, that the caller may see (a Free user: only the open category or group).
export const AutoFixParams = z.strictObject({
  id: ScanIdParams.shape.id,
  lineId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
});
export type AutoFixParams = z.infer<typeof AutoFixParams>;

// POST /api/scan/:id/autofix/:lineId. Signed-in owner only. An empty body asks for a draft. Draft
// first (18 Dec, code-built): when the line needs a detail the CV does not give, the draft is the
// original line with up to three blank parts placed by code (AutoFixPart), each with its question,
// answered in one round at /answers. A line that needs no missing detail gets a full rewrite. Gradea asks about a line once: after its questions were shown, or after
// it kept the line as it is, a later run never has questions, and when no safe stronger line can
// be written without them the answer is kept_original (200), not an error. `add_fact` true
// ("Add a fact", started by the person) reopens the questions once per line; 409
// autofix_add_fact_used the second time. `facts` (older screens) is still accepted: what the
// person typed, used as written and never added to. Asking again for a line that already has a
// draft gives another version (C4 "Try another version"); the earlier draft is then closed. 403
// autofix_trial_used when a Free user has no try left, 409 autofix_line_changed when the line is
// already changed in the working copy, 409 scan_not_scored before the line detail is done, 503
// autofix_failed when the AI could not be reached or answered wrongly. 404 not_found for any line
// the caller cannot see, or that no category flagged.
export const AUTOFIX_FACT_MAX_LENGTH = 300;
export const AUTOFIX_FACTS_MAX = 3;
// `category` (30 Nov, General scans only, ignored on a Job-specific one): which of the line's
// flags to fix, as PRO sees a line's flags in every category. Without it, the first flag the
// caller may see that AutoFix can fix. 404 not_found when the line has no flag the caller may see
// in that category.
// The link words AutoFix asks an address for (1 Dec), one box each, keyed by site.
export const AutoFixLinkKey = z.enum(["github", "linkedin", "behance", "portfolio", "website"]);
export type AutoFixLinkKey = z.infer<typeof AutoFixLinkKey>;
export const AUTOFIX_LINK_MAX_LENGTH = 200;
// `links` (1 Dec): the answer to the address boxes of a line flagged link_without_address, one
// address per box key, used instead of `facts` (sending `facts` for that line, or `links` for
// any other, is validation_failed). An empty box is skipped and its word stays as written; when
// every box is empty the answer is 400 autofix_link_required. Each address is trimmed and kept as
// typed: no spaces, a domain with a dot, an optional path, with or without https:// and www.
// Otherwise 400 autofix_link_invalid with `field` set to that box's key. A key that was not asked
// for is validation_failed.
export const AutoFixRequest = z.strictObject({
  facts: z
    .array(
      z.preprocess(
        cleanTrim,
        z.string().min(1).max(AUTOFIX_FACT_MAX_LENGTH).refine(factTextOk, "validation_failed"),
      ),
    )
    .min(1)
    .max(AUTOFIX_FACTS_MAX)
    .optional(),
  links: z
    // Cleaned by the one general rule, as every other answer (ninth review, 18 Dec), after a
    // link with a bidi control character is refused (tenth review, 18 Dec).
    .partialRecord(
      AutoFixLinkKey,
      z
        .string()
        .refine((value) => !hasBidiControls(value))
        .transform((value) => cleanTypedText(value).trim())
        .pipe(z.string().max(AUTOFIX_LINK_MAX_LENGTH)),
    )
    .optional(),
  category: ScoreCategory.optional(),
  add_fact: z.literal(true).optional(),
});
export type AutoFixRequest = z.input<typeof AutoFixRequest>;

// The kinds of missing detail an AutoFix draft may ask for (18 Dec, code-built draft first,
// docs/screens/autofix-magic-write-questions-dev-notes.md decision 2). Each has a fixed template
// owned by code, carrying no claim: a number goes before a word of the line, a time period is
// "for {answer}", a team size "in a team of {answer}", and a percentage "by {answer}", only right
// after a word that already says a result. A result (18 Dec, follow-up) is ", {answer}" at the end
// of the line, in the person's own typed words, with no choices. The blanks are structure
// (AutoFixPart), never characters in the text.
export const AUTOFIX_BLANK_KINDS = [
  "number",
  "percentage",
  "time_period",
  "team_size",
  "result",
] as const;
export const AutoFixBlankKind = z.enum(AUTOFIX_BLANK_KINDS);
export type AutoFixBlankKind = z.infer<typeof AutoFixBlankKind>;

// One normalisation for blank-like text, by a general rule (18 Dec). Blanks are structure now, so
// this only refuses text that looks like a blank or a fill-in, in every input (typed facts,
// answers, choices, Magic Write facts) and in all provider text (validate-output.ts), and backs
// up the download guard.
// 1. NFKC, then every invisible or format character (Unicode category Cf: zero-width space, soft
//    hyphen, word joiner, BOM and the rest) is removed.
// 2. Any open, close, initial or final punctuation (categories Ps, Pe, Pi, Pf: brackets of every
//    script, guillemets, corner brackets and curly quotes) counts as a bracket, and so do < >.
// 3. Blank-like: a marker word (number, percentage, time period, team size) inside any bracket,
//    in any case or spacing, or with any symbol right against it on both sides (◁number▷,
//    |number|); or a fill-in line: three or more underscores, dots or middle dots, two or more
//    dashes, hashes, asterisks or question marks in a row, or a question mark on its own.

export function plainForm(text: string): string {
  return text.normalize("NFKC").replace(/\p{Cf}/gu, "");
}

// The plain form with every bracket made a plain [ or ].
export function bracketForm(text: string): string {
  return plainForm(text)
    .replace(/[\p{Ps}\p{Pi}<]/gu, "[")
    .replace(/[\p{Pe}\p{Pf}>]/gu, "]");
}

const MARKER_WORDS: ReadonlySet<string> = new Set([
  "number",
  "percentage",
  "timeperiod",
  "teamsize",
]);
const MARKER_WITH_SYMBOLS =
  /[^\p{L}\p{N}\s](?:number|percentage|time[\s_-]?period|team[\s_-]?size)[^\p{L}\p{N}\s]/iu;
const FILL_IN_LINE =
  /(?:[_‗▁]\s*){3,}|(?:\.\s*){3,}|…|(?:[·•∙]\s*){3,}|[-‐‑‒–—―]{2,}|#{2,}|\*{2,}|\?{2,}|(?:^|\s)\?(?:\s|$)/u;

// True when the text holds anything that looks like a blank or a fill-in line.
export function isBlankLike(text: string): boolean {
  const form = bracketForm(text);
  if (FILL_IN_LINE.test(form) || MARKER_WITH_SYMBOLS.test(form)) return true;
  return (form.match(/\[[^[\]]*\]/g) ?? []).some((segment) =>
    MARKER_WORDS.has(
      segment
        .slice(1, -1)
        .toLowerCase()
        .replace(/[\s_-]+/g, ""),
    ),
  );
}

// A bracket other than the plain ( ) [ ] { } and the curly quotes a phone keyboard types. Never
// allowed in a draft or typed text, blank or not (18 Dec review): it can only hide something.
export function hasOddBracket(text: string): boolean {
  return /[\p{Ps}\p{Pe}\p{Pf}\p{Pi}]/u.test(plainForm(text).replace(/[()[\]{}‘’“”]/g, ""));
}

// Typed text (facts) may hold no odd bracket and nothing blank-like.
function typedTextOk(text: string): boolean {
  return !hasOddBracket(text) && !isBlankLike(text);
}

// A word's core: the word without the quotes and brackets around it or its closing punctuation.
function tokenCore(token: string): string {
  return token.replace(/^[("'“‘]+/u, "").replace(/[)"'”’.,;:!?]+$/u, "");
}

// Fillers (fifth review, 18 Dec), refused in every typed fact (AutoFix and Magic Write) and every
// answer to a blank, since each can reach a line: a control or invisible character (a line break,
// a tab), an underscore, a run of one symbol (==, ~~; but C++ and a web address's // are fine), a
// run of one letter three times or more, the words tbd, tba, tbc, n/a, na, n.a., none, unknown,
// nil and null, a lone symbol or dash, a single letter on its own other than a, A and I, and one
// letter repeated (xx, XXX). In a typed result (eighth review, 18 Dec) none, unknown, nil and null
// are refused only as the whole answer: inside a longer result they are the person's own words
// ("which made unknown risks visible"). The placeholder fillers stay refused anywhere.
const PLACEHOLDER_FILLER = /(?<![\p{L}\p{N}])(?:tb[dac]|n\/a|n\.a\.?|na)(?![\p{L}\p{N}])/iu;
const WORD_FILLER = /(?<![\p{L}\p{N}])(?:none|unknown|nil|null)(?![\p{L}\p{N}])/iu;
function fillerIn(text: string, result = false): boolean {
  const plain = plainForm(text);
  if (/[\p{Cc}\p{Cf}]/u.test(text) || plain.includes("_")) return true;
  if (/([^\p{L}\p{N}\s+/])\1/u.test(plain) || /(\p{L})\1{2,}/iu.test(plain)) return true;
  if (PLACEHOLDER_FILLER.test(plain)) return true;
  if (
    result
      ? WORD_FILLER.test(tokenCore(plain.trim())) && !/\s/u.test(plain.trim())
      : WORD_FILLER.test(plain)
  ) {
    return true;
  }
  return plain
    .split(/\s+/)
    .filter((token) => token !== "")
    .some((token) => {
      const core = tokenCore(token);
      return (
        (!/[\p{L}\p{N}]/u.test(token) && token !== "&") ||
        (/^\p{L}$/u.test(core) && !["a", "A", "I"].includes(core)) ||
        /^(\p{L})\1+$/iu.test(core)
      );
    });
}

// A typed fact: no odd bracket, nothing blank-like and no filler.
function factTextOk(text: string, result = false): boolean {
  return typedTextOk(text) && !fillerIn(text, result);
}

// An answer to a blank (18 Dec) goes into the line whole, so it is held tighter than a fact: on
// top of the fact rules, no full-width letter or digit, no square, curly or angle bracket, no run
// of three spaces, no word mixing Latin with Cyrillic or Greek letters, nothing with no letter or
// digit at all, nothing starting with # or ?, and no x, xx or xxx.
const PLACEHOLDER_WORD = /(?<![\p{L}\p{N}])x{1,3}(?![\p{L}\p{N}])/iu;
// `result`: the text is a typed result, so none, unknown, nil and null count as fillers only alone.
export function answerTextOk(text: string, result = false): boolean {
  const plain = plainForm(text);
  return (
    factTextOk(text, result) &&
    !/[\uFF01-\uFF5E]/u.test(text) &&
    !/[[\]{}<>]/.test(plain) &&
    !/\s{3,}/.test(text) &&
    /[\p{L}\p{N}]/u.test(plain) &&
    !/(?:^|\s)[#?]/u.test(plain) &&
    !PLACEHOLDER_WORD.test(plain) &&
    !text
      .split(/\s+/)
      .some(
        (word) =>
          /\p{Script=Latin}/u.test(word) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(word),
      )
  );
}

// The shape each kind of blank takes (fourth and fifth reviews, 18 Dec): a tapped choice or a
// typed answer goes into the line only if it is one of these and nothing else, so a choice or an
// answer can never carry a title, a company, a result or any other claim, and only within a
// believable size. AI choices that do not fit are dropped (lib/ai/autofix.ts); a typed answer
// that does not fit is 400 (scan/autofix.ts). One trailing full stop is allowed and trimmed.
// - time_period: a number or number word with day, week, month or year, 1 day to 50 years.
// - team_size: a number or number word, optionally with people, staff or members, 2 to 10,000.
// - percentage: a number with % or percent, 1 to 100.
// - number: a number or number word, 1 to 1,000,000.
// Each may start with about, around, over, under, nearly, almost, more than, less than or up to.
// Number words must read as one number: "a thousand" and "twenty-five" do, a bare "thousand",
// "dozen" or "five five five" do not.
const NUMBER_WORD =
  "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|" +
  "fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|" +
  "ninety|hundred|thousand|million|billion|dozen)";
const DIGITS = "(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?\\+?";
const WORDS = `(?:(?:a|an)\\s+)?${NUMBER_WORD}(?:[\\s-]+(?:and\\s+)?${NUMBER_WORD})*`;
const AMOUNT = `(?:${DIGITS}|${WORDS})`;
const QUALIFIER =
  "(?:(?:about|around|over|under|nearly|almost|more\\s+than|less\\s+than|up\\s+to)\\s+)?";
type AmountKind = Exclude<AutoFixBlankKind, "result">;
const KIND_SHAPES: Record<AmountKind, RegExp> = {
  time_period: new RegExp(
    `^${QUALIFIER}(?<amount>${AMOUNT}|a|an)\\s+(?<unit>day|week|month|year)s?(?<half>\\s+and\\s+a\\s+half)?$`,
    "iu",
  ),
  team_size: new RegExp(
    `^${QUALIFIER}(?<amount>${AMOUNT})(?:\\s+(?:people|staff|members))?$`,
    "iu",
  ),
  percentage: new RegExp(
    `^${QUALIFIER}(?<amount>\\d+(?:\\.\\d+)?)\\s?(?:%|percent|per\\s+cent)$`,
    "iu",
  ),
  number: new RegExp(`^${QUALIFIER}(?<amount>${AMOUNT})$`, "iu"),
};
const KIND_LIMITS: Record<AmountKind, [number, number]> = {
  time_period: [1, 50 * 365],
  team_size: [2, 10_000],
  percentage: [1, 100],
  number: [1, 1_000_000],
};
const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
const ONES: ReadonlyMap<string, number> = new Map(
  [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
  ].map((word, value) => [word, value]),
);
const TENS: ReadonlyMap<string, number> = new Map(
  ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"].map(
    (word, index) => [word, (index + 2) * 10],
  ),
);
const SCALES: ReadonlyMap<string, number> = new Map([
  ["thousand", 1_000],
  ["million", 1_000_000],
  ["billion", 1_000_000_000],
]);

// The value of number words, or null when they do not read as one number.
function wordsValue(text: string): number | null {
  const tokens = text
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((token) => token !== "");
  let total = 0;
  let current = 0;
  let last: "start" | "a" | "one" | "ten" | "hundred" | "scale" | "and" = "start";
  for (const [index, token] of tokens.entries()) {
    const one = ONES.get(token);
    const ten = TENS.get(token);
    const scale = SCALES.get(token);
    if (token === "a" || token === "an") {
      if (index !== 0) return null;
      current = 1;
      last = "a";
    } else if (token === "and") {
      if (last !== "hundred" && last !== "scale") return null;
      last = "and";
    } else if (last === "a" && token !== "hundred" && token !== "dozen" && scale === undefined) {
      return null;
    } else if (one !== undefined) {
      if (last === "one" || (last === "ten" && one >= 10)) return null;
      current += one;
      last = "one";
    } else if (ten !== undefined) {
      if (last === "one" || last === "ten") return null;
      current += ten;
      last = "ten";
    } else if (token === "hundred" || token === "dozen") {
      if (current === 0 || last === "hundred") return null;
      current *= token === "hundred" ? 100 : 12;
      last = "hundred";
    } else if (scale !== undefined) {
      if (current === 0) return null;
      total += current * scale;
      current = 0;
      last = "scale";
    } else {
      return null;
    }
  }
  return last === "and" || last === "a" ? null : total + current;
}

function amountValue(amount: string): number | null {
  if (/^(?:a|an)$/i.test(amount)) return 1;
  if (/^\d/.test(amount)) return Number(amount.replace(/[,+]/g, ""));
  return wordsValue(amount);
}

// The answer as it goes into the line: trimmed, single spaces, one trailing full stop removed.
export function kindAnswer(text: string): string {
  return text.trim().replace(/\s+/g, " ").replace(/\.$/, "");
}

// A result (18 Dec, follow-up on the keep fallback): the person's own short text, 3 to 80
// characters, one line, at least one letter, no filler, placeholder, bracket or control character
// (answerTextOk), with a leading comma or full stop trimmed. It goes into the line as typed.
export const AUTOFIX_RESULT_MIN_LENGTH = 3;
export const AUTOFIX_RESULT_MAX_LENGTH = 80;
// The most a typed answer may hold in a request; the route holds each kind to its own length.
export const AUTOFIX_TYPED_MAX_LENGTH = 200;

// The answer as it goes into its blank: kindAnswer, and for a result also no leading comma or
// full stop (the template adds the comma) and no closing , ; : ! ? or full stops (sixth review,
// 18 Dec), so the line's own ending is its only mark: never "time,." or "time!.".
export function blankAnswer(kind: AutoFixBlankKind, text: string): string {
  const answer = kindAnswer(text);
  return kind === "result"
    ? withoutLeadingStop(answer)
        .replace(/[\s,;:!?.]+$/u, "")
        .trim()
    : answer;
}

// A typed result that means "not sure" removes its unit, as the Not sure chip does (eighth review,
// 18 Dec). Only the whole answer counts, after tidying (case, accents, apostrophes, spaces and
// punctuation ignored): one of these phrases, each at most six words. "not sure which saved time"
// or "which won a Not Sure award" is a real result.
const NOT_SURE_PHRASES: ReadonlySet<string> = new Set([
  "not sure",
  "im not sure",
  "i am not sure",
  "not really sure",
  "unsure",
  "i dont know",
  "dont know",
  "i do not know",
  "do not know",
  "dunno",
  "idk",
  "no idea",
  "i have no idea",
  "no clue",
  "i have no clue",
  "not certain",
  "im not certain",
  "i am not certain",
  "cant remember",
  "i cant remember",
  "cannot remember",
  "i cannot remember",
  "cant say",
  "cannot say",
  "i cannot say",
  "not known",
  "no answer",
  "nope",
  "not applicable",
  "nothing",
  "none",
  "nil",
  "n/a",
  "na",
  "n a",
  "unknown",
  "skip",
  "for example",
  "for instance",
  "eg",
  "e g",
  // Ninth review (18 Dec).
  "not too sure",
  "dont remember",
  "i dont remember",
  "i forget",
  "no data",
  "not available",
  "hard to say",
  "nah",
  "pass",
  "no comment",
  "maybe",
  "not yet known",
  "dunno lol",
  "for ex",
  "for eg",
  "for e g",
]);
// Words that may follow a phrase and leave it a phrase ("i don't know yet", "no idea really").
const SOFTENERS =
  /(?: (?:yet|really|sorry|honestly|tbh|now|for now|right now|at all|at the moment))+$/u;
// An answer that starts with one of these is the example, never a result: "eg" and "e.g." only as
// the whole answer or its start, never inside a real result ("met the deadline, e.g. Q3").
// "for ex" and "for eg" too (ninth review, 18 Dec). An opener followed by "of" is a real result
// ("for example of good practice the audit cited it"), and "for ex-clients" is a word, not "for ex".
const EXAMPLE_OPENERS = [
  "for example",
  "for instance",
  "for ex",
  "for eg",
  "for e g",
  "eg",
  "e g",
] as const;
// The example's own verb said another way, read as the example's verb, so "which grew bookings by
// 30%" is a copy of "which increased bookings by 30%" (ninth review, 18 Dec).
const SAME_VERBS: ReadonlyMap<string, string> = new Map([
  ["grew", "increased"],
  ["raised", "increased"],
  ["boosted", "increased"],
  ["lifted", "increased"],
]);
// Words that end the head of an example's phrase: "increased bookings" in "increased bookings by
// 30%", "saved the team" in "saved the team two hours a week".
const HEAD_ENDS: ReadonlySet<string> = new Set(
  "by for to in of with on at from one two three four five six seven eight nine ten".split(" "),
);

// The tidy form: NFKC, accents off, lower case, apostrophes off, anything but letters, digits and
// a slash made a single space.
function notSureForm(text: string): string {
  return plainForm(text)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`]/gu, "")
    .replace(/[^\p{L}\p{N}/]+/gu, " ")
    .trim();
}
function opensWithExample(form: string, text: string): boolean {
  const joined = form.replace(/ /gu, "");
  if (/^[^\p{L}\p{N}]*for\s+ex-/iu.test(text)) return false;
  const opener = EXAMPLE_OPENERS.find((word) => form === word || form.startsWith(`${word} `));
  if (opener !== undefined) return !form.startsWith(`${opener} of `);
  return (
    (joined.startsWith("forexample") && !joined.startsWith("forexampleof")) ||
    (joined.startsWith("forinstance") && !joined.startsWith("forinstanceof"))
  );
}
// The form used to compare with the example: "percent" or "per cent" after a number read as the %
// the tidy form drops, and the example's verb said another way read as that verb.
function copyForm(text: string): string {
  return notSureForm(text)
    .replace(/(\d) (?:per ?cent|pct)\b/gu, "$1")
    .split(" ")
    .map((word) => SAME_VERBS.get(word) ?? word)
    .join(" ");
}
// The words of a phrase without a leading "which".
function phraseWords(form: string): string[] {
  const words = form.split(" ").filter((word) => word !== "");
  return words[0] === "which" ? words.slice(1) : words;
}
// Whether `answer` is a clear copy of one phrase of the example: all of it, its head (the words
// before its first preposition or number), or its last two words or more.
function copiesPhrase(answer: readonly string[], phrase: readonly string[]): boolean {
  const text = answer.join(" ");
  const headLength = phrase.findIndex((word) => HEAD_ENDS.has(word) || /\d/u.test(word));
  const head = phrase.slice(0, headLength < 0 ? phrase.length : headLength);
  const suffix = phrase.slice(phrase.length - answer.length);
  return (
    answer.length > 0 &&
    (text === phrase.join(" ") ||
      (head.length >= 2 && text === head.join(" ")) ||
      (answer.length >= 2 && text === suffix.join(" ")))
  );
}

// A not sure phrase, or text starting with "for example", "for instance" or "eg": the request lets
// it through to the route's not sure check, whatever its length or fillers.
export function typedNotSure(text: string): boolean {
  const form = notSureForm(text);
  return NOT_SURE_PHRASES.has(form.replace(SOFTENERS, "")) || opensWithExample(form, text);
}
// A typed result that is the Not sure chip: typedNotSure, text holding the whole example, or the
// example's phrases or a clear copy of most of one ("which increased bookings", "increased
// bookings by 30") when that is all the answer holds. Sharing a few words with the example is fine ("which increased bookings by
// 25%", "which saved the team two hours").
export function resultNotSure(text: string, helperText: string): boolean {
  if (typedNotSure(text)) return true;
  const helper = copyForm(helperText);
  const opener = EXAMPLE_OPENERS.find((word) => helper.startsWith(`${word} `));
  const example = (opener === undefined ? helper : helper.slice(opener.length)).trim();
  const form = copyForm(text);
  if (example !== "" && form.includes(example)) return true;
  const phrases = example.split(" or ").map((phrase) => phraseWords(phrase.trim()));
  const pieces = form.split(" or ").map((piece) => phraseWords(piece.trim()));
  return pieces.every((piece) => phrases.some((phrase) => copiesPhrase(piece, phrase)));
}

// What a typed result may not hold (sixth review, 18 Dec), on top of answerTextOk: a link, a web
// address or an email, a phone number or any run of 7 or more digits (a thousands comma is fine),
// a word over 30 characters, a letter of any script but Latin (CVs are English only), an
// unbalanced bracket or quote, and placeholder-like words.
const RESULT_WORD_MAX_LENGTH = 30;
const LINK =
  /(?:https?:\/\/|www\.|@|\b[\p{L}\p{N}-]+\.(?:com|org|net|io|co|ng|uk|dev|app|ai|me|info|biz)\b)/iu;
const PHONE = /\+?\d[\d\s().-]{5,}\d/u;
const RESULT_PLACEHOLDER = /\b(?:insert|placeholder|your result|x{3,})\b/iu;
function balanced(text: string): boolean {
  let depth = 0;
  for (const match of text.matchAll(/[()]/gu)) {
    depth += match[0] === "(" ? 1 : -1;
    if (depth < 0) return false;
  }
  const count = (mark: RegExp) => (text.match(mark) ?? []).length;
  return depth === 0 && count(/"/gu) % 2 === 0 && count(/“/gu) === count(/”/gu);
}
function resultTextOk(answer: string): boolean {
  const phone = PHONE.exec(answer)?.[0];
  return (
    !LINK.test(answer) &&
    !/\d{7,}/u.test(answer) &&
    (phone === undefined || (phone.match(/\d/g) ?? []).length < 7) &&
    answer.split(/\s+/).every((word) => word.length <= RESULT_WORD_MAX_LENGTH) &&
    !/(?!\p{Script=Latin})\p{L}/u.test(answer) &&
    balanced(answer) &&
    !RESULT_PLACEHOLDER.test(answer)
  );
}

// A leading comma or full stop before a word is dropped (", which saved time"), never one before a
// digit (".5 years").
export function withoutLeadingStop(text: string): string {
  return text.trim().replace(/^(?:[,.]+\s*)+(?=\p{L})/u, "");
}
const trimAnswer = (value: unknown) =>
  typeof value === "string" ? withoutLeadingStop(cleanTypedText(value)) : value;

export function answerFitsKind(kind: AutoFixBlankKind, text: string): boolean {
  if (kind === "result") {
    const answer = blankAnswer(kind, text);
    return (
      !/[\r\n\t]/u.test(text) &&
      answer.length >= AUTOFIX_RESULT_MIN_LENGTH &&
      answer.length <= AUTOFIX_RESULT_MAX_LENGTH &&
      /\p{L}/u.test(answer) &&
      answerTextOk(answer, true) &&
      resultTextOk(answer)
    );
  }
  const match = KIND_SHAPES[kind].exec(plainForm(kindAnswer(text)));
  const amount = match?.groups?.amount;
  if (amount === undefined) return false;
  const value = amountValue(amount);
  if (value === null || !Number.isFinite(value)) return false;
  const unit = match?.groups?.unit?.toLowerCase();
  const size =
    kind === "time_period"
      ? (value + (match?.groups?.half === undefined ? 0 : 0.5)) * (UNIT_DAYS[unit ?? ""] ?? 0)
      : value;
  const [low, high] = KIND_LIMITS[kind];
  return size >= low && size <= high;
}

// A placeholder in a line (fourth and fifth reviews, 18 Dec), the one shared check for provider
// text (validate-output.ts), the AutoFix and Magic Write approve guards and both download guards:
// curly braces, angle brackets, an underscore, a placeholder in round brackets ("(amount)",
// "(insert number)"), a lone symbol (other than & - – — / + · •), a single letter other than a, A
// and I, one letter repeated (xx, XXX), and the words tbd, tba, tbc, n/a, na, n.a., insert and
// placeholder. The one exception is a single capital letter or a roman numeral the person's CV
// lines have (`cvLines`): "X" the platform, "C" and "R" the languages, "Engineer II". Typed facts
// and answers can hold neither (fillerIn), so they never open the exception. A lone symbol may
// stay only as often as the line being changed (`ownLine`) already has it, so a date fix keeps
// "Developer | Rudratek | 2021"'s own separators, but a "|" from another CV line never comes in.
const LONE_SYMBOLS_OK: ReadonlySet<string> = new Set(["&", "-", "–", "—", "/", "+", "·", "•"]);
const PLACEHOLDER_TOKENS: ReadonlySet<string> = new Set([
  "tbd",
  "tba",
  "tbc",
  "n/a",
  "na",
  "n.a",
  "insert",
  "placeholder",
]);
const BRACKETED_PLACEHOLDER =
  /\(\s*(?:insert\s+)?(?:amount|number|count|name|date|value|figure|n|num|qty|quantity|company|role|title|year|years|time\s*period|team\s*size|percentage|x+)\s*\)/iu;
const ROMAN_NUMERAL =
  /^(?=[IVXLCDM]+$)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/u;

export function placeholderIn(
  text: string,
  cvLines: readonly string[] = [],
  ownLine = "",
): boolean {
  const plain = plainForm(text);
  if (/[{}<>_]/.test(plain) || BRACKETED_PLACEHOLDER.test(plain)) return true;
  const own = new Set(
    cvLines
      .flatMap((line) => plainForm(line).split(/\s+/).map(tokenCore))
      .filter((core) => /^\p{Lu}$/u.test(core) || ROMAN_NUMERAL.test(core)),
  );
  // The lone symbols the line being changed already has, each as many times as it has it.
  const symbolsLeft = new Map<string, number>();
  for (const token of plainForm(ownLine).split(/\s+/)) {
    if (token !== "" && !/[\p{L}\p{N}]/u.test(token)) {
      symbolsLeft.set(token, (symbolsLeft.get(token) ?? 0) + 1);
    }
  }
  return plain
    .split(/\s+/)
    .filter((token) => token !== "")
    .some((token) => {
      const core = tokenCore(token);
      if (!/[\p{L}\p{N}]/u.test(token)) {
        if (LONE_SYMBOLS_OK.has(token)) return false;
        const left = symbolsLeft.get(token) ?? 0;
        symbolsLeft.set(token, left - 1);
        return left <= 0;
      }
      if (PLACEHOLDER_TOKENS.has(core.toLowerCase())) return true;
      if (/^\p{L}$/u.test(core) && !["a", "A", "I"].includes(core)) return !own.has(core);
      if (/^(\p{L})\1+$/iu.test(core)) return !own.has(core);
      return false;
    });
}

export const AUTOFIX_BLANKS_MAX = 3;
export const AUTOFIX_CHOICES_MAX = 5;
export const AUTOFIX_CHOICE_MAX_LENGTH = 40;
export const AUTOFIX_LABEL_MAX_LENGTH = 80;
export const AUTOFIX_ANSWER_MAX_LENGTH = 40;

// One part of an AutoFix draft (18 Dec, code-built draft first). A text part is the original
// line's own text, exactly as written. A blank part is one missing detail: `blank_kind` picks the
// fixed template, `lead` is its fixed words before the answer ("" for a number, "for", "in a team
// of", "by", "," for a result), `label` a short question and `choices` up to five answers to tap,
// none for a result, which is typed only. `helper_text` (a result only) is fixed example wording
// from Gradea's content, shown under the question and never put into the line. "Not sure" and
// typed text are always allowed. An answer goes in whole; "Not sure" or no answer removes the
// whole unit. A draft with any blank part has no draft_text and can never be approved, put in the
// working copy or downloaded (422 draft_has_blanks).
export const AutoFixTextPart = z.strictObject({
  kind: z.literal("text"),
  text: z.string().min(1),
});
// The blank without the choices rule, for lib/ai to extend (Zod cannot extend a refined object).
export const AutoFixBlankPartBase = z.strictObject({
  kind: z.literal("blank"),
  id: z.string().min(1).max(16),
  blank_kind: AutoFixBlankKind,
  lead: z.string(),
  label: z.string().min(1).max(AUTOFIX_LABEL_MAX_LENGTH),
  choices: z.array(z.string().min(1).max(AUTOFIX_CHOICE_MAX_LENGTH)).max(AUTOFIX_CHOICES_MAX),
  allow_not_sure: z.literal(true),
  allow_typed: z.literal(true),
  helper_text: z
    .string()
    .min(1)
    .max(AUTOFIX_LABEL_MAX_LENGTH * 2)
    .optional(),
});
export const AutoFixBlankPart = AutoFixBlankPartBase.refine(
  // A result has no choices; every other kind has at least one.
  (part) => (part.blank_kind === "result" ? part.choices.length === 0 : part.choices.length > 0),
  "choices",
);
export type AutoFixBlankPart = z.infer<typeof AutoFixBlankPart>;
export const AutoFixPart = z.discriminatedUnion("kind", [AutoFixTextPart, AutoFixBlankPart]);
export type AutoFixPart = z.infer<typeof AutoFixPart>;

export const AutoFixStatus = z.enum(["draft", "approved", "rejected"]);
export type AutoFixStatus = z.infer<typeof AutoFixStatus>;

// One AutoFix change. `draft_text` always passed the never-fabricate check; it is null while
// the draft has a blank part (18 Dec), as the line is only assembled once every blank is
// resolved. `in_working_copy` is true while it is approved: the working copy shows it in place
// of the line, and the original CV is never changed.
export const AutoFixChange = z.strictObject({
  change_id: z.string().min(1),
  line_id: z.string().min(1),
  original_text: z.string().min(1),
  draft_text: z.string().min(1).nullable(),
  status: AutoFixStatus,
  in_working_copy: z.boolean(),
});
export type AutoFixChange = z.infer<typeof AutoFixChange>;

// A draft (C4), the code-asked address boxes (the only question outcome, 1 Dec), or the line
// kept as it is (18 Dec). A draft's `parts` (18 Dec) are the line to show, in order: one text
// part holding draft_text for a draft with no blank, or the original line with up to three blank
// parts placed by code. `free_tries_left` is for a Free user's trial: 1 after the
// first draft (one other version left), 0 after that; null on PRO. A draft with blanks and the
// answers that fill it are one try. kept_original: no safe stronger line could be written
// without more facts; `message` says so in plain words and `can_add_fact` is true while "Add a
// fact" is still open for the line. Nothing is stored and no try is spent.
export const AutoFixResponse = z.discriminatedUnion("outcome", [
  z.strictObject({
    outcome: z.literal("draft"),
    change: AutoFixChange,
    free_tries_left: z.int().min(0).nullable(),
    parts: z.array(AutoFixPart).min(1),
  }),
  z.strictObject({
    outcome: z.literal("kept_original"),
    line_id: z.string().min(1),
    message: z.string().min(1),
    can_add_fact: z.boolean(),
  }),
  z.strictObject({
    outcome: z.literal("question"),
    line_id: z.string().min(1),
    question: z.string().min(1),
    // For a line flagged link_without_address (1 Dec), and a Job-specific line to tailor with such
    // words: one address box per link word with no address, in line order. `key` is what `links`
    // is keyed by; `label` is the word as written in the CV. Asked by code, with no AI call. Since
    // 18 Dec the AI never asks a question on its own: its questions sit under a draft.
    fields: z
      .array(z.strictObject({ key: AutoFixLinkKey, label: z.string().min(1) }))
      .min(1)
      .optional(),
  }),
]);
export type AutoFixResponse = z.infer<typeof AutoFixResponse>;

// POST /api/scan/:id/autofix/:lineId/respond. Signed-in owner only. "approve" writes the draft to
// the working copy ("Use this version"); "reject" closes it. Repeating the same decision answers
// the change as it is. 409 autofix_draft_closed for a change decided the other way or replaced;
// 409 autofix_line_changed when another change of the line is already approved.
export const AutoFixRespondRequest = z.strictObject({
  change_id: z.string().regex(/^[a-z0-9]{1,64}$/),
  decision: z.enum(["approve", "reject"]),
});
export type AutoFixRespondRequest = z.input<typeof AutoFixRespondRequest>;
export const AutoFixRespondResponse = z.strictObject({ change: AutoFixChange });
export type AutoFixRespondResponse = z.infer<typeof AutoFixRespondResponse>;

// POST /api/scan/:id/autofix/:lineId/answers (18 Dec). Signed-in owner only. The answers to the
// blanks of the open draft `change_id` of this line, in one round, by blank id: a tapped choice
// (one of its `choices`, exactly), typed text (at most 40 characters, or 80 for a result, nothing
// blank-like, no bracket, invisible character or placeholder), or not_sure. A blank left out is empty. Code
// builds the line, with no AI call: each answer goes whole into its blank's fixed template, and a
// not_sure or empty blank removes its whole unit; nothing is reworded. The answer is a draft with
// no blank (the draft with blanks is closed), or kept_original when no unit is left. It spends no
// further try, except that on Free a draft made while PRO follows the main route's trial rules.
// 409 autofix_draft_closed when the draft is no longer open, 400 validation_failed for a draft
// with no blank, an unknown blank id, a blank answered twice or a choice that is not one of its
// own.
export const AutoFixAnswer = z.discriminatedUnion("type", [
  z.strictObject({
    blank_id: z.string().min(1).max(16),
    type: z.literal("choice"),
    value: z.preprocess(
      cleanTrim,
      z.string().min(1).max(AUTOFIX_ANSWER_MAX_LENGTH).refine(answerTextOk, "validation_failed"),
    ),
  }),
  z.strictObject({
    blank_id: z.string().min(1).max(16),
    type: z.literal("text"),
    // Up to AUTOFIX_RESULT_MAX_LENGTH and the text rules; the route holds every kind but a result
    // to AUTOFIX_ANSWER_MAX_LENGTH. A typed not sure phrase or text with "for example" (sixth
    // review, 18 Dec) passes here, up to AUTOFIX_TYPED_MAX_LENGTH, so the route can treat it as
    // the Not sure chip on a result blank; on any other kind the route refuses it.
    value: z.preprocess(
      trimAnswer,
      z
        .string()
        .min(1)
        .max(AUTOFIX_TYPED_MAX_LENGTH)
        .refine(
          (value) =>
            typedNotSure(value) ||
            (value.length <= AUTOFIX_RESULT_MAX_LENGTH && answerTextOk(value, true)),
          "validation_failed",
        ),
    ),
  }),
  z.strictObject({ blank_id: z.string().min(1).max(16), type: z.literal("not_sure") }),
]);
export type AutoFixAnswer = z.input<typeof AutoFixAnswer>;
export const AutoFixAnswersRequest = z.strictObject({
  change_id: z.string().regex(/^[a-z0-9]{1,64}$/),
  answers: z.array(AutoFixAnswer).max(AUTOFIX_BLANKS_MAX),
});
export type AutoFixAnswersRequest = z.input<typeof AutoFixAnswersRequest>;

// POST /api/scan/:id/autofix/:lineId/skip (18 Dec, "Skip this line"). Signed-in owner only, no
// body, no AI call. Remembers the line as skipped, so Gradea does not ask about it again, and
// closes its open draft. Skipping again answers the same.
export const AutoFixSkipResponse = z.strictObject({
  line_id: z.string().min(1),
  skipped: z.literal(true),
});
export type AutoFixSkipResponse = z.infer<typeof AutoFixSkipResponse>;

// GET /api/scan/:id/autofix/lines (18 Dec). Signed-in owner only. What AutoFix remembers about
// each line of the scan it has dealt with: asked (its questions were shown, or it was kept as it
// is), skipped, and whether "Add a fact" is still open. Lines never touched are not listed.
export const AutoFixLineState = z.strictObject({
  line_id: z.string().min(1),
  asked: z.boolean(),
  skipped: z.boolean(),
  can_add_fact: z.boolean(),
});
export type AutoFixLineState = z.infer<typeof AutoFixLineState>;
export const AutoFixLinesResponse = z.strictObject({ lines: z.array(AutoFixLineState) });
export type AutoFixLinesResponse = z.infer<typeof AutoFixLinesResponse>;

// POST /api/scan/:id/changes/:changeId/undo (30 Nov, B3 Changes made). Signed-in owner only, no
// body. Takes the change out of the working copy, so the line shows its original text again; the
// change itself is kept as history (approved, in_working_copy false), and the original CV is
// never changed. Undoing a change already undone answers it as it is. 409 change_not_applied for
// a draft or a rejected version; 404 not_found for any change that is not the caller's.
export const UndoChangeParams = z.strictObject({
  id: ScanIdParams.shape.id,
  changeId: z.string().regex(/^[a-z0-9]{1,64}$/),
});
export type UndoChangeParams = z.infer<typeof UndoChangeParams>;
// ---- Magic Write (C8, C9, 1 Dec, PRD Section 13, SRS Section 4) ----------------------------

// An optional answer of the C8 form: trimmed, and an empty box counts as not given.
export const MAGIC_WRITE_FACT_MAX_LENGTH = 300;
export const MAGIC_WRITE_KEYWORD_MAX_LENGTH = 100;
const optionalFact = z.preprocess(
  (value) => (typeof value === "string" && cleanTrim(value) === "" ? undefined : cleanTrim(value)),
  z
    .string()
    .min(1)
    .max(MAGIC_WRITE_FACT_MAX_LENGTH)
    .refine((text) => factTextOk(text), "validation_failed")
    .optional(),
);

// The C8 form: what they did (required), when, how big and what changed (optional). Used as
// written and never added to.
export const MagicWriteFacts = z.strictObject({
  what: z.preprocess(
    cleanTrim,
    z.string().min(1).max(MAGIC_WRITE_FACT_MAX_LENGTH).refine(factTextOk, "validation_failed"),
  ),
  when: optionalFact,
  scale: optionalFact,
  outcome: optionalFact,
});
export type MagicWriteFacts = z.input<typeof MagicWriteFacts>;

// Where Magic Write was started from: the side rail, the weak-area card (B3 PRO), a missing
// keyword (Job-specific), or AutoFix's "I don't know" (C5).
export const MagicWriteEntryPoint = z.enum([
  "rail",
  "weak_area",
  "missing_keyword",
  "autofix_unknown",
]);
export type MagicWriteEntryPoint = z.infer<typeof MagicWriteEntryPoint>;

// POST /api/scan/:id/magic-write. Signed-in owner only, PRO only (403 pro_required on Free,
// before any AI call; no trial). General and Job-specific scans, once scored (409
// scan_not_scored before). `keyword` only with entry_point missing_keyword: a hint, used in the
// bullet only when the facts say it, never added as a fact. `line_id` is the flagged line it
// starts from: required with entry_point autofix_unknown, optional with weak_area (4 Dec), never
// with rail or missing_keyword. It must be a line of this scan's CV (404 not_found otherwise); its
// text is also a source of the check, and the bullet replaces it by default (`replaces` in the
// answer). `category` (4 Dec), only with `line_id` on a General scan: which of the line's flags
// the bullet fixes (404 not_found when the line has no flag there); without it, the line's first
// flag. Any other mix is 400 validation_failed. With `line_id`, two checks in code (4 Dec): typed
// facts that say nothing the line does not (no new number, date, scale or outcome) are 422
// magic_write_same_as_line before any AI call, and a bullet that is almost the line again is 422
// magic_write_no_improvement; neither stores a bullet or counts toward fair use. Asking again
// gives another version and closes the earlier open bullet of the scan. 503 magic_write_failed
// when no safe bullet could be written; nothing is stored.
// `place_id` (3 Dec, C2 Missing, Role picked): only with missing_keyword and `keyword`, which
// must then be a missing keyword of this scored Job-specific scan (400 keyword_not_missing), and
// the id of one of its role or project places (400 place_not_found). The bullet is for that entry:
// its dates are used as "when" (the CV's own words), so `facts.when` is not accepted with it (400
// validation_failed); "what" is required and the rest optional, and suggested_entry_id is that
// entry. "Where does this go?" can still be changed on approve.
export const MagicWriteRequest = z.strictObject({
  facts: MagicWriteFacts,
  entry_point: MagicWriteEntryPoint,
  keyword: z.preprocess(trim, z.string().min(1).max(MAGIC_WRITE_KEYWORD_MAX_LENGTH)).optional(),
  line_id: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,64}$/)
    .optional(),
  place_id: z.string().min(1).max(80).optional(),
  category: ScoreCategory.optional(),
});
export type MagicWriteRequest = z.input<typeof MagicWriteRequest>;

// One Magic Write bullet. `draft_text` always passed the never-fabricate check. Once approved
// as a new line, `placement` is set; once approved in place of its line (4 Dec, mode replace),
// `replaced_line_id` is that CV line's id and `placement` null. Both are kept after an Undo.
// `in_working_copy` is true while it is approved and not undone.
export const MagicWriteChange = z.strictObject({
  change_id: z.string().min(1),
  draft_text: z.string().min(1),
  status: AutoFixStatus,
  in_working_copy: z.boolean(),
  placement: BulletPlacement.nullable(),
  replaced_line_id: z.string().min(1).nullable(),
});
export type MagicWriteChange = z.infer<typeof MagicWriteChange>;

// ---- Add to Skills (3 Dec, C2 Keyword breakdown, SRS Section 4) -----------------------------
// A missing keyword added by Gradea's code (no AI call) to a line of the skills area. `keyword` is
// the word added, as the job writes it; `line_id` the skills line. `in_working_copy` is false once
// undone.
export const SkillsAddChange = z.strictObject({
  change_id: z.string().min(1),
  line_id: z.string().min(1),
  keyword: z.string().min(1),
  in_working_copy: z.boolean(),
});
export type SkillsAddChange = z.infer<typeof SkillsAddChange>;

// POST /api/scan/:id/add-to-skills. Signed-in owner only, PRO only (403 pro_required on Free).
// `keyword` is a missing keyword of this scored Job-specific scan as the result shows it (or one
// of its names), 400 keyword_not_missing otherwise; `place_id` is one of its skills places
// (skills_group or skills_section) in `fit_places`, 400 place_not_found otherwise. The server
// finds both again from what is stored. The keyword (its main name, for a title with
// alternatives) is added at the end of that line, after the line's own separator (", " when it
// has none), and goes straight into the working copy as a skills_add change, shown in Changes
// made and taken out by Undo. A line that already has it is left alone: `added` false and
// `change` null. No AI call, not counted toward fair use and never paused; no re-score.
// 409 scan_read_only on a saved copy. `text` is the line's whole text in the working copy now.
export const AddToSkillsRequest = z.strictObject({
  keyword: z.preprocess(trim, z.string().min(1).max(MAGIC_WRITE_KEYWORD_MAX_LENGTH)),
  place_id: z.string().min(1).max(80),
});
export type AddToSkillsRequest = z.input<typeof AddToSkillsRequest>;
export const AddToSkillsResponse = z.strictObject({
  added: z.boolean(),
  change: SkillsAddChange.nullable(),
  line_id: z.string().min(1),
  text: z.string().min(1),
});
export type AddToSkillsResponse = z.infer<typeof AddToSkillsResponse>;

// The undo route answers an AutoFix change, a Magic Write bullet (1 Dec) or an added skill
// (3 Dec), each in its own shape.
export const UndoChangeResponse = z.strictObject({
  change: z.union([AutoFixChange, MagicWriteChange, SkillsAddChange]),
});
export type UndoChangeResponse = z.infer<typeof UndoChangeResponse>;

// A job or project of the CV a bullet can go under (C8 "Where does this go?"), in CV order.
// Its title, organization and dates are the CV's own text.
export const PlacementTarget = z.strictObject({
  entry_id: z.string().min(1),
  section: z.enum(["experience", "projects"]),
  title: z.string().min(1),
  organization: z.string().min(1).nullable(),
  start_date: z.string().min(1).nullable(),
  end_date: z.string().min(1).nullable(),
});
export type PlacementTarget = z.infer<typeof PlacementTarget>;

// The bullet (C8 Draft ready), every place it can go, and the one picked for the dropdown
// (`suggested_entry_id`): the entry of the line it was started from, else the first entry whose
// dates cover the years typed in "when", else null. Empty `placements` means the CV has no job
// or project to put it under: it can only be copied. `replaces` (4 Dec): the line it was started
// from (entry points weak_area with a line, and autofix_unknown), with its text in the working
// copy now; approving replaces that line by default. Null for rail and missing_keyword, which
// always add a new line.
export const ReplacedLine = z.strictObject({
  line_id: z.string().min(1),
  text: z.string(),
});
export type ReplacedLine = z.infer<typeof ReplacedLine>;
export const MagicWriteResponse = z.strictObject({
  change: MagicWriteChange,
  placements: z.array(PlacementTarget),
  suggested_entry_id: z.string().min(1).nullable(),
  replaces: ReplacedLine.nullable(),
});
export type MagicWriteResponse = z.infer<typeof MagicWriteResponse>;

export const MagicWriteRespondParams = z.strictObject({
  id: ScanIdParams.shape.id,
  changeId: z.string().regex(/^[a-z0-9]{1,64}$/),
});
export type MagicWriteRespondParams = z.infer<typeof MagicWriteRespondParams>;

// POST /api/scan/:id/magic-write/:changeId/respond. Signed-in owner only, PRO only. "approve"
// ("Add to my CV") puts the bullet in the working copy; "reject" closes it. `mode` (4 Dec), with
// approve only: "replace" shows the bullet in place of the line it was started from, like an
// AutoFix change (the default for a bullet with `replaces`; 400 validation_failed for one without,
// and with an `entry_id`; 409 autofix_line_changed when that line already has a change in the
// working copy); "add" (the default for rail and missing_keyword) adds it as a new line under
// `entry_id`, required then and an entry of this scan's CV (400 validation_failed otherwise).
// Repeating the same decision answers the bullet as it is. 409 magic_write_draft_closed for a
// bullet decided the other way or replaced. No AI call.
export const MagicWriteMode = z.enum(["replace", "add"]);
export type MagicWriteMode = z.infer<typeof MagicWriteMode>;
export const MagicWriteRespondRequest = z.strictObject({
  decision: z.enum(["approve", "reject"]),
  entry_id: z.string().min(1).max(64).optional(),
  mode: MagicWriteMode.optional(),
});
export type MagicWriteRespondRequest = z.input<typeof MagicWriteRespondRequest>;
export const MagicWriteRespondResponse = z.strictObject({ change: MagicWriteChange });
export type MagicWriteRespondResponse = z.infer<typeof MagicWriteRespondResponse>;

// ---- Usage (SRS Section 7) ------------------------------------------------------------------

// One allowance for this month. limit and remaining are null on an active PRO plan (no monthly
// counter). remaining is never below 0.
export const UsageAllowance = z.strictObject({
  used: z.int().min(0),
  limit: z.int().min(0).nullable(),
  remaining: z.int().min(0).nullable(),
});
export type UsageAllowance = z.infer<typeof UsageAllowance>;

// GET /api/usage. Signed-in only, for the caller's own account. The current calendar month in
// Lagos time, counted exactly as the scan limit counts it. reset_at is the 1st of next month,
// 00:00 Lagos time. Never cached.
// pause_until (1 Dec, FR-29): set while a PRO user is paused by the fair-use limit, the time they
// can keep going (the D2 banner shows it in the person's own time, with no numbers); null
// otherwise, and always null on Free. While it is set, new scans, re-score, AutoFix and Magic
// Write answer 429 fair_use_paused; reading results, approve, reject and Undo still work.
export const UsageResponse = z.strictObject({
  general: UsageAllowance,
  job_specific: UsageAllowance,
  reset_at: z.iso.datetime(),
  pause_until: z.iso.datetime().nullable(),
});
export type UsageResponse = z.infer<typeof UsageResponse>;

// ---- Dashboard (SRS Section 4, PRD Section 15, F1) ------------------------------------------

// A scored scan as the dashboard shows it (3 Dec). score is the General overall score or the
// Job-specific relevancy score. Never any CV text, job description or file name.
// scan_session_id is set only for a PRO user, and only while the scan can still be opened (kept
// under 12 months, its content not removed); it is always null for Free, whose rows are a score
// log only (FR-18).
export const DashboardScan = z.strictObject({
  scan_session_id: z.string().nullable(),
  scan_type: ScanType,
  score: z.int().min(0).max(100),
  scanned_at: z.iso.datetime(),
});
export type DashboardScan = z.infer<typeof DashboardScan>;

// GET /api/dashboard (3 Dec, F1). Signed-in only, for the caller's own account. Never cached.
// Only scored scans from the last 12 months count (FR-18, FR-19). A user with none gets
// latest_score null and recent_scans [] (the F1 New user state).
// latest_score.change: the latest score minus the score of the scan of the same kind just
// before it; null when there is no earlier scan of that kind.
// plan: name and renewal date are null until billing exists (Phase 7).
// usage: the same answer as GET /api/usage, plus fair_use_applies (true on PRO: the "A fair-use
// limit applies" note).
export const DashboardResponse = z.strictObject({
  latest_score: z
    .strictObject({
      scan_type: ScanType,
      score: z.int().min(0).max(100),
      scanned_at: z.iso.datetime(),
      change: z.int().nullable(),
    })
    .nullable(),
  recent_scans: z.array(DashboardScan),
  plan: z.strictObject({
    tier: z.enum(["free", "pro"]),
    plan_name: SubscriptionPlan.nullable(),
    renews_at: z.iso.datetime().nullable(),
  }),
  usage: UsageResponse.extend({ fair_use_applies: z.boolean() }),
  autofix_trial_used: z.boolean(),
  career_level: CareerLevel,
});
export type DashboardResponse = z.infer<typeof DashboardResponse>;

// ---- History and Historical Review (SRS Section 4, PRD Section 15, FR-18, FR-19, F2, F4) ------

// GET /api/history?type= (3 Dec, F2). type is all (the default), general or job_specific.
export const HistoryQuery = z.strictObject({
  type: z.enum(["all", "general", "job_specific"]).default("all"),
});
export type HistoryQuery = z.input<typeof HistoryQuery>;

// Signed-in only, the caller's own scans, never cached. Every scored scan of the chosen kind from
// the last 12 months, newest first (the list and the trend line), with the same row rules as the
// dashboard: scan_session_id only on an active PRO plan and only while the content is kept;
// Free and ended PRO get date, type and score only. change: the newest listed score against the
// scan of the same kind just before it, null with none. pro_ended: PRO access has ended (the F2
// "Your PRO has ended" banner). saved_until: 12 months after the newest scan of either kind,
// when the saved scans are deleted; null with no scans.
export const HistoryResponse = z.strictObject({
  scans: z.array(DashboardScan),
  change: z.int().nullable(),
  pro_ended: z.boolean(),
  saved_until: z.iso.datetime().nullable(),
});
export type HistoryResponse = z.infer<typeof HistoryResponse>;

// GET /api/history/:id (3 Dec, F4): one past scan as a saved copy, for an active PRO plan only
// (403 pro_required otherwise). The owner's own scan inside the 12 months with its content kept;
// anything else is 404 not_found. `result` is the results page's own answer for that scan
// (ScanResultResponse for General, JobResultResponse for Job-specific). read_only is true when the
// user has a newer finished scan: then AutoFix, Magic Write, approve, reject, Undo and Re-score
// answer 409 scan_read_only. job_description is the text saved with a Job-specific scan, null for
// General.
export const HistoricalReviewResponse = z.strictObject({
  scan_session_id: z.string(),
  scan_type: ScanType,
  scanned_at: z.iso.datetime(),
  career_level_used: CareerLevel.nullable(),
  read_only: z.boolean(),
  job_description: z.string().nullable(),
  result: z.union([ScanResultResponse, JobResultResponse]),
});
export type HistoricalReviewResponse = z.infer<typeof HistoricalReviewResponse>;

// ---- CV download (8 Dec, Phase 8, PRD Section 14, FR-16, B8) ------------------------------

// GET /api/scan/:id/download answers the file itself, not JSON: a clean CV rebuilt from the
// scan's stored content in the format of the original upload (a PDF upload gives a PDF, a Word
// upload a DOCX; never converted). The original file is never kept. Content-Type is the format's
// media type below; Content-Disposition is an attachment with a file name like
// gradea-cv-2026-12-08.pdf (the scan's date, never the person's name). Never cached.
// Errors use the one JSON error shape: 401 not_signed_in, 404 not_found (not the caller's scan),
// 409 scan_not_scored, 409 download_not_available, 429 rate_limited, 500 internal_error.
export const CvDownloadFormat = z.enum(["pdf", "docx"]);
export type CvDownloadFormat = z.infer<typeof CvDownloadFormat>;

export const CV_DOWNLOAD_MEDIA_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const satisfies Record<CvDownloadFormat, string>;

// How many approved changes the file holds, as a whole number ("0" with none). The B8 Done popup
// shows "This includes your approved changes." only when it is above 0. Exposed to the site
// through CORS, with Content-Disposition.
export const CV_DOWNLOAD_CHANGES_HEADER = "x-approved-changes";

// Set to "1" on a PDF download only when symbols the PDF font cannot draw (an emoji, a tick or a
// phone sign used as an icon) were left out of the file; absent otherwise, and never on a DOCX,
// which keeps every character. Letters, numbers, spaces and punctuation are never left out.
// Exposed to the site through CORS like x-approved-changes.
export const CV_DOWNLOAD_SKIPPED_SYMBOLS_HEADER = "x-skipped-symbols";

// ---- Billing (13 Dec, Phase 7, PRD FR-41 to FR-46 and FR-58, SRS Section 9) ------------------

export const Currency = z.enum(["NGN", "USD"]);
export type Currency = z.infer<typeof Currency>;

// The currency the person picked on the plan picker's NGN | USD switch (15 Dec, PRD FR-21).
// Optional: without it, the default for where the person is. While a plan is active it is
// ignored and the answer is in the currency that plan was paid in (PRD FR-46). Any other value
// is refused (400 validation_failed).
export const BillingCurrencyChoice = z.strictObject({ currency: Currency.optional() });
export type BillingCurrencyChoice = z.infer<typeof BillingCurrencyChoice>;

// Signed-in only. The browser chooses the plan and, optionally, the currency. The price, the
// launch offer and the dates are decided on the server (money-and-billing.md section 1).
export const BillingPlanRequest = z.strictObject({
  plan: SubscriptionPlan,
  currency: Currency.optional(),
});
export type BillingPlanRequest = z.infer<typeof BillingPlanRequest>;

// GET /api/billing/payment-status/:reference. Gradea's own payment reference.
export const BillingReferenceParams = z.strictObject({ reference: z.string().min(1).max(100) });
export type BillingReferenceParams = z.infer<typeof BillingReferenceParams>;

// GET /api/billing/plans?currency= (E1 plan picker, 14 Dec). currency: the one the prices are in,
// decided on the server: the person's choice (15 Dec), else the default for where they are, or
// while a plan is active the currency it was paid in (PRD FR-46). default_currency: the default
// for where the person is, so the NGN | USD switch starts on the right side. Amounts in kobo or
// cents.
// current_plan: the active plan, null without active PRO; renews true when it renews itself and
// the renewal is on ("Renews on"), false otherwise ("Ends on"). state per plan: available (can be
// bought); renew (the current plan, bought again: the days go on after ends_at); current (the
// current plan renews itself, so the button is a disabled "Current plan"); after_plan_ends
// (greyed "After your plan ends"). launch_offer: null unless the offer is on, has spots left and
// applies to this person (never with a plan or a past payment, never in dollars until the dollar
// prices are set); then launch_offer_price is the first-payment price on Monthly and 3-Month.
export const BillingPlanState = z.enum(["available", "renew", "current", "after_plan_ends"]);
export type BillingPlanState = z.infer<typeof BillingPlanState>;

export const BillingPlansResponse = z.strictObject({
  currency: Currency,
  default_currency: Currency,
  current_plan: z
    .strictObject({
      plan: SubscriptionPlan,
      ends_at: z.iso.datetime().nullable(),
      renews: z.boolean(),
    })
    .nullable(),
  launch_offer: z.strictObject({ spots_left: z.int().min(0), cap: z.int().min(1) }).nullable(),
  plans: z.array(
    z.strictObject({
      plan: SubscriptionPlan,
      price: z.int().min(0),
      duration_hours: z.int().min(1),
      renews_itself: z.boolean(),
      state: BillingPlanState,
      launch_offer_price: z.int().min(0).nullable(),
    }),
  ),
});
export type BillingPlansResponse = z.infer<typeof BillingPlansResponse>;

// GET /api/billing/quote?plan= (E2 Order summary). Amounts are whole numbers in the smallest unit
// of the currency (kobo, cents). The lines: plan_price; launch_offer_discount when the launch
// offer applies (null otherwise; shown as a negative amount); then total_before_fee. There is no
// fee amount: the customer pays the provider's processing fee, added on the payment page, so
// processing_fee_note is true and the page shows "A small processing fee is added on the payment
// page, depending on how you pay." is_renew: a Renew of the current plan, which starts when it
// ends (period_starts_at). renews_automatically: a dollar Monthly or 3-Month.
export const BillingQuoteResponse = z.strictObject({
  plan: SubscriptionPlan,
  currency: Currency,
  is_renew: z.boolean(),
  renews_automatically: z.boolean(),
  plan_price: z.int().min(0),
  launch_offer_discount: z.int().min(0).nullable(),
  processing_fee_note: z.literal(true),
  total_before_fee: z.int().min(0),
  period_starts_at: z.iso.datetime(),
  period_ends_at: z.iso.datetime(),
});
export type BillingQuoteResponse = z.infer<typeof BillingQuoteResponse>;

// POST /api/billing/checkout. The site sends the browser to checkout_url (the provider's page).
// reference is for E3: GET /api/billing/payment-status/:reference. PRO turns on only from the
// provider's verified webhook, never from the return to the site.
export const BillingCheckoutResponse = z.strictObject({
  reference: z.string(),
  checkout_url: z.url(),
});
export type BillingCheckoutResponse = z.infer<typeof BillingCheckoutResponse>;

// GET /api/billing/payment-status/:reference (E3). The caller's own payments only. failed: a
// payment attempt failed (the provider may let the customer try again on the same checkout).
// expired (17 Dec): the checkout closed unpaid. Neither is final: a late payment still moves it
// to success, so E3 may keep a way back to it.
export const BillingPaymentStatusResponse = z.strictObject({
  status: z.enum(["pending", "success", "failed", "expired"]),
});
export type BillingPaymentStatusResponse = z.infer<typeof BillingPaymentStatusResponse>;

// GET /api/billing/history (F6 payment history, 15 Dec). The signed-in person's own payments,
// newest first: paid ones and failed ones, never a checkout that was opened and not paid.
// amount is in kobo or cents, in the currency charged. method: card or transfer, null when the
// payment provider has not said how a naira payment was made. reference: Gradea's own payment
// reference, for a question to support.
export const BillingPaymentMethod = z.enum(["card", "transfer"]);
export type BillingPaymentMethod = z.infer<typeof BillingPaymentMethod>;

export const BillingHistoryResponse = z.strictObject({
  payments: z.array(
    z.strictObject({
      reference: z.string(),
      date: z.iso.datetime(),
      plan: SubscriptionPlan,
      amount: z.int().min(0),
      currency: Currency,
      method: BillingPaymentMethod.nullable(),
      status: z.enum(["successful", "failed"]),
    }),
  ),
});
export type BillingHistoryResponse = z.infer<typeof BillingHistoryResponse>;

// POST /api/billing/cancel-renewal (F7, dollar plans only). PRO stays until pro_until.
export const BillingCancelRenewalResponse = z.strictObject({
  renews: z.literal(false),
  pro_until: z.iso.datetime().nullable(),
});
export type BillingCancelRenewalResponse = z.infer<typeof BillingCancelRenewalResponse>;

// POST /api/billing/webhook, for the payment provider only. The answer it gets once a verified
// event is handled, including an event Gradea does not act on.
export const BillingWebhookResponse = z.strictObject({ received: z.literal(true) });
export type BillingWebhookResponse = z.infer<typeof BillingWebhookResponse>;

// ---- Analytics (PRD Section 19, analytics.md) -----------------------------------------------

// Every event name. Names are object_action (analytics.md section 1), except `$pageview`,
// which PostHog sends itself on each page load. Add a new event here first.
// The account events are sent by the backend, identified by the internal user id only.
export const AnalyticsEventName = z.enum([
  "$pageview",
  "account_signed_up",
  "account_logged_in",
  "password_reset_completed",
  "google_linked",
]);
export type AnalyticsEventName = z.infer<typeof AnalyticsEventName>;

// The only properties each event may carry. Any other property is dropped before sending.
// `satisfies` makes a missing or an extra event a type error.
export const ANALYTICS_EVENTS = {
  $pageview: [],
  account_signed_up: ["method"],
  account_logged_in: ["method"],
  password_reset_completed: [],
  google_linked: [],
} as const satisfies Record<AnalyticsEventName, readonly string[]>;

// How the person signed up or logged in.
export const AccountMethod = z.enum(["email", "google"]);
export type AccountMethod = z.infer<typeof AccountMethod>;

// The allowed values of each account event's properties. z.object drops any other property.
export const AccountEvent = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("account_signed_up"),
    properties: z.object({ method: AccountMethod }),
  }),
  z.object({
    event: z.literal("account_logged_in"),
    properties: z.object({ method: AccountMethod }),
  }),
  z.object({ event: z.literal("password_reset_completed"), properties: z.object({}) }),
  z.object({ event: z.literal("google_linked"), properties: z.object({}) }),
]);
export type AccountEvent = z.infer<typeof AccountEvent>;
