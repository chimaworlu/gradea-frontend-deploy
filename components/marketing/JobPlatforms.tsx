import Image from "next/image";
import { getContent } from "../../lib/content";
import styles from "./home/HomeAts.module.css";

const text = getContent("marketing/home").ats;

/** The logo files' own sizes (public/marketing/ats-logos), so each keeps its shape. */
const LOGO_SIZE: Record<string, { width: number; height: number }> = {
  workable: { width: 492, height: 81 },
};
const DEFAULT_LOGO_SIZE = { width: 216, height: 60 };

/** "Paste job links from" and the five platforms (G1 ATS section, G3 Paste a link). */
export function JobPlatforms() {
  return (
    <div className={styles.platforms}>
      <p className={styles.platformsLabel}>{text.platformsLabel}</p>
      <ul className={styles.logos}>
        {text.platforms.map((platform) => {
          const size = LOGO_SIZE[platform.key] ?? DEFAULT_LOGO_SIZE;
          return (
            <li key={platform.key}>
              <Image
                className={styles.logo}
                data-platform={platform.key}
                src={`/marketing/ats-logos/${platform.key}.svg`}
                alt={platform.name}
                width={size.width}
                height={size.height}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
