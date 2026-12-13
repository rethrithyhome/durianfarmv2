import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Remembers the scroll position of each history entry. Going back (or the
// phone's back gesture) returns to where you were instead of the top; new
// pages open at the top.
const positions = new Map<string, number>();

export function ScrollMemory() {
  const location = useLocation();
  const navType = useNavigationType();
  const keyRef = useRef(location.key);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const onScroll = () => positions.set(keyRef.current, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    keyRef.current = location.key;
    const target = navType === "POP" ? positions.get(location.key) ?? 0 : 0;
    if (target === 0) { window.scrollTo(0, 0); return; }
    // The page may still be filling in: retry until it is tall enough.
    let tries = 0, raf = 0;
    const go = () => {
      window.scrollTo(0, target);
      if (Math.abs(window.scrollY - target) > 2 && tries++ < 40) raf = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(raf);
  }, [location.key, navType]);

  return null;
}
