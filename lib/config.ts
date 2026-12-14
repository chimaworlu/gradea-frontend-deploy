// Values the SRS says can be tuned, in one place (coding-standards Section 5).

/**
 * How long an emailed password reset link works, in seconds. Must match
 * PASSWORD_RESET_TOKEN_TTL_SECONDS in gradea-backend (src/config/limits.ts), which decides when
 * the link really expires. This copy only feeds the wording on A5 ("It works for 1 hour.").
 */
export const PASSWORD_RESET_LINK_LIFETIME_SECONDS = 60 * 60;

/**
 * How long "Send again" on A5 waits after each send, in seconds (A5 dev notes: 30 seconds with a
 * short countdown). Only slows the button down; the server rate limits requests on its own.
 */
export const PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 30;

/**
 * The share of page loads and requests Sentry traces for performance (0.1 is 10%). Errors are
 * always sent when Sentry is on; this only limits tracing.
 */
export const SENTRY_TRACES_SAMPLE_RATE = 0.1;

/**
 * B1: after this many seconds without a result, the "taking longer" line shows (Build Plan
 * Phase 2, "a taking longer state past about 15 seconds").
 */
export const SCAN_TAKING_LONGER_SECONDS = 15;

/**
 * B1: a scan still waiting or working after this many seconds shows the failed screen. The
 * server reports a scan working for 120 seconds as failed (SCORING_STALE_AFTER_SECONDS in
 * gradea-backend); this adds room for three 5-second status checks.
 */
export const SCAN_GIVE_UP_SECONDS = 135;

/**
 * D4: the most characters the feedback box takes. Must match FEEDBACK_MESSAGE_MAX_LENGTH in
 * gradea-backend, which the shared API file names but does not export (it says "about 2,000").
 * The server still refuses a longer message with feedback_message_too_long, whose wording says
 * 2,000.
 */
export const FEEDBACK_MESSAGE_MAX_LENGTH = 2_000;

/** A1 and B6: a job link still reading after this many seconds counts as failed (A1 dev notes). */
export const JOB_LINK_READ_TIMEOUT_SECONDS = 8;

/**
 * Marketing animations (Marketing dev notes, "Animation rules"): a block starts when about this
 * share of it is visible, and plays once.
 */
export const MARKETING_REVEAL_VISIBLE_SHARE = 0.5;

/** G1 notes: items in one group (a title and its rows) start 0.08s apart. */
export const MARKETING_REVEAL_STAGGER_MS = 80;

/** Typing text (G1 notes, "Typing text rule"): about 30ms a character. */
export const MARKETING_TYPING_MS_PER_CHARACTER = 30;

/**
 * G1 demo timings in ms (G1 notes, "Demo", proposed, adjust in the build review): how long beats
 * 1 to 5 last (beat 6 stays), when Fix this line is pressed in beat 4, and how long the score
 * counts in beats 2 and 6. The rewrite types at the typing speed above.
 */
export const HOME_DEMO_BEAT_MS = [2000, 2500, 2500, 2000, 3000] as const;
export const HOME_DEMO_FIX_PRESS_MS = 1000;
export const HOME_DEMO_COUNT_MS = 800;

/**
 * G1 Trust section timings in ms (G1 notes, "Trust section", adjust in the build review): the
 * three cards start 150 apart, each takes this long to fade and slide in, then its pills come
 * one after another. A pill is struck through after a short pause, and the next one waits for it.
 * The rewrite types at the typing speed above.
 */
export const HOME_TRUST_CARD_STAGGER_MS = 150;
export const HOME_TRUST_CARD_MS = 500;
export const HOME_TRUST_PILL_MS = 350;
export const HOME_TRUST_PILL_STAGGER_MS = 300;
export const HOME_TRUST_STRIKE_PAUSE_MS = 400;
export const HOME_TRUST_STRIKE_MS = 250;

