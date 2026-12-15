import type { AuthUser } from "./api/shared";
import { dateAtTime } from "./billing-account";
import { DAY_PASS_WARNING_MINUTES } from "./config";
import { fillPlaceholders, getContent } from "./content";

// E8 Plan ending and E9 Renewal problem (Build Plan Phase 7, PRD FR-38, billing notes E8 and E9,
// wording unchanged from Figma). E8 shows on result-style screens and keeps their white nav; E9
// is for dollar plans only and shows on dashboard-style pages. Which E8 banner shows comes only
// from the server's own answers (the session's plan and dates, and GET /api/history's pro_ended).

const text = getContent("app/plan-banners");

export type EndingBanner =
  /** A Day Pass in its last hour: Renew, and a close button. */
  | { kind: "ending"; title: string; body: string; action: string; dismiss: string }
  /** PRO ended, in the 24-hour download-only grace (FR-38): Renew. */
  | { kind: "grace"; title: string; body: string; action: string }
  /** PRO ended and the grace is over: saved results are locked. No button. */
  | { kind: "locked"; title: string; body: string };

/**
 * The E8 banner for this account right now, or undefined. `proEnded` is GET /api/history's
 * pro_ended; only a Free account needs it.
 */
export function endingBanner(
  user: AuthUser,
  now: Date,
  proEnded: boolean,
): EndingBanner | undefined {
  if (user.subscription_status === "pro") {
    if (user.subscription_plan !== "day_pass" || user.subscription_expires_at === null) {
      return undefined;
    }
    const left = new Date(user.subscription_expires_at).getTime() - now.getTime();
    if (left <= 0 || left > DAY_PASS_WARNING_MINUTES * 60 * 1000) return undefined;
    return { kind: "ending", ...text.ending };
  }
  if (user.subscription_status === "grace") {
    if (user.grace_until === null) return undefined;
    return {
      kind: "grace",
      title: text.grace.title,
      body: fillPlaceholders(text.grace.body, { date: dateAtTime(user.grace_until) }),
      action: text.grace.action,
    };
  }
  return proEnded ? { kind: "locked", ...text.locked } : undefined;
}

/**
 * E9: the session says a dollar renewal charge failed while PRO is still on and still set to
 * renew. A failed renewal never ends PRO early (money-and-billing section 3); once the plan ends,
 * E8's grace takes over, and with renewal cancelled nothing is tried again, so E9 would be untrue.
 */
export function renewalProblemShown(user: AuthUser): boolean {
  return user.subscription_status === "pro" && user.auto_renew && user.renewal_failed;
}
