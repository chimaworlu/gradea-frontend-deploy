import { useSyncExternalStore } from "react";

/** Phones are under 640 wide (design-system-rules section 4), the same query the CSS uses. */
export const PHONE_QUERY = "(width < 640px)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a phone-sized screen, and again whenever the screen crosses 640. False on the server. */
export function usePhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}
