"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSession } from "@/features/auth/session-provider";
import { openLocalDb, type LocalDb } from "@/features/diary/local-db";
import { syncAll } from "@/features/diary/sync";

/**
 * Offline-first nutrition data (ADR-007). Opens the signed-in user's local
 * database and runs the sync engine: once on entering the app and whenever a
 * write requests it. Sync runs are serialized; a request during a run queues
 * one more pass. Network failures leave the changes pending (no error shown);
 * other failures are exposed so the diary can show them.
 */

interface LocalDataContextValue {
  db: LocalDb;
  requestSync: () => Promise<void>;
  isSyncing: boolean;
  /** Last non-network sync failure, or null. */
  syncError: string | null;
}

const LocalDataContext = createContext<LocalDataContextValue | null>(null);

function isNetworkError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "isNetworkError" in error &&
    Boolean((error as { isNetworkError: unknown }).isNetworkError)
  );
}

export function LocalDataProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  // Rendered inside AuthGuard, so there is always a session here.
  const userId = session?.user.id ?? "anonymous";
  const db = useMemo(() => openLocalDb(userId), [userId]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const requestSync = useCallback((): Promise<void> => {
    if (running.current) {
      again.current = true;
      return running.current;
    }
    const run = async () => {
      setIsSyncing(true);
      try {
        do {
          again.current = false;
          try {
            await syncAll(db);
            setSyncError(null);
          } catch (error) {
            if (isNetworkError(error)) {
              setSyncError(null); // offline: changes stay pending
            } else {
              setSyncError(error instanceof Error ? error.message : "Error de sincronización");
            }
            again.current = false;
          }
        } while (again.current);
      } finally {
        running.current = null;
        setIsSyncing(false);
      }
    };
    running.current = run();
    return running.current;
  }, [db]);

  // The sync engine (not a page fetch) starts once per user when the
  // authenticated shell mounts; the UI itself reads Dexie reactively.
  useEffect(() => {
    void requestSync();
  }, [requestSync]);

  const value = useMemo(
    () => ({ db, requestSync, isSyncing, syncError }),
    [db, requestSync, isSyncing, syncError],
  );
  return <LocalDataContext.Provider value={value}>{children}</LocalDataContext.Provider>;
}

export function useLocalData(): LocalDataContextValue {
  const context = useContext(LocalDataContext);
  if (!context) {
    throw new Error("useLocalData debe usarse dentro de <LocalDataProvider>");
  }
  return context;
}
