// After "Add to my CV" (C8), the new bullet is brought into view in the CV panel: centred when it
// is off screen, left alone when it is already in view. The scroll never moves focus. Reduced
// motion jumps instead of gliding (design-system-rules section 7). When the CV panel is not on
// screen yet (phones, where it sits below the lines), the scroll waits until it is shown.

type Box = { top: number; bottom: number; height: number };

/** What the reveal reads from the panel and the bullet (a browser element has all of it). */
export type RevealPanel = { getBoundingClientRect: () => Box };
export type RevealBullet = RevealPanel & {
  scrollIntoView: (options: ScrollIntoViewOptions) => void;
  closest: (selector: "section") => RevealPanel | null;
};

/** What the reveal needs from the browser, passed in so it can be tested without one. */
export type RevealDeps = {
  reducedMotion: boolean;
  viewportHeight: number;
  /** Calls onShown once the panel is on screen; returns a function that stops watching. */
  whenShown: (panel: RevealPanel, onShown: () => void) => () => void;
};

/** The part of the panel the person can see: the panel, cut to the window. */
function visibleArea(panel: Box, viewportHeight: number): { top: number; bottom: number } {
  return { top: Math.max(panel.top, 0), bottom: Math.min(panel.bottom, viewportHeight) };
}

/** True when some of the panel is on screen. */
export function panelShown(panel: Box, viewportHeight: number): boolean {
  const area = visibleArea(panel, viewportHeight);
  return panel.height > 0 && area.bottom > area.top;
}

/** True when the whole bullet is inside the visible part of the panel. */
export function bulletInView(bullet: Box, panel: Box, viewportHeight: number): boolean {
  const area = visibleArea(panel, viewportHeight);
  return bullet.top >= area.top && bullet.bottom <= area.bottom;
}

/**
 * Brings the bullet into view as above. Returns a function that stops waiting, when it had to
 * wait for the panel to be shown.
 */
export function revealBullet(
  bullet: RevealBullet | null,
  deps: RevealDeps,
): (() => void) | undefined {
  if (bullet === null) return undefined;
  const panel = bullet.closest("section");
  if (panel === null) return undefined;

  const scroll = () => {
    if (
      bulletInView(
        bullet.getBoundingClientRect(),
        panel.getBoundingClientRect(),
        deps.viewportHeight,
      )
    ) {
      return;
    }
    bullet.scrollIntoView({ block: "center", behavior: deps.reducedMotion ? "auto" : "smooth" });
  };

  if (panelShown(panel.getBoundingClientRect(), deps.viewportHeight)) {
    scroll();
    return undefined;
  }
  return deps.whenShown(panel, scroll);
}

/** The browser's own pieces: reduced motion, the window height and an IntersectionObserver. */
export function browserRevealDeps(): RevealDeps {
  return {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    viewportHeight: window.innerHeight,
    whenShown: (panel, onShown) => {
      if (!(panel instanceof Element)) return () => undefined;
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          onShown();
        }
      });
      observer.observe(panel);
      return () => observer.disconnect();
    },
  };
}
