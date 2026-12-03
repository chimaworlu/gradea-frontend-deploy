# F9 Empty states: build notes

Figma (Desktop WEB): "F9 / Empty / History no scans", "All keywords matched", "Nothing to tailor", "Category no issues". Desktop done. Phone pending.
Rules for every empty state: short plain lines, no red or amber, no outline on the new cards. Good news uses a quiet check icon. Green #2F7A5C is only for "strong" or passed, so only the category check is green. All other checks are navy.

## All empty states in the app (what is where)
- Dashboard, new user with no scans: F1 "New user" frame.
- Changes made, nothing changed yet: B3 "Changes made empty" frame.
- Billing, Free with no payments: F6 Free ("No payments yet.").
- History, no scans: F9 (below).
- Job-specific, every keyword matched: F9 (below).
- Job-specific, no lines to tailor: F9 (below).
- General category with no issues: F9 (below).

## History, no scans
- The trend card and the scan list are replaced by one card: file icon, "No scans yet", "Your scores will show up here after your first scan.", primary "Scan my CV" (opens upload). Same card as the Dashboard empty state. Applies to Free and PRO.

## Job-specific, all keywords matched
- In the Keyword match section, replace the group rows with one tint card: check icon, "You match all <N> keywords", "Every keyword from the job description is already on your CV." The intro line reads "You match all <N> keywords from this job description." Do not render the "Missing from your CV" rows. Matched chips still open C2.

## Job-specific, nothing to tailor
- Under "Lines to tailor for this job", one tint card: check icon, "Nothing to tailor", "Your CV already speaks this job's language." No AutoFix button and no "Show more". This can happen even when keywords are missing, since keywords and lines to tailor are separate checks.

## General category with no issues
- The category card stays open. Header shows "<score> out of 100 · 0 issues" (the rail row matches) and a positive one-line summary. The flagged list is replaced by a card with a green check: "No issues found here.", "Nothing to fix in this category." Passed checks list stays below.
- Do not hide the category or collapse it. Users should see what passed.