/**
 * G1 ATS section timings in ms (G1 notes, "ATS section", adjust in the build review): how long
 * states 1 to 3 last (Submitted, Scanning while the line crosses the CV, Settled; state 4 stays),
 * how far apart the field rows and the chips come in, and how long the score counts to 5 of 6.
 */
export const HOME_ATS_STAGE_MS = [1200, 2400, 1200] as const;
export const HOME_ATS_ROW_STAGGER_MS = 100;
export const HOME_ATS_CHIP_STAGGER_MS = 100;
export const HOME_ATS_COUNT_MS = 800;

/**
 * G1 What Gradea checks timings in ms (G1 notes, "What Gradea checks"): how long the open card's
 * bar takes before the next card opens, how long the old preview fades out, how long the score
 * counts up, and how far apart the preview lines come in.
 */
export const HOME_CHECKS_CARD_MS = 6000;
export const HOME_CHECKS_LEAVE_MS = 150;
export const HOME_CHECKS_COUNT_MS = 800;
export const HOME_CHECKS_LINE_STAGGER_MS = 150;

/**
 * G1 "Free and PRO" plan prices, in kobo and cents (the smallest unit), in one place until the
 * plans endpoint gives them live (Build Plan Phase 7). Keys follow SubscriptionPlan in the
 * shared API file. NGN: 900 a day, 1,500 a week, 4,000 a month, 9,000 for 3 months. USD: 2.99,
 * 4.99, 9.99, 24.99 (G1 notes, "Free and PRO").
 */
export const MARKETING_PLAN_PRICES = {
  NGN: { day_pass: 90_000, weekly: 150_000, monthly: 400_000, three_month: 900_000 },
  USD: { day_pass: 299, weekly: 499, monthly: 999, three_month: 2_499 },
} as const;

/** How long each plan lasts, in days (money-and-billing section 3). Day Pass is 24 hours. */
export const MARKETING_PLAN_DAYS = {
  day_pass: 1,
  weekly: 7,
  monthly: 30,
  three_month: 90,
} as const;

/** PRO's fair-use limit a day (PRD FR-29), for the pricing page's footnote. The server enforces it. */
export const PRO_FAIR_USE = { scans: 20, actions: 40 } as const;

/** The launch offer's discount on the first cycle (PRD Section 16). The server works out the charge. */
export const LAUNCH_OFFER_PERCENT = 50;

/**
 * The launch offer: the pill on Monthly and 3-Month (G1 and G4), and G4's offer section and
 * question. It may show only while the offer is real (the
 * first 20, read live from the server, PRD and G1 notes), so it stays off until the plans
 * endpoint exists in Phase 7. Never switch it on by hand.
 */
export const MARKETING_LAUNCH_OFFER_SHOWN = false;

/** The live site, for share links, canonical addresses and the sitemap (PRD Section 27). */
export const SITE_URL = "https://usegradea.com";

/**
 * G2 General Analysis and G3 Smart Target timings in ms (their notes, adjust in the build review). Scores count for
 * COUNT and bars start BAR_STAGGER apart on the whole page; typing uses the speed above.
 */
export const GENERAL_COUNT_MS = 800;
export const GENERAL_BAR_STAGGER_MS = 150;
/** Short fades; matches --duration-medium, which draws them. */
export const GENERAL_FADE_MS = 250;
/** Hero card: the ring's track draws first. */
export const GENERAL_TRACK_MS = 300;
/** What your report shows: how long a finished region stays lit, and the gap between lines. */
export const GENERAL_REGION_HOLD_MS = 600;
export const GENERAL_LINE_GAP_MS = 300;
/** From flagged to fixed: the rows start this far apart. */
export const GENERAL_ROW_STAGGER_MS = 500;
/** Scored for your level: how long each level stays. */
export const GENERAL_LEVEL_MS = 4000;
/** What Free shows: the AutoFix highlight, each pointer move, a press, and the locked view's stay. */
export const GENERAL_HIGHLIGHT_MS = 900;
export const GENERAL_POINTER_MS = 800;
export const GENERAL_PRESS_MS = 200;
export const GENERAL_LOCKED_MS = 2600;
/** G3: the short pause between two steps of a sequence. */
export const SMART_PAUSE_MS = 400;

