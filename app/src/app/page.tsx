"use client";

// Temporary protected home: proves the T-07 session cycle (guard, persistence,
// logout). The real dashboard shell arrives with tasks T-10 and It-2.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { logout } from "@/features/auth/api";
import { useSession } from "@/features/auth/session-provider";

function Home() {
  const { session } = useSession();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Gessalud</h1>
      <p className="text-center text-sm text-muted">
        Sesión iniciada como {session?.user.email ?? "usuario"}.
      </p>
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium disabled:opacity-50"
      >
        {isLoggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </main>
  );
}

export default function HomePage() {
  return (
    <AuthGuard>
      <Home />
    </AuthGuard>
  );
}
