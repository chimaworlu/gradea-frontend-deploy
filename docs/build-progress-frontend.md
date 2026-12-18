# Build progress — gradea-frontend

Progress against `docs/Gradea_Build_Plan.md` (read-only copy, unchanged), Phase 0 and Phase 1.
Checked on 16 November 2026 against `origin/staging` at `9df8723`, `origin/main` at `a408c8f`, and the live site.
Each task is named by the start of its line in the Build Plan; the wording there is not changed.

Markers: ✅ done (on `origin/staging` and works) · 🟡 partly done (note says what is missing) · ⬜ not started · ⏸ moved or paused · (other repo) belongs to `gradea-backend`, status left to that repo.

Status counts include only this repo's tasks. Tasks marked (other repo) or ⏸ are not counted.

---

## Phase 0 — Coming-soon page

Status: 4 of 7 tasks done.

- ✅ **Repositories** (frontend side). `main` and `staging` exist, work reaches them only through pull requests, and the repo has `AGENTS.md`, `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, the read-only `docs/` copies, design PNGs and screen notes. The backend side is (other repo).
- ✅ **CI/CD** (frontend side). `.github/workflows/ci.yml` runs type check, lint, token check and audit, and tests on every pull request and push. The `sync-deploy-repo` job pushes `staging` and `main` to the deploy repo only after the checks pass. The production site serves the latest `main` (social links from PR #18), so the sync and Vercel deploy work. The backend Action is (other repo).
- ⬜ **Shared file.** No copy of the backend's generated file is in this repo yet. The event list lives in `lib/analytics.ts` until it exists.
- ✅ **Frontend setup.** `app/fonts.ts` loads Lora 700 and Inter 400, 500, 600 and 700 with `latin-ext`. `styles/tokens.css` is imported once in `app/layout.tsx`. The token check and audit run in `npm run check`. `lib/content.ts` loads the content files with types inferred from the JSON.
- (other repo) **Backend (`gradea-backend`).**
- ✅ **The coming-soon page.** `app/page.tsx` with `content/marketing/coming-soon.json`: logo, tag, headline, one line, "Follow us for updates.", four linked social icons. No form and no API call (tested in `tests/coming-soon-page.test.ts`).
- 🟡 **PostHog.** The page view and the privacy limits are in `lib/analytics.ts`, and the production build has a PostHog key. Missing: the event list is local, not from the shared generated file. Also not checked from the repo: that PostHog receives the page views, and that "Discard client IP data" is on in the PostHog project.
- 🟡 **Deploy.** Production works: `https://usegradea.com` redirects to `www.usegradea.com` and serves the page from `main`. Missing or not checkable from the repo: the Vercel staging preview (the `staging.usegradea.com` name does not resolve; Build Plan only requires a preview).

**Done when:**

- ✅ A visitor can open usegradea.com and see the coming-soon page with the social icons, each a real link once its account exists. Checked: HTTP 200, title "Gradea, coming soon", links to LinkedIn, TikTok, YouTube and X.
- ✅ The page is live in production.
- 🟡 PostHog records page views. The production build contains the key; that events arrive must be checked in PostHog.

---

## Phase 1 — Foundation

Status: 3 of 5 tasks done.

- ✅ **Repository setup** (frontend side). ESLint and Prettier with exact versions, `.env.example` with the PostHog settings. The Action in `gradea-backend` that opens pull requests here is (other repo).
- ⏸ **API on our own domain.** Moved to Phase 10. Nothing in this repo reads an API address now.
- (other repo) **Database.**
- (other repo) **Auth (in `gradea-backend`).** The frontend screens for it (A4 Sign up / Log in, A5 Forgot password, A6 Account link) are not started; their designs are in `docs/design/phase-1/`.
- (other repo) **`lib/ai/` abstraction skeleton.**
- ⏸ **Deployment pipeline.** Moved to Phase 10.
- ✅ **Error tracking** (frontend side). `@sentry/nextjs` 11.10.0 (the same major as the backend), on only when `NEXT_PUBLIC_SENTRY_DSN` is set: browser errors, server render and route errors, and a global error screen. No session replay, no personal or request data, tracing at 0.1, no source map upload yet.
- ✅ **Frontend fonts and tokens.** Same evidence as Phase 0 "Frontend setup", including `--font-lora` and `--font-inter`.
- 🟡 **Usage analytics.** One send function (`track`) and one event list with allowed properties, and the PRD Section 19 privacy limits. Missing: the list does not come from the shared generated file yet, and no Phase 1 events exist because no Phase 1 screen is built.
- 🟡 **Content files.** `content/app`, `content/marketing`, `content/emails` and `content/shared` exist, and the loader fails the type check on a missing or misspelled key. Missing: the content files for A4, A5 and A6.

**Done when:**

- ⬜ A developer can sign up and log in via email/password or Google. The frontend screens (A4, A5, A6) are not started; the backend auth is (other repo).
- (other repo) The database stores a user with the defaults (subscription_status free, region nigeria; career_level required at signup).

---

## Phase 6: Free Tier AutoFix Trial & Paywall UX (frontend part)

