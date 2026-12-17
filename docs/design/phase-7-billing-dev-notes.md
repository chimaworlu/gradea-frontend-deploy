# Phase 7 billing screens: developer notes (13 Dec 2026)

This file replaces the older notes for E1, E2, E3 to E5, E8 to E9, F6, F7 and the H3 email wherever they disagree. Where this file says nothing, the older notes still apply. Save it in the frontend as `docs/design/phase-7-billing-dev-notes.md`.

Figma: file hN4kv5Tr0K03TGiYOdsjBf, page "App design" (E, F frames) and page "Affiliate & Admin & Marketing web" (H frames, section "EMAIL & ICONS").

## 1. Rules that changed

Payment provider is Bachs (bachs.io). Bachs hosts the payment page. We do not build our own card form or bank transfer screens. Flutterwave may be added later behind the provider-neutral layer.

Naira (NGN):
- Card or bank transfer. No USSD.
- Every naira plan is one payment. Nothing renews. This applies to Day Pass, Weekly, Monthly and 3-Month.
- Monthly lasts 30 days. 3-Month lasts 90 days. Day Pass lasts 24 hours. Weekly lasts 7 days.

Dollars (USD):
- Card only.
- Monthly and 3-Month renew (Bachs recurring product, charged each cycle). Day Pass and Weekly are one payment and never renew.
- Dollar versions of E1, E2 and E4 are built in code from the same layout as the naira frames, with the dollar wording in section 3. There are no dollar frames in Figma for those screens.

No mid-plan upgrade or downgrade at launch (FR-44 is dropped for launch):
- While someone has PRO, the plan picker shows their current plan and the other plans are greyed out until the plan ends.
- No "Upgrade with credit" screen, no proration credit, no "Switch at next renewal".
- Revisit after Bachs confirms how it handles mid-cycle changes.

Cancel means cancel the renewal (dollar plans only). Purchases stay non-refundable. There is no cancel button on naira plans because nothing renews.

Resume renewal is not at launch (15 Dec). Bachs has no way to undo a cancel, so a cancelled subscription is final: the person keeps PRO until the paid end date, then buys the plan again. Revisit once Bachs confirms a cancel can be reversed.

Launch offer: 50% off the first payment for the first 20 customers, Monthly and 3-Month only. Wording is "first payment" in both currencies. Hidden behind the same setting as the homepage launch pill, so it is off until billing goes live. Naira first-payment prices: Monthly N2,000 and 3-Month N4,500. Dollar first-payment prices (decided 17 Dec): Monthly $4.99 and 3-Month $12.49. In both currencies the offer is one payment for 30 or 90 days that does not renew, because Bachs cannot discount only the first payment of a renewing plan. After it ends the person buys again at the full price and can choose the renewing plan then. The 20 spots are counted across both currencies. Follow the backend: when an offer applies, `launch_offer_price` is set and `renews_itself` is false for that card.

Launch offer settings: two settings turn the offer on, and they must be switched on together, never one without the other. The frontend's `MARKETING_LAUNCH_OFFER_SHOWN` in `lib/config.ts` (off by default) shows the pills, the Pricing page offer and the offer on E1. The backend's `LAUNCH_OFFER_ENABLED` (off unless set) makes the plans list, the quote and checkout apply the offer price. With only one on, the prices shown and the charge at checkout disagree.

Prices: NGN 900 / 1,500 / 4,000 / 9,000. USD 2.99 / 4.99 / 9.99 / 24.99. Pages start in NGN for everyone. Location detection comes with this phase.

Customers pay the processing fee (8 Dec decision). The fee amount is a sample until Bachs confirms it.

## 2. New look for these screens

