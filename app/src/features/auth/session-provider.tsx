"use client";

import type { AuthError, Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface SessionContextValue {
  session: Session | null;
  /**
   * Signed-in user: the session's user, or — without connection and with an
   * expired token — the last user known on this device (It-10, offline entry).
   */
  userId: string | null;
  /** True while the app runs on the remembered user, waiting to renew the session. */
  isOfflineSession: boolean;
  /** True until the persisted session (if any) has been restored. */
  isLoading: boolean;
}

const SessionContext = createContext<SessionContextValue>({
  session: null,
  userId: null,
  isOfflineSession: false,
  isLoading: true,
});

/** Device-local memory of the last signed-in user (only its id). */
const LAST_USER_KEY = "gessalud-last-user";

function rememberUser(userId: string) {
  try {
    localStorage.setItem(LAST_USER_KEY, userId);
  } catch {
    // Storage unavailable: offline entry simply will not be possible.
  }
}

function forgetUser() {
  try {
    localStorage.removeItem(LAST_USER_KEY);
  } catch {
    // Ignore.
  }
}

function lastUser(): string | null {
  try {
    return localStorage.getItem(LAST_USER_KEY);
  } catch {
    return null;
  }
}

/** The session could not be renewed because there is no connection (not a sign-out). */
export function isConnectionError(error: AuthError | Error | null | undefined): boolean {
  if (!error) {
    return false;
  }
  return (
    error.name === "AuthRetryableFetchError" ||
    ("status" in error && error.status === 0) ||
    /fetch|network/i.test(error.message)
  );
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [offlineUserId, setOfflineUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    function apply(next: Session | null) {
      setSession(next);
      if (next) {
        rememberUser(next.user.id);
        setOfflineUserId(null);
      }
    }

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        apply(data.session);
        if (!data.session && isConnectionError(error)) {
          // Expired token and no connection: keep working with the last user;
          // Supabase renews the session when the connection comes back.
          setOfflineUserId(lastUser());
        }
      })
      .catch((error: Error) => {
        if (isConnectionError(error)) {
          setOfflineUserId(lastUser());
        }
      })
      .finally(() => setIsLoading(false));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === "SIGNED_OUT") {
        forgetUser();
        setOfflineUserId(null);
        setSession(null);
        return;
      }
      if (newSession) {
        apply(newSession);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? offlineUserId;
  return (
    <SessionContext.Provider
      value={{ session, userId, isOfflineSession: !session && Boolean(offlineUserId), isLoading }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
