# Gradea — Build Plan

**Companion document to:** Gradea PRD v2, Gradea SRS

---

## Overview

**Designs rule.** The Figma designs are exported as PNG, one image per screen state, into `docs/design/`, a little at a time, named by screen ID, screen name and state, separated by " - " (for example `G12 - Coming-soon landing page - Error.png`). Each phase lists the screens it needs. Before a phase starts, those images must be in the folder. The agent builds a screen only from its design. If an image is missing, stop and ask. Do not guess a screen.

This Build Plan sequences Gradea's MVP development into 10 phases (plus two small launch phases, 9B Affiliate programme and 9C Admin dashboard, and a post-MVP outline), ordered by dependency: foundational infrastructure first, then the core scan loop, then features that build on it (Smart Target, PRO capability, the dashboard, paywall UX), then billing, generation, the marketing site, and finally launch readiness. Each phase has a defined scope and a "done when" condition, so progress can be checked concretely rather than assumed.

This plan assumes the PRD and SRS as settled inputs. Where a phase depends on an open item from either document (e.g., final payment provider selection), that dependency is called out explicitly.

**Note on the community:** the welcome email (Phase 1) includes an invite to follow Gradea's WhatsApp channel, where the founder shares updates, CV tips and real CV-improvement stories (score progress, feedback learned, wins), not a support or troubleshooting channel. A WhatsApp channel is one-way. X Communities need a paid X plan, so no X or Reddit community is created for now; others can be added after launch. Creating the channel and putting its link in `content/emails/welcome.json` (`community_whatsapp_url`) is a founder-owned, non-engineering task, not a Build Plan phase, and does not block any phase's completion. It should have a few real posts before public launch, so the welcome email isn't linking new users to an empty space.

---

## Phase 0 — Coming-soon page

**Designs needed in `docs/design/` before this phase starts:** G12 Coming-soon landing page (one state: logo, one line and social icons, no email box).

