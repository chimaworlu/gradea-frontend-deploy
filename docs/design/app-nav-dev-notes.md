# App nav: new look for non-result screens (developer notes, 13 Dec 2026)

Save in the frontend as `docs/design/app-nav-dev-notes.md`. This change is made in the build only. Figma is NOT updated for it, except E1 and E2, which already show the new nav.

## What changes

The shared app top bar (`topBar` in Figma, 64px high) gets a second look:
- New look: no white fill, so the bar sits on the page's Warm Paper (#F7F7F4), with a 1px hairline (#E3E0D6) along the bottom edge only.
- Current look: white fill, no line. Unchanged.

Build it as one prop or variant on the existing nav component (for example `variant="plain"` for the new look, with the current look as the default). Do not copy the component. Contents, sizes, spacing, wordmark, avatar and menus stay exactly as they are in both looks.

## Screens that use the new nav (64 frames)

- A1 Upload (all states)
- B1 Processing
- B2 Scan error: Unreadable file, AI failed
- D1 Guest session expired
- D3 Something went wrong: Signed in, Guest
- E1 Plan picker, E2 Order summary, E3 Payment in progress, E4 Payment success, E5 Payment failed
- E9 Renewal problem
- F1 Dashboard, F2 History, F5 Profile
- F6 Billing, F7 Cancel renewal
- F8 Delete account
- F9 Empty: History no scans

## Screens that keep the current nav, with no changes at all (60 frames)

These show the results layout, or sit over it:
- B3 Results, B6 Re-score popup, B7 Get PRO popover, B8 Download
- C1 Job-specific results, C2 Keyword breakdown
- C3 AutoFix trial, C4 AutoFix draft, C5 AutoFix missing fact, C6 AutoFix failed
- C8 Magic Write, C9 Magic Write locked
- E8 Plan ending (all three frames)
- F4 Historical review
- B2 Scan error: Details failed
- D2 Fair-use pause
- D3 Network status: Offline
- D4 Feedback (Empty, Filled, Thanks)
- F9 Empty: All keywords matched, Nothing to tailor, Category no issues

Rule used: a screen that shows the results layout keeps the current nav. A screen that stands alone gets the new nav.

## Not part of this change

- A3 Sign up wall, A4 Sign up, A5 Forgot password, A6 Account link. These are being redesigned from scratch, with their own look and animation, so their nav is handled there.

## Checks for the agent

- Every page still loads and works, with no console errors, no missing icons or images and no unintended changes.
- Name the shared component touched (the app nav). Result screens must look exactly as before. Marketing pages are untouched.
- Phone widths 320, 375 and 390. The nav height and the menus behave as before.
- Tokens only (rem and clamp(), no px). No new colours.