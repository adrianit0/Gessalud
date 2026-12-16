"use client";

import { useLiveQuery } from "dexie-react-hooks";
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
import { isOnline, subscribeConnection } from "@/features/diary/connectivity";
import { openLocalDb, type LocalDb } from "@/features/diary/local-db";
import { isNetworkError, pendingChanges, syncAll } from "@/features/diary/sync";

/**
 * Offline-first data (ADR-007; automatic since It-10). Opens the signed-in
 * user's local database and runs the sync engine:
 *   - on entering the app, after every write (`requestSync`),
 *   - when the connection comes back and when the app comes back to the front,
 *   - every minute while there are pending changes and connection.
 * Runs are serialized; a request during a run queues one more pass. Without
 * connection nothing is attempted and the changes wait in the queue.
 */

export type SyncStatus = "offline" | "syncing" | "error" | "issues" | "pending" | "synced";

interface LocalDataContextValue {
  db: LocalDb;
  userId: string;
  requestSync: () => Promise<void>;
  isSyncing: boolean;
  online: boolean;
  /** Records (and photos) waiting to be uploaded. */
  pending: number;
  /** Changes the server refused (kept on the device). */
  issues: number;
  /** Last non-network sync failure, or null. */
  syncError: string | null;
  status: SyncStatus;
}

const LocalDataContext = createContext<LocalDataContextValue | null>(null);

const RETRY_MS = 60_000;

export function LocalDataProvider({ children }: { children: React.ReactNode }) {
  const { userId: sessionUserId } = useSession();
  // Rendered inside AuthGuard, so there is always a user here.
  const userId = sessionUserId ?? "anonymous";
  const db = useMemo(() => openLocalDb(userId), [userId]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const onlineRef = useRef(true);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const pending = useLiveQuery(() => pendingChanges(db), [db]) ?? 0;
  const issues = useLiveQuery(() => db.syncIssues.count(), [db]) ?? 0;

  const requestSync = useCallback((): Promise<void> => {
    if (!onlineRef.current) {
      return Promise.resolve(); // offline: the queue waits for the connection
    }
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
              setSyncError(null); // lost connection mid-sync: changes stay pending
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

  // Connection: initial state, changes (sync when it comes back) and return to
  // the app. This is the sync engine, not a page fetch (ADR-005 still holds
  // for the online modules).
  useEffect(() => {
    let active = true;
    const update = (connected: boolean) => {
      const cameBack = connected && !onlineRef.current;
      onlineRef.current = connected;
      if (active) {
        setOnline(connected);
      }
      if (cameBack) {
        void requestSync();
      }
    };
    void isOnline().then((connected) => {
      onlineRef.current = connected;
      if (active) {
        setOnline(connected);
      }
      void requestSync();
    });
    const unsubscribe = subscribeConnection(update);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void isOnline()
          .then(update)
          .then(() => requestSync());
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [requestSync]);

  // Retry every minute while something is pending.
  useEffect(() => {
    if (pending === 0 || !online) {
      return;
    }
    const timer = window.setInterval(() => void requestSync(), RETRY_MS);
    return () => window.clearInterval(timer);
  }, [pending, online, requestSync]);

  const status: SyncStatus = !online
    ? "offline"
    : isSyncing
      ? "syncing"
      : syncError
        ? "error"
        : issues > 0
          ? "issues"
          : pending > 0
            ? "pending"
            : "synced";

  const value = useMemo(
    () => ({
      db,
      userId,
      requestSync,
      isSyncing,
      online,
      pending,
      issues,
      syncError,
      status,
    }),
    [db, userId, requestSync, isSyncing, online, pending, issues, syncError, status],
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
