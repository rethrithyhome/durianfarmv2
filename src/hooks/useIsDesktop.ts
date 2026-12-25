import { useSyncExternalStore } from "react";

const mq = window.matchMedia("(min-width: 1024px)");
const subscribe = (cb: () => void) => { mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };

/** True on wide screens (Tailwind's `lg`), where lists become tables. */
export const useIsDesktop = () => useSyncExternalStore(subscribe, () => mq.matches);
