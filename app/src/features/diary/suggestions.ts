import type { DiaryEntry } from "@/features/diary/schemas";

/**
 * Recientes / Frecuentes (It-9), computed on the device from the local diary.
 * Entries of the same food, recipe or repeated quick log share one key.
 */

export interface Suggestion {
  key: string;
  /** Most recent entry with this key (portion and values to repeat). */
  entry: DiaryEntry;
  /** Times logged in the window. */
  count: number;
}

export function suggestionKey(entry: DiaryEntry): string {
  if (entry.foodId) {
    return `food:${entry.foodId}`;
  }
  if (entry.recipeId) {
    return `recipe:${entry.recipeId}`;
  }
  return `entry:${(entry.name ?? "").trim().toLowerCase()}|${Math.round(entry.kcal)}`;
}

function byNewest(a: DiaryEntry, b: DiaryEntry): number {
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

function collect(entries: DiaryEntry[]): Suggestion[] {
  const groups = new Map<string, Suggestion>();
  for (const entry of entries.filter((item) => !item.deletedAt).sort(byNewest)) {
    const key = suggestionKey(entry);
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(key, { key, entry, count: 1 });
    }
  }
  return [...groups.values()];
}

/** Latest distinct items, newest first. */
export function recentSuggestions(entries: DiaryEntry[], limit = 20): Suggestion[] {
  return collect(entries).slice(0, limit);
}

/** Most logged items, ties broken by recency. */
export function frequentSuggestions(entries: DiaryEntry[], limit = 20): Suggestion[] {
  return collect(entries)
    .sort((a, b) => b.count - a.count || byNewest(a.entry, b.entry))
    .slice(0, limit);
}
