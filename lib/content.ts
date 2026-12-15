import accountLink from "../content/app/account-link.json";
import auth from "../content/app/auth.json";
import autofix from "../content/app/autofix.json";
import billing from "../content/app/billing.json";
import billingAccount from "../content/app/billing-account.json";
import dashboard from "../content/app/dashboard.json";
import deleteAccount from "../content/app/delete-account.json";
import download from "../content/app/download.json";
import fairUse from "../content/app/fair-use.json";
import feedback from "../content/app/feedback.json";
import forgotPassword from "../content/app/forgot-password.json";
import getPro from "../content/app/get-pro.json";
import googleSignup from "../content/app/google-signup.json";
import historicalReview from "../content/app/historical-review.json";
import history from "../content/app/history.json";
import jobResults from "../content/app/job-results.json";
import magicWrite from "../content/app/magic-write.json";
import planBanners from "../content/app/plan-banners.json";
import processing from "../content/app/processing.json";
import profile from "../content/app/profile.json";
import rescore from "../content/app/rescore.json";
import results from "../content/app/results.json";
import scanError from "../content/app/scan-error.json";
import sessionExpired from "../content/app/session-expired.json";
import signupWall from "../content/app/signup-wall.json";
import upload from "../content/app/upload.json";
import about from "../content/marketing/about.json";
import contactPage from "../content/marketing/contact.json";
import privacyPage from "../content/marketing/privacy.json";
import termsPage from "../content/marketing/terms.json";
import notFoundPage from "../content/marketing/not-found.json";
import comingSoonFeaturesPage from "../content/marketing/coming-soon-features.json";
import comingSoon from "../content/marketing/coming-soon.json";
import generalAnalysis from "../content/marketing/general-analysis.json";
import home from "../content/marketing/home.json";
import pricing from "../content/marketing/pricing.json";
import howItWorks from "../content/marketing/how-it-works.json";
import marketingSite from "../content/marketing/site.json";
import smartTarget from "../content/marketing/smart-target.json";
import accountMenu from "../content/shared/account-menu.json";
import contact from "../content/shared/contact.json";
import errors from "../content/shared/errors.json";
import forms from "../content/shared/forms.json";
import jobDescription from "../content/shared/job-description.json";
import socials from "../content/shared/socials.json";
import type {
  CareerLevel,
  CvSection,
  ErrorCode,
  FileIssue,
  GOOGLE_FRONTEND_PATHS,
  KeywordGroup,
  PassedCheck,
  ScanType,
  ScoreCategory,
} from "./api/shared";

/** Every content file starts with an id and a title that match the screen list. */
export type ContentFileHeader = { id: string; title: string };

// Every content file is registered here. Its type is inferred from the JSON itself, so a
// missing or misspelled key is a type error at build time (content-and-copy rule, Section 1).
const contentFiles = {
  "app/account-link": accountLink,
  "app/auth": auth,
  "app/autofix": autofix,
  "app/billing": billing,
  "app/billing-account": billingAccount,
  "app/dashboard": dashboard,
  "app/delete-account": deleteAccount,
  "app/fair-use": fairUse,
  "app/feedback": feedback,
  "app/forgot-password": forgotPassword,
  "app/download": download,
  "app/get-pro": getPro,
  "app/google-signup": googleSignup,
  "app/historical-review": historicalReview,
  "app/history": history,
  "app/job-results": jobResults,
  "app/magic-write": magicWrite,
  "app/plan-banners": planBanners,
  "app/processing": processing,
  "app/profile": profile,
  "app/rescore": rescore,
  "app/results": results,
  "app/scan-error": scanError,
  "app/session-expired": sessionExpired,
  "app/signup-wall": signupWall,
  "app/upload": upload,
  "marketing/about": about,
  "marketing/contact": contactPage,
  "marketing/privacy": privacyPage,
  "marketing/terms": termsPage,
  "marketing/not-found": notFoundPage,
  "marketing/coming-soon-features": comingSoonFeaturesPage,
  "marketing/coming-soon": comingSoon,
  "marketing/general-analysis": generalAnalysis,
  "marketing/home": home,
  "marketing/how-it-works": howItWorks,
  "marketing/pricing": pricing,
  "marketing/site": marketingSite,
  "marketing/smart-target": smartTarget,
  "shared/account-menu": accountMenu,
  "shared/contact": contact,
  "shared/errors": errors,
  "shared/forms": forms,
  "shared/job-description": jobDescription,
  "shared/socials": socials,
} satisfies Record<string, ContentFileHeader>;

/**
 * T itself when it has a string for every key in K and no other key, otherwise never, so
 * assigning a content section to it fails the type check on a missing or an extra key.
 */
export type ExactTextRecord<K extends string, T> =
  T extends Record<K, string> ? ([Exclude<keyof T, K>] extends [never] ? T : never) : never;

/** The error query values the API puts on /login after Google, for example google_failed. */
export type LoginQueryError =
  (typeof GOOGLE_FRONTEND_PATHS)[keyof typeof GOOGLE_FRONTEND_PATHS] extends infer Path
    ? Path extends `/login?error=${infer Code}`
      ? Code
      : never
    : never;

// SRS Section 12: the frontend shows its own wording for each API error code. The codes come
// from the shared API file, so a code added in gradea-backend fails here until it has wording.
const errorMessages: ExactTextRecord<ErrorCode, typeof errors.byCode> = errors.byCode;
const loginQueryErrors: ExactTextRecord<LoginQueryError, typeof auth.logIn.queryErrors> =
  auth.logIn.queryErrors;
