import { useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY } from "./motion";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * True when the visitor asks for reduced motion (design-system-rules section 7, checked in JS as
 * well as CSS). False on the server; the CSS draws reduced motion finished from the first paint.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}
