/*
 * A reload of a marketing page starts at the top; back and forward return to where the visitor was.
 *
 * Browsers decide a reload's position from history.scrollRestoration as it was on the page being
 * left, so setting it in the new page is too late (checked in Edge). It is turned off only while
 * leaving, when a reload cannot be told from any other way out, and the place is kept in the
 * history entry. The page that loads next knows which it was, and finishes the job. The rest of
 * the time it stays on, so moving between pages inside the site works as normal.
 */

/** Where the place is kept in the history entry's state: a number of pixels, nothing else. */
export const SCROLL_STATE_KEY = "marketingScroll";

/** The first thing in the page: for browsers that do still listen, off while a reload loads. */
export const SCROLL_START_SCRIPT = `(function () {
  var entry = performance.getEntriesByType("navigation")[0];
  if (entry && entry.type === "reload") history.scrollRestoration = "manual";
})();`;

/** The last thing in the page, when its full height is there and it is not yet interactive. */
export const SCROLL_END_SCRIPT = `(function () {
  if (history.scrollRestoration !== "manual") return;
  var entry = performance.getEntriesByType("navigation")[0];
  var type = entry && entry.type;
  var section = location.hash && document.getElementById(location.hash.slice(1));
  var place = history.state && history.state.${SCROLL_STATE_KEY};
  if (type === "back_forward" && typeof place === "number") window.scrollTo(0, place);
  else if (section) section.scrollIntoView();
  else window.scrollTo(0, 0);
  window.addEventListener("load", function () {
    setTimeout(function () { history.scrollRestoration = "auto"; }, 0);
  }, { once: true });
})();`;

/** The parts of window this needs. */
type LeavingPage = EventTarget & {
  readonly scrollY: number;
  readonly history: Pick<History, "scrollRestoration" | "state" | "replaceState">;
};

/** Keeps the place and turns scroll memory off while the page is being left. Returns the undo. */
export function watchLeaving(page: LeavingPage): () => void {
  const { history } = page;
  const leave = () => {
    // Both events can fire for one exit: the first has the place.
    if (history.scrollRestoration === "manual") return;
    const state: unknown = history.state;
    const kept = typeof state === "object" && state !== null ? state : {};
    history.replaceState({ ...kept, [SCROLL_STATE_KEY]: page.scrollY }, "");
    history.scrollRestoration = "manual";
  };
  // Still here (the exit was cancelled), or back from the browser's page cache.
  const stay = () => {
    history.scrollRestoration = "auto";
  };
  const back = (event: Event) => {
    if ("persisted" in event && event.persisted === true) stay();
  };

  // iOS has no beforeunload, so pagehide covers it.
  page.addEventListener("beforeunload", leave);
  page.addEventListener("pagehide", leave);
  page.addEventListener("pageshow", back);
  page.addEventListener("pointerdown", stay);
  page.addEventListener("keydown", stay);
  return () => {
    page.removeEventListener("beforeunload", leave);
    page.removeEventListener("pagehide", leave);
    page.removeEventListener("pageshow", back);
    page.removeEventListener("pointerdown", stay);
    page.removeEventListener("keydown", stay);
  };
}