The billing screens move to the marketing-site look. E1 and E2 are already restyled in Figma. Apply the same to every screen in this file:
- Page background Warm Paper (#F7F7F4).
- Cards: white with a 1px hairline border (#E3E0D6). This replaces the old "no card outline" rule for the billing screens only.
- Page headings: Lora Medium, clamp max 30px, line height about 38px (Figma shows Lora Bold 40 on E3, E4, E5, F6, F7. Build them as Lora Medium 30).
- Lead line under a heading: 16px. Body 14 to 15px.
- Buttons: 40px high, Inter Medium 14px. Outline buttons keep their outline.
- Use rem and clamp() tokens, never px. No new colours. Navy for main buttons, green for good news (the launch offer line), amber only for flagged or missing.

App nav (shared top bar):
- New version: no white fill, so it sits on Warm Paper, with a 1px hairline (#E3E0D6) along the bottom edge.
- Used on every app screen EXCEPT the result screens (B3 results, B6, B7, B8, C1 to C6, C8, C9, D1 to D4). The result screens keep the current white nav, with no changes at all.
- Build the nav with one prop or variant so each page picks the version. Do not fork the component.
- Applying the new nav to upload, processing, dashboard, history, profile and the other non-result screens is a separate batch (not part of this file).

## 3. Screens

### E1 Plan picker (3 frames: With offer, Offer finished, PRO current plan)

Naira copy (as in Figma):
- Heading "Choose your plan". Line "Pick the plan that fits you. You pay once and nothing renews."
- Day Pass: "One day, no renewal". Weekly: "One week, no renewal". Monthly: "30 days, no renewal". 3-Month: "90 days, no renewal".
- With offer: Monthly and 3-Month show the Launch offer tag, the first-payment price (N2,000 and N4,500) and the note "50% off your first payment. Usually N4,000." and "Usually N9,000."
- Offer finished: plain prices. 3-Month note "N3,000 a month".
- Bottom note: "Purchases are non-refundable."
- "14 of 20 launch-offer spots left." shows only while the offer is on.

Dollar copy (build in code):
- Line "Pick the plan that fits you. Cancel renewal any time."
- Day Pass and Weekly captions as in naira.
- Monthly "Renews every month". 3-Month "Renews every 3 months".
- Bottom note "Purchases are non-refundable. Cancel renewal any time and keep PRO until your period ends."
- Launch offer (17 Dec): on Monthly and 3-Month when `launch_offer_price` is set, the same tag and note as naira ("50% off your first payment. Usually $9.99." and "Usually $24.99."), and the caption "One payment, no renewal" instead of "Renews every month" or "Renews every 3 months", since `renews_itself` is false.

PRO current plan frame (a user with active PRO):
- Current plan card has the "Your plan" tag and shows "Ends on <date>" (naira) or "Renews on <date>" (dollars).
- Naira: the current plan's button is a navy "Renew". Dollar: the button reads "Current plan" and is disabled, since the plan renews itself.
- Every other plan card has a greyed button "After your plan ends" (disabled).
- Day Pass stays visible and greyed with "After your plan ends" while any other plan is active (decided 14 Dec). The launch offer is not shown to people who already have a plan.
- Renew on a naira plan (decided 13 Dec): the new period starts when the current one ends, so no days are lost. The days bought are added on to the end date. Example: Monthly ends 31 Jan, renewed on 25 Jan, PRO now runs to 2 Mar.

### E2 Order summary (one frame, "New subscriber")

Shown to everyone, every plan, both currencies, new or renewing. Centered column 520 wide.
- Back link "Back to plans".
- Order card: plan name, the Launch offer tag if the offer applies, caption.
- Naira caption: "30 days. One payment, no renewal." (Day Pass "24 hours", Weekly "7 days", 3-Month "90 days".)
- Dollar caption for Monthly and 3-Month: "Renews every month. Cancel renewal any time." (or "every 3 months"). With the launch offer (17 Dec), or on a Renew, use the naira caption instead ("30 days. One payment, no renewal."), since `renews_automatically` is false.
- Breakdown lines, label left and amount right:
  - "<Plan> plan", the full price.
  - "Launch offer, 50% off your first payment", negative amount, green. Only when the offer applies.
  - No fee amount line. Show the sentence "A small processing fee is added on the payment page, depending on how you pay."
  - Divider, then "Total before fee" in bold. This is the last line.
  - Bachs dashboard is set so the customer pays the processing fee (13 Dec).
- Under the card, naira: "Your plan lasts 30 days and does not renew." Dollars: "Your plan renews on <date> for $<price>. Cancel renewal any time and keep PRO until your period ends."
- Then "Purchases are non-refundable." No tick box.
- Button "Continue to payment" (not the amount, because the fee changes it). Sends the user to Bachs.
- Under the button, naira: "You'll pay securely with Bachs, by card or bank transfer." Dollars: "You'll pay securely with Bachs by card."
- All amounts come from the server. A user keeps the currency they paid in for that plan (FR-46).
- If Bachs's own page turns out to show a full order summary, E2 can be removed later. Keep it until the sandbox test shows what Bachs displays.

### E3 Payment in progress (Default, Taking longer)

Shown when the user returns from Bachs while we wait for the webhook. Wording changes:
- Taking longer: "This is taking longer than usual. If you were charged, PRO turns on as soon as your payment is confirmed. You don't need to pay again."
- Everything else stays. Look changes in section 2 (heading, 16px line, 40px buttons). "Check again" keeps its outline style. "Contact us" goes to the Contact page.
- End state (decided 14 Dec): after 10 minutes of waiting (`PAYMENT_WAIT_LIMIT_MINUTES` in `lib/config.ts`) the page stops checking. The checks before it and the "taking longer" stage at 60 seconds stay as they are. The spinner is replaced by a still, navy information icon (not red, because nothing is known to have failed).
- End state heading: "We're still waiting to hear about your payment". Line: "We haven't had a final answer about this payment yet. If you were charged, PRO turns on by itself as soon as the payment is confirmed, and you don't need to pay again. If you weren't charged, you can choose a plan and try again."
- End state actions: "Check again" is the only button (outline) and runs one more check. "Choose a plan" is a link to the plan picker (E1). "Contact us" is a link to the Contact page. If that check finds the payment succeeded or failed, the page moves to E4 or E5 as usual.
- Failed and expired (18 Dec): `GET /api/billing/payment-status/:reference` can answer `failed` or `expired` straight away. E3 then stops checking at once and shows E5. Neither is final on the server, so a success that arrives later (a late bank transfer) still moves the page to E4 when the person reopens it or comes back to the tab, which makes one more check. The 10 minute end state above is unchanged.

### E4 Payment success

- Naira: "Your Monthly plan is on until <date>. You can see this payment on your Billing page."
- Dollars: "Your Monthly plan is on and renews on <date>. You can see this payment on your Billing page."
- No receipt email promise on this screen until the receipt email exists.
- Button "Back to my results". Look changes in section 2.

### E5 Payment failed

- No wording change. "You were not charged." Buttons "Try again" (back to E2) and "Choose another plan" (back to E1). Look changes in section 2.
- Open with Bachs: a bank transfer that fails after the money leaves the account.
- Failed: the wording above, and never a reason for the failure.
- Expired (18 Dec, the checkout closed unpaid): the same layout and the same two buttons, with the title "Your checkout expired" and the line "You were not charged. If you already sent a bank transfer, your plan turns on as soon as we hear from your bank."

### F6 Billing (7 frames)

- Free: unchanged.
- Day Pass and "Naira plan ends" (was "Paid by transfer"): "Ends on <date>. This plan does not renew automatically." and a navy "Renew". This is the standard state for every naira plan.
- Monthly card (dollar plans only): "Your next charge is $9.99 on <date>." (no colon in page copy) with "Cancel renewal" and "Update card". Payment history amounts in dollars.
- Payment history method (18 Dec): a small grey line under the plan name saying "Card" or "Bank transfer", from the `method` on each `GET /api/billing/history` row. Nothing extra when the method is empty (older payments). No Method column.
- Renewal cancelled (dollar plans only): "PRO until <date>. Renewal is off." No button: there is no "Resume renewal" at launch (15 Dec, section 1).
- Grace: unchanged. Naira plan ended, 24-hour download only, "Renew".
- Expired: unchanged. "Get PRO again".
- "Update card" depends on how Bachs lets a customer change a saved card. Build it as "to be confirmed with Bachs".
- Look changes in section 2.

### F7 Cancel renewal (dollar plans only)

- Same page as the F6 Monthly card with the confirm popup open. Amounts in dollars ($9.99).
- Popup text: "Cancel renewal?" "You keep PRO until <date>. After that you won't be charged, and your plan moves to Free." Buttons "Cancel renewal" and "Keep my plan". The line "You can resume any time before then." is removed (15 Dec), because a cancel cannot be undone.
- After confirming: the page moves to Renewal cancelled and shows "Your plan stays on until <date>. After that you can choose a plan again." The date is the server's (pro_until from the cancel answer).
- Remove any mention of USSD from the older F7 notes.

### E8 Plan ending and E9 Renewal problem

- No change in Figma or in wording.
- E8 (1-hour warning for Day Pass, download only grace, locked scan) shows on result-style screens, so it keeps the current nav.
- E9 is dollar plans only ("We couldn't charge your card for PRO. Fix your payment method to keep PRO. We will try again."). Dashboard-style page, so it takes the new nav.
- "We will try again" is confirmed: Bachs retries a failed renewal itself (section 4). The Update card popup ("We'll take you to our payment partner to enter a new card.") still depends on Bachs.
- The Update card button stays switched off until Bachs confirms how a card is updated.

### Emails

- H3 dollar: frame "H3 / Plan renews reminder email (dollars)". Headline "Your plan renews in 3 days". Plan box: Monthly, "Renews on <date>", "$9.99 to your card ending <last four>". Button "Manage plan". The last four digits depend on whether Bachs exposes them. If not, drop that line. Sent only to renewing dollar plans (Monthly and 3-Month with renewal on).
- H3b naira: frame "H3b / Plan ending reminder email (naira)". Headline "Your plan ends in 3 days". Intro "Your Monthly plan does not renew by itself. Here are the details." Plan box: Monthly, "Ends on <date>", "One payment, no renewal". Button "Renew plan". Note "Renew before it ends if you want to keep PRO. If it ends, you will have 24 hours to download your CV." Also sent to a dollar launch offer plan, which is one payment with no renewal (17 Dec).
- Weekly 1-day reminder: subject "Your Gradea plan ends tomorrow". Headline "Your plan ends tomorrow". Intro "Your Weekly plan does not renew by itself. Here are the details." Plan box: Weekly, "Ends on <date>", "One payment, no renewal". Button "Renew plan" to the plan picker. Note "Renew before it ends if you want to keep PRO. If it ends, you will have 24 hours to download your CV." Sent once per Weekly plan period, about 1 day before it ends. Day Pass gets no reminder.
- H4 (renewal failed) is dollar plans only. Bachs retries a failed dollar renewal 3 times over about 9 days, and we only know the next retry date when Bachs sends one, so the email never states a number of tries. Remove "Try 1 of 2 failed". The copy is "Your payment for PRO did not go through. We will try it again automatically. Your plan stays on in the meantime." Add "The next try is on <date>." only when Bachs gives a retry date. No Update card button or link, because update card is not built.
- H5 (payment confirmed late): sent only for a naira payment confirmed more than 10 minutes after its checkout started, once per payment. The box line is "Paid ₦1,500" (the plan price), with no payment method until Bachs can tell us how the person paid.

## 4. Waiting for Bachs (email support@bachs.io)

Known:
- Failed renewals: Bachs retries a failed dollar renewal itself, 3 times over about 9 days. We only know the next retry date when Bachs sends one.

Asked on 17 Dec, still open. Do not hard-code these. Build each as a setting or a clearly marked placeholder:
1. Which events Bachs sends when a one-time payment is declined or the card has expired.
2. Whether the naira success event says if the person paid by card or bank transfer.
3. Whether a subscription cancelled at the end of its period can be undone. Until then there is no Resume renewal (15 Dec).
4. Whether a discount can be applied to a recurring product.
5. Whether the processing fee is added to renewals.
6. Whether Bachs supports a mid-cycle plan change, and how credit for unused time works (for a later upgrade feature).
7. How a customer updates a saved card.
8. Whether we can show the last four digits of a card.
9. The fees, and the payout times for naira and dollars.
10. Any wording or pages Bachs requires on our site.

## 5. Checks for the agent

- Targeted tests of the changed files and key cases only. Full check once at the end.
- Verify phones at 320, 375 and 390 wide.
- Every built page still loads with no console errors, no missing icons or images and no unintended changes. Name any shared component touched (the app nav, buttons, cards). Result screens and marketing pages stay untouched.
- Provider-neutral layer: checkout, webhooks and cancel sit behind one interface. Webhooks are the source of truth. Subscribe to all five events: `checkout.completed`, `collection.succeeded`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.deleted`. Sandbox keys (`sk_sandbox_`) first, then small live payments. Keys go in environment settings only, never in the repo, chat or prompts.