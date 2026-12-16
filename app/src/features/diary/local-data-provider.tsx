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
import {
  hasPulledAll,
  isNetworkError,
  pendingChanges,
  pushAll,
  syncAll,
} from "@/features/diary/sync";

/**
 * Offline-first data (ADR-007; automatic since It-10, economical since It-12).
 * Opens the signed-in user's local database and runs the sync engine. Every
 * request is an Edge Function invocation shared with other apps' quota, so
 * the engine only talks to the server when there is something to do:
 *   - upload (`requestSync`): after every write, when the connection comes
 *     back and every few minutes while changes are pending. It calls only the
 *     resources with pending changes; with none, nothing is sent.
 *   - full pass (`refresh`, upload + download of every resource): with the
 *     header "Actualizar" button, and once on the first use on a device
 *     (empty local database).
 * Returning to the app (focus, visibility) syncs nothing.
 * Runs are serialized; a request during a run queues one more pass (a full
 * one if any queued request asked for it). Without connection nothing is
 * attempted and the changes wait in the queue.
 */

export type SyncStatus = "offline" | "syncing" | "error" | "issues" | "pending" | "synced";

interface LocalDataContextValue {
  db: LocalDb;
  userId: string;
  /** Uploads the pending changes (call it after every write). */
  requestSync: () => Promise<void>;
  /** Uploads and downloads everything (the "Actualizar" button). */
  refresh: () => Promise<void>;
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

/** Retry of pending uploads (e.g. the server was unreachable). */
const RETRY_MS = 5 * 60_000;

type SyncMode = "push" | "full";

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
  const queued = useRef<SyncMode | null>(null);

  const pending = useLiveQuery(() => pendingChanges(db), [db]) ?? 0;
  const issues = useLiveQuery(() => db.syncIssues.count(), [db]) ?? 0;

  const runSync = useCallback(
    (mode: SyncMode): Promise<void> => {
      if (!onlineRef.current) {
        return Promise.resolve(); // offline: the queue waits for the connection
      }
      if (running.current) {
        queued.current = queued.current === "full" || mode === "full" ? "full" : "push";
        return running.current;
      }
      const run = async () => {
        let next: SyncMode | null = mode;
        try {
          while (next) {
            const current: SyncMode = next;
            queued.current = null;
            try {
              if (current === "full") {
                setIsSyncing(true);
                await syncAll(db);
              } else if ((await pendingChanges(db)) > 0) {
                setIsSyncing(true);
                await pushAll(db);
              }
              setSyncError(null);
            } catch (error) {
              if (isNetworkError(error)) {
                setSyncError(null); // lost connection mid-sync: changes stay pending
              } else {
                setSyncError(error instanceof Error ? error.message : "Error de sincronización");
              }
              queued.current = null;
            }
            next = queued.current;
          }
        } finally {
          running.current = null;
          setIsSyncing(false);
        }
      };
      running.current = run();
      return running.current;
    },
    [db],
  );

  const requestSync = useCallback(() => runSync("push"), [runSync]);
  const refresh = useCallback(() => runSync("full"), [runSync]);

  // Connection: initial state and changes (upload what is pending when it
  // comes back). On entering the app: the first full download if this device
  // never had one, otherwise only the pending uploads. This is the sync
  // engine, not a page fetch (ADR-005 still holds for the online modules).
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
    void isOnline().then(async (connected) => {
      onlineRef.current = connected;
      if (active) {
        setOnline(connected);
      }
      void ((await hasPulledAll(db)) ? requestSync() : refresh());
    });
    const unsubscribe = subscribeConnection(update);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [db, requestSync, refresh]);

  // Retry the upload every few minutes while something is pending.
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
      refresh,
      isSyncing,
      online,
      pending,
      issues,
      syncError,
      status,
    }),
    [db, userId, requestSync, refresh, isSyncing, online, pending, issues, syncError, status],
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
