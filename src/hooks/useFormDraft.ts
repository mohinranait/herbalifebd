import { useEffect, useRef } from "react";

/**
 * Keeps what was typed when the browser leaves the page (a login with Google or Facebook goes
 * to their site and back) and puts it back when the visitor returns. In this tab only, and once.
 */
export function useFormDraft<T>(key: string, read: () => T, restore: (draft: T) => void) {
  const latest = useRef({ read, restore });
  useEffect(() => {
    latest.current = { read, restore };
  });

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (saved) latest.current.restore(JSON.parse(saved) as T);
    } catch {
      // No storage, or something unreadable in it: the form starts empty
    }

    const keep = () => {
      try {
        sessionStorage.setItem(key, JSON.stringify(latest.current.read()));
      } catch {
        // No storage: nothing is kept
      }
    };
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, [key]);
}
