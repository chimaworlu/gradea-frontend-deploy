import { DASHBOARD_PATH } from "../dashboard";
import { UPLOAD_PATH } from "../scan/upload";
import { LOGIN_PATH } from "../auth/forms";

/**
 * Where the marketing nav and footer (S1) point, in one place. The marketing pages themselves
 * come in the next Phase 9 batches; until then their links lead to paths that do not exist yet.
 */
export const MARKETING_PATHS = {
  home: "/",
  generalAnalysis: "/general-analysis",
  smartTarget: "/smart-target",
  howItWorks: "/how-it-works",
  pricing: "/pricing",
  about: "/about",
  contact: "/contact",
  earn: "/earn",
  privacy: "/privacy",
  terms: "/terms",
  comingSoon: "/coming-soon",
} as const;

/**
 * The one "site live" flag: false until the marketing site is linked to the app (Marketing dev
 * notes, "Temporary until the app is linked"; G7 notes, "Behaviour"). While false, every product
 * button (Log in, Get started, the upload box, Match my CV, Get PRO, Start free and the final
 * CTAs) goes to Contact, Contact shows the "opening soon" note, and the nav makes no session
 * request, so it always shows the logged-out version. Turning it on changes nothing else.
 */
export const MARKETING_APP_LINKED = false;

/** Get started: the upload page (A1, PRD Section 24) once linked, Contact until then. */
export function getStartedPath(linked: boolean = MARKETING_APP_LINKED): string {
  return linked ? UPLOAD_PATH : MARKETING_PATHS.contact;
}

/** Log in: the log in page once linked, Contact until then. */
export function logInPath(linked: boolean = MARKETING_APP_LINKED): string {
  return linked ? LOGIN_PATH : MARKETING_PATHS.contact;
}

/**
 * Get PRO: the dashboard once linked, where a signed-in user upgrades, until the plan picker
 * (Phase 7) has its own address; Contact until then.
 */
export function getProPath(linked: boolean = MARKETING_APP_LINKED): string {
  return linked ? DASHBOARD_PATH : MARKETING_PATHS.contact;
}

export { DASHBOARD_PATH };

/** Which nav link is the current page (S1 "current page" state), if any. */
export type NavCurrent = "product" | "howItWorks" | "pricing" | undefined;

export function navCurrent(pathname: string): NavCurrent {
  if (pathname === MARKETING_PATHS.generalAnalysis || pathname === MARKETING_PATHS.smartTarget) {
    return "product";
  }
  if (pathname === MARKETING_PATHS.howItWorks) return "howItWorks";
  if (pathname === MARKETING_PATHS.pricing) return "pricing";
  return undefined;
}

/**
 * Where the new homepage (G1) lives until launch. G12 (coming soon) stays at / while
 * HOMEPAGE_AT_ROOT is false; switching it to true draws G1 at / and sends /home there.
 */
export const HOMEPAGE_PREVIEW_PATH = "/home";
export const HOMEPAGE_AT_ROOT = false;
