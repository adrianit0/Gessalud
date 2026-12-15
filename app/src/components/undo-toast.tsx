"use client";

import { useEffect } from "react";

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  /** How long the toast stays, in ms. */
  duration?: number;
}

/** Bottom toast with a "Deshacer" action that disappears on its own. */
export function UndoToast({ message, onUndo, onDismiss, duration = 5000 }: UndoToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [onDismiss, duration]);

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-20 z-20 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-xl border border-border bg-surface-raised px-4 py-2 shadow-lg"
    >
      <p className="flex-1 text-sm">{message}</p>
      <button
        type="button"
        onClick={onUndo}
        className="min-h-11 rounded-lg px-3 text-sm font-semibold text-accent"
      >
        Deshacer
      </button>
    </div>
  );
}