- Repositories: in the `usegradea` GitHub organization, `gradea-frontend` (Next.js, TypeScript) and `gradea-backend` (standalone API server, TypeScript, Prisma, PostgreSQL). Each has `main` (production) and `staging` branches, the rule that nothing is pushed straight to either branch (a convention in `git-conventions`, because GitHub's free plan cannot enforce branch protection on private repositories; switch on real protection when the plan allows), its own `AGENTS.md`, `CLAUDE.md`, `.claude/rules/` and `.claude/skills/`. The backend repo also holds the master `docs/`; the frontend repo holds read-only copies plus the design PNGs and screen notes. Work happens on feature branches.
- CI/CD: a GitHub Action in each repo runs the checks on every pull request. Each repo gets its checks as part of its project setup in this phase, because there is nothing to check before the project exists. The deploy steps only run after the checks pass, which is how a failing check stops a release without branch protection. In `gradea-frontend`, a second Action runs after the checks pass on `staging` or `main` and pushes that branch into the personal deploy fork, which Vercel deploys (SRS Section 13). The deploy repo is a private, empty repository in the personal account (`gradea-frontend-deploy`) with Actions turned off. The token is a fine-grained token limited to that repo (Contents and Workflows read and write) and expires after a year, so renew it before then. It is stored as a repository secret named `DEPLOY_FORK_TOKEN` on `gradea-frontend` (GitHub Free cannot share organization secrets with private repositories), and the deploy repo name is a repository variable named `DEPLOY_FORK_REPO`. Vercel deploys the deploy repo: `main` is production and `staging` is a preview.
- Shared file: the backend writes the API data shapes and the analytics event list into one generated file, and the frontend keeps a copy, made by hand until Phase 1 (SRS Section 2).
- Frontend setup (`gradea-frontend`): `next/font` with Lora 700 and Inter 400, 500, 600 and 700 (with Inter's `latin-ext` subset), `styles/tokens.css` imported once, the token audit passing, and the content-file loader with generated types.
- Backend (`gradea-backend`): nothing is deployed in this phase. The coming-soon page is frontend only and collects no emails. The backend host (Render, with Neon Postgres 18 in Frankfurt) is chosen and deployed when Phase 1 needs it.
- The coming-soon page built from the design (G12) with the content JSON file: logo, one line and the social icons (a link only when its url is filled). No email box and no call to the API.
- PostHog with the shared event list and the privacy limits from PRD Section 19 (first event: page view).
- Deploy: the frontend only, through the deploy fork on Vercel (staging and production), then usegradea.com pointed at the production frontend. The backend deploy waits for Phase 1.

**Done when:** a visitor can open usegradea.com and see the coming-soon page with the social icons, each a real link once its account exists. The page is live in production and PostHog records page views.

---

## Phase 1 — Foundation

**Designs needed in `docs/design/` before this phase starts:** A4 Sign up / Log in, A5 Forgot password, A6 Account link confirm, H1 Welcome email, H2 Password reset email.

- Repository setup (the repos exist from Phase 0): linting and formatting conventions and environment variable scaffolding in each repo. A feature that needs both sides is built backend first (endpoint, merged), then frontend (screen), as two pull requests. The two talk only through the API. From this phase, a GitHub Action in `gradea-backend` opens a pull request in `gradea-frontend` whenever the shared generated file changes.
- API on our own domain (moved to Phase 10, because the backend host is only paid for when the app is done): the API address stays one environment setting in `gradea-frontend` per environment. Set the login cookie for `.usegradea.com` (httpOnly, Secure, SameSite=Lax), and allow CORS only from the matching site origin (SRS Section 13). Until then everything runs locally.
- Database: PostgreSQL provisioned, Prisma schema implemented for all entities (User, ScanSession, ScanResult, ImprovementAction, UsageCounter, Subscription/Transaction), initial migration applied.
- [x] Auth (in `gradea-backend`): email/password signup/login, Google OAuth, JWT issued by the backend and kept by the frontend in an httpOnly cookie, password hashing, guest session token issuance and 30-minute expiry logic. Includes account linking confirmation (a Google login matching an existing email/password account requires the user to confirm by entering their existing password before linking, never silent auto-link) and the password reset flow (`POST /api/auth/password-reset`, via Resend).
- Follow-ups for Google sign-in (added 4 Dec):
- [x] (Backend, 4 Dec) After a Google log in by an existing account, the API sends the browser to `/dashboard`, not `/` (the coming-soon page). A new Google account still goes to `/signup/google`, then `/upload`; the re-auth step for account deletion is unchanged.
- [ ] (Frontend) The Dashboard page sends the browser on to `/upload` when a guest scan is waiting in the tab, as the coming-soon page does now, so it is still claimed after a Google log in. Must ship with or before the backend change.
- [x] `lib/ai/` abstraction skeleton: module structure and function signatures (`extractContent`, `scoreOverview`, `scoreLineDetail`, `autoFixLine`, `magicWrite`, `validateOutput`) stubbed with placeholder/mock responses. The abstraction boundary is established from day one, real provider integration comes in Phase 2.
- Deployment pipeline (moved to Phase 10): the backend runs only on the developer's machine until then. Staging and production for the backend (Render, with Neon Postgres in Frankfurt), the `staging` branch in Neon, preview deployments and secrets are set up in Phase 10. Releases to `main` pause in the meantime, so `usegradea.com` keeps showing the coming-soon page.
- [x] Error tracking: Sentry (or equivalent) wired in from the start.
- Frontend fonts and tokens: set up `next/font` in `gradea-frontend` with Lora weight 700 and Inter weights 400, 500, 600 and 700, using `variable: "--font-lora"` and `variable: "--font-inter"`, and include Inter's `latin-ext` subset so the naira sign renders. Import `styles/tokens.css` once, globally. The token audit (`node scripts/build-design-tokens.mjs --audit` in `gradea-frontend`) must pass.
- Usage analytics: PostHog set up with the shared list of event names and one send function, with the privacy limits from PRD Section 19 (actions only, no content, no recordings on scan screens, no full IP). Events are then added screen by screen as each screen is built.
- Content files: set up the `content/` folder (app, marketing, emails, shared) and a small loader with types generated from the JSON keys, so a missing or misspelled key fails at build time. Each screen's JSON is split into sections that mirror the parts of the screen, with states beside the text. Written during design (step 4), one file per screen.

**Done when:** a developer can sign up, log in via email/password or Google, and the database correctly stores a user with the defaults (subscription_status free, region nigeria; career_level is required at signup). No scan functionality yet.

---

## Phase 2 — Core Scan Loop (General Analysis)

**Designs needed in `docs/design/` before this phase starts:** A1 Upload (General guest frames, plus the guest Job-specific frames), A3 Signup wall, B1 Processing, B2 Error states, B3 Results home, B4 Open category, B5 Locked category (Figma frame "B3 / Results / Free / Locked category"), D1 Guest session expired ("D1 / Guest session expired"), E7 Limit reached ("A1 / Upload / Free / Limit reached"), S2 App top bar and account menu ("B3 / Results / Free / Avatar menu" and the top bar in the B3 frames).

- [x] Upload page behaviour (decided 19 Nov): Get started and the other non-upload buttons open the guest upload page (A1). On the General tab there is no scan button: choosing or dropping a CV goes straight to the signup wall. On the Job-specific tab the "Match my CV" button stays, because a job description is needed first. Guests can use both tabs. After signup from the sign-up page (A4), the user lands on the upload page as a Free user; after login, on the Dashboard or back at the scan in progress. (Phase 1 built both to a placeholder; point them here.)
- [x] Guest upload flow: file upload UI, validation (PDF/DOCX, 2MB max), guest session token attached to the upload, with career level override available at upload time (defaults to the user's stored profile value once signed in, editable per scan without changing the stored default).
- [x] Privacy cleanup before DeepSeek (in `lib/ai/`): emails, phone numbers, links, social handles and the CV's top contact block (name and address lines) are replaced with placeholders before text is sent, with the same lines in the same order, and restored locally afterwards. Job descriptions get the same cleanup for emails, phones and links. Neither the original nor the cleaned text is logged (SRS Section 6).
- Upload screen "How we handle your data" text (A1, with the upload box): must say plainly that an AI provider reads the CV text, with personal details removed first. It must not say that nothing personal is ever sent.
- [x] `extractContent()` real implementation: DeepSeek integration, file parsing (PDF/DOCX libraries), structured CV output, schema validation, 8-second timeout and retry-then-fail behavior.
- [x] `scoreOverview()` real implementation: GPT integration for General Analysis, overall score + 4 category scores, calibrated to career level, 10-second timeout and retry-then-fail behavior.
- [x] Signup-at-results gate: guest submits, hits signup wall (career level captured here, blurred placeholder results preview, consent line, no email verification at launch, but disposable/throwaway email domains are blocked at signup via a maintained blocklist; a default-off feature flag is reserved for 6-digit-code verification later; the same invisible checks run on both signup paths, the wall after a guest upload and the direct signup/login page: throwaway blocklist, mail-domain check, and an invisible bot check, with the button showing "Creating your account..."; guest upload also gets the bot check and rate limiting), account created, `claim` endpoint reattaches the scan session, scoring runs, results displayed.
- [x] Welcome email sent on signup completion (via Resend): brief Free tier explainer, a nudge back to finish their first scan if incomplete, and an invite to follow the WhatsApp channel (see note above), framed around updates and CV tips, not as a support/help channel.
- [x] Free tier usage enforcement: `UsageCounter` check before scan processing, 5 General scans/month limit, upgrade modal when exceeded, calendar-month reset logic.
- [x] Results view: overall score + 4 category scores and per-category issue counts displayed. For Free, line-level detail is open for one category only (line detail is built for all four categories, one scoped `scoreLineDetail` call each, and Free is sent only the open category's lines): the lowest-scoring category with at least one flagged issue, or, when none has one, the lowest-scoring one with a "No issues" state (decided 21 Nov) and locked/blurred for the rest (full paywall visual treatment refined in Phase 6).
- [x] Original file discarded after extraction; only extracted structured content persisted.
- [x] Line quality (21 Nov, from a real CV test): every bullet, section heading, job heading and education, training and skills entry is its own line; each category has its own issue types (shared contract) and a flagged line uses only its own category's types; line detail is grounded in the line's words (flags about how the file was read, and reasons quoting words the line does not have, are dropped); text is UTF-8 end to end (SRS Section 6).
- [x] Score and flags agree (21 Nov, from a real CV test where the open category had no flagged line): the open category is the lowest-scoring one with a flagged issue; the overview is told a category below 80 needs a flagged line, and an overview with a category below 80 and no flag is retried once, then accepted and logged; a category where line detail finds no line is never the open one while another has lines; line detail may flag where evidence is missing (SRS Sections 4 and 6, PRD Section 12.1).
- [x] Line detail for all four categories (21 Nov): `scoreLineDetail` runs once per category, in parallel, on every scan; Free is still sent only the open category's lines, and locked categories only their score and count; a category with no real problem line after the server's filter scores 95 with a count of 0, and the overall score is recomputed as the average of the four (SRS Sections 3, 4 and 6, PRD Section 12.1).
- [x] Line detail retries per category (21 Nov, from a real scan whose line detail failed in under 8 seconds): each category is retried alone and the finished ones are kept; one category failing after its retry still fails line detail with no partial result shown, and `retry-detail` reruns only the failed categories; `scoreLineDetail` has its own 25-second timeout (overview 10, extraction 8) (SRS Sections 4 and 6).
- [x] Scores computed from the real issue counts (21 Nov): after line detail and the server's filters, a category with no kept line scores 95 and one with kept lines scores 89 minus 3 per line, never below 50, all as settings in `src/config/limits.ts`; the overall is the rounded average; the open category is the lowest computed score, a tie going to more lines, then the fixed order; the overview's scores show until line detail is done; `SCORING_PROMPT_VERSION` was 5 (SRS Sections 4 and 6, PRD Section 12.1).
- [x] Specific reasons only (21 Nov, from a real CV where leadership flagged "Designed and built the app" as no_ownership): every reason quotes the words of its line that cause the problem and says what to add; `no_ownership` only where the wording hides who did the work, never on a clear doer; on the server, a reason that shares no word with its line or is a known generic phrase is dropped; `SCORING_PROMPT_VERSION` was 4 (SRS Section 6).
- [x] Line detail judges each category on its own (21 Nov, from a fresh real scan where Impact, Brevity and ATS came back with no flags): the overview's flagged count is no longer sent to `scoreLineDetail`, in the prompt or the instructions; each category's count comes only from the lines kept after the server's filters; `SCORING_PROMPT_VERSION` was 3 (SRS Section 6).
- [x] ATS place rules and a prompt version for reuse (21 Nov, from the real test): `role_details_missing` is kept only in the experience section and a table-like flag is never kept on a contact line, both on the server; the reuse hash includes `SCORING_PROMPT_VERSION` (2 at the time), so results stored under older prompts are scored again (SRS Section 6).
- [x] ATS date check in code and same CV, same result (21 Nov, from a real test where the model called "May 2026" and "March 2026" different formats and one run in three differed by a line): date styles are compared in code (full or short month name, MM/YYYY, year only; May fits both month names) and the model's date flags are dropped; a signed-in General scan whose extracted text matches the same user's earlier scan at the same level reuses that result with no AI call and still counts as one scan (new column `extracted_text_hash`; never across accounts, never for guests or Job-specific scans) (SRS Sections 3, 4 and 6, PRD Section 12.1).
- [x] Consistent results and strict ATS & Formatting (21 Nov): `scoreOverview` and `scoreLineDetail` send temperature 0 and a fixed seed, so the same CV gives the same flagged lines on every scan (extraction unchanged); ATS & Formatting holds the highest bar and checks only what the text can show (contact details, standard headings, bullets and symbols, role details, long or table-like lines), with one new issue type, `role_details_missing`, in the shared contract (SRS Section 6, PRD Section 12.1).
- [x] Score bands and a stricter line detail (21 Nov): a clean category scores 95, a category with problem lines at most 89, and no category more than 99, all three as settings; line detail holds a high bar in every category (vague, no number or result, weak verb, or no outcome is a problem) and calls a category clean only as a last resort after reading every line, with the server filters unchanged (SRS Sections 4 and 6, PRD Section 12.1).
- [x] Results layout by screen size (built for desktop and phone; tablet not checked on its own yet): desktop three panels (left rail 248, middle 440, CV fills the rest); tablet rail becomes tabs with detail and CV side by side; phone is step by step (score and categories list, then category detail with a back arrow, with a View on CV toggle). Only desktop and phone are designed in Figma. Tablet is not designed, but it is built properly from the desktop and phone designs using the same tokens, so the app is fully responsive at every width. Spacing and breakpoints per the design tokens file.
- [x] Results page data for the B3 design, and the usage line (21 Nov): `GET /api/scan/:id/result` adds `cv` (every line grouped by section, on every tier, with only the open category's flagged lines marked), a `role` label on lines inside a job or project ("Product Designer at Acme", from the entry's own heading, left out when unclear), `line_detail.summary` (one sentence for the open category, from the same `scoreLineDetail` call, dropped by the server when it claims anything the kept lines do not show) and `passed_checks` (ids only, from code checks with no AI); reuse copies the summaries; `GET /api/usage` gives General and Job-specific used, limit and remaining for the Lagos month and `reset_at`, from the same counter as the limit; `SCORING_PROMPT_VERSION` was 6 (SRS Sections 4, 6 and 7, PRD Section 12.1).
- [x] Plain reasons (22 Nov): every flagged line's reason is two short, friendly sentences to the person as "you": what the line does or lacks, then what to add with a simple "like ..." example; no quote marks, no jargon, no em dashes, and examples never state facts about the person; the summary uses the same style; the server still drops a reason that shares no word with its line or is a known generic phrase; `SCORING_PROMPT_VERSION` was 7 (SRS Section 6).
- [x] Line by line, plus code checks (22 Nov): `scoreLineDetail` gives a verdict for every line to review against a short checklist per category; lines left out are asked for once more, then count as fine (logged, never failing the scan); code checks with no AI add repeated wording, repeated openers, bullets over 30 words, first person and mixed tenses (Brevity & Style) and links shown only as words and dates with no leading zero (ATS & Formatting), as new issue types; a line flagged by code and the model counts once, code first; the flag cap is 40, the timeout 35 seconds; scoring rules unchanged; `SCORING_PROMPT_VERSION` was 8 (SRS Section 6, PRD Section 12.1).
- [x] Scores by the share of lines flagged (24 Nov, from a short weak CV that scored 64): 89 less 50 times the share of the category's lines flagged, less 1 per line and 10 per file issue, floor 30, clean 95, all in `src/config/limits.ts`; short pieces of a line do not dilute the share; `SCORING_PROMPT_VERSION` was 12 (SRS Sections 4 and 6, PRD Section 12.1).
- [x] Skills and contact lines are never judged for wording, length or separators by Brevity & Style or its code checks (24 Nov) (SRS Section 6, PRD Section 12.1).
- [x] Thin CV check in code (24 Nov): too little text or too few bullets for the career level gives `thin_cv` in `file_issues`, a message only (no count, no score), shown when ATS & Formatting is open (SRS Section 6, PRD Section 12.1).
- [x] Line length in code only (24 Nov): the AI never judges length; a bullet over 220 characters is flagged `too_long`; `SCORING_PROMPT_VERSION` was 13, then 15 when the Brevity flags were limited to words really in the line, and is 16 since Impact and Leadership never review label lines (tags, date ranges, rows of skill names) (SRS Section 6, PRD Section 12.1).
- [x] Progressive results: the results view renders as soon as `scoreOverview()` returns; line detail (`scoreLineDetail`, built for all four categories; Free sees the one open category, full for PRO) loads in place with a loading state. If it fails after retry, the user keeps their scores and sees an inline retry, and no scan is consumed.
- [x] Guest session expired screen (D1).
- [x] Processing and error states: processing screen with a "taking longer" state past about 15 seconds; unreadable-file, AI-failed (retry works if extraction succeeded, otherwise re-upload) and details-failed states. The monthly-limit check runs before processing and shows as an upgrade modal on the Upload screen.

**Done when:** a guest can upload a CV, sign up, and see a real General Analysis score and category breakdown, with Free tier's monthly limit correctly enforced and the original file not retained.

---

## Phase 3 — Smart Target (Job-Specific Analysis)

**Designs needed in `docs/design/` before this phase starts:** A2 Upload (Smart Target, signed-in Free frames and the guest Job-specific frames), C1 Job-specific results, C2 Keyword breakdown, B6 Re-score popup, D4 Feedback form.

- [x] (Done 28 Nov, backend and frontend on staging: pasted text through `POST /api/scan/smart-target`, guests and signed-in, claim and signup gate, 100 to 15,000 characters, and links through `POST /api/job/read-link`. Links read from Greenhouse, Lever, BambooHR, Workable and Ashby. SmartRecruiters, Workday, LinkedIn, Indeed, Jobberman and MyJobMag are not supported: the person pastes the text.) Job description input UI, paired with the CV upload flow (guest-accessible, same signup-at-results gate pattern as General Analysis). Accepts pasted text (primary, always-reliable) or a URL from a recognized ATS platform allowlist (Greenhouse, Lever, BambooHR, and similar; test Workday, Jobberman and MyJobMag and add each only if it reads reliably, and name only tested sites in the helper text), with `fetchJobDescriptionFromURL()` attempting the fetch and gracefully falling back to a "please paste the text" prompt on any failure or unrecognized domain.
- [x] (Backend 26 to 28 Nov, the A1 link screen on staging; Workday, Jobberman and MyJobMag are not tested or added, and SmartRecruiters, LinkedIn and Indeed are not supported) Read a job from a link: `POST /api/job/read-link` and `fetchJobDescriptionFromURL()` read a public job post from an allowlisted board (Greenhouse, Lever, BambooHR, and from 28 Nov Workable and Ashby; BambooHR and Workable from their own job data address, Ashby from the job post data in its page) with safe fetching (https only, public addresses only, also after redirects, few redirects, short timeout, size limit, no cookies), turn it into plain job text of 100 to 15,000 characters for the paste box, and give a failure code that sends the person to paste the text. Nothing stored, the link and the text never logged.
- [x] (Backend 9 Dec: `jobs.workable.com` on `JOB_BOARD_DOMAINS`, its `/view/{id}` job pages read from their JobPosting data like Ashby, with the same guards; any other path on that host is `not_a_job_page` before any fetch and the person pastes the text; Workable's JSON address there is not used; company subdomains are not added) Workable covers both `apply.workable.com` and `jobs.workable.com` links (added 9 Dec, from a real link that failed).
- [x] (Backend, 24 Nov) `scoreOverview()` extended for Smart Target mode: Relevancy Score and Keyword Gap summary generation. Built as its own task, `scoreJobMatch`; the score is computed in code from the checked keywords; a reason for each missing keyword; a repeat of the same CV and job reuses the result. `SMART_TARGET_PROMPT_VERSION` is 5 (lines to tailor); 4 dropped generic words and counted alternative titles once; 3 let an industry term match a job or project heading, and 2 was when a soft skill or industry term became matched only by a summary, experience or projects line, and a line the AI points at must share a word with the keyword; the matching line's id is stored.
- [x] (Done 28 Nov, on staging) Results-view General / Job-specific switch: reuses the CV already in the session, no re-upload. Re-score action (the B6 popup) and the More menu with Feedback in the results header.
- [x] (Done 8 Dec, on staging: both entries work; Download CV starts the B8 download) The More menu's Dashboard and Download CV entries: switched off until the Dashboard (Phase 5) and Download (Phase 8) exist.
- [x] (Backend 26 Nov; the switch is on staging) Switch without re-upload: both uploads take an earlier scan's `scan_session_id` in place of a file and reuse its stored CV, only the caller's own (signed in, or a guest with the scan's token), the same limits, job description rules and reuse rules, no file checked again and no file kept.
- [x] (Backend 26 Nov, the D4 screen on staging; the admin inbox is Phase 9C) Feedback (D4): `POST /api/feedback` for guests and signed-in users, a required message (setting `FEEDBACK_MESSAGE_MAX_LENGTH`) and an optional screen from a fixed list, the bot check for guests and a per-IP rate limit; saved in the Feedback table and emailed to support, never logged or sent back.
- [x] (Backend 24 Nov, frontend on staging) Free tier's separate Smart Target limit: 1 scan/month, tracked independently from General Analysis via the same `UsageCounter` mechanism.
- [x] (Backend, 24 Nov; AutoFix and Magic Write come in Phase 4, the account deletion endpoint in Phase 5 and the 12-month deletion job in Phase 10) Job description handling: stored with its Smart Target session (up to 12 months), deleted with the session or account, never logged, never used by Gradea for training, emails, phones and links stripped before it is sent to an AI provider. AutoFix and Magic Write use it on Job-specific results.
- [x] (Backend 24 Nov, the screen on staging; the result also carries `cv` for the CV panel, and the status answer `scan_type`) Results view: Relevancy Score and top-level keyword summary displayed, full keyword breakdown locked for Free.
- [x] (Backend 26 Nov, the screen on staging; AutoFix on these lines comes in Phase 4) Lines to tailor for this job (PRD Section 12.2, FR-36): picked in the same AI answer, checked against the CV and stored by line id, in the four keyword groups; Free sees the first group with lines and counts of the rest, PRO sees all.

**Done when:** a user can paste a job description alongside their CV and receive a real Relevancy Score and keyword summary, with the 1/month Free limit enforced separately from General Analysis, and job description text confirmed deleted when its session or the account is deleted, and absent from logs.

- [x] (28 Nov, proven by `tests/db/job-description-privacy.test.ts`, at the database level until the account deletion route in Phase 5) Job description text deleted with its scan or the account, and absent from logs: a marker in the job text is found only in each Job-specific scan's own `job_description_text` (also for a reused scan and one made from a scan reference), and in no table or column after the scan, the account or an expired guest scan is deleted; no log line at any level holds the job text, a job link, or the CV's text, through pasted, reused and reference scans, a refused job description, a failed AI call, rejected AI reasons, and a link read's success and every failure reason.

---

## Phase 4 — PRO Features (Line Detail, AutoFix, Magic Write, Validation)

**Designs needed in `docs/design/` before this phase starts:** C4 AutoFix draft, C5 AutoFix missing facts, C6 AutoFix failed, C8 Magic Write, C10 Changes made, D2 Fair-use pause.

- [x] (Backend 30 Nov: one line detail run scores all four categories on every General scan, and the result now sends PRO all four, none locked, with no extra AI call; Smart Target sends PRO every tailor group since 26 Nov; the screens are not built) `scoreLineDetail()` real implementation: full line-by-line flagged feedback, 25-second timeout (changed 21 Nov), triggered automatically for PRO scans (General and Smart Target).
- [x] (Backend 29 Nov: GPT adapter and prompt, personal details removed first, one question when a fact is missing, 8 seconds a try; the screens are not built) `autoFixLine()` real implementation: drafts a rewrite for a specific flagged line, handles the `missingFactsRequest` path, 8-second timeout.
- [x] (Backend 1 Dec: GPT adapter and prompt, personal details removed first and put back, checked against the typed facts only, a keyword never added without support, two tries then a typed error; the screens are not built) `magicWrite()` real implementation: converts user-supplied facts into a polished bullet, 8-second timeout.
- [x] (Backend 29 Nov: a check in code, not an AI call; every number, name, tool and result word must be in the line, the CV or the typed facts; a failed draft is written once more, then AutoFix fails and nothing is shown) `validateOutput()` real implementation: checks AutoFix/Magic Write output traces back to source content or user-supplied facts. This is the mechanical enforcement of Gradea's "never fabricate" promise and should be treated as a genuinely important build item, not a rubber-stamp check.
- [x] (Backend 3 Dec: each missing keyword on the Job-specific result carries its places to add it, `fit_places`, best fit first, with its job description quote and count, and matched keywords their CV line, found in code; and, 3 Dec, `POST /api/scan/:id/add-to-skills` adds a missing keyword to a skills place with no AI, and Magic Write takes a missing keyword's role or project as `place_id`, with that entry's dates as when; the screens and the other entry points are not built) Magic Write entry points (rail, weak-area card, missing keyword, AutoFix "I don't know"), Free locked preview with a labeled example, and placement of an approved bullet via a job/project dropdown.
- [x] (Backend and frontend, 30 Nov: the result's `working_copy` on General and Job-specific scans, and the undo route) "Changes made" list with Undo for approved changes.
- [x] (Backend 1 Dec: the `use_working_copy` field on the two scan routes, a new scan from the approved changes, the kept job description for Job-specific, no ATS file issues; the popup is not built) "Re-score my working copy" option for PRO (no upload, counts as a scan).
- [x] (Backend: AutoFix since 29 Nov and Magic Write since 1 Dec write a draft that fails validateOutput once more, then fail with nothing shown; tested) Failed validation regenerates once before showing a failure message. (Split from the Changes made item on 30 Nov; Re-score split out on 1 Dec.)
- [x] (Backend 1 Dec: the rolling 24-hour count, 429 `fair_use_paused` with `pause_until`, and `pause_until` on `GET /api/usage` for the D2 banner; the banner is not built) Fair-use pause message.
- [x] (Backend and frontend, 30 Nov) Per-line approve/reject UI: PRO users review each suggestion individually, approved changes update the working copy (original CV never modified).
- [x] `ImprovementAction` entity fully wired: tracks status and validation result per line.
- [ ] "Starts bullets with action verbs" passed check (added 22 Nov): needs an AI check; the design shows it, the server does not send it yet.
- [x] (Backend and frontend, 30 Nov: the result's `autofix_trial_used` drives the teaser) AutoFix and the "Try AutoFix free" teaser on the results screen (added 22 Nov).
- [x] Magic Write on the results screen (split from the item above on 30 Nov).
- [ ] Results top bar extras (added 22 Nov): Re-score, Get PRO, the "..." menu, and a live General / Job-specific switch. (28 Nov: Re-score, the menu and the switch were built in Phase 3; Get PRO is still open.)
- [x] (Decided 8 Dec, Phase 8: a clean ATS-friendly version built from the stored content, in the upload's format; the file is still never stored) Decision when Phase 4 starts (added 24 Nov): how a fixed CV is exported. Either keep the user's original design, which needs the uploaded file stored (for example in Cloudflare R2) and so changes the "file never stored" promise, the Privacy page and the delete rules (Word files can be edited in place, PDFs are hard); or export a clean ATS-friendly version built from the text. Not decided. Today the file is not stored.
- Follow-ups for the Job-specific keyword work (added 3 Dec, C2 Keyword breakdown, FR-36):
- [x] (Backend and frontend, 3 Dec) Keyword details: each keyword's job description quote and mention count, a matched keyword's CV line, and a missing keyword's places to add it (`fit_places`), found in code.
- [x] (Backend and frontend, 3 Dec; the working copy names each added keyword since 3 Dec) Add to Skills: `POST /api/scan/:id/add-to-skills` adds a missing keyword to a skills place with no AI, listed in Changes made with Undo.
- [x] (Backend 3 Dec: Magic Write takes a missing keyword's role or project as `place_id`, with that entry's dates as when; the frontend is not built) The short Magic Write form for a missing keyword.
- [x] (Backend 3 Dec: the Job-specific result carries `job_description` for PRO; the frontend is not built) The Job description row on the Job-specific result.
- Follow-ups for Magic Write from a flagged line (added 4 Dec, PRD Section 13, C8):
- [x] (Backend 4 Dec: `weak_area` takes an optional `line_id` and `category`, the draft names the line it `replaces`, and approve takes `mode` replace, the default from a line, or add; a replacement is shown in place of the line with its category, like AutoFix, and Undo restores it; the frontend is not built) Replace the flagged line by default when Magic Write starts from one.
- [x] (Backend 4 Dec: 422 `magic_write_same_as_line` before any AI call and 422 `magic_write_no_improvement` after it, checked in code, with no fair-use count; the frontend wording is not built) Refuse facts or a bullet that only repeat the flagged line.
- [ ] Parked (added 24 Nov): an "As uploaded / As an ATS reads it" toggle on the CV panel that draws the original PDF in the browser from the user's file in memory, with nothing stored. Not building now, revisit if users ask (29 Nov).
- Deferred on purpose (added 5 Dec), not done yet and where it now lives:
  - Phase 7 (Billing): the Get PRO and Unlock buttons are dimmed.
  - Phase 8 (Download): built 8 Dec, backend and frontend on staging (`GET /api/scan/:id/download` and the B8 popups); Download CV is on in the More menu. The 24-hour download-only grace after PRO ends (FR-38) waits for billing (Phase 7).
  - Phase 10 (deploy): run the migrations, including `skills_add` and `magic_write_replace`, on staging, then production.
  - Later: phone layouts for the results pages and Job-specific AutoFix for Free users. (The clean ATS export was built in Phase 8, backend 8 Dec.)

**Done when:** a PRO user can run a scan, see full line-by-line detail, trigger AutoFix on a flagged line, get a real draft (or a request for missing facts), approve or reject it, and the validation step demonstrably catches any output that can't be traced to real source content.

---

## Phase 5 — Dashboard & Profile

**Designs needed in `docs/design/` before this phase starts:** F1 Dashboard, F2 Score history, F4 Historical Review, F5 Profile, F8 Delete account and data, F9 Empty states, H6 Account deleted email.

- [x] Reserve a usage display area on the dashboard (PRO unlimited at launch with a fair-use limit of 20 scans and 40 AutoFix or Magic Write actions per day per account, rolling 24 hours, kept in config and shown in a footnote on the Pricing page; 80 percent quiet alert, 100 percent pause banner with the end time; credit top-ups are post-MVP).
- PRO plan chip in the results view (Day Pass shows real time remaining). Re-score modal (score chip, upload, career level Change per scan, scans left for Free, job description box in Job-specific mode).
- [x] Dashboard view: subscription status (Free or PRO, plan cycle if PRO), usage remaining for the current month (Free: General and Smart Target counts), whether the lifetime AutoFix trial has been used.
- [x] Career level: display of the stored profile default, with an editor (`PATCH /api/profile/career-level`) to update it, separate from the per-scan override built in Phase 2.
- [x] Free tier score history log: list of past scans by date and score only, no stored file or content, 12-month retention.
- [x] PRO Historical Review: list of past sessions by date and score, each openable to the full retained session (analysis detail, flagged lines, AutoFix/Magic Write actions taken), 12-month retention, job description text included for Job-specific scans.
- [x] Paywall surfacing on the dashboard itself: Free users see what PRO unlocks in context here too, not just within scan results, per PRD Section 15.
- [x] Account menu (avatar) in the signed-in top bar: Dashboard, History, Profile, Billing, Sign out. Free and PRO dashboard states per PRD Section 15, with empty states for new users and a trend line on score history. No separate compare screen at launch.
- [x] Profile page (launch scope): email (read only), career level, change password, Google status. Email change and data export are deferred.
- [x] Change password (split out 3 Dec): email users only, `POST /api/auth/change-password`; a Google-only account is refused, and `sign_in_method` on the user tells Profile which to show.
- [ ] Upload page career level menu (added 22 Nov): the "Change your default in Profile" line, linked to Profile.
- [ ] Held (28 Nov), with History: a signed-in user whose scan is gone (deleted, or no longer kept) sees "This scan is no longer available" wording instead of an error. The result answers 404 `not_found` for it today.
- [x] (Backend, 3 Dec: endpoint, Google confirm step, H6 email; renewal cancellation with the provider is filled in by Phase 7 Billing in `endPlanForAccountDeletion`) Self-serve account deletion (`DELETE /api/account`, PRD FR-47): confirmation popup with typed DELETE and re-authentication, automatic renewal cancellation, hard delete of user content, retained payment records, final confirmation email.
- Deferred on purpose (added 5 Dec), not done yet and where it now lives:
  - Phase 7 (Billing): the Get PRO and Unlock buttons are dimmed; the plan name and renewal date are null; "Ends on" needs an `auto_renew` or end-date field; the grace period against FR-38 (24 hours, download only) needs a decision; the Billing menu entry is off; Cancel renewal (F7); "No payments yet." (F6).
  - Phase 8 (Download): built 8 Dec, backend and frontend on staging (`GET /api/scan/:id/download` and the B8 popups); Download CV is on in the More menu. The 24-hour download-only grace after PRO ends (FR-38) waits for billing (Phase 7).
  - Phase 9: the marketing and features pages.
  - Phase 10 (deploy): run the migrations, including `skills_add` and `magic_write_replace`, on staging and production; Render and Neon; `api.usegradea.com`; Turnstile; keys; the Google OAuth redirect; check that the 12-month retention deletion job exists; Privacy and Terms wording (12-month retention, and PostHog events are not deleted on account deletion).
  - Later: phone layouts for the results pages and the Phase 5 pages, Job-specific AutoFix for Free users, and a clean ATS export.
  - Not built by choice: no "Change your default in Profile" line on the upload page.

**Done when:** a signed-in user can view their subscription status, usage, career level, and score/session history (matching their tier's depth) from one dashboard, and can update their career level independent of any specific scan.

---

## Phase 6 — Free Tier AutoFix Trial & Paywall UX

**Designs needed in `docs/design/` before this phase starts:** C3 Free trial unlock, C7 Trial used, C9 Magic Write locked, B7 Get PRO preview popover, E6 Upgrade popup.

- [x] (Backend, decided 6 Dec: no separate endpoint; `POST /api/scan/:id/autofix/:lineId` is the trial path, checked against `autofix_trial_used` before any AI call, and refuses a saved copy with 409 `scan_read_only`) `unlock-line` endpoint: lets a Free user select exactly one flagged line, checked against `autofix_trial_used`.
- [x] (Backend, 6 Dec: the line comes from the open category, PRD Section 13, whose detail is already in the Free result because line detail scores all four categories on every General scan since 21 Nov, so no extra AI call; AutoFix runs with the PRO mechanics and counts toward neither the scan limit nor fair use) On unlock: that line's real detail is revealed (triggers `scoreLineDetail` scoped to just that one line), AutoFix runs on it using the same mechanics as PRO.
- [x] (Backend 29 Nov, in `POST /api/scan/:id/autofix/:lineId`; the screens are not built) Trial is consumed only when a validated draft is shown (failures and validation rejections never consume it). One free "Try another version" on the same line.
- [x] (Backend 30 Nov: set only when a checked draft is shown, never reset, 403 `autofix_trial_used` after the one other version, and both result answers send `autofix_trial_used` for the screen; the screen's part is in the frontend) After one use, `autofix_trial_used` set permanently true, AutoFix locks for that account, UI reflects this.
- Paywall UX polish: locked/blurred previews get final visual treatment, Magic Write shown as fully locked with upgrade CTA, upgrade prompts placed contextually (within results, on dashboard).
- Active promotion of the trial: a visible prompt within results, not something a user has to discover.

**Done when:** a Free user can genuinely experience AutoFix once, on one self-chosen line, see it lock afterward, and see PRO features clearly but tastefully teased throughout the app.

---

## Phase 7 — Billing (Payments, Currency, Day Pass, Launch Promo)

**Designs needed in `docs/design/` before this phase starts:** E1 Pricing and plan picker, E2 Order summary, E3 Payment in progress, E4 Payment success, E5 Payment failed or cancelled, E8 PRO ending and expired, E9 Renewal problem, F6 Billing, F7 Cancel renewal confirmation, H3 Plan ending reminder, H4 Renewal failed email, H5 Payment confirmed (late).

**Dependency:** the payment provider is Bachs (decided 12 Dec, PRD Section 22). The founder's business registration must be complete before this phase starts. Done: the business is registered, and Bachs approved the business account on 9 Dec.

- Payment provider integration.
- Provider-neutral billing layer (decided 12 Dec): checkout, webhooks and cancel sit behind a small layer, so a second provider can be added later without a rewrite. Flutterwave may be added later behind the same layer, for more currencies and payment methods (and USSD); it requires a registered business.
- Bachs checkout (from the Bachs docs, to be confirmed with Bachs before building): the server creates a checkout session through the Bachs API, then sends the customer to the Bachs hosted checkout page (or the overlay). Our own card form is not built. Decide in this phase which of our payment screens (E3 to E5) are still needed.
- Bachs dollar Monthly and 3-Month (to be confirmed with Bachs): a recurring product (interval month, frequency 1 for Monthly and 3 for 3-Month). The subscription starts when the customer completes the checkout; Bachs saves the card and charges it each cycle. The customer can cancel and keeps PRO until the paid period ends.
- Bachs webhooks are the source of truth (to be confirmed with Bachs): fulfil a payment on `collection.succeeded`, handle renewals on `invoice.paid` and cancellations on `subscription.canceled`. Never trust the browser redirect alone.
- Bachs testing: the Bachs sandbox (`sk_sandbox_` keys) first, then a few small real payments with the live keys before promoting the product. The Bachs sandbox and live API keys are kept in environment settings only, never in the repo or in chat.
- Open questions to settle with Bachs (support@bachs.io) before building: fees and who pays them; payout time in naira and dollars; anything the site must show (refund policy, business details); how bank transfer works at the hosted checkout.
- [x] (Backend, 7 Dec) Payment foundation: `reference` and `launch_offer` on transactions, the append-only `payment_events` log kept on account deletion, plans, prices and the launch offer in `src/config/plans.ts`, the Flutterwave settings in the env schema (required in production only; replaced by the Bachs keys in this phase), and the billing rate limits in `src/config/limits.ts`. No endpoints yet.
- Plans and prices endpoint (`GET /api/billing/plans`): when it is built, keep its answer in a short in-memory cache on the server and send it with `Cache-Control` headers, so the pricing page and the plan picker call it at most once per screen and the browser can reuse it (noted 20 Nov).
- Geolocation service integration: IP-based lookup on landing, NGN/USD determined before the pricing page renders, manual override option for incorrect detection.
- Checkout flow: plan selection (Day Pass, Weekly, Monthly, 3-Month), correct currency applied, launch promo discount applied if eligible and under the 20-redemption cap.
- Webhook handling: signature verification, subscription state updates, fail-safe behavior on malformed/unverifiable webhooks.
- Auto-renewal logic: only Monthly and 3-Month renew automatically, and only for dollar card payments (provider card authorization). Naira payments (card or bank transfer) are one payment per plan and never renew (PRD FR-41). Day Pass and Weekly are one-off and never renew in any currency (Weekly gets a Renew button and a reminder email 1 day before it ends). `cancel-renewal`, `resume-renewal` and `update-card` endpoints. Cancelling keeps access until the paid period ends.
- Renewal reminders and failed charges: reminder email 3 days before each automatic charge; a failed charge is retried twice over 3 days with emails and a "Fix payment method" prompt, then the plan ends into the 24-hour grace period.
- Plan changes: `GET /api/billing/quote` with proration credit for upgrades to a longer plan (credit on the price actually paid, discount only, never a refund); downgrades at next renewal; stacking for same or shorter non-renewing purchases; Day Pass hidden while a longer plan is active; launch offer not applied to upgrades.
- Checkout and payment states: order summary (E2) with renewal consent, non-refundable line and the credit line; "Confirming your payment" screen polling `payment-status`, a "taking longer than usual" state after about 60 seconds; failed or cancelled state ("You were not charged"); success returns the user to where they were; pay button locks after one tap; idempotent webhooks.
- Logged-out visitor flow: plan chosen on the pricing page, sign up, then straight to the order summary with that plan selected. Currency stays the one paid in.
- Launch offer sold out: offer tags and "spots left" text disappear at 20 redemptions.
- [ ] Held (28 Nov), with the E1 plan picker: the "Unlock with PRO" button under Missing keywords on C1 (Free) opens the plan picker.
- Expiry handling: Day Pass and subscription expiry move the user to a 24-hour download-only grace state, then to Free automatically. Banner with deadline and Renew action. Saved PRO sessions are locked, not deleted, and restore on repurchase. Cancelling renewal keeps access until the paid period ends. No refund flow (purchases are non-refundable).
- "Get PRO" preview popover content: benefits, Day Pass and Weekly prices in local currency, and the launch offer line driven by the real redemption counter (shown only while spots remain; Monthly and 3-Month only).
- Dashboard billing display: current plan, renewal status, time remaining for an active Day Pass. Billing page with the seven states in PRD Section 15 (Free, Day Pass or Weekly, Monthly or 3-Month paid in dollars by card, renewal cancelled, Monthly or 3-Month paid in naira, grace, expired), payment history from `GET /api/billing/history`, and the billing-error contact link (support email support@usegradea.com).
- Launch offer counter (PRD FR-58): count paid Monthly and 3-Month customers, expose the "offer active" flag, turn it off after the 20th. The marketing pages read the same flag the homepage launch pill setting uses (hidden until this is built).
- Charge the half price for the first payment at checkout, so what the page says is what the customer pays. Naira first-payment prices: Monthly 2,000 and 3-Month 4,500.
- Decide the dollar first-payment prices before the offer is turned on for dollars (9.99 and 24.99 do not halve cleanly). Until decided, the offer is naira only.
- Location detection for the default currency (naira in Nigeria, dollars elsewhere). Until then the marketing pages start in naira for everyone.
- Naira plans never renew (PRD FR-41); only dollar card Monthly and 3-Month renew.

**Done when:** a user in Nigeria sees NGN pricing and can complete a real payment; a user elsewhere sees USD pricing and can do the same; a Day Pass expires correctly after 24 hours; the launch promo correctly stops after 20 redemptions.

---

## Phase 8 — Generation & Download

**Designs needed in `docs/design/` before this phase starts:** B8 Download.

- [x] (Backend 8 Dec, `GET /api/scan/:id/download`: the working copy by the result's own rules, undone changes left out; Free only the scan being viewed, PRO current and saved past scans, read-only saved copies included; 409 `download_not_available` when the content is not kept; the B8 popups are not built) Generation logic: produces a downloadable file reflecting the user's content (original, for Free users without a trial change; original plus their one trial AutoFix change, for Free users who used it; the full working copy with all approved changes, for PRO).
- [x] (Backend 8 Dec) Format matching: output format always matches the original upload format, no conversion logic needed.
- [x] (Backend 8 Dec: one column, no tables, images or colour, bold headings, simple bullets, the person's own words in CV order; PDF with pdf-lib and the Noto Sans font, DOCX written with Word's own styles and no package; both read back cleanly in tests) ATS-safe formatting: consistent structure and clean formatting applied without restyling or applying any visual template.
- [x] (Backend 8 Dec: about 0.25 seconds for a one-page PDF, a few ms for DOCX; a test builds a four-page CV under the target; slower builds are logged) Performance target: generation completes within 5 seconds.
- [x] (Backend 8 Dec, see the items above) Clean ATS export (noted 29 Nov): the download is a clean, ATS-friendly CV built from the working copy's text, in the same file type as the upload (PDF in, PDF out; Word in, Word out). The original file is still never stored.

- [x] (Done 8 Dec, backend and frontend on staging: Download CV in the results More menu for Free and PRO, and in Historical Review (F4) for PRO; the Done popup shows "This includes your approved changes." only when `x-approved-changes` is above 0, and "A few symbols couldn't be included in the PDF." only with `x-skipped-symbols: 1` on a PDF) The B8 Generating, Done and Failed popups, and Download CV in the results and Historical Review More menus (frontend; the endpoint is built).
- [ ] The 24-hour download-only grace after PRO ends (FR-38): with billing (Phase 7), in `downloadsAsPro` (`src/scan/cv-download.ts`).
- [x] (Backend 8 Dec: symbols the font has no glyph for are left out of the PDF and the answer carries `x-skipped-symbols: 1`; letters, numbers, spaces and punctuation are never left out; the DOCX keeps everything) Characters the PDF font cannot draw (added 8 Dec, decided the same day): a CV with an emoji or an icon symbol still downloads as a PDF.

**Done when:** a user can generate and download a CV that reflects their approved changes, in their original upload format, within the 5-second target.

---

## Phase 9 — Marketing Site

**Designs needed in `docs/design/` before this phase starts:** S1 Marketing nav and footer, G1 Homepage, G2 General Analysis page, G3 Smart Target page, G4 Pricing page, G5 Privacy, G6 Terms, G7 Contact, G8 About, G9 Not found (404), G11 How it works, G13 Coming soon features page.

- Build the structure: nav (Product, How It Works, Pricing, Login, Get Started), and the 9 page sections (Hero, Trust bar, How It Works, Two Products, Scoring Categories, Free vs PRO, Social Proof, Final CTA, Footer).
- Apply the finalized brand system: navy/green/amber palette, Lora for display, Inter for body/UI, restrained single-hue gradients only (hero background, score-reveal glow).
- [x] (Done 9 Dec, frontend on staging) Hero scan animation and "How It Works" scroll-reveal animations.
- NGN/USD toggle on the Pricing section, wired to the same geolocation service from Phase 7.
  - Progress (10 Dec): the toggle is built on the Homepage and the Pricing page. It still needs the Phase 7 location service before it can default by location.
- Frontend-design skill guidance pulled in during this phase for actual typography, spacing, and color execution.
- Pages per PRD Section 24: Homepage, General Analysis page, Smart Target page, Pricing page (shared design with the in-app plan picker, with FAQ), Privacy, Terms, Contact (with `POST /api/contact`), About (founder and future team photos), and a 404 page. Social proof section omitted until real. Footer with Product, Company, Legal and Community columns plus the social icon row in the order LinkedIn, TikTok, Facebook, YouTube, X, Instagram (each icon shown only when its link is filled; first wave LinkedIn, TikTok, YouTube, X).
  - Progress (12 Dec): built and merged to frontend staging: Homepage, General Analysis, Smart Target, Pricing, How it works (G11), About, Privacy, Terms, Contact (without the form) and 404. Left: the Contact form with `POST /api/contact` (Phase 10).
- Hero sample CV is fictional and labelled. One shared upload component across Homepage, G2, G3 and the in-app Upload screen. Mobile first, collapsing nav. Page titles, descriptions and one share image for G2 and G3.
  - Progress (12 Dec): page titles, descriptions and the share image are done for G2 and G3. The upload component is shared by the Homepage and G2, not yet G3 or the in-app Upload screen.
- Privacy page (G5): must say plainly that an AI provider reads the CV text, with personal details removed first, and that Gradea does not control the provider's terms. It must not say that nothing personal is ever sent.
- [ ] Held (28 Nov), Privacy page wording (here, or in Phase 10 with the final Privacy and Terms wording): a feedback message is emailed to Gradea's support inbox with the sender's account email, so support can reply.
- Usage analytics (PostHog, Phase 1) running on the marketing pages, with the Privacy page naming its cookie. No cookie banner at launch. Privacy and Terms wording supplied (template or lawyer) before launch (founder decision 12 Dec: not required now, revisit later).
- "See how it works" video section under the hero: a click-to-play poster with a privacy-enhanced YouTube embed that loads only after the visitor taps play, never autoplay (PRD FR-49). A placeholder poster until the video is recorded. Also linked from the pricing FAQ.
- Footer additions: a social icon row (see above), an "Earn with Gradea" link, and a "Coming soon" column with one link to the Coming soon page (G13), per FR-53.
- Search and AI-search basics per PRD Section 27: server-rendered pages, titles and descriptions, sitemap.xml, robots.txt, llms.txt, structured data (Organization, SoftwareApplication, FAQ), plain factual About, Pricing and FAQ text. Google Search Console and Bing Webmaster Tools set up at go-live.
  - Progress (10 Dec): page titles, descriptions, FAQ data and sitemap entries exist for the built pages. robots.txt, llms.txt and the remaining structured data are left.
- Contact page before the backend is live (decided 9 Dec): the marketing site can go live before Phase 10, so the Contact page shows the support email and the WhatsApp channel instead of the form. The form stays built and switched off behind one setting, and is turned on in Phase 10 with `POST /api/contact`.
- Coming soon features page (G13) per FR-57: four feature cards with an "I want this" button, a Voted state ("Counted, thanks"). Backend: a `FeatureVote` table and `POST /api/feature-vote` (SRS), with the same bot check and rate limit as guest upload. Done when: a tap saves one vote, a repeat tap in the same browser is ignored and no counts are shown to visitors.
- [x] (Done 10 Dec, frontend on staging) How it works page (G11): ten sections that explain every feature, with a visual for each. Dev notes in `screens/marketing-how-it-works/dev-notes.md`.
- Affiliate landing page (G10) and apply form (I1), once Phase 9B is ready. The affiliate pages use their own navs (S1: Affiliate / Nav, Apply page, Signed in, Dashboard), not the main site nav.
- [ ] Features page (added 29 Nov): a marketing page that explains Gradea's features (General Analysis, Smart Target, AutoFix, Magic Write), linked from the footer, with its own title, description and structured data for search.

**Done when:** usegradea.com (once registered) reflects the full locked structure and brand system, is responsive on mobile and desktop, and the upload widget in the hero connects directly into the Phase 2 guest scan flow.

---

## Phase 9B — Affiliate Programme

**Designs needed in `docs/design/` before this phase starts:** G10 Affiliate landing page, I1 Apply, I2 Application pending, approved and not approved, I3 Affiliate dashboard, I4 Payout request, I5 Programme terms, I6 Sign in (Email, Code). Dev notes in `screens/marketing-affiliate/dev-notes.md`.

- Data model per SRS Section 3: Affiliate, ReferralVisit, Referral, Commission, Payout.
- Public referral link `GET /r/:code` with the 30-day first-party referral cookie set only for visitors who arrive through a referral link, and a short notice shown only to them (PRD Section 22, item 10). Attribution is applied inside signup. Commissions are created inside the billing webhook handler, computed on the server: 20 percent of the first payment actually received, after any launch discount. Never from the browser.
- Affiliate sign in (decided 9 Dec): affiliates do not need a Gradea account. They sign in with their email and a one-time code, no password, separate from Gradea sign in. The Apply form gets a required Email field (the approval email and the sign-in codes go there). The wrong-code and expired-code error is an error line under the Code field, built in code with no separate frame. Only approved affiliates can sign in.
- Apply flow and approval, affiliate dashboard (clicks, signups, paid conversions, earnings, payout request, private monthly top-affiliates board ranked by paid conversions with an opt-in display name), programme terms page.
- Scheduled job that moves a commission from pending to payable 30 days after the payment, and cancels it if the payment is reversed or fixed as a billing error.
- Payout details collected only at payout request, encrypted at rest, readable only by the admin payout screen.
- Payouts are paid by hand by bank transfer from the admin dashboard (Phase 9C), minimum 1,000 NGN, naira only. Affiliates are Nigeria-only for now. No paid affiliate tool.

**Done when:** a test referral goes from link, to signup, to first payment, to a pending commission, to payable after the hold, to a recorded payout, with every step visible in the dashboards and the audit log.

---

## Phase 9C — Admin Dashboard (minimal)

**Designs needed in `docs/design/` before this phase starts:** J1 Overview, J2 Users and user detail, J3 Subscriptions and billing errors, J4 Inbox, J5 Affiliates and payouts, J6 Abuse and audit log, J7 Metrics (with the region-picked and no-data states).

- `role` on User; admin routes checked on the server; sensitive actions need re-sign-in; the area carries noindex and is not in the sitemap.
- Screens and endpoints per SRS Section 4 and PRD Section 26: users and user detail (no CV content), grant or extend PRO by hand with a required reason, launch-offer counter, billing-error log, feedback and contact inbox, affiliate approvals and payouts, abuse view, audit log.
- Metrics screen (J7): `GET /api/admin/metrics` asks PostHog for the usage numbers with a read-only key and caches the answer for a few minutes (PRD Section 26, SRS Section 4). Date filter, country then city filter, regions under 5 searches grouped into Other, real numbers only ("No data yet" when empty). It needs PostHog and the shared event list from Phase 0 and the events added since, and the read-only PostHog key in the secrets. Search numbers stay empty until the Job board ships.
- Every admin action writes an AdminAuditLog row.

**Done when:** an admin can look up a user, fix a billing error, approve an affiliate and mark a payout paid, and every action appears in the audit log. The Metrics screen shows real PostHog numbers for the chosen period and region, and "No data yet" where there are none.

---

## Phase 10 — Polish & Launch Readiness

**Designs needed in `docs/design/` before this phase starts:** D3 Offline and server error.

- Scheduled jobs implemented: 12-month retention deletion (Free score logs, PRO Historical Review), Day Pass/subscription expiry sweep, monthly usage counter reset.
- Observability finalized: structured logging across the AI pipeline and payment webhooks, validation rejection rate made measurable.
- Full pass against PRD Section 20 (MVP Acceptance Criteria) and SRS Section 14 (Traceability Matrix), confirming every locked requirement is actually implemented and testable.
- [x] Section heading names in code (22 Nov): one standard list of headings per section in `src/config/section-headings.ts`, easy to extend; a section heading not on it is flagged `section_name_nonstandard` by code with a reason that names it and suggests the standard one; the standard headings passed check uses the same list; the model no longer flags headings; `SCORING_PROMPT_VERSION` was 10 (SRS Sections 4 and 6).
- [x] ATS checks on the real file, in code with no AI (added 21 Nov, built 22 Nov): columns, tables, images, text boxes, headers and footers and fonts, read from the PDF or DOCX while it is in memory, before it is discarded; only the issue ids are kept. Each counts as one ATS & Formatting issue in its count and score and is shown, with a plain reason, only when ATS & Formatting is open; reuse needs the same file as well as the same text; a check that fails or runs past 3 seconds is skipped and never fails the scan; `SCORING_PROMPT_VERSION` was 9 (SRS Sections 3, 4 and 6, PRD Section 12.1).
- Backend deployment (moved here from Phase 1): create the Neon `staging` branch and a staging and a production server on Render (paid instance, no sleeping), run `prisma migrate deploy` against Neon's direct address, point `api.usegradea.com` and `api.staging.usegradea.com` at them, turn on the bot check with the Turnstile keys, set `TRUST_PROXY` for Render, and send a test from the staging site. Then release `staging` to `main`.
- [ ] Run the Feedback migration (`20261126144933_feedback`) on staging and then production (`prisma migrate deploy`).
- Domain registration and go-live: usegradea.com registered and pointed at production hosting.
- Network status bar (PRD FR-48): a slim bar under the app top bar when the browser is offline or the connection is slow, with retry for interrupted uploads and scans, and no loss of typed text or chosen files.
- Final resolution check on remaining launch-blocking open items.
- [ ] API docs (added 22 Nov): Swagger UI at `/docs` stays on locally and on staging, and is off in production (or behind a password). Built in PR #33 behind `API_DOCS_ENABLED`.
- [ ] Pre-launch polish idea (added 22 Nov, left as is for now): make the auth screens one page that swaps content (sign-up, log-in, forgot password) while keeping `/signup`, `/login` and `/forgot-password`; emailed pages (reset, account link, Google return) keep their own routes.

**Done when:** every item in PRD Section 20's acceptance criteria passes, retention and expiry jobs are confirmed running correctly, and the live domain serves the finished product.

---

## Post-MVP outline (not scheduled)

The order below follows PRD Section 21. Nothing here is built before launch.

- **Job board (the next feature after launch, direction decided 11 Nov 2026).** Order: (1) sources and the board, (2) filters and saved jobs, (3) tailor-then-apply (Apply runs the Job-specific scan, then sends the user to the company's own apply page), (4) application tracking (saved, applied, interview), (5) auto-apply last, and only if it is still wanted. Jobs come only from sources that permit it (robots.txt, terms, preferably public feeds), every job shows its source and links to the original, and there is a Report button and a removal request path. Before promising it: check how many Nigerian and African jobs exist on the sources. The Coming soon page (G13) votes decide what comes after launch, so this order may change when real votes exist. When the board ships, the homepage gets the search-led hero and the four-step strip described in PRD Section 21, and the admin Metrics screen starts showing search numbers.
- **Mobile app (direction decided 12 Nov 2026).** After the MVP, the main product becomes a real mobile app, with the web version staying. The Job board is designed app first. Before promising prices in the app: check store billing rules for Nigeria and the Bachs plans. The build approach (separate app or one codebase) is not decided.
- **In-app CV builder with templates by role** (PRD Section 21): a structured two-pane editor with live preview, ATS-safe templates by role and career level, import from an uploaded CV, export to PDF and Word, AutoFix and Magic Write inside the editor, and the live Gradea grade beside it. Phase A: editor, 3 to 5 role templates, import, export, live grade. Phase B: more roles, AI helpers. Before building: decide the free versus PRO split, update the Privacy page and Terms (the builder stores what the user writes, until they delete it, and it is erased with the account), and tell existing users before it goes live.
- OCR for scanned or photographed CVs (priority raised), non-English CVs.
- Public affiliate leaderboard. Remaining PRD Section 21 items.
- **Scale triggers: background queue (BullMQ) and Redis** (decided 20 Nov: not at launch). Launch runs one server, with scans tracked as a status record in the database (waiting, working, done, failed) so the work can move to a queue later without changing the screens or the API. Add BullMQ and Redis behind `lib/ai` when any of these happens: scans regularly take longer than about 15 seconds under load, scans are lost on server restarts, AI providers start returning rate-limit errors during busy hours, or the backend runs on more than one server (rate limits and caches then need to be shared). Review these signs at each phase wrap-up after launch and in the monthly metrics check.
- **Gradea Campus Ambassador Programme** (PRD Section 21): recruit university students, student association executives, tech and career community leaders and (as a separate category) NYSC members to represent Gradea on campuses, with CV improvement sessions and career-event promotion. Selection, rewards, measurement and terms are not decided.