const careerLevelOptions: ExactTextRecord<CareerLevel, typeof forms.careerLevel.options> =
  forms.careerLevel.options;
const scoreCategoryNames: ExactTextRecord<ScoreCategory, typeof signupWall.preview.categories> =
  signupWall.preview.categories;

const cvSectionNames: ExactTextRecord<CvSection, typeof results.sections> = results.sections;

const passedCheckLabels: ExactTextRecord<
  PassedCheck,
  typeof results.middleDetail.passedChecks.checks
> = results.middleDetail.passedChecks.checks;

// A file issue type added in gradea-backend fails here until it has a label.
const fileIssueLabels: ExactTextRecord<FileIssue, typeof results.middleDetail.fileIssues> =
  results.middleDetail.fileIssues;

const keywordGroupNames: ExactTextRecord<KeywordGroup, typeof jobResults.keywordMatch.groups> =
  jobResults.keywordMatch.groups;

const keywordKindNames: ExactTextRecord<KeywordGroup, typeof jobResults.keywordPopup.groups> =
  jobResults.keywordPopup.groups;

const checkingSteps: ExactTextRecord<ScanType | "unknown", typeof processing.steps.checking> =
  processing.steps.checking;

/** The name of a keyword group, for example "Hard skills" (C1 and the Job-specific wall). */
export function keywordGroupLabel(group: KeywordGroup): string {
  return keywordGroupNames[group];
}

/** One keyword's kind, for example "Hard skill" (the C2 missing keyword popup). */
export function keywordKindLabel(group: KeywordGroup): string {
  return keywordKindNames[group];
}

/** The B1 middle step for a kind of scan, or a line true of both until the server says which. */
export function checkingStepLabel(scanType: ScanType | undefined): string {
  return checkingSteps[scanType ?? "unknown"];
}

/** The label of an ATS issue in the file itself, for example "Tables" (B3 file issue cards). */
export function fileIssueLabel(issue: FileIssue): string {
  return fileIssueLabels[issue];
}

/** The line for a check the CV passes, for example "Every role has dates" (B3 Passed checks). */
export function passedCheckLabel(check: PassedCheck): string {
  return passedCheckLabels[check];
}

/** The name of a CV section, for example "Experience" (B3 flagged line cards). */
export function cvSectionName(section: CvSection): string {
  return cvSectionNames[section];
}

/** The name of a General Analysis category, for example "Brevity & Style" (PRD Section 12.1). */
export function scoreCategoryLabel(category: ScoreCategory): string {
  return scoreCategoryNames[category];
}

/** The wording for an API error code. */
export function errorMessage(code: ErrorCode): string {
  return errorMessages[code];
}

/** The wording for an error query value on /login, for example google_cancelled. */
export function loginQueryErrorMessage(code: LoginQueryError): string {
  return loginQueryErrors[code];
}

/** True when a /login ?error= value is one the API sends, so its wording exists. */
export function isLoginQueryError(value: string): value is LoginQueryError {
  return Object.hasOwn(loginQueryErrors, value);
}

/** The label for a career level, for example "Entry level" for entry. */
export function careerLevelLabel(level: CareerLevel): string {
  return careerLevelOptions[level];
}

export type ContentFileKey = keyof typeof contentFiles;
export type ContentFile<K extends ContentFileKey> = (typeof contentFiles)[K];

/** Returns the typed text for one screen, for example getContent("marketing/coming-soon"). */
export function getContent<K extends ContentFileKey>(key: K): ContentFile<K> {
  return contentFiles[key];
}

/** Every registered content file with its key, for checks and tests. */
export function listContentFiles(): Array<[ContentFileKey, ContentFileHeader]> {
  return Object.entries(contentFiles).map(([key, file]) => {
    if (!isContentFileKey(key)) {
      throw new Error(`Unknown content file key: ${key}`);
    }
    return [key, file];
  });
}

function isContentFileKey(key: string): key is ContentFileKey {
  return Object.hasOwn(contentFiles, key);
}

export type PlaceholderValues = Record<string, string | number>;

/**
 * Fills placeholders such as {price} or {date} in a content string.
 * Throws if the text names a placeholder with no value, so a half-filled sentence is never shown.
 */
export function fillPlaceholders(template: string, values: PlaceholderValues): string {
  return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing value for placeholder {${name}}.`);
    }
    return String(value);
  });
}

/**
 * Splits a content string at its placeholders and puts a value (text or an element, such as a
 * link) in each one, for example the consent line's {terms} and {privacy} links. Throws on a
 * placeholder with no value, like fillPlaceholders.
 */
export function placeholderParts<T>(
  template: string,
  values: Record<string, T>,
): Array<string | T> {
  const parts: Array<string | T> = [];
  for (const piece of template.split(/(\{[a-zA-Z][a-zA-Z0-9]*\})/)) {
    const match = /^\{([a-zA-Z][a-zA-Z0-9]*)\}$/.exec(piece);
    if (match === null) {
      if (piece !== "") parts.push(piece);
      continue;
    }
    const name = match[1] ?? "";
    const value = Object.hasOwn(values, name) ? values[name] : undefined;
    if (value === undefined) {
      throw new Error(`Missing value for placeholder {${name}}.`);
    }
    parts.push(value);
  }
  return parts;
}

/**
 * The support address, from content/shared/contact.json. The Contact, Privacy and Terms pages,
 * the billing-error link and any help text read it from here, never typed in a component.
 */
export function supportEmail(): string {
  return contact.supportEmail;
}

/** A mailto link to the support address, for example href={supportMailto()}. */
export function supportMailto(): string {
  return `mailto:${contact.supportEmail}`;
}
