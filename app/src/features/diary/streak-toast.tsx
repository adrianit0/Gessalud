"use client";

import { Flame } from "lucide-react";
import { useEffect } from "react";

interface StreakToastProps {
  message: string;
  onDismiss: () => void;
  /** How long the toast stays, in ms. */
  duration?: number;
}

/**
 * Celebration shown when today's first entry extends the food diary streak
 * (It-17). At the top of the screen, so it never covers the "Deshacer" toast
 * that appears at the bottom after adding.
 */
export function StreakToast({ message, onDismiss, duration = 4000 }: StreakToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [onDismiss, duration]);

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-20 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-xl border border-streak/60 bg-surface-raised px-4 py-3 shadow-lg"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-streak text-background motion-safe:animate-bounce"
      >
        <Flame className="size-5" fill="currentColor" />
      </span>
      <p className="flex-1 text-sm font-medium">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-11 rounded-lg px-3 text-sm font-semibold text-accent"
      >
        Cerrar
      </button>
    </div>
  );
}