/** G4 Pricing: the compare table's rows start this far apart; columns and price boxes this far. */
export const PRICING_ROW_STAGGER_MS = 60;
export const PRICING_CARD_STAGGER_MS = 100;

/** G11 How it works: the sample file's slide into the upload box. */
export const HOW_FILE_SLIDE_MS = 700;
/** G11: the sessions come in this far apart; the files and the data steps this far. */
export const HOW_SESSION_STAGGER_MS = 300;
export const HOW_STEP_STAGGER_MS = 150;
/** G11: once every file has loaded or failed, the page's script has this long to start. */
export const HOW_SCRIPT_WAIT_MS = 3000;

/** G8 About: the hero text and its four step pills, this far apart. */
export const ABOUT_HERO_STAGGER_MS = 100;
/** G8 Why I built it: its label, line and paragraphs, this far apart. */
export const ABOUT_TEXT_STAGGER_MS = 150;
/** G8: one CV card lands this long after the one before it. */
export const ABOUT_CARD_STAGGER_MS = 250;
/** G8: a CV card's grey lines fill in, top to bottom, this far apart. */
export const ABOUT_LINE_STAGGER_MS = 50;
/** G8: the steps of What Gradea does and the Who Gradea is for cards, this far apart. */
export const ABOUT_CARD_ROW_STAGGER_MS = 100;
/** G13: the four feature cards fade and rise this far apart. */
export const COMING_SOON_CARD_STAGGER_MS = 100;

/**
 * G13 voting (PRD FR-57): off until the vote endpoint exists (Phase 10). While off, every "I want
 * this" leads to Contact with the opening soon note, and nothing is counted or stored. On, a tap
 * shows "Counted, thanks" for that feature; Phase 10 adds the save, one vote per browser per
 * feature, with no email and no counts shown. Never switch it on by hand.
 */
export const MARKETING_VOTING_LIVE = false;
/** G8 How we score: one row of the dark panel appears this long after the one before. */
export const ABOUT_SCORE_ROW_STAGGER_MS = 300;
/** G8 What we believe: one row, and the rule above it, this long after the one before. */
export const ABOUT_BELIEF_STAGGER_MS = 300;
/**
 * G8 Who is behind it: the founder's photo. Until there is one the frame shows a neutral photo
 * icon. To show it, add the image to public/marketing/ and put its path here, for example
 * "/marketing/founder.jpg". Nothing else changes.
 */
export const ABOUT_FOUNDER_PHOTO: string | null = null;
/** How far down the screen a section's top may be, as a share, to count as the one being read. */
export const HOW_READING_LINE = 0.4;

// ---- Billing, E1 to E5 (Build Plan Phase 7, PRD FR-41 to FR-46 and FR-58) --------------------

/** The launch offer's cap: the first 20 Monthly or 3-Month customers (PRD FR-58). */
export const LAUNCH_OFFER_CAP = 20;

/**
 * E1 "x of 20 launch-offer spots left." The number comes from the plans endpoint, which is not
 * built yet, so it is unknown (null) and the line is not shown. Never type a number in here.
 */
export const LAUNCH_OFFER_SPOTS_LEFT: number | null = null;

/**
 * E3 Confirming your payment: how often GET /api/billing/payment-status is asked, in ms. It starts
 * at first, grows by factor after each pending answer and never goes past max (AGENTS.md section
 * 5). It stops as soon as the payment is settled.
 */
export const PAYMENT_STATUS_POLL = { first: 2000, factor: 1.5, max: 15000 } as const;

/** E3: after this many seconds still pending, the "taking longer than usual" state shows. */
export const PAYMENT_TAKING_LONGER_SECONDS = 60;

/**
 * E3: after this many minutes still pending, the page stops checking and shows its end state
 * ("We're still waiting to hear about your payment"), with Check again for one more check.
 */
export const PAYMENT_WAIT_LIMIT_MINUTES = 10;
