"use client";

import { CircleUserRound, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLocalData, type SyncStatus } from "@/features/diary/local-data-provider";
import { StreakBadge } from "@/features/diary/streak-badge";
import { usePageRefresh } from "@/features/shared/data-cache";
import { FavoritesBar } from "@/features/shared/favorites-bar";

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Sync state for screen readers (It-10 texts, the visible bar was removed). */
function syncStatusText(status: SyncStatus, pending: number, issues: number): string {
  switch (status) {
    case "offline":
      return pending > 0
        ? `Sin conexión · ${plural(pending, "cambio pendiente", "cambios pendientes")}`
        : "Sin conexión · tus datos están guardados en el móvil";
    case "syncing":
      return "Sincronizando…";
    case "error":
      return "No se pudo sincronizar; se reintentará";
    case "issues":
      return `${plural(issues, "cambio no se pudo subir", "cambios no se pudieron subir")} (se conservan en el móvil)`;
    case "pending":
      return `${plural(pending, "cambio pendiente", "cambios pendientes")} de subir`;
    case "synced":
      return "Sincronizado";
  }
}

const titles: Record<string, string> = {
  "/": "Diario",
  "/summary": "Resumen",
  "/recipes": "Recetas",
  "/foods": "Mis alimentos",
  "/scanner": "Escáner",
  "/saved-meals": "Mis comidas",
  "/goals": "Objetivos",
  "/reports": "Informes",
  "/data": "Importar y exportar",
  "/shopping": "Lista de la compra",
  "/hydration": "Hidratación",
  "/activity": "Deporte",
  "/activity-types": "Mis deportes",
  "/gym": "Gimnasio",
  "/gym-routines": "Mis rutinas",
  "/gym-exercises": "Ejercicios",
  "/gym-workout": "Entrenamiento",
  "/sleep": "Sueño",
  "/health": "Salud",
  "/habits": "Hábitos",
  "/more": "Más",
  "/milestones": "Hitos",
  "/profile": "Perfil",
};

export function AppHeader() {
  const pathname = usePathname();
  const title = titles[pathname] ?? "Gessalud";
  const { refresh, canRefresh } = usePageRefresh();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { status, pending, issues } = useLocalData();
  // Green and spinning (and not clickable) while this page refreshes or the
  // nutrition data syncs in the background (ADR-007).
  const isBusy = isRefreshing || status === "syncing";

  async function handleRefresh() {
    if (isBusy) {
      return;
    }
    setIsRefreshing(true);
    try {
      await refresh();
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <header className="sticky top-0 z-10 bg-gradient-top/70 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex min-h-14 w-full max-w-md items-center justify-between px-4">
        <h1 className="text-lg font-semibold">{title}</h1>
        <div className="flex items-center">
          <StreakBadge />
          {canRefresh ? (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isBusy}
              aria-label={isBusy ? "Sincronizando…" : "Actualizar esta página"}
              className={`flex size-11 items-center justify-center rounded-full ${
                isBusy ? "text-success" : "text-foreground active:text-accent"
              }`}
            >
              <RefreshCw aria-hidden className={`size-5 ${isBusy ? "animate-spin" : ""}`} />
            </button>
          ) : null}
          {/* The sync state has no visible bar: screen readers still hear it. */}
          <span role="status" className="sr-only">
            {syncStatusText(status, pending, issues)}
          </span>
          <Link
            href="/profile"
            aria-label="Perfil"
            className="flex size-11 items-center justify-center rounded-full text-muted aria-[current=page]:text-accent"
            aria-current={pathname === "/profile" ? "page" : undefined}
          >
            <CircleUserRound aria-hidden className="size-6" />
          </Link>
        </div>
      </div>
      <FavoritesBar />
    </header>
  );
}
