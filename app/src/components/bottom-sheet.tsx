"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const subscribeNoop = () => () => {};

/**
 * Modal bottom sheet (mobile first). Rendered in a portal on document.body so
 * a form inside never nests in another form. Escape and the backdrop close it;
 * focus moves into the sheet on open and back to the trigger on close.
 */
export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Portals need the DOM: render nothing during the static prerender.
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isClient) {
      return;
    }
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const firstField = panelRef.current?.querySelector<HTMLElement>(
      "input, select, textarea, button:not([data-sheet-close])",
    );
    firstField?.focus();

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [isClient, onClose]);

  if (!isClient) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end justify-center">
      <button
        type="button"
        aria-label="Cerrar"
        data-sheet-close
        onClick={onClose}
        className="absolute inset-0 bg-background/80"
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-2xl border border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex min-h-14 items-center justify-between border-b border-border px-4">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            data-sheet-close
            aria-label="Cerrar"
            className="flex size-11 items-center justify-center rounded-full text-muted active:text-accent"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
