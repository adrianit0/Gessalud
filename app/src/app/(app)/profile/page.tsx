"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logout } from "@/features/auth/api";
import { useSession } from "@/features/auth/session-provider";

export default function ProfilePage() {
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
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">Cuenta</h2>
        <p className="mt-1 text-sm">{session?.user.email ?? "—"}</p>
      </section>

      <p className="px-2 text-xs text-muted">
        La configuración del perfil (altura, peso inicial, objetivos, unidades) llega en la
        iteración 2; la exportación y el borrado de datos, en la 7.
      </p>

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-danger disabled:opacity-50"
      >
        {isLoggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </div>
  );
}
