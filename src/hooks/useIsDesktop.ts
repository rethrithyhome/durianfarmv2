import { useSyncExternalStore } from "react";

function mediaHook(query: string) {
  const mq = window.matchMedia(query);
  const subscribe = (cb: () => void) => { mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };
  return () => useSyncExternalStore(subscribe, () => mq.matches);
}

/** Room for the sidebar plus a panel beside the list (Tailwind's `lg`). */
export const useIsDesktop = mediaHook("(min-width: 1024px)");

/** Tablets (either way up) and computers, where lists become tables.
 * Same rule as the `tablet:` variant in index.css. */
export const useIsWide = mediaHook("(min-width: 740px) and (min-height: 501px), (min-width: 1024px)");
