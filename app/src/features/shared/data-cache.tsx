"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Shared client data cache (ADR-005). Resources are fetched once and kept in
 * memory across client-side navigation, so moving between pages does not
 * refetch. A page reloads its data only on first entry, on the header refresh
 * button, or when a mutation updates the cache in place. The provider lives in
 * the authenticated layout, so the cache survives navigation between its routes.
 */

export interface Resource<T> {
  /** Stable cache key shared by every page that reads this resource. */
  key: string;
  fetch: () => Promise<T>;
}

interface CacheEntry {
  data: unknown;
  loaded: boolean;
}

interface CacheContextValue {
  entries: Record<string, CacheEntry>;
  setData: (key: string, data: unknown) => void;
  /** Runs `fetch`, or joins the request already in flight for that key. */
  fetchShared: (key: string, fetch: () => Promise<unknown>) => Promise<unknown>;
}

type RefreshFn = () => Promise<void>;

interface RefreshContextValue {
  register: (fn: RefreshFn | null) => void;
  refresh: RefreshFn;
  canRefresh: boolean;
}

const CacheContext = createContext<CacheContextValue | null>(null);
const RefreshContext = createContext<RefreshContextValue | null>(null);

function isNetworkError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "isNetworkError" in error &&
    Boolean((error as { isNetworkError: unknown }).isNetworkError)
  );
}

/** Standard Spanish load-error message, distinguishing network failures. */
export function toLoadErrorMessage(error: unknown): string {
  return isNetworkError(error)
    ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
    : "No se pudieron cargar los datos. Inténtalo de nuevo.";
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Record<string, CacheEntry>>({});
  const setData = useCallback((key: string, data: unknown) => {
    setEntries((prev) => ({ ...prev, [key]: { data, loaded: true } }));
  }, []);

  // Several components may read the same resource on one page (e.g. the
  // water page and its tracker): they share a single request per key.
  const inFlight = useRef(new Map<string, Promise<unknown>>());
  const fetchShared = useCallback((key: string, fetch: () => Promise<unknown>) => {
    const running = inFlight.current.get(key);
    if (running) {
      return running;
    }
    const request = fetch().finally(() => inFlight.current.delete(key));
    inFlight.current.set(key, request);
    return request;
  }, []);

  const refreshRef = useRef<RefreshFn | null>(null);
  const [canRefresh, setCanRefresh] = useState(false);
  const register = useCallback((fn: RefreshFn | null) => {
    refreshRef.current = fn;
    setCanRefresh(fn !== null);
  }, []);
  const refresh = useCallback<RefreshFn>(async () => {
    await refreshRef.current?.();
  }, []);

  return (
    <CacheContext.Provider value={{ entries, setData, fetchShared }}>
      <RefreshContext.Provider value={{ register, refresh, canRefresh }}>
        {children}
      </RefreshContext.Provider>
    </CacheContext.Provider>
  );
}

function useCacheContext(): CacheContextValue {
  const context = useContext(CacheContext);
  if (!context) {
    throw new Error("useResource debe usarse dentro de <AppDataProvider>");
  }
  return context;
}

export interface ResourceState<T> {
  /** Cached value, or undefined until the first successful load. */
  data: T | undefined;
  loaded: boolean;
  isLoading: boolean;
  error: string | null;
  /** Forces a refetch (header button / retry). */
  refresh: RefreshFn;
  /** Updates the cache in place after a mutation (no network call). */
  setData: (data: T) => void;
}

/**
 * Reads a resource from the shared cache, fetching it the first time only.
 * Returns the cached value plus a `refresh` (force refetch) and `setData`
 * (in-place update after a POST/PUT/DELETE).
 */
export function useResource<T>(resource: Resource<T>): ResourceState<T> {
  const { key, fetch } = resource;
  const { entries, setData: setCache, fetchShared } = useCacheContext();
  const entry = entries[key];
  const loaded = entry?.loaded ?? false;

  const [isLoading, setIsLoading] = useState(!loaded);
  const [error, setError] = useState<string | null>(null);

  // `fetch` comes from a module-level resource descriptor, so it is stable.
  const load = useCallback<RefreshFn>(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = (await fetchShared(key, fetch)) as T;
      setCache(key, result);
    } catch (caught) {
      setError(toLoadErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [key, fetch, setCache, fetchShared]);

  // First entry only: fetch if the resource is not cached yet.
  const didInit = useRef(false);
  useEffect(() => {
    if (loaded || didInit.current) {
      return;
    }
    didInit.current = true;
    void load();
  }, [loaded, load]);

  return {
    data: entry?.data as T | undefined,
    loaded,
    isLoading,
    error,
    refresh: load,
    setData: (data: T) => setCache(key, data),
  };
}

/**
 * Writes a resource's cache without subscribing to it (so it never triggers a
 * fetch on this page). Use after a mutation on page A that should be reflected
 * on page B — e.g. "Enviar a comprar" from /recipes updating the shopping list.
 * The returned value is the full, current state for that key.
 */
export function useSetCache(): <T>(resource: Resource<T>, data: T) => void {
  const { setData } = useCacheContext();
  return useCallback(
    <T,>(resource: Resource<T>, data: T) => setData(resource.key, data),
    [setData],
  );
}

/**
 * Reads a resource's cached value without subscribing to its loading (never
 * fetches): undefined if no page has loaded it yet. For optional prefills,
 * e.g. the goals questionnaire taking the height and last weight if known.
 */
export function useCachedData<T>(resource: Resource<T>): T | undefined {
  const { entries } = useCacheContext();
  const entry = entries[resource.key];
  return entry?.loaded ? (entry.data as T) : undefined;
}

/**
 * Updates a resource's cache from its previous value, only if it was already
 * loaded (never triggers a fetch and never invents a partial list). E.g. a food
 * created from the diary is appended to the catalog if /foods was visited.
 */
export function useUpdateCache(): <T>(resource: Resource<T>, update: (previous: T) => T) => void {
  const { entries, setData } = useCacheContext();
  const entriesRef = useRef(entries);
  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);
  return useCallback(
    <T,>(resource: Resource<T>, update: (previous: T) => T) => {
      const entry = entriesRef.current[resource.key];
      if (entry?.loaded) {
        setData(resource.key, update(entry.data as T));
      }
    },
    [setData],
  );
}

/**
 * Registers the current page's refresh with the header button. Pass the
 * `refresh` functions of every resource the page uses; the button refetches
 * all of them (and only this page's).
 */
export function useRegisterPageRefresh(...refreshers: RefreshFn[]): void {
  const context = useContext(RefreshContext);
  if (!context) {
    throw new Error("useRegisterPageRefresh debe usarse dentro de <AppDataProvider>");
  }
  const { register } = context;
  // Resource `refresh` functions are stable (useCallback per key), so the
  // first render's set is kept for the lifetime of the page.
  const refreshersRef = useRef(refreshers);

  useEffect(() => {
    register(async () => {
      await Promise.all(refreshersRef.current.map((refresh) => refresh()));
    });
    return () => register(null);
  }, [register]);
}

/** For the header: the current page's refresh and whether one is registered. */
export function usePageRefresh(): { refresh: RefreshFn; canRefresh: boolean } {
  const context = useContext(RefreshContext);
  if (!context) {
    throw new Error("usePageRefresh debe usarse dentro de <AppDataProvider>");
  }
  return { refresh: context.refresh, canRefresh: context.canRefresh };
}
