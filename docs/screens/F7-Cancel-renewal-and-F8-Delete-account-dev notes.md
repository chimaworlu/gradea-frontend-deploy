# F7 Cancel renewal and F8 Delete account: dev notes

Figma (Desktop WEB): "F7 / Cancel renewal", "F8 / Delete account / Email user", "F8 / Delete account / Google user", "F8 / Delete account / PRO user". Desktop done. Phone pending.
All popups: 480 wide, centered, 32px padding, radius 10, 40% ink scrim, one soft shadow (0 4px 16px rgba(15,23,42,0.12)).

## F7 Cancel renewal
- Opens from "Cancel renewal" on Billing (Monthly and 3-Month paid by card; plans paid by transfer or USSD do not renew).
- Title "Cancel renewal?". Text: "You keep PRO until <date>. After that you won't be charged, and your plan moves to Free. You can resume any time before then."
- Primary button "Keep my plan" (closes the popup). Quiet text button "Cancel renewal" (confirms).
- After confirming: stop future charges, set auto_renew to false, return to Billing in the "Renewal cancelled" state with a short confirmation line. Cancelling never removes access already paid for (FR-42). When the paid period ends, the 24-hour download-only grace period applies (FR-38).

## F8 Delete account (FR-47)
- Opens from the quiet "Delete my account" link on Profile.
- Title "Delete your account?". Lists what is erased: saved CV content, scan results, score history, Historical Review sessions. "This cannot be undone."
- PRO users also see: "Your plan ends now and purchases are non-refundable. Any automatic renewal is cancelled, so you will not be charged again." Cancel any renewal automatically.
- Confirm by typing DELETE (exact, case sensitive). The red "Delete my account" button stays disabled (faded) until it matches.
- Email users also enter their password. Google users see "Confirm with Google" instead and re-confirm with Google.
- Red #BC1010 is used only on the delete button. It is the only red action in the app.
- After deleting: erase the data, sign the user out, send the final "Your Gradea account has been deleted" email. Keep only payment records (date, amount, reference). They hold no CV content.
- Wrong password: error under the password field in red text. No lockout details are shown.