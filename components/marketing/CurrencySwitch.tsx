import { getContent } from "../../lib/content";
import { CURRENCIES, type Currency } from "../../lib/marketing/pricing";
import styles from "./home/HomePricing.module.css";

const text = getContent("marketing/home").pricing;

/** The NGN / USD switch (G1 Free and PRO, G4 Pricing). It only changes what is shown. */
export function CurrencySwitch({
  currency,
  onChange,
}: {
  currency: Currency;
  onChange: (currency: Currency) => void;
}) {
  return (
    <div className={styles.switch} role="group" aria-label={text.currencyLabel}>
      {CURRENCIES.map((value) => (
        <button
          key={value}
          type="button"
          className={styles.currency}
          aria-pressed={currency === value}
          onClick={() => onChange(value)}
        >
          {text.currencies[value].label}
        </button>
      ))}
    </div>
  );
}
