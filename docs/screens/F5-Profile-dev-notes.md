# F5 Profile: dev notes

Figma: "F5 / Profile / Email user", "F5 / Profile / Change password", "F5 / Profile / Google user" (Desktop WEB, 1440 wide). Desktop done. Phone pending.

## How users get here
- Avatar menu > Profile.

## Layout
- App top bar with the small primary "Scan a CV" button before the avatar.
- Content column 640 wide, centered, 48px top padding. Headline "Profile" (Lora Bold 40/47).
- One white card (radius 10) with three sections: Email, Default career level, Password. Sections are separated by space only (32px between). The card has NO outline and no dividers. This is deliberate for this screen. Inputs and the dropdown keep their #677B98 outline (needed so users can see where to type).
- "Delete my account" sits below the card as a quiet text link in muted #3E4A5B. It is not a button and not red. It opens F8.

## Sections
- Email: read only text. Changing email is deferred (email is unverified at launch, so changing it is an account-takeover risk).
- Default career level: dropdown (Entry level, Mid level, Senior, Executive) plus Save button. Help line: "Used for every new scan. You can still change it for a single scan." Saving changes future scans only. It never changes old scores.
- Password (email sign-in users only): row "Change password" with chevron. Opens three fields: Current password, New password (at least 8 characters), Confirm new password, with Update password button and Cancel link.
  - Error text under the field in red #BC1010, e.g. "Passwords do not match."
  - Wrong current password shows an error under that field.
  - After success, close the fields and show a short confirmation line. No email change, no sign-out.
- Google users: no password row. Show a check icon, "Signed in with Google", and "Your password is managed by Google."

## Not on this screen (by design)
- No name, photo, data export (deferred) or notification settings.