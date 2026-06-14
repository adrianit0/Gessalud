"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface UnsavedGuard {
  /** The internal href the user tried to navigate to, or null. */
  pendingHref: string | null;
  /** Dismiss the popup and stay on the page. */
  stay: () => void;
  /** Save as draft, then continue to the pending route. */
  saveDraftAndLeave: () => Promise<void>;
  /** Leave to the pending route discarding the unsaved changes. */
  leaveWithoutSaving: () => void;
}

/**
 * Warns before leaving a recipe being edited with unsaved changes. While
 * `when` is true it intercepts in-app link navigation (the bottom nav, the
 * header, the "Más" links) and a browser reload/close. The page renders the
 * popup from the returned state, with "No salir" / "Guardar como borrador".
 *
 * `onSaveDraft` returns true when the draft was saved (so we may leave).
 */
export function useUnsavedGuard(when: boolean, onSaveDraft: () => Promise<boolean>): UnsavedGuard {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  // Browser/WebView reload or close.
  useEffect(() => {
    if (!when) {
      return;
    }
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [when]);

  // In-app navigation through links (capture phase, before Next's router).
  useEffect(() => {
    if (!when) {
      return;
    }
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      const href = anchor?.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("#") || href === pathname) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [when, pathname]);

  const stay = useCallback(() => setPendingHref(null), []);

  const saveDraftAndLeave = useCallback(async () => {
    const saved = await onSaveDraft();
    if (!saved) {
      return;
    }
    const href = pendingHref;
    setPendingHref(null);
    if (href) {
      router.push(href);
    }
  }, [onSaveDraft, pendingHref, router]);

  const leaveWithoutSaving = useCallback(() => {
    const href = pendingHref;
    setPendingHref(null);
    if (href) {
      router.push(href);
    }
  }, [pendingHref, router]);

  return { pendingHref, stay, saveDraftAndLeave, leaveWithoutSaving };
}