Noted 6 December 2026: the trial and B7 are on `origin/staging` (PR #106); the top bar Get PRO is on branch `feat/topbar-get-pro` (local, not yet on `origin/staging`). The backend tasks are (other repo).

- ✅ **Trial on the results page** (built in Phase 4, checked again). Rail card "Try AutoFix free" with "Pick a line", which scrolls to and focuses the open category's first AutoFix button; C3 "Use your free AutoFix?" calling `POST /api/scan/:id/autofix/:lineId`; the C4 drafts with one Free "Try another version" from `free_tries_left`; C6 "This didn't use your free try."; 403, 409, 503 and 404 use `content/shared/errors.json`.
- ✅ **After the trial.** The used card ("Your free AutoFix is used", "See PRO plans"), "Updated in your CV copy" on the fixed line and the locked "AutoFix this line" (PRO) on the others (C4 Applied).
- ✅ **Magic Write locked (C9)** with "Unlock with PRO" and "Maybe later".
- 🟡 **B7 Get PRO.** Opens from the top bar Get PRO, the locked AutoFix buttons, "See PRO plans", "Unlock with PRO" (over C9) and the Dashboard Get PRO buttons, information only, focus back to the opener. Missing until Phase 7: the Day Pass and Weekly prices and the launch offer box (they need the plans endpoint, local currency and the real redemption counter), and "See PRO plans" inside B7 stays dimmed until the plan picker exists.
- ✅ **Top bar "Get PRO" for Free.** Navy, after Re-score on the results pages; PRO never sees it, nor do saved copies. On desktop B7 hangs under it as in the B7 frames; on tablets it is centred. On phones (no phone frame) the bar has no room, so Get PRO is the first item in the "..." menu and B7 opens centred.
- ✅ **"Unlock with PRO" on a locked category** (B3 Free, Locked category). Full-width navy button under the blurred cards, Free only, opens B7. Branch `fix/locked-category-unlock-button` (local).
- Saved copies (`/history/[id]`) show none of this.

---

## Phase 8: Generation & Download (frontend part)

Noted 8 December 2026 on branch `feat/cv-download-ui` (local, not yet on `origin/staging`). Generation itself is (other repo).

- ✅ **B8 Download.** "Download CV" in the results More menu (Free and PRO, the scan on the page) and in Historical Review (F4, PRO only, once the saved copy has loaded; Download CV and Feedback, no Dashboard row). `GET /api/scan/:id/download` with the Generating, Done and Failed popups. The file is saved under the server's own name (gradea-cv-YYYY-MM-DD) and its media type, file name and headers are checked first. Done shows "This includes your approved changes." only when `x-approved-changes` is above 0, and the symbols line only with `x-skipped-symbols: 1` on a PDF. "Download again" saves the same file with no new request.
- ✅ **Errors.** `download_not_available` (past Free scans) and `not_signed_in` say why, with no Try again; `rate_limited` and any other failure offer Try again. Server errors, dropped connections and files that break the contract go to Sentry by reason name only.
- ✅ **Build Plan Phase 1 item:** "The More menu's Dashboard and Download CV entries: switched off until ... Download (Phase 8) exist" is now done for Download CV (frontend).
- ⬜ **24-hour download grace after PRO ends** (FR-38): comes with billing (Phase 7).

---

## Phase 9: Marketing Site (batch 1, foundation)

Noted 9 December 2026 on branch `feat/phase-9-foundation` (local, not yet on `origin/staging`). No marketing page is built yet; this is what every page will share.

- ✅ **Shared layout.** `app/(marketing)/layout.tsx` and `MarketingShell`: the S1 nav, the page on Warm Paper (`--color-surface`), then the footer. `MarketingSection` centres the 1120 column with 48 above and below (32 on phones); `SectionTitle` is Lora Bold headline medium (28, 24 on phones), its line 8 below, the content 32 below. G12 stays at `/` outside the group.
- ✅ **S1 nav.** Product (General Analysis, Smart Target; opens on hover and click, chevron turns, Esc and a press outside close it), How it works, Pricing, Log in, Get started. Current page navy and semi bold. Logged-in version with Go to dashboard. Under 1024 the links fold into a menu button. "Skip to content" link.
- ✅ **S1 footer.** Product, Company (with Earn with Gradea), Legal, Community (WhatsApp channel, new tab), Coming soon (Vote for what's next); the copyright, the currency note and the social icons in the shared order, each only when its link is filled. The social list moved to `content/shared/socials.json`, used by G12 and the footer.
- ✅ **Motion helpers, without GSAP** (founder decision, 9 Dec: GSAP is not in the SRS stack). `Reveal` (fade, slide or grow, once, at about half visible, 0.08s stagger), `TypingText` and `useTypingPlaceholder` (about 30ms a character, thin caret that goes when done, stops on focus). Reduced motion and no JavaScript show the finished state. Timings in `lib/config.ts`.
- ✅ **FAQ accordion.** All rows closed on load, several open at once, a press toggles only that row, plus and minus, a hairline under each row, real buttons (Enter and Space), answers in the HTML while closed, no height animation with reduced motion.
- ✅ **Temporary links.** `MARKETING_APP_LINKED = false` in `lib/marketing/links.ts`: Get started and Log in go to Contact and the nav makes no session request. Page paths are in `MARKETING_PATHS` (none of the pages exist yet).
- ⬜ **Affiliate navs** (S1): Phase 9B.

---

## Phase 9: Marketing Site (homepage part 1, hero and demo)

Noted 9 December 2026 on branch `feat/phase-9-home-hero-demo` (local, not yet on `origin/staging`).

- ✅ **G1 at `/home` for now.** `HOMEPAGE_AT_ROOT = false` in `lib/marketing/links.ts`: G12 stays at `/` and G1 is a noindex preview at `/home`. Switching it to true draws G1 at `/` (with the nav and footer) and sends `/home` there.
- ✅ **G1 Hero.** Title, line, General and Job-specific switch (arrow keys, the composer fades in on a switch, no fade with reduced motion). General: the dashed drop zone, highlighted while a file is dragged over it. Job-specific: Paste text and From a link, each placeholder typed once with the shared helper, the link helper line, Add your CV, Match my CV. The reassurance line and "How we handle your data" to Privacy. Choosing, dropping, Add your CV and Match my CV all go to Contact until the app is linked; nothing typed or dropped is read.
- ✅ **On-dark colour roles.** The `--color-on-dark-*` text, blue, green, amber, chip, panel, tab and track roles in `gradea-design-tokens.json` and `tokens.css`. The font section stays as committed in 2e181ef (founder decision, 9 Dec).
- ✅ **G1 Demo.** General and Job-specific, six beats each, as in the frames: the scan line, the counting score with the ring, the bars filling one by one (General), the requirement chips (Job-specific), the flagged lines, Fix this line pressing itself, the struck line and the typed rewrite, Keep, the green line and the count to 71 or 63. A cursor drawn into the picture in beats 4 and 5. Plays once when about half visible and stays on beat 6. Replay and a demo tab restart from beat 1. The hero mode drives the demo; the demo tabs never change the hero. "Try it with your CV" sets the hero to the demo's mode, scrolls up (a jump with reduced motion) and focuses the upload box. Reduced motion: beat 6, no cursor, no Replay, tabs still switch. Screen readers get one sentence per demo; the picture is hidden from them.
- ✅ **GSAP 3.15.1** (SRS, "Animation library"): installed at the exact version, loaded through `lib/marketing/gsap.ts` only when the demo starts, so `/` and every app screen never download it. Beat timings in `lib/config.ts`.
- ✅ **Smaller marketing type, a one-screen hero and a full-height demo** (founder request, 9 Dec, replacing the first sizing pass and its demo height cap), tokens first: the nav 56 tall (`--layout-nav-height`); nav links, Log in and Get started Inter Medium 14, the last two 36 tall; marketing buttons and tabs Inter Medium 14, 40 tall (`--size-button-marketing`), the hero mode toggle 36 (`--size-button-small`), all 44 on phones. Display and headline are Lora Medium 500 and only Lora 500 loads. The hero H1 is at most 44 (`--font-display-large`, 30 on phones), one line on desktop and two on phones; section titles at most 30 (`--font-headline-large`); the hero lead 16 (`--font-body-lead`), two lines.
- ✅ **Hero fits one screen.** On desktop the hero fills the view under the nav and the demo is the next section. Less padding above the title, a three-line paste box, Add your CV, the file rules and Match my CV on one row. Measured at 768 high: the reassurance line ends at 610 (General) and 636 (Job-specific) at 1024 wide, 612 and 638 at 1280.
- ✅ **Demo without a height cap.** No scroll anywhere in the demo; the card grows to fit. The sample page is 24rem wide with the same lines at every width: where its column is narrower (phones), it is drawn smaller as a whole (`--cv-scale`, 0.58 at 320) instead of rewrapping. The job and the CV share one spot so the card keeps its height when the CV takes over. A shorter sample CV (one-line summary, contact and role on one line, closer lines). Card heading 16 Medium, name 15 Medium, the page text 13 (`--font-body-extra-small`), section labels 11 Medium (new `--font-label-extra-small`). On desktop the card is 618 at its tallest beat (General beat 6) and 550 for Job-specific.
- ⚠️ **11px section labels.** The design rules set 12 as the smallest text. The founder asked for 11 on the demo's sample CV labels, so the token file's "minimum size" line records that one exception. `.claude/rules/design-system-rules.md` still says 12 everywhere and 48-tall marketing buttons; it needs the same update.
- ⚠️ **Phones at 320.** The hero lead takes three lines and Add your CV and Match my CV wrap onto two rows; there is no room for one row at 44 tall.
- ⚠️ **Ring colour at 71.** The frames draw General's 71 green ("Good start"); the app's `scoreTone` turns green only from 75. The demo follows the frames, with the tone set per beat in `content/marketing/home.json`.

---

## Phase 9: Marketing Site (homepage part 2, Trust and How it works)

Noted 9 December 2026 on branch `feat/phase-9-home-trust-how` (local, not yet on `origin/staging`).

- ✅ **G1 Trust section.** The statement (Lora Medium, at most 30 like every section title), three white cards with no border (Honest feedback, Real fixes, Nothing made up), the soft amber tint (`--color-tertiary-container`) behind white pills, and "We don't keep your original file." under them. Card titles Inter Medium 16, card text 15, pills Inter Medium 13. Three side by side from 1024, stacked below that.
- ✅ **Trust animation** (G1 notes and the founder's follow-up, 9 Dec): GSAP 3.15.1, loaded only when the section starts, plays once at about half visible. The cards fade and slide up 150ms apart, then the pills in each card one after another: Contact details, Tables, Score 74 of 100; "Helped with events" appears, is struck through, then "Ran 6 events for 300 guests" comes in and types; "From your CV", then "Invented job title", struck last. Fade and slide only. The order lives in `lib/marketing/trust.ts` (tested) and GSAP only times it; timings in `lib/config.ts`. Reduced motion, no JavaScript and a failed GSAP load all show the finished state (lines already struck, the rewrite already typed). Screen readers get one short sentence per card; the pills are hidden from them.
- ✅ **G1 How it works.** Centred title and line, four steps (Upload, Get scored, See the flags, Fix and download), each a 48 numbered circle with the `--color-border-input` hairline, a title (Inter Medium 16) and one line (14), with a thin connector line behind the circles. The steps fade and slide in once, in order (the shared `Reveal`, 0.08s apart). Four in a row from 640; on phones they stack with the circle on the left and the connector running down. Measured: the connector runs exactly centre to centre at 320, 375, 390, 1024 and 1440.
- ✅ **Section lead lines are 16.** The shared section line (`.sectionLine`) moved from `--font-body-large` (18) to `--font-body-lead` (16); no other page used it yet.
- ✅ **Checked** at 320, 375, 390, 1024 and 1440: no sideways scroll, no pill wider than its card, finished state with reduced motion before any scrolling.
- ⚠️ **Build Plan ticks** go in the backend master: "Hero scan animation and How It Works scroll-reveal animations" is now done, and "Build the structure" has Hero, Trust and How it works of its sections.
- ⚠️ **Pills at 13, not 14.** At 1024 wide three cards side by side leave room for "Ran 6 events for 300 guests" only at 13.
- ⚠️ **The Trust statement does not animate.** The notes animate only the cards and pills.

---

## Phase 9: Marketing Site (homepage part 3, ATS and What Gradea checks)

Noted 10 December 2026 on branch `feat/phase-9-home-ats-checks` (local, not yet on `origin/staging`).

- ✅ **G1 ATS section.** Title and line, "Paste job links from" with the five logo files as supplied (Greenhouse, Lever, BambooHR, Workable, Ashby; copied to `public/marketing/ats-logos/`, not redrawn), then the dark panel (the demo's navy gradient): a made-up sample CV (Ada Eze, example.com email) on the left, and on the right the status row, the score box, the parsed fields and the chips. The CV keeps one natural size and is drawn smaller as a whole to fit, so its text stays small (the demo's `--cv-scale`, now the shared `useFitScale` hook). Side by side from 1024; stacked below (CV on top).
- ✅ **ATS states** (G1 notes): plays once at about half visible, GSAP loaded only then, and rests on state 4. 1 Submitted; 2 Scanning (the navy-tint scan line crosses the CV, pill "Scanning", six rows with spinners, one after another); 3 Settled (five rows green "Detected", Experience "2 roles detected", Tables amber "Not read", the Languages table gets the amber outline and "Table not read"); 4 Result (the score counts to 5 of 6, the bar fills green, the pill turns amber "1 issue found", the chips come in one after another). Replay restarts it. Reduced motion shows state 4 with no Replay. Screen readers get one sentence; the panel is a picture. The order lives in `lib/marketing/ats.ts` (tested); timings in `lib/config.ts`.
- ✅ **G1 What Gradea checks.** Title and line, four text-only cards with an arrow (Impact & Achievements, Brevity & Style, Leadership & Growth Signals, ATS & Formatting), the preview on the right from 1024 and inside the open card below that. The first card opens on load; once about half visible its bar fills over 6 seconds and the next card opens by itself, looping. A click opens a card at once and restarts the bar from there. Each switch: the old preview fades out, the score counts up (800ms), the lines slide up 150ms apart with their green checks, the flagged line's amber flag and tag last, then the note. Scores and the flagged category match the demo card (41, 72, 58, 80). Reduced motion: no bar, no auto-advance, click only. A keyboard user on the cards pauses the bar.
- ✅ **Checked** at 320, 375, 390, 1024 and 1440: no sideways scroll, both sections play through, the cards loop from the fourth back to the first, reduced motion shows the finished states.
- ⚠️ **Open card tint #f9f5f0 has no colour role** (only the tertiary-96 and warning-96 primitives). The open card and the flagged Languages table use the nearest role, `--color-surface` (#f7f7f4), which is the page's Warm Paper; the open card keeps its hairline so it still reads. A role for this tint would need adding to `gradea-design-tokens.json` in the backend master.
- ⚠️ **Score colours.** The frames draw 41 amber and 72, 58 and 80 dark. That follows the demo card, where only Impact & Achievements is flagged, not the app's below-75 amber rule; the content file marks the tone per card.
- ⚠️ **No tab and no Replay in the ATS frames.** The notes say "Tab or replay restarts". There is no tab in the design, so only a Replay (the demo's style) is built, shown once it rests on state 4.
- ⚠️ **Score number fonts.** The Checks score is Lora (the score number rule); the ATS "5 of 6" is Inter as a count. The frames draw both in a sans.
- ⚠️ **Workable and Ashby.** The notes say they must be in the backend link allowlist and tested before the site names them. The section names all five as asked.
- ⚠️ **Build Plan ticks** go in the backend master: "Build the structure" now has Hero, Trust, How it works, ATS and What Gradea checks of its sections.

---

## Phase 9: Marketing Site (homepage part 4, Free and PRO, Questions and Final CTA)

Noted 10 December 2026 on branch `feat/phase-9-home-pricing-faq-cta` (local, not yet on `origin/staging`).

- ✅ **G1 Free and PRO.** Title and line, the NGN / USD switch (a white box with a hairline; the picked segment Ink with white text, as drawn, changed 10 Dec), then the Free card (white, hairline) and the PRO card (the demo panel's navy gradient) side by side and the same height; stacked on phones. Free: ₦0 or $0 "forever", four lines, outlined Start free. PRO: Day Pass, Weekly, Monthly (picked on load) and 3-Month chips, the price and its unit, four lines, white Get PRO. Prices are Inter with even figures, 40 at most, from one config in kobo and cents (`MARKETING_PLAN_PRICES`, keys as `SubscriptionPlan`). A currency or plan switch fades in the new price, unit and Free symbol (no movement); nothing fades on the first paint.
- ✅ **Launch offer pill** built for Monthly and 3-Month only, behind `MARKETING_LAUNCH_OFFER_SHOWN` (off) until the plans endpoint can say the offer is real (Phase 7). No countdown, no "most popular" badge.
- ✅ **G1 Questions.** The shared FAQ accordion with the six questions and the exact answers supplied on 10 Dec, including the corrected cancel and refund answer. All closed on load, one row open at a time (changed 10 Dec: opening a row closes the open one, pressing the open row closes it), Enter and Space work, `aria-expanded` set, plus to minus, the answer opens in 250ms. The title, the rows and "Still have a question? Contact us" rise in 0.08s apart once the group is about half visible (a new `RevealGroup`, CSS only); reduced motion and no-JavaScript show them at once. FAQPage structured data is built from the same items.
- ✅ **G1 Final CTA.** The dark band (the demo's gradient), the title, line and a white Upload your CV button; it fades in once at about half visible, finished under reduced motion.
- ✅ **Temporary destinations:** Start free, Get PRO and Upload your CV go to Contact until the app is linked (Start free and Upload your CV then follow `getStartedPath`; Get PRO needs the plan picker path in Phase 7). Contact us goes to Contact.
- ✅ **Checked** at 320, 375, 390, 1024 and 1440: no sideways scroll, cards side by side and equal from 640, buttons 40 tall on desktop and 44 on phones, the switch and chips swap every price, rows toggle by click, Enter and Space, reduced motion shows everything finished.
- ⚠️ **Shared FAQ accordion changed:** questions are now Inter Medium (500, as briefed) instead of Semi Bold, with a hairline above the first row as drawn. Every page that uses it gets this.
- ⚠️ **PRO ticks are not green.** The frame draws them green, but green means strong or passed only (design-system-rules section 2), so they use the light on-dark tone. Say if the design should win here.
- ⚠️ **NGN / USD has no location lookup yet.** The page always starts on naira. The Build Plan item wires it to the Phase 7 location service; the footer's "based on your location" line is not true until then.
- ⚠️ **"Contact us" keeps its underline** at rest as drawn; hover only turns it navy and adds nothing.
- ⚠️ **Build Plan ticks** go in the backend master: "Build the structure" now also has Free vs PRO and Final CTA; "NGN/USD toggle" is built but not yet wired to the location service.
- ✅ **Hero heading** (10 Dec): Lora Medium upright, one line from 768 up and two on phones. It stops at 32, so the line, marker included, is never wider than the 640 upload box. CSS only, once on load: the words fade up 6 one after another, 60ms apart, then the lead, the toggle and the upload box fade in, and a peach marker stroke (`--color-tertiary-container`, the lower 40% of the text, round corners) paints left to right behind "holding your CV back." in 700ms. It is a background, so nothing shifts, and each line gets its own stroke if the phrase wraps. Reduced motion: finished, already painted. Values are tokens ("marketing site > hero heading").
- ✅ **Hero look** (10 Dec): one centred block, 880 wide at most. The lead is 32rem wide with a natural wrap on desktop, balanced on phones. Both composers are one white box, 640 wide at most, radius 8, no outer card and no shadow. General has a light 1px slate outline in short dashes (an SVG, since CSS borders cannot set dash lengths) and is 200 tall from 768 up; Job-specific has a solid hairline and is 211 (221 on From a link). A file dragged over either turns its outline navy with a light tint, and a drop goes to Contact, unread. Heading, toggle and box fit a 768-high screen at 1024 and 1280 in both modes.
- ✅ **Hero switch** (10 Dec, General / Job-specific): 256 by 36 from 768 up; on phones 40 tall, 320 wide at most, with a 44 tap area. The pale block slides to the picked tab in 200ms while the labels cross-fade. It is still on load (a one-time peek was tried and removed) and has a 1px hairline border. Reduced motion: no slide. The focus ring follows the tab's rounded edge.
- ✅ **Reload starts at the top** (10 Dec), on every marketing page: a reload opens on the hero, or on the section when the address has a #hash; back and forward return to the same place. Browsers take a reload's position from the page being left, so scroll memory is turned off only while leaving and the place is kept in the history entry (a number; no cookie, no storage). See `lib/marketing/reload-scroll.ts`.
- ✅ **Demo tabs join cleanly** (10 Dec): the line at the join was the keyboard focus outline, cut off by the strip's rounded corners. The ring is now a rounded shape inside the tab, navy on the white tab and white on the dark one.
- ⚠️ **Design rules to update for the hero:** amber tints are kept for flagged or missing, and the list of allowed animations names neither the heading nor the switch's slide. Built as asked.

---

## Phase 9: Marketing Site (General Analysis page, G2)

Noted 10 December 2026 on branch `feat/phase-9-general-analysis` (local, not yet on `origin/staging`).

- ✅ **G2 at `/general-analysis`**, every section in the notes' order: Hero, What your report shows, From flagged to fixed, Scored for your level, What Free shows, Questions, the Smart Target band and the final CTA. Built at the current type scale, not the PNG's. Content in `content/marketing/general-analysis.json`.
- ✅ **Shared, not copied:** the General upload box (`HeroUpload`), the questions section and the final band now serve both G1 and G2; the homepage looks and behaves as before.
- ✅ **Animations** (G2 notes): each section is a plain function of time in `lib/marketing/general.ts`, tested there; GSAP 3.15.1 only moves the clock and loads when a sequence starts. The hero card plays on load, the others once at about half visible. The level switch loops every 4 seconds; a pick restarts its timer and it waits while a keyboard user is on it. A click in What Free shows stops its demo; a report badge stops the report and lights its own region (press it again to light all). Reduced motion and no JavaScript show everything finished.
- ✅ **Temporary destinations:** the upload box, Upload your CV and Contact us go to Contact; Get PRO and "Unlock every category with PRO" go to `/pricing`; See Smart Target goes to `/smart-target`. None of those pages exists yet.
- ✅ **Search basics:** title (with "resume"), description, canonical address, FAQ structured data from the same items, one share image (`public/marketing/share.png`) and a first `sitemap.xml` with `/` and this page.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways scroll, no scrollbars, no section changes height while it plays.
- ⚠️ **Build Plan ticks** go in the backend master. Phase 9 "Pages per PRD Section 24": the General Analysis page is built. "Page titles, descriptions and one share image for G2 and G3": done for G2. "One shared upload component": shared by the homepage and G2, not yet G3 or the app's Upload screen. "Search and AI-search basics": sitemap started; robots.txt, llms.txt, Organization and SoftwareApplication data are still to do.
- ✅ **Impact says 2 issues** in What Free shows, to match its two flagged lines (founder; the design says 3).
- ⚠️ **The share image has no design.** It is the logo and the homepage heading on Warm Paper, made from the site's own fonts and colours, so it suits every page.
- ⚠️ **No shadow on the level card.** The notes ask for a soft shadow, but cards are flat (design-system-rules section 5) and there is no token for it. Only the locked card and the Unlock chip float, with `--shadow-floating`.
- ⚠️ **Two G2 notes files.** `marketing-general-dev-notes.md` stops before the exact answers, the Smart Target band and the final CTA; `General Analysis page-dev-notes.md` has them and was used.

---

## Phase 9: Marketing Site (Smart Target page, G3)

Noted 10 December 2026 on branch `feat/phase-9-smart-target` (local, not yet on `origin/staging`).

- ✅ **G3 at `/smart-target`**, every section in the notes' order: Hero, Paste a link, What your match shows, From generic to tailored, What Free shows, Questions, the General Analysis band and the final CTA. Built at the current type scale, not the PNG's. Content in `content/marketing/smart-target.json`.
- ✅ **Shared, not copied:** the Job-specific composer (`JobComposer`), the platforms row, the Before and After rows, the What Free shows panel, and the band to the other product now serve the homepage, G2 and G3. The homepage and G2 measure the same as before.
- ✅ **Animations** (G3 notes): plain functions of time in `lib/marketing/smart-target.ts`, tested there, on the same GSAP clock as G2. Each plays once at about half visible. Using the hero's composer stops its demo and finishes the card; any click in What Free shows stops that one. Reduced motion and no JavaScript show everything finished.
- ✅ **Free never gets a missing keyword's name** (PRD Section 12.2, FR-36): What Free shows holds only a number, and draws that many identical "Locked" chips. A test checks its HTML and its content. The same made-up names do appear in the hero card and What your match shows, as designed: those picture a full match.
- ✅ **The hero's match card is never empty** (10 Dec, updated notes): it plays on load beside the composer's typing, not after it, in about 2 seconds. Its text and headings are there from the first paint; the ring and the keyword rows wait unseen, so no bare 0 or stray tick shows.
- ✅ **The hero's typed job and link are placeholders**, so the real fields are always empty, and they go back to their own wording as soon as the visitor uses them.
- ✅ **Temporary destinations:** Match my CV, Add your CV, a dropped file and Contact us go to Contact; Get PRO and the unlock pill go to `/pricing`; See General Analysis goes to `/general-analysis`. Contact (with its "opening soon" note) and Pricing do not exist yet.
- ✅ **Search basics:** the notes' title and description, canonical address, FAQ data from the same items, the shared share image, and the page is in the sitemap.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways scroll, and no section changes height while it plays (1440 and 320).
- ⚠️ **Build Plan items to tick**, in the backend master, Phase 9:
  - "Pages per PRD Section 24": the General Analysis page (G2) and the Smart Target page (G3) are built. Pricing, Privacy, Terms, Contact, About and 404 are not.
  - "Page titles, descriptions and one share image for G2 and G3": done, can be ticked.
  - "One shared upload component across Homepage, G2, G3 and the in-app Upload screen": done for the three marketing pages; the app's Upload screen still has its own.
  - "Search and AI-search basics": the sitemap has `/`, G2 and G3; robots.txt, llms.txt, Organization and SoftwareApplication data are still to do.
- ⚠️ **Locked chips are neutral, not amber.** The design draws them amber, but locked items are never amber or green (design-system-rules section 2). "Missing 2" beside them stays amber.
- ⚠️ **The title has no "resume".** The copy rules ask for it in marketing titles; the notes give an exact title without it, which is used.
- ⚠️ **The hero's sample job text is not in the design.** It types three short lines taken from the Job loaded card: "Lead event planning. Own budgeting and vendors. Find sponsorship."
- ⚠️ **The G3 designs are not in `docs/design/`.** They were read from the founder's Desktop folder "smart target".

---

## Phase 9: Marketing Site (Pricing page, G4)

Noted 10 December 2026 on branch `feat/phase-9-pricing` (local, not yet on `origin/staging`).

- ✅ **G4 at `/pricing`**, every section in the notes' order: Hero (heading, NGN / USD switch, four plan cards, Free bar), Compare Free and PRO, How paying works, the Launch offer (hidden), Questions and the final CTA. Pricing is the active nav link. Built at the current type scale, not the PNG's. Content in `content/marketing/pricing.json`.
- ✅ **Money in one place:** prices, plan lengths, the fair-use numbers and the launch discount are in `lib/config.ts`; terms and per-day amounts are worked out from them. Display only, nothing is sent. Naira for everyone at first; no location lookup yet.
- ✅ **Currency switch** (shared with the homepage): both currencies sit in the same spot and cross-fade in 0.25s, so no card moves or resizes. The one not picked is hidden from screen readers too.
- ✅ **Launch offer:** the pills on Monthly and 3-Month, the section and its question (also in the FAQ data) are built and off, behind the homepage pill's setting (`MARKETING_LAUNCH_OFFER_SHOWN`). Off, none of it is in the page. No countdown, no spots-left text. Its prices are in naira only: the dollar first-cycle prices are not decided.
- ✅ **Animations** (G4 notes): the hero on load, the other sections once at about half visible. Fades and rises of a few pixels, all CSS on the shared reveal, so this page loads no GSAP and the heading never waits for a script. Reduced motion shows everything finished and swaps currency at once.
- ✅ **Temporary destinations:** Get PRO, Start free, the final button and Contact us go to Contact, which does not exist yet.
- ✅ **Search basics:** the notes' title and description, canonical address, FAQ data, the shared share image, and the page is in the sitemap.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways scroll; the compare table keeps three columns and no feature name takes more than two lines.
- ✅ **No USSD** (12 Dec): Bachs is now the payment provider and does not take USSD, so the page says naira is paid by card or bank transfer and dollars by card, in How paying works, the FAQ (and its FAQ data) and the page description. A test checks that no marketing content file mentions USSD. The homepage had no mention. The G4, marketing pricing and marketing site notes say the same.
- ✅ **USSD out of the rules and specs** (closed 12 Dec): the rules files say Bachs with no USSD (PR #134), and the PRD, SRS and Build Plan copies now match the backend masters (see "Docs copy, Bachs" below). The SRS still notes that the built payment enum has USSD until Phase 7, and the Build Plan that USSD may come later with Flutterwave; both are on purpose. Still open: the F7 Cancel renewal notes (an app screen) say "transfer or USSD".
- ⚠️ **Build Plan items to tick**, in the backend master, Phase 9:
  - "Pages per PRD Section 24": the Pricing page (G4) is built, with G1, G2 and G3. Privacy, Terms, Contact, About and 404 are not. "Shared design with the in-app plan picker" waits for the picker (Phase 7).
  - "NGN/USD toggle on the Pricing section": built on the homepage and G4; not yet wired to the Phase 7 location service, so it cannot be ticked.
  - "Search and AI-search basics": the sitemap now also has G4; robots.txt, llms.txt, Organization and SoftwareApplication data are still to do.
- ⚠️ **Naira renewal: the page and the PRD disagree.** The page says naira plans never renew (cards, How paying works, the renewal answer), as the notes ask. PRD FR-41 and the billing rules say Monthly and 3-Month renew for any card payment, naira cards included. Decide before billing is built: change the PRD and the backend, or this wording.
- ⚠️ **Fair-use numbers are now public.** PRD FR-29 calls the limit quiet and the banner shows no numbers, so it can change freely. The footnote states 20 and 40 as asked; if the backend values change, change `PRO_FAIR_USE` too.
- ⚠️ **"Which currency will I see?"** says naira in Nigeria and dollars elsewhere. Until the location service exists everyone starts in naira.
- ⚠️ **The launch offer's line** says "Prices below are in naira", as drawn, but on desktop the prices are beside it.

---

## Phase 9: Marketing Site (How it works page, G11)

Noted 10 December 2026 on branch `feat/phase-9-how-it-works` (local, not yet on `origin/staging`).

- ✅ **G11 at `/how-it-works`**, complete, in two batches: the Hero with its ten pills, sections 01 to 10, Two ways to scan, Questions and the final CTA. How it works is the active nav link. Built at the current type scale, not the PNG's. Content in `content/marketing/how-it-works.json`.
- ✅ **Pills:** plain links to each section's id. A pick scrolls smoothly (jumps with reduced motion), and the section being read has the one active pill. From 1024 they come back as a slim bar under the nav once the hero is gone; on phones they are one row that scrolls inside itself.
- ✅ **A reload starts at the top** with pill 01 active, using the homepage's fix (`lib/marketing/reload-scroll.ts`, shared by every marketing page). Pills no longer write `#section` into the address, which made a reload jump back to it; a link with one (`/how-it-works#autofix`) still opens at that section.
- ✅ **Shared, not copied:** the upload box, level switch, score card, ATS readout, flagged line, match card and the Before and After blocks are one component each, used by G11 and the page they came from, so they cannot drift. The questions and the final CTA are the shared ones too. The session list is new.
- ✅ **Plan tags** are checked against the Pricing table by a test.
- ✅ **Animations** (G11 notes): plain functions of time in `lib/marketing/how-it-works.ts`, on the same GSAP clock as G2 and G3; 09, 10 and the last sections are plain CSS fades. Each plays once at about half visible; a click in the Upload panel stops it. Reduced motion shows everything finished.
- ✅ **No flash of the finished state.** A panel was drawn finished and hidden, then shown and set back to 0 together, so its bars and rows drained in view. Panels now wait at their start (`lib/marketing/use-panel-sequence.ts`) and only build up. The finished state shows only with reduced motion, without JavaScript, or if a script fails to load.
- ⚠️ **The homepage, General Analysis and Smart Target pages have the same flash**, not changed yet: "What Gradea checks" on the homepage (its own code); the timed panels on the other two (the shared `useSequence`).
- ✅ **Shown, not live:** Approve, Reject, Re-score and Download are pictures of buttons: no click, no focus, hidden from screen readers.
- ✅ **Temporary destinations:** Choose a file, a dropped file, Upload your CV and Contact us go to Contact; Read our Privacy page goes to `/privacy`. Neither page exists yet.
- ✅ **Search basics:** the notes' title and description, canonical address, FAQ data from the same items, the shared share image, and the page is in the sitemap.
- ✅ **Checked** in Edge at 320, 375, 390, 768, 1024 and 1440: no sideways scroll. The pills, the active section and reloads cover all ten sections, by finger on phones too, and no section changes height while it plays.
- ⚠️ **Build Plan items to tick**, in the backend master, Phase 9:
  - "How it works page (G11): ten sections that explain every feature, with a visual for each": done, can be ticked.
  - "Search and AI-search basics": the sitemap now also has G11; robots.txt, llms.txt, Organization and SoftwareApplication data are still to do.
- ⚠️ **The locked third line is placeholder text** ("Another flagged line from your CV."). The design and the notes' exact copy show a real General page line there, but the notes' own rule and the founder say never a real one. Its wording is ours and its tag is neutral, not amber.
- ⚠️ **"Your CV is never used to train AI models" (section 10) says more than the PRD.** Gradea never trains on CVs, but PRD Section 11 makes no guarantee about the AI providers. The notes' exact copy is used; decide before launch, and keep it the same as the Privacy page.
- ⚠️ **The white panels and cards have no outline.** The design draws a thin line; marketing cards have none (design-system-rules section 5).
- ⚠️ **The title has no "resume"**, as on G3 and G4: the notes give an exact title.
- ⚠️ **Two G11 notes files.** `marketing-how-it-works-dev-notes.md` has no exact copy; `G11-How it works-dev-notes.md` has it and was used.

## Phase 9: Marketing Site (About page, G8)

Noted 10 December 2026 on branch `feat/phase-9-about` (local, not yet on `origin/staging`).

- ✅ **G8 at `/about`**, complete, in two batches. **Batch 1:** the Hero (eyebrow, heading, line, four step pills and the General page's sample score card), Why I built it with the CV stack, What Gradea does (dark band, four icon steps and their links) and Who Gradea is for (four icon cards). Built at the current type scale, not the PNG's. Content in `content/marketing/about.json`; the card's numbers and words are the General page's, from one place.
- ✅ **The CV stack** (G8 notes, "cvStack"): the story fades and rises, then the three cards land in order from the left, each over the lower right of the one before, later cards in front. Each card's lines fill top to bottom as it lands, then "Score 78" fades in and counts up. Sequences are plain functions of time in `lib/marketing/about.ts`, on the same GSAP clock as the other pages. On phones the stack narrows with the screen and keeps its order; its text keeps its size.
- ✅ **No flash of the finished state:** both timed panels wait at their start in the page itself (`usePanelSequence`, as on How it works), with the same fallback if the page's script fails to load. Reduced motion and no JavaScript show the finished page.
- ✅ **Links:** General Analysis, How it works, Smart Target and How it works. Underlined as drawn, more strongly on hover. About is in the footer only, so no nav link is active.
- ✅ **Search basics:** the notes' title and description, canonical address, the shared share image, and the page is in the sitemap.
- ✅ **Checked** in Edge at 320, 375, 390, 768, 1024 and 1440: no sideways scroll, nothing clipped, one H1. No part of a panel goes back while it plays, and reloads from the middle and the bottom start at the top.
- ✅ **Batch 2:** How we score (the text, then the dark panel: the four rows top to bottom, each bar growing as its number counts, then "For a specific job, with Smart Target" and Job relevancy at 64), How we use AI (four icon cards, the same layout as Who Gradea is for), What we believe (Lora Medium lines, each rule drawing from the left in turn), What we promise (ticks, lines, then Read our Privacy page), Who is behind it, the Community band and the shared final CTA.
- ✅ **Founder photo:** a neutral photo icon on Warm Paper for now. To show the real one, add the image to `public/marketing/` and set `ABOUT_FOUNDER_PHOTO` in `lib/config.ts` to its path; nothing else changes. The LinkedIn and X buttons open in a new tab, named "Chima Worlu on LinkedIn" and "Chima Worlu on X", and drop under the text on phones.
- ✅ **Temporary destinations:** Get started free goes to Contact; Read our Privacy page goes to `/privacy`. Neither page exists yet. Join the channel uses the footer's WhatsApp link, from one place.
- ✅ **Without JavaScript** the belief rules are drawn too: the shared finished-page style now also draws a revealed item's line.
- ⚠️ **Build Plan items to tick:** none. Phase 9 has no About-only item: "Pages per PRD Section 24" stays open until Privacy, Terms, Contact and 404 are built, and "Search and AI-search basics" stays open (robots.txt, llms.txt, Organization and SoftwareApplication data).
- ⚠️ **"Get started free" goes to Contact without an "opening soon" note.** No such note exists yet; it belongs on the Contact page when that is built, as for the other pages' buttons.
- ⚠️ **"Your CV is never used to train AI models" (How we use AI) and "never used to train models" (What we promise) say more than the PRD.** Gradea never trains on CVs, but PRD Section 11 makes no guarantee about the AI providers. Same flag as How it works; keep these the same as the Privacy page.
- ⚠️ **Score bar colours are as drawn**: amber for 41 and 58, green for 72 and 80, blue for the job. The hero card, from the General page, shows only the lowest in amber, so the two panels differ.
- ⚠️ **Join the channel is navy, not ink**, and the founder buttons are rounded squares as drawn, not circles (round is for avatars and the score ring only).
- ⚠️ **"What Gradea does" does not mention how an ATS reads the file.** The notes ask for it, but their exact copy for the four steps does not say it. The exact copy is used; add a few words to a step if wanted.
- ⚠️ **The audience icon tiles are navy on pale navy, not peach.** Amber means flagged and is never a decoration (design-system-rules section 2).
- ⚠️ **The audience cards have no outline**, like every marketing card (design-system-rules section 5). The CV cards keep their outline and shadow, as the notes ask: they are paper over paper.
- ⚠️ **Two names for the notes file.** The prompt names `marketing-about-dev-notes.md`, which does not exist; `G8-About-dev-notes.md` was used.

## Phase 9: Marketing Site (Contact page, G7, before backend)

- ✅ **G7 at `/contact`**, the G7 notes' "BUILD NOW (Phase 9)" section only, with its exact copy: the "Gradea is opening soon" note, the title and line, the Email us card (support@usegradea.com as a mailto link from `content/shared/contact.json`, and the reply-time line) and the WhatsApp channel card (Join the channel opens the footer's channel link in a new tab, with an accessible label). Shared nav and footer, tokens only, no animation. Text in `content/marketing/contact.json`.
- ✅ **No form, no Topic dropdown, no request:** they come in Phase 10 with `POST /api/contact`. A test checks the page has no form, field or API call.
- ✅ **One site live flag:** `MARKETING_APP_LINKED` (off). While off, the note shows and every product button lands on Contact: Log in, Get started, the upload box, Match my CV, Start free, the final CTAs and now Get PRO (homepage and Pricing), which pointed at Contact directly and now go through `getProPath()`. Turned on, the note goes and the buttons point to the app (Get PRO to the dashboard until the Phase 7 plan picker has its own address); a test checks nothing else on the page changes. Go to dashboard only shows once the flag is on.
- ✅ **Links checked:** every product button and the "Contact us" links in the FAQ lists reach `/contact`, which now exists. The footer's Privacy, Terms, Earn with Gradea and Vote for what's next still lead to pages not built yet.
- ✅ **Search basics:** title "Contact us | Gradea", the notes' description, canonical address, the shared share image; `/contact` is in the sitemap.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways drag, no scrollbars, nothing clipped, one H1, no errors. The cards stack under 640 and sit side by side from 640. Join the channel is 40 high, 14 at weight 500 (44 on phones to tap); the title is the shared Lora Medium hero title, the line 16.
- ✅ **Icon tiles and card alignment fixed** (12 Dec): the tiles showed empty because the running dev server still held the icon file from before the two new icons were added, and a branch switch did not make it reload it; the page's code was right. The WhatsApp tile now uses a WhatsApp outline added to the footer's icon set (`SocialIcon`, the Tabler shape, as X); the envelope stays the Lucide outline. Both are navy on the pale navy tile and hidden from screen readers. The email link and Join the channel now sit in rows of the same height (40, 44 on phones) at the same gap under the heading, so both cards' last lines sit at the same height. Checked at 320, 375, 390, 768, 1024 and 1440. Tests check both icons and the shared row.
- ⚠️ **Build Plan items to tick:** none. "Pages per PRD Section 24" lists "Contact (with `POST /api/contact`)", which waits for the Phase 10 form, and Privacy, Terms and 404 are not built.
- ⚠️ **As on About:** the cards have no outline (marketing cards, design-system-rules section 5) and the icon tiles are navy on pale navy, not peach (amber is never a decoration). Join the channel is a navy button, as the prompt asks, where the PNG draws an underlined link; the email stays an underlined link.
- ⚠️ **The PNG's sizes are the old, larger scale**, so the title and text use the current tokens, as the notes say.

## Phase 9: Marketing Site (wording, CV optimization system)

- ✅ **Gradea is described as a CV optimization system** (grade, fix, tailor, track), not only a grader, on 12 Dec. The homepage and coming soon descriptions now open "Gradea is a CV optimization system." and cover fixing and tailoring; the homepage and coming soon lines under the heading add fixing and tailoring; General Analysis's description and hero line add "then fix them line by line". "Grade" for the score stays. No marketing text called Gradea a grader, a grading tool or a CV checker. A test keeps it that way and checks the changed lines are full sentences with no colons, semicolons or dashes. The G1 and General Analysis notes say the same.
- ✅ **General Analysis put back** (12 Dec, founder's call): its line under the heading ("Upload your CV and get four scores, with the exact lines to fix.") and its description ("Score your CV or resume on its own. Get a grade, four scores and the exact lines to fix. No job description needed. Free to start.") are the originals again. "Then fix them line by line" said "fix" three times, and the General page is about scoring only. The homepage and coming soon changes stay. The General notes match.
- ⚠️ **Kept, for the founder to decide:** the homepage heading and share image "Find out exactly what's holding your CV back." (also every page's share image text) and the coming soon heading "Find out what's holding your CV back" speak only of problems; the line under each now adds fixing and tailoring. The General cards on How it works and Smart Target ("Score your CV on its own and get four scores, with the exact lines to fix.") describe the General scan beside Smart Target and were left as they are.
- ⚠️ **App screens, backend and emails:** no "grader" or similar. The app uses "grade" for the score only ("Grading your CV", "get your grade"), which stays.

## Phase 9: Marketing Site (Privacy page, G5)

- ✅ **G5 at `/privacy`**, from the G5 notes' exact copy only: the header (title, line, "Last updated 12 December 2026", the date kept once in `content/marketing/privacy.json`) and the eight sections, each with its anchor (for example `/privacy#how-long-we-keep-it`). The payment provider is Bachs, as the notes say (the PNG still says Flutterwave). The support address is a mailto link from `content/shared/contact.json`. Shared nav and footer, tokens only, no entrance animation, no CTA.
- ✅ **Contents list:** plain links that work without JavaScript. The section being read has ink text and an ink left rule (the others muted), by the same reading line and helpers as the How it works pills (`readingSection`, `goToSection`, used unchanged); at the very end of the page the last section is active. A click scrolls smoothly, or jumps with reduced motion, and leaves no #section in the address. On desktop the list is 240 wide and stays in view under the nav; on phones and tablets it is a short grid of links at the top (two columns, four from 640), each at least 44 to tap, and the page is one column. A deep link lands on its section with it active; a reload starts at the top (the shared reload-scroll script).
- ✅ **Links:** the footer Privacy link and the "Read our Privacy page" links on About and How it works already pointed to `/privacy`, which now exists. Title "Privacy | Gradea", the notes' description, canonical address, the shared share image; `/privacy` is in the sitemap.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways drag, no scrollbars, nothing clipped, one H1, no errors. The other built pages are unchanged (see the commit check).
- ✅ **No literal dashes in `tests/marketing-wording.test.ts`:** prettier had turned its \u2013 and \u2014 escapes into the characters; the pattern is now built from character codes. Older literal dashes remain in `lib/scan/result.ts` (a date-range pattern), `tests/results-extras.test.ts` and two generated comments in `styles/tokens.css`; left as they are.
- ✅ **Copy update** (12 Dec, the G5 notes changed): "Who helps us" and "We never train models on your CV" now use the notes' new copy. Checked in the code first. The AI providers at launch are DeepSeek, which reads the CV and any job description, and OpenAI, which scores the CV and drafts the AutoFix and Magic Write rewrites (backend `src/lib/ai/config.ts` on staging), and personal details are removed before every call; the page names both and what each does. Sentry: the frontend and backend setups both drop request bodies, messages, error messages, extra data, breadcrumb content, local variables and AI inputs and outputs before sending, with tests, so the page says error reports never include the text of a CV or a job description. The training wording now matches on every page, as decided 12 Dec: "We never use your CV to train AI models." on About (the No training card and What we promise) and How it works (What happens to your CV). A test keeps the three pages together. The G5, G8 and G11 notes match.
- ✅ **One training promise everywhere** (12 Dec): every marketing line that promises something about training now uses the same words. Smart Target's FAQ (Do you keep the job description?, also in its FAQ data) says "We never use the job description to train AI models." Privacy's section heading and contents link say "We never use your CV to train AI models", and its text "We never use your CV to train AI models. We never use the job description to train AI models." before the line about personal details. The section's address stays `#we-never-train-models-on-your-cv`, so links to it keep working. What is kept or deleted is unchanged. A test sweeps all marketing content and fails on any other wording. The G3 and G5 notes match. No app screen, backend text or email mentions training. Left as they are: the About card label "No training", a code comment in `AboutCards.tsx`, and the Marketing site notes' reminder to check the AI providers' terms.
- ⚠️ **Build Plan items to tick:** none.
  - "Pages per PRD Section 24": Terms, 404 and the Contact form (`POST /api/contact`) are not built.
  - "Privacy page (G5): must say plainly that an AI provider reads the CV text, with personal details removed first, and that Gradea does not control the provider's terms": the notes' copy says the first two but not the last. Add a line to the notes to close it.
  - "Usage analytics ... with the Privacy page naming its cookie": the notes' copy says the usage tool sets no cookie, while `.claude/rules/analytics.md` and `security.md` say the analytics tool sets its own cookie, named on the Privacy page. One of them needs to change before launch; the page follows the notes.
  - Held (28 Nov): the feedback email with the sender's account email is not in the notes' copy.
- ⚠️ **Consistent with About and How it works:** all three say personal details are removed before an AI provider reads the CV, the original file is not kept and CVs are never used to train models. Privacy adds "or fine-tune" and "by us or by our providers". This also settles the earlier About flag: the Privacy notes make the same never-train promise.
- ⚠️ **Contents list on phones** is a two-column grid with the same muted and ink left rules, not chips: eight links in one row would need a sideways scroll.

## Phase 9: Marketing Site (Terms page, G6)

- ✅ **Terms page at /terms** (12 Dec), from the G6 v2 design and the G6 notes: the notes' exact copy with the changes decided 12 Dec (Bachs, no USSD, the CV optimization system line, the fair-use line that points to Pricing). Header, contents list with scroll-spy, nine sections with their own addresses (/terms#plans-and-payments), the shared nav and footer, no CTA and no entrance animation. "Last updated 12 December 2026" is in one place in `content/marketing/terms.json`. Title "Terms | Gradea", the notes' description, the shared share image, in the sitemap. The footer's Terms link already pointed to /terms.
- ✅ **Built from the Privacy page's parts.** The Privacy layout, contents list and styles moved to `components/marketing/legal/` (`LegalPage`, `LegalContents`, `Legal.module.css`) and both pages use them. Privacy looks and behaves the same as before.
- ✅ **Launch offer line** in Plans and payments sits behind `MARKETING_LAUNCH_OFFER_SHOWN`, the Pricing page offer's setting (off). Off, no line, gap or heading is left.
- ✅ **Tests:** the exact copy in order, the anchors and contents links, the date in one place, the offer line on and off, no Flutterwave or USSD, the footer link, and the payment, renewal, refund and fair-use wording checked against the Pricing content.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways drag, no scrollbars, nothing clipped, one H1, scroll-spy order, sticky list, smooth click, jump with reduced motion, deep link, reload at the top, no errors. Every other built page is unchanged.
- ⚠️ **Wording that differs from Pricing:** the launch offer says "your first payment" on Terms (from the notes) and "your first cycle" on Pricing. The other lines mean the same but use different words: naira "Each plan is one payment and does not renew." against Pricing's "One payment per plan, with no auto-renew.", and dollars "Day Pass and Weekly never renew." against Pricing's "Day Pass and Weekly are one payment and do not renew." (Pricing's questions also say "never renew"). Pricing was not changed.
- ⚠️ **Branched from `feat/phase-9-privacy`**, not staging, because Terms reuses the Privacy parts and Privacy is not merged yet. Merge Privacy first.
- ⚠️ **Build Plan items to tick:** none.
  - "Pages per PRD Section 24": the Contact form (`POST /api/contact`, Phase 10) and the 404 page are still to come.
  - "Privacy and Terms wording supplied (template or lawyer) before launch": the notes say a lawyer or template review is needed before launch.

## Phase 9: Marketing Site (Privacy and Terms contents on phones)

- ✅ **One slim button instead of the grid** (12 Dec): below 1024 the contents list on /privacy and /terms folds into one button under the date, "On this page" with the section being read and a small arrow. It stays in view under the nav and its name follows the scroll. Tapping it opens the list as a card that grows to its height; a section, the button again, Escape (focus back on the button), a tap outside or focus leaving closes it. A disclosure button with `aria-expanded` and `aria-controls`, 44 to tap. Picked and linked sections stop just under the button. The text now starts right under the button (Privacy at 390 is 176 shorter).
- ✅ **Desktop unchanged:** Terms at 1024 and 1440 is pixel for pixel the same; Privacy keeps its height. Only the shared legal parts changed (`LegalContents`, `Legal.module.css`), used by Privacy and Terms only.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways drag, the button opens and closes by tap, Enter, Space, Escape and a tap outside, the name follows the scroll, smooth scroll and the reduced motion jump, deep links (/terms#plans-and-payments), reload at the top, no errors. Every other built page is unchanged. The G5 and G6 notes' phones lines match.
- ⚠️ **Build Plan items to tick:** none.

## Phase 9: Marketing Site (404 page G9, Coming soon features G13)

- ✅ **404 page** (12 Dec), from the G9 v2 design and notes: "Error 404", "We can't find that page", the line, Go to homepage (/), Check my CV (Contact with the opening soon note until the site is live, the same flag as the other product buttons) and links to Pricing, Smart Target and Contact. It is the framework's not-found page (`app/not-found.tsx`) inside the shared nav and footer, so every unknown address answers a real 404 with `noindex` (added by the framework) and the title "Page not found | Gradea". No animation. Not in the sitemap. The signed-in variant and a "Something went wrong" page are not built.
- ✅ **Coming soon features at /coming-soon**, where the footer's "Vote for what's next" already pointed: the tag, heading and line, four cards and "Not ready to wait? Check your CV for free". The cards fade and rise once at half visible, 0.1s apart; reduced motion draws them finished. Title, description, the shared share image, in the sitemap. Its text is `content/marketing/coming-soon-features.json` (`coming-soon.json` stays G12 at /).
- ✅ **No backend yet:** with `MARKETING_VOTING_LIVE` off, every "I want this" is a link to Contact with the opening soon note. Nothing is counted or stored, there is no form or email box, no request and no PostHog event. The voted state ("Counted, thanks" with a tick) is built behind the setting; on, a tap shows it for that card. Phase 10 adds `POST /api/feature-vote`, the save and the per-browser memory (PRD FR-57).
- ✅ **Links:** every internal link on the built pages now reaches a page, except the footer's "Earn with Gradea" (/earn), which is not built and shows the 404.
- ✅ **Checked** at 320, 375, 390, 768, 1024 and 1440: no sideways drag, no scrollbars, one H1, cards stack and 404 buttons stack on phones, 44 to tap, no errors. Every other built page is unchanged.
- ⚠️ **For the founder:** check Nigerian job coverage before promising anything on the Job board card (G13 notes).
- ⚠️ **Build Plan items to tick:**
  - "Footer additions: a social icon row (see above), an "Earn with Gradea" link, and a "Coming soon" column with one link to the Coming soon page (G13), per FR-53." The Coming soon link now reaches the page. The Earn link is there; its page comes with the affiliate phase.
  - Not yet: "Coming soon features page (G13) per FR-57" waits for the Phase 10 vote endpoint (its done-when is a saved vote). "Pages per PRD Section 24" waits for the Contact form (Phase 10).

## Docs copy, Bachs (12 Dec)

- ✅ **PRD, SRS and Build Plan copied from the backend** (staging, after PR #79 "Bachs is the payment provider for launch, no USSD"): `docs/Gradea_PRD_v2.md`, `docs/Gradea_SRS.md` and `docs/Gradea_Build_Plan.md` now match the backend masters byte for byte. They now say Bachs instead of Flutterwave, no USSD, the launch offer on the first payment, and a fair-use limit that is shown (no longer "quiet").
- ✅ **No new ticks made here.** The copy brings the ticks already in the backend master: Workable job pages (backend, 9 Dec), the How it works page (G11), the hero scan and scroll-reveal animations, and the reworded Payment foundation item.
- ✅ **Docs only:** no code, tokens or styles changed. The copies are kept out of Prettier on purpose (`.prettierignore` lists `docs/`), so they stay identical to the masters.

## Docs copy, billing rules 2 (13 Dec)

- ✅ **PRD, SRS and Build Plan copied from the backend** (branch `docs/billing-rules-2`, founder decisions of 13 Dec): upgrade with credit (FR-44) not at launch, no proration, downgrade or switch at the next renewal; while PRO the plan picker shows the current plan and greys out the others; Renew on a naira plan adds the days to the end date; the order summary (E2) is shown to everyone with a processing fee line and "Continue to payment"; renewal screens are dollar only and naira plans get "Your plan ends in 3 days" with Renew; new Bachs open questions; Phase 7 dev notes pointer and the app nav item. The copies match the backend byte for byte.
- ✅ **No new ticks.** The app nav item and the Phase 7 dev notes pointer are not ticked.
- ✅ **Docs only:** no code, tokens, styles or shared components changed.

## App nav, plain look (13 Dec)

- ✅ **Second look on the shared app nav** (`components/app/AppTopBar.tsx`, S2), from `docs/design/app-nav-dev-notes.md`: one prop, `variant="plain"`, with the white bar still the default. The plain bar has no fill, so it sits on the page's Warm Paper, with a 1px hairline (`--color-border-card`) along the bottom edge only. The line is an inset shadow, so the bar stays 64 high and nothing under it moves. Contents, sizes, wordmark, avatar and menus are the same in both looks. `ViewerTopBar` passes the prop through. Tokens only, no new colours.
- ✅ **Plain on the stand-alone screens:** A1 Upload (all states, guest and signed in), B1 Processing (also the "Grading your CV" wait on the results address), B2 Unreadable file and AI failed, D1 Guest session expired, F1 Dashboard (including its error state), F2 History, F9 History no scans, F5 Profile and the F8 Delete account popup over it.
- ✅ **White bar kept, untouched:** B3 Results, C1 Job-specific results and everything over them, B2 Details failed, F4 Historical review, and the A3 sign up wall (being redesigned; A4, A5 and A6 do not use this nav).
- ⏭️ **Not built yet, so skipped:** D3 Something went wrong (signed in and guest; today only the full-page error with the logo exists), E1 to E5, E9, F6 and F7. They pass `variant="plain"` when they are built.
- ✅ **Checked** at 320, 375, 390 and 1440 against a build of staging: on every plain screen only the bar changed, every pixel under it is the same; results, job results, historical review and the sign up wall are pixel for pixel the same; the bar is 64 high, the account menu opens on screen, no sideways drag, no missing images, no new errors. Marketing and sign-in pages do not use this nav and all load.
- ⚠️ **Build Plan item to tick (backend master):** "(Frontend) App nav: new look for non-result screens. Dev notes: `docs/design/app-nav-dev-notes.md` (13 Dec)." The look is built and switched on for every built screen; the screens still to come only pass the prop.

## Phase 7: Billing (E1 to E5 payment screens, 13 Dec)

- ✅ **E1 Plan picker at /billing/plans** (signed in only), from `docs/design/phase-7-billing-dev-notes.md` and the Phase 7 PNGs: heading, lead, four plan cards (Day Pass, Weekly, Monthly, 3-Month), "PRO includes" and the non-refundable footnote. Naira wording says nothing renews (30 and 90 days); the dollar wording (Monthly and 3-Month renew) is built behind the same switch. No currency switch here (founder, 13 Dec): the page shows the currency the server prices in, naira until location detection is built. Prices come from the existing plan data (`lib/marketing/pricing.ts`), nothing new invented.
- ✅ **While PRO is active:** the current card has the "Your plan" tag and its end or renewal date; it shows Renew when the plan does not renew itself and a switched-off "Current plan" for a dollar Monthly or 3-Month. Which of the two is the server's answer (the quote, or 409 `plan_renews_itself`), never a guess. Every other card is greyed with "After your plan ends", the Day Pass is left out when the current plan is longer, and no offer shows.
- ✅ **Launch offer:** the tag, the half price, "50% off your first payment. Usually ₦4,000." and "x of 20 launch-offer spots left." show only when the offer is on, in naira, with no current plan, and the count only when a real number arrives. Both stay off today (`MARKETING_LAUNCH_OFFER_SHOWN`, `LAUNCH_OFFER_SPOTS_LEFT` in `lib/config.ts`) until the plans endpoint can say they are true. The dollar offer stays hidden.
- ✅ **E2 Order summary at /billing/order?plan=** for everyone: the plan line, the green launch offer line only when the quote has a discount, the processing fee sentence (no amount), "Total before fee", the renewal or one-payment line, non-refundable, "Continue to payment" and the Bachs line. Every amount is the server's quote (`GET /api/billing/quote`), nothing is worked out in the browser. The button sends only the plan (`POST /api/billing/checkout`), locks after one tap, and goes to the page the server returns. A refused plan (for example another plan while PRO) shows the server's message.
- ✅ **E3, E4 and E5 at /billing/confirming/[reference]**, the backend's return address: "Confirming your payment" asks `payment-status` with backoff (2s, growing to 15s at most) and stops once settled; after 60 seconds the taking longer line with "Check again" and "Contact us". Success (E4) shows only once the server says the payment succeeded and the account is PRO; coming back from Bachs never turns PRO on. "Go to my dashboard" goes to the Dashboard. Failed (E5): "You were not charged", Try again and Choose another plan, both to the plan picker. Nothing about the payment is kept in the browser (founder, 14 Dec: no session storage for billing, the privacy test stays as it is), so the screens do not return to the exact results page or retry the same plan. An unknown reference gets a contact line.
- ✅ **Look:** the section 2 look (Warm Paper, white cards with the hairline, Lora 30 headings, 40 buttons, 44 to tap on phones) and the plain app nav on all five screens. Tokens only, the audit passes. Private pages: noindex, not in the sitemap.
- ✅ **Checked** at 320, 375, 390 and 1440 against fake backend answers: every state, no sideways drag, no errors except the expected 409 answers; the whole flow (choose, continue, back from the payment page, waiting, PRO on) works and polling stops once settled. Every other built page still loads with no new errors. No shared component changed.
- ⏭️ **Not built or still placeholders:** the plans endpoint (offer and spots left), location detection, the dollar offer prices, the processing fee amount, the Billing page and the account menu's Billing link, "See PRO plans" in the Get PRO popover and the marketing Get PRO links (both still off so result and marketing screens stay the same), the logged-out pricing to sign up to E2 flow, and analytics events (the shared list is empty).
- ✅ **Decided (founder, 14 Dec):** E4's button reads "Go to my dashboard" (the design said "Back to my results"), and the PRO state 3-Month card keeps "₦3,000 a month" (the design said "Every 3 months"). E3 to E5 designs show the white bar; they use the plain bar as briefed.
- ⚠️ **Build Plan items to tick (backend master), frontend part:**
  - Not yet, almost: "Checkout and payment states: order summary (E2) ... pay button locks after one tap; idempotent webhooks." Built and tested except "success returns the user to where they were" (E4 goes to the Dashboard by decision, 14 Dec); the webhooks are backend.
  - "Plan changes while PRO (13 Dec) ..." The plan picker's current plan, Renew or "Current plan", and greyed cards.
  - Not yet: "Checkout flow" (needs the plans endpoint and location detection), "Logged-out visitor flow", "Launch offer sold out", "Dashboard billing display", the held "Unlock with PRO" item and the "Get PRO" popover content.

## Phase 7: Billing (E1 Day Pass while PRO, 14 Dec)

- ✅ **Decision (founder, 14 Dec):** the Day Pass card is no longer hidden when someone has a longer plan. While any plan is active, E1 shows all four plans: the current plan with "Your plan" and Renew (or "Current plan" for a dollar Monthly or 3-Month), and every other plan, the Day Pass included, greyed with "After your plan ends". When the current plan is the Day Pass, its card keeps Renew as before. This replaces "the Day Pass is left out when the current plan is longer" in the E1 entry above.
- ✅ **Dev notes updated:** `docs/design/phase-7-billing-dev-notes.md` (E1, PRO current plan) now says the Day Pass stays visible and greyed while any other plan is active. The launch offer is still not shown to people who already have a plan. The design PNG still shows three cards; the notes win.
- ✅ **Changed:** `planPicker` in `lib/billing.ts` (the picker's card list) and a comment in `components/billing/billing.module.css`. No other page or shared component changed. The server rules are unchanged: checkout for any plan other than the current one is still refused while PRO is active, and the greyed cards are switched off, never links.
- ✅ **Checked:** a naira Weekly plan (the reported case), naira Monthly, dollar Monthly and a Day Pass plan at 320, 375, 390 and 1440: four cards, no sideways drag, every button 44 to tap on phones, no errors except the expected 409 answers. Every other built page still loads with no new errors and no missing images.
- ⚠️ **Build Plan items to tick (backend master):** "Plan changes while PRO (13 Dec) ... The plan picker shows the current plan and greys out the other plans ("After your plan ends") until the plan ends ..." The picker part is now true for every plan. Also copy the updated E1 notes line to the master copy of the Phase 7 dev notes if it lives in `gradea-backend`.

## Phase 7: Billing (E3 end state, 14 Dec)

- ✅ **Decision (founder, 14 Dec):** /billing/confirming/<reference> no longer waits for ever. After 10 minutes (`PAYMENT_WAIT_LIMIT_MINUTES` in `lib/config.ts`) it stops checking and ends calmly: a still, navy information icon in place of the spinner, the heading "We're still waiting to hear about your payment" and the line "We haven't had a final answer about this payment yet. If you were charged, PRO turns on by itself as soon as the payment is confirmed, and you don't need to pay again. If you weren't charged, you can choose a plan and try again."
- ✅ **Ways on:** "Check again" is the only button (outline) and runs one more check without starting the wait again; "Choose a plan" links to /billing/plans and "Contact us" to the Contact page. If that check finds a success or a failure, the page moves to E4 or E5 as before.
- ✅ **Unchanged:** the check pattern (at once, then 2s growing by 1.5 to 15s at most), the 60 second "taking longer" line with its wording ("as soon as your payment is confirmed"), E4 and E5. The waiting now lives in `watchPayment` (`lib/billing.ts`) so it can be tested with simulated time.
- ✅ **Notes updated:** the E3 section of `docs/design/phase-7-billing-dev-notes.md` has the end state and the 10 minute limit.
- ✅ **Shared component touched:** `components/icons/FieldIcon.tsx` gains one new icon, "info" (Lucide). Nothing else in it changed, so every other icon is the same.
- ✅ **Checked** at 320, 375, 390 and 1440 (timers sped up in the test browser only): the end state shows at the limit, checks stop, Check again makes one check, then E4 or E5 when there is a result; no sideways drag, 44 to tap on phones, no errors. Every other built page still loads with no new errors and no missing images.
- ⚠️ **Why the end state is needed:** the backend keeps a declined or abandoned payment `pending` (it only marks `failed` for a wrong amount), so the page cannot tell waiting from declined. Handling the Bachs failure or expiry event in the backend would let a decline reach E5.
- ⚠️ **Build Plan items to tick (backend master):**
  - "Checkout and payment states: order summary (E2) for everyone ... "Confirming your payment" screen polling `payment-status`, a "taking longer than usual" state after about 60 seconds; failed or cancelled state ("You were not charged"); success returns the user to where they were; pay button locks after one tap; idempotent webhooks." The frontend part is now complete: the waiting ends, and E4 returning to the Dashboard is the founder's decision of 14 Dec. The webhooks are backend.

## Phase 7: Billing batch 3b (E1 on the plans endpoint, F6, F7, E8, E9, 15 Dec)

- ✅ **E1 Plan picker on `GET /api/billing/plans`:** the currency, every price, each plan's state (available, renew, current, after_plan_ends) and the launch offer now come from the server. The browser no longer works out the currency from the region or asks for a quote to learn about Renew. The Day Pass stays visible and greyed ("After your plan ends") while another plan is active. The launch offer and the "x of 20 launch-offer spots left." line show only when the server sends `launch_offer` and the homepage launch pill setting (`MARKETING_LAUNCH_OFFER_SHOWN`) is on, so they stay hidden for now. The two typed settings `LAUNCH_OFFER_CAP` and `LAUNCH_OFFER_SPOTS_LEFT` are removed, because the cap and the count are the server's.
- ✅ **F6 Billing (`/billing`), all seven frames,** from data the backend already returns: Free, Day Pass (end with its time), naira plan ("Ends on ... This plan does not renew automatically." and Renew), dollar Monthly card ("Your next charge is $9.99 on <date>." and Cancel renewal), Renewal cancelled ("PRO until <date>. Renewal is off."), Grace (the "Your PRO has ended" notice, end and download deadline with times, Renew) and Expired (locked, saved until, Get PRO again). Sources: `GET /api/auth/me`, then `GET /api/billing/plans` (PRO or grace) or `GET /api/history` (Free, to tell Free from Expired). Two requests a load. Renew goes to E2 for the same plan only when the server says it can be bought, otherwise to E1. Private page (noindex, not in the sitemap), plain app nav.
- ✅ **F7 Cancel renewal (dollar plans only):** the popup with "Keep my plan" as the main button and focus, "Cancel renewal" as the quiet confirm. One `POST /api/billing/cancel-renewal` with no body; on success the page moves to Renewal cancelled from the server's `pro_until`, without asking again. If it fails the popup stays open with "We couldn't cancel your renewal just now. Your plan has not changed. Please try again soon." (new line, so the payment wording is never used here).
- ✅ **E8 and E9 banners** (`components/billing/PlanBanners.tsx`), wording as in Figma: the Day Pass last-hour warning (`DAY_PASS_WARNING_MINUTES = 60` in `lib/config.ts`, closable), the download-only grace (with the deadline) and the locked results, chosen by `endingBanner` from the server's plan and dates; and the E9 renewal problem with its Update card popup. They are built but not placed on any page in this build: E8 belongs on the result screens and E9 on the dashboard, which stay untouched, and their Renew button only appears when the page passes a link, so placing them and linking them to payments is the separate step.
- ✅ **Wording:** `content/app/billing-account.json` (F6, F7) and `content/app/plan-banners.json` (E8, E9). Page copy has no colons, so the dev notes' "Next charge: $9.99 on <date>." is written "Your next charge is $9.99 on <date>." (the existing billing copy test also bans colons).
- ✅ **Not linked yet, as asked:** the Get PRO buttons, the Get PRO popover, the account menu (its Billing entry stays off) and the result pages do not lead to the payment flow or to `/billing`. Only the billing pages' own buttons link to each other.
- ✅ **Shared components:** none changed. The new screens use `AppTopBar` (plain look), `ScanCvButton` and `FieldIcon` (clock, lock, alert, close) as they are.
- ✅ **Checked** against a stand-in API at 320, 375, 390 and 1440: the seven F6 frames, F7 (focus on Keep my plan, Escape closes, confirm sends one request with no body, then Renewal cancelled; a failure keeps the popup open), E1 (naira, dollars, a naira Weekly with the Day Pass greyed, a dollar plan with Current plan, the offer hidden by its setting) and the four banners on a preview page in a scratch copy only. No sideways drag, 44 to tap on phones, no console errors. Every other built page still loads with no new errors and no missing images.
- ⚠️ **Waiting for the backend (not invented, so hidden or switched off):**
  - Payment history: no `GET /api/billing/history` yet, so the Payment history card (with "No payments yet.") is not shown in any frame. E4 already says "You can see this payment on your Billing page.", which is only true once this exists.
  - Resume renewal: no `POST /api/billing/resume-renewal`, so the button shows switched off. F7's line "You can resume any time before then." depends on it.
  - Update card: `POST /api/billing/update-card` answers 501 `billing_not_available` and has no success shape, so Update card is not shown on F6 and E9's Continue is switched off.
  - E9 trigger: no field says a dollar renewal charge failed (for example a `renewal_failed` flag or the next retry date on `/api/auth/me` or `/api/billing/plans`), so E9 cannot be shown yet. "We will try again" also waits for how Bachs retries.
  - Refresh after a change: the cancel answer is enough for F6, but `/api/auth/me` has no auto-renew field, so other pages learn about a cancelled renewal only from `/api/billing/plans`.
- ⚠️ **Build Plan items to tick (backend master):**
  - "Dashboard billing display: current plan, renewal status, time remaining for an active Day Pass. Billing page with the seven states in PRD Section 15 ...": partly. The Billing page's seven states are built; payment history (`GET /api/billing/history`) and the dashboard billing display are not, so do not tick it yet.
  - "Auto-renewal logic: ... `cancel-renewal`, `resume-renewal` and `update-card` endpoints, for dollar plans only (13 Dec).": the frontend Cancel renewal (F7) is done; resume and update card wait for the backend. Do not tick yet.
  - "Plan changes while PRO (13 Dec): ... The plan picker shows the current plan and greys out the other plans ("After your plan ends") until the plan ends. Only a dollar Monthly or 3-Month current card shows a disabled "Current plan" ...": the frontend now takes this from `GET /api/billing/plans`. Tick if the backend side is ticked.
  - "Launch offer sold out: offer tags and "spots left" text disappear at 20 redemptions.": E1 shows them only from the server's `launch_offer`, which is null at 20. Tick for E1; the marketing pages still use their own setting.
  - "Expiry handling: ... Banner with deadline and Renew action ...": the banner is built (E8 grace) but not placed yet. Do not tick until it is placed on the result screens.

## Phase 7: Billing, no Resume renewal at launch (15 Dec)

- ✅ **Decision (founder, 15 Dec):** Resume renewal is not at launch. Bachs has no way to undo a cancel, so a cancelled subscription is final: the person keeps PRO until the paid end date, then buys the plan again. Revisit once Bachs confirms a cancel can be reversed.
- ✅ **F6 Renewal cancelled:** the switched-off "Resume renewal" button is gone, with its field, its wording and its tests. The card shows "PRO until <date>. Renewal is off." and no button.
- ✅ **F7 Cancel renewal:** the popup no longer says "You can resume any time before then." It now reads "You keep PRO until <date>. After that you won't be charged, and your plan moves to Free."
- ✅ **After a cancel:** the page shows a calm line under the plan, "Your plan stays on until <date>. After that you can choose a plan again.", in ink with no colour or icon, announced to screen readers. The date is the server's `pro_until` from the cancel answer.
- ✅ **Notes updated** (`docs/design/phase-7-billing-dev-notes.md`): the 15 Dec line in section 1, the F6 Renewal cancelled line, the F7 popup line and the new line after confirming, and item 8 in "Waiting for Bachs" (whether a cancel can be reversed). The F6 Monthly card line now has the built wording "Your next charge is $9.99 on <date>." so the notes match the page.
- ✅ **Untouched:** Update card, every other page and every shared component (`AppTopBar`, `ScanCvButton` and `FieldIcon` are used as they are).
- ✅ **Checked** against a stand-in API at 320, 375, 390 and 1440: Renewal cancelled has no button and no resume wording, F7 shows the new line, confirming sends one request and shows the calm line with the server's date, a failure keeps the popup open. No sideways drag, 44 to tap on phones, no console errors. E1 to E5, the payment flow and all 48 page loads are unchanged.
- ⚠️ **Build Plan (backend master):** the "Auto-renewal logic" item still names `resume-renewal` among the dollar endpoints; it is not at launch (15 Dec), so that item needs the same change in the backend master. No item to tick from this change.

## Phase 7: Billing connected to the app (15 Dec)

- ✅ **Account menu:** Billing is switched on for everyone signed in and goes to `/billing`. A person with no plan lands on F6's Free state (F9 notes). The menu's destinations are one exported map, `ACCOUNT_MENU_PATHS`.
- ✅ **Get PRO to the plan picker (`/billing/plans`):** "See PRO plans" in the B7 popover is now a link to E1. Every button that opens B7 still opens it, so they reach E1 through it: the results top bar Get PRO, the phone More menu Get PRO, the used AutoFix trial's "See PRO plans", locked AutoFix and C9 "Unlock with PRO", and the dashboard's Get PRO band, Scans left and Recent scans links. The three switched-off Get PRO buttons are now links to E1 with the same look: History "Get PRO again" (PRO ended), History "Get PRO" (Free upgrade line) and Historical Review "Get PRO again" (PRO ended). Marketing pages are untouched.
- ✅ **E8 on the result screens (B3 and C1):** under the white top bar, in the slot the fair-use banner already uses, from the session the page already loads. A Day Pass in its last hour and the 24-hour grace show it, with Renew to E1. Saved results locked needs `GET /api/history`, which these pages do not ask, so that case stays with History and F4.
- ✅ **E9 on the dashboard:** under the top bar when the session says PRO is on, set to renew (`auto_renew`) and the charge failed (`renewal_failed`). "Fix payment method" opens Update card with Continue still off. Look and wording of both banners unchanged.
- ✅ **E2 to E5 and F6:** unchanged and still work when reached from these links. E4's "Go to my dashboard" always goes to `/dashboard`, whatever the way in.
- ✅ **Shared files touched:** `components/app/AppTopBar.tsx` (Billing entry and `ACCOUNT_MENU_PATHS`), `components/results/GetPro.tsx` and `get-pro.module.css` (See PRO plans as a link), `components/dashboard/dashboard.module.css` (`.textLink` has no underline as a link), `components/results/ResultsScreen.tsx` (`ResultsPlanBanner`), `components/dashboard/DashboardScreen.tsx` (`DashboardRenewalBanner`), `lib/plan-banners.ts` (`renewalProblemShown`). History and Historical Review link their own buttons.
- ✅ **Checked** against a stand-in API at 320, 375, 390 and 1440: each link lands on its page, each banner shows and hides as above, no sideways drag, banner and popup buttons 44 tall on phones, no console errors. E1 to E5, the payment flow and all 48 page loads are unchanged.
- ⚠️ **Build Plan (backend master):** no Phase 7 item is fully done by this batch. "Expiry handling" now has its banner with the deadline and Renew placed; tick it once the backend grace move is confirmed on staging. "Held (28 Nov) Unlock with PRO opens the plan picker" is reached through B7 (Unlock opens B7, whose See PRO plans opens E1); tick it if that is accepted, or say if Unlock should skip B7. "Get PRO preview popover content" stays open: B7 still has no prices or offer line.
- ✅ **Follow-up (15 Dec):** C9's "Unlock with PRO" (Magic Write locked) is now a link straight to `/billing/plans` with the same look, and no longer opens B7. The other Get PRO buttons are unchanged. History's "Get PRO" in the Free upgrade line has a tap area 30 tall (padding above and below the inline link, worked out from 1.5rem), on each line when it wraps at 320, with the text and the line in exactly the same place. Shared files touched: `components/results/MagicWrite.tsx` and `magic-write.module.css` (C9 link), `components/results/AutoFix.tsx` (C9 no longer opens B7). Build Plan item to tick in the backend master: "Held (28 Nov), with the E1 plan picker: the Unlock with PRO button ... opens the plan picker".

## Phase 7: Currency switch and payment history (15 Dec)

- ✅ **E1 NGN | USD switch** (decided 15 Dec, PRD FR-21): drawn as in the E1 frames, two outlined buttons with the picked one tinted. It starts on the server's answer, which without a choice is `default_currency` (for where the person is). Tapping the other currency asks `GET /api/billing/plans?currency=` again and the page takes the server's prices, captions, lead, footnote and plan states. The launch offer never shows in dollars. A switch that could not load keeps the old prices and says so in one line. The address gets `?currency=`, so Back to plans from E2 keeps the choice.
- ✅ **Currency carried through:** every Choose and Renew link on E1 carries the currency shown, E2 asks `GET /api/billing/quote?plan=&currency=`, and Continue to payment sends `{ plan, currency }` to checkout. No price or amount is ever sent from the browser.
- ✅ **Active plan:** the switch stays visible, as in the "PRO current plan" frame, fixed on the currency the plan was paid in, with the other currency dimmed and switched off. Tapping it sends nothing. Under it: "You're on Monthly. Other plans open when it ends." The other plans stay greyed with "After your plan ends".
- ✅ **F6 Payment history** from `GET /api/billing/history`, asked alongside the session: Date, Plan, Amount (in the currency charged) and Status (Paid or Failed), newest first, as in the F6 frames. A Method column (Card or Bank transfer) shows only when the server names a method, and an undescribed payment stays blank. "No payments yet." when there are none (F9 notes). A failed load says so in the card, with its own Try again, and never hides the plan. On phones each payment is two lines (date and amount, then plan and status, method under the plan). This makes E4's "You can see this payment on your Billing page." true.
- ✅ **See plans** on the Billing page, a quiet link in the plan card's actions to `/billing/plans`, in every state except Free and Expired, where the main button (Get PRO, Get PRO again) already goes there.
- ✅ **Shared files touched:** `lib/billing.ts` (currency on the plans, quote and checkout requests, `plansPath`, `parseCurrency`, the picker's switch and plan line), `lib/billing-account.ts` (`fetchBillingHistory`, `paymentRows`), `components/billing/account.module.css` (`.quiet` has no underline as a link, history styles). No shared app component, the cancel renewal flow, the banners or the result screens changed.
- ✅ **Checked** against a stand-in API at 320, 375, 390 and 1440: switching, the currency reaching the quote and the checkout body, Back to plans keeping it, a dollar default, the fixed switch with no request, each history state and Try again, no sideways drag, 44 to tap on phones, no console errors. E1 to E5, F6 and F7, the links and banners, and all 48 page loads are unchanged.
- ⚠️ **Dates:** September shows as "Sept" (the shared `dayMonthYear`, used across the app, follows the browser's British short month). Left as it is because changing it changes other pages; the design shows "Sep".
- ⚠️ **Build Plan (backend master):** "Dashboard billing display ... Billing page with the seven states ..., payment history from `GET /api/billing/history`, and the billing-error contact link": the Billing page part is now done; tick it if the dashboard part (current plan, renewal status, Day Pass time left) is accepted as built. "Location detection for the default currency": the frontend now follows `default_currency`; tick it once the backend's location setting is on in staging.

## Phase 7: Dollar launch offer on the screens (17 Dec)

- ✅ **E1** (PRD FR-58, billing notes E1, 17 Dec): the launch offer now shows in dollars too, only when the server sends `launch_offer_price` and the launch setting (`MARKETING_LAUNCH_OFFER_SHOWN`) is on. It uses the same tag and note as naira ("50% off your first payment. Usually $9.99." and "Usually $24.99.") with the server's $4.99 and $12.49, and the spots line. A dollar Monthly or 3-Month that the server says will not renew (`renews_itself` false, for a launch offer or a Renew) has the caption "One payment, no renewal" instead of "Renews every month". When no plan on the page renews, the lead and footnote use the one-payment wording, so the page never says "Cancel renewal any time" when nothing can renew.
- ✅ **E2**: no change needed. It already shows the server's quote: the plan price, the "Launch offer, 50% off your first payment" line, the total, "30 days. One payment, no renewal." and "Your plan lasts 30 days and does not renew." (`renews_automatically` false). Tested.
- ✅ **E4 and F6**: no change needed. For a dollar plan bought on the offer the server sends `renews: false` and allows a Renew, so E4 says "Your Monthly plan is on until <date>." and F6 shows "Ends on <date>. This plan does not renew automatically." with Renew, no next charge and no Cancel renewal. Tested.
- ✅ **Shared files touched:** `lib/billing.ts` (E1 rules), `content/app/billing.json` (the lead and footnote keys are now `once` and `renews`, plus `captions.oneOff`). No shared component.
- ✅ **Checked** against a stand-in API at 320, 375, 390 and 1440, with a check build that had the launch setting on: the dollar offer on E1, E2's breakdown, E1 and F6 for a dollar offer plan, and a dollar page without the offer. With the setting off as committed, the offer stays hidden. E1 to E5, F6 and F7, and all 48 page loads are unchanged.
- ⚠️ **"−$5"**: the shared price formatter (`lib/marketing/pricing.ts`, also used on the marketing pages) leaves off ".00", so E2's dollar offer line reads "−$5", not "−$5.00". Left as it is because changing it changes the marketing pages.
- ⚠️ **Settings:** while the server's offer is on and the frontend launch setting is off, E1 shows full prices but checkout charges the offer price, and the captions already say "One payment, no renewal". The two settings must be switched on together.
- ⚠️ **Build Plan (backend master):** under "Decide the dollar first-payment prices ...", the Progress note says "Left (frontend): show the dollar offer note and say "One payment, no renewal" on an offer card". That part is now done. The item itself is already ticked.

## Phase 7: E9 card link line and E1 phone list (18 Dec)

- ✅ **E9** (billing notes E9, 18 Dec): after "Fix your payment method to keep PRO. We will try again." the banner now says "Our payment partner Bachs has emailed you a secure link to update your card. The link works for 30 days." as plain text, with no button or link. The title and message are unchanged. The text is `renewal.cardLink` in `content/app/plan-banners.json`. Tested.
- ✅ **E1 PRO includes on phones** (under 640 wide): one column centred under the heading, the ticks lined up on the left, 12 between items, and 32 above and below "Purchases are non-refundable." (the page's bottom space on the plan picker only, through its own `pickerPage` class). Desktop and tablet are unchanged. The list is only on the plan picker. Tested.
- ✅ **Billing dev notes:** the seven Bachs webhook events are listed (adding `collection.failed` and `checkout.expired`), and the E9 line is added. The Weekly 1-day reminder wording ("Your plan ends tomorrow") was already in the notes.
- ✅ **Shared components touched:** the renewal banner (`PlanBanners.tsx`, shown on the Dashboard) and the plan picker's PRO includes list (`PlanPickerScreen.tsx`, `billing.module.css`).
- ✅ **Checked** against a stand-in API: E9 on the Dashboard and E1 at 320, 375, 390 and 1440, all 48 page loads unchanged, and the 22 billing states and the payment flow.
- ⚠️ **Build Plan (backend master):** nothing new to tick.
