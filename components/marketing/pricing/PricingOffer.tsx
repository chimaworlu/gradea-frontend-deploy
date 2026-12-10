import { PRICING_CARD_STAGGER_MS, LAUNCH_OFFER_PERCENT } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import {
  PLANS,
  formatPrice,
  launchOfferShown,
  launchPrice,
  planPrice,
} from "../../../lib/marketing/pricing";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import { RevealGroup, RevealItem } from "../Reveal";
import styles from "./PricingOffer.module.css";

const { offer: text } = getContent("marketing/pricing");
const { plans } = getContent("marketing/home").pricing.pro;

/**
 * G4 Launch offer (G4 notes). The page draws it only while the offer is real, behind the same
 * setting as the homepage's pill, which is off until the billing phase. Monthly and 3-Month only.
 * Always in naira: the dollar first-cycle prices are not decided yet. No countdown and no
 * spots-left text. The card fades in, then the two price boxes rise.
 */
export function PricingOffer() {
  const title = fillPlaceholders(text.title, { percent: LAUNCH_OFFER_PERCENT });
  return (
    <MarketingSection label={title}>
      <RevealGroup>
        <RevealItem index={0} effect="fade" className={styles.card}>
          <div className={styles.words}>
            <p className={styles.pill}>{text.pill}</p>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.line}>{text.line}</p>
          </div>
          <div className={styles.boxes}>
            {PLANS.filter((plan) => launchOfferShown(plan, true)).map((plan, index) => (
              <RevealItem
                key={plan}
                index={index + 1}
                effect="lift"
                staggerMs={PRICING_CARD_STAGGER_MS}
                className={styles.box}
              >
                <h3 className={styles.plan}>{plans[plan].name}</h3>
                <p className={styles.was}>
                  <span className={motion.visuallyHidden}>{text.was} </span>
                  <s>{formatPrice("NGN", planPrice("NGN", plan))}</s>
                </p>
                <p className={styles.now}>
                  <span className={motion.visuallyHidden}>{text.now} </span>
                  {formatPrice("NGN", launchPrice("NGN", plan))}
                </p>
                <p className={styles.cycle}>{text.cycle}</p>
              </RevealItem>
            ))}
          </div>
        </RevealItem>
      </RevealGroup>
    </MarketingSection>
  );
}
