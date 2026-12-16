"use client";

import { CircleUserRound, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { usePageRefresh } from "@/features/shared/data-cache";

const titles: Record<string, string> = {
  "/": "Diario",
  "/summary": "Resumen",
  "/recipes": "Recetas",
  "/foods": "Mis alimentos",
  "/saved-meals": "Mis comidas",
  "/goals": "Objetivos",
  "/reports": "Informes",
  "/data": "Importar y exportar",
  "/shopping": "Lista de la compra",
  "/hydration": "Hidratación",
  "/activity": "Deporte",
  "/activity-types": "Mis deportes",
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

  async function handleRefresh() {
    if (isRefreshing) {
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
          {canRefresh ? (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Actualizar esta página"
              className="flex size-11 items-center justify-center rounded-full text-muted active:text-accent disabled:opacity-50"
            >
              <RefreshCw aria-hidden className={`size-5 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
          ) : null}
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
    </header>
  );
}
