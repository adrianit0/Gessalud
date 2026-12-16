"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/features/auth/session-provider";

/**
 * Client-side route guard for the static export: wraps protected pages and
 * redirects to /login when no session exists (an offline session with the last
 * known user counts, It-10).
 * valid session, so protected content never flashes for anonymous users.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { userId, isLoading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !userId) {
      router.replace("/login");
    }
  }, [isLoading, userId, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <p className="text-sm text-muted">Cargando…</p>
      </div>
    );
  }

  if (!userId) {
    return null;
  }

  return <>{children}</>;
}
