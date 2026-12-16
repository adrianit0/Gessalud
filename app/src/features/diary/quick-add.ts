import type { Meal } from "@/features/diary/schemas";

/**
 * Quick add from the bottom bar "+" button: the bar asks for a form and the
 * diary opens it. The request waits here while the app navigates to the
 * diary, so it works from any page (and when the diary is already open).
 */
export type QuickAddKind = "food" | "activity";

type Listener = (kind: QuickAddKind) => void;

let pending: QuickAddKind | null = null;
const listeners = new Set<Listener>();

/** Asks the diary to open a quick add form; an open diary hears it at once. */
export function requestQuickAdd(kind: QuickAddKind): void {
  pending = kind;
  for (const listener of listeners) {
    listener(kind);
  }
}

/** The request waiting for the diary to mount, if any (does not clear it). */
export function peekQuickAdd(): QuickAddKind | null {
  return pending;
}

export function clearQuickAdd(): void {
  pending = null;
}

export function subscribeQuickAdd(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Meal suggested for a time of day ("HH:MM"); the form lets the user change it. */
export function mealForTime(time: string): Meal {
  const [hours, minutes] = time.split(":").map(Number);
  const value = (hours || 0) * 60 + (minutes || 0);
  if (value < 5 * 60) {
    return "snack";
  }
  if (value < 11 * 60) {
    return "breakfast";
  }
  if (value < 16 * 60) {
    return "lunch";
  }
  if (value < 20 * 60) {
    return "afternoon_snack";
  }
  return "dinner";
}
