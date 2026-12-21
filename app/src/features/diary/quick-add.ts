import type { Meal } from "@/features/diary/schemas";

/**
 * Quick add from the bottom bar "+" button. Water and weight open in a sheet
 * of the bar itself; food and activity open in the diary; sleep, the
 * shopping list (It-20) and the scanner in their pages: the bar asks for the
 * form and that page opens it. The request waits
 * here while the app navigates, so it works from any page (and when the page
 * is already open).
 */
export type QuickAddKind = "food" | "activity" | "sleep" | "scan" | "shopping";

/** Everything the "+" menu offers. */
export type QuickAddOption = QuickAddKind | "water" | "weight";

/** Forms the diary opens (the rest belong to other pages). */
export function isDiaryQuickAdd(kind: QuickAddKind | null): kind is "food" | "activity" {
  return kind === "food" || kind === "activity";
}

/** Route of the page that opens each quick add form. */
export function quickAddRoute(kind: QuickAddKind): string {
  if (kind === "sleep") {
    return "/sleep";
  }
  if (kind === "shopping") {
    return "/shopping";
  }
  return kind === "scan" ? "/scanner" : "/";
}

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
