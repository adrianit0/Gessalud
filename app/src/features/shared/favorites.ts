import { useSyncExternalStore } from "react";
import { appModules, type AppModule } from "@/features/shared/modules";

/**
 * Favourite mini apps of "Más": kept only on this device (localStorage),
 * never synced — no table, no Edge Function, no quota. Stored as the modules'
 * routes, in the order they were added.
 */
export const FAVORITES_KEY = "gessalud-favorites";

const EMPTY: readonly string[] = [];
const knownRoutes = new Set(appModules.map((module) => module.href));
const listeners = new Set<() => void>();

// Cached snapshot: useSyncExternalStore needs the same array until it changes.
let cachedRaw: string | null | undefined;
let cachedList: readonly string[] = EMPTY;

function readRaw(): string | null {
  try {
    return localStorage.getItem(FAVORITES_KEY);
  } catch {
    return null;
  }
}

/** Parses the stored value, dropping duplicates and routes that no longer exist. */
export function parseFavorites(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) {
      return [];
    }
    const routes = value.filter(
      (item): item is string => typeof item === "string" && knownRoutes.has(item),
    );
    return [...new Set(routes)];
  } catch {
    return [];
  }
}

export function getFavorites(): readonly string[] {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = parseFavorites(raw);
  }
  return cachedList;
}

function save(routes: readonly string[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(routes));
  } catch {
    // Storage unavailable: the change lasts until the app closes.
    cachedRaw = JSON.stringify(routes);
    cachedList = routes;
  }
  listeners.forEach((listener) => listener());
}

/** Adds the route at the end of the favourites, or removes it if it was one. */
export function toggleFavorite(href: string) {
  if (!knownRoutes.has(href)) {
    return;
  }
  const current = getFavorites();
  save(current.includes(href) ? current.filter((route) => route !== href) : [...current, href]);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Other tabs (web) changing the favourites.
  function onStorage(event: StorageEvent) {
    if (event.key === FAVORITES_KEY) {
      listener();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Favourite routes (none while prerendering the static export). */
export function useFavoriteRoutes(): readonly string[] {
  return useSyncExternalStore(subscribe, getFavorites, () => EMPTY);
}

/** Favourite modules, in the order they were added. */
export function useFavoriteModules(): AppModule[] {
  const routes = useFavoriteRoutes();
  return routes
    .map((href) => appModules.find((module) => module.href === href))
    .filter((module): module is AppModule => module !== undefined);
}
