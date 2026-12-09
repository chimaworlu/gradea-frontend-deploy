import type { gsap as GsapInstance } from "gsap";

/** The GSAP object, as the demo timelines use it. */
export type Gsap = typeof GsapInstance;

let loading: Promise<Gsap> | undefined;

/**
 * Loads GSAP the first time a marketing animation asks for it. The dynamic import keeps it in its
 * own chunk, so only the pages that call this download it, never the app screens (SRS,
 * "Animation library"). A failed load is forgotten, so a later call tries again.
 */
export function loadGsap(): Promise<Gsap> {
  loading ??= import("gsap").then(
    (module) => module.gsap,
    (error: unknown) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}
