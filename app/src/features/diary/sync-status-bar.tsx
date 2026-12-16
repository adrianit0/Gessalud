"use client";

import { Check, CloudOff, RefreshCw, TriangleAlert, UploadCloud } from "lucide-react";
import { useSession } from "@/features/auth/session-provider";
import { useLocalData } from "@/features/diary/local-data-provider";

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Sync indicator under the header (It-10): "Sin conexión · N cambios
 * pendientes", "Sincronizando…", "Sincronizado" or what could not be uploaded.
 * The header's "Actualizar" button forces a sync.
 */
export function SyncStatusBar() {
  const { status, pending, issues, syncError } = useLocalData();
  const { isOfflineSession } = useSession();

  const content = {
    offline: {
      icon: CloudOff,
      tone: "text-warning",
      text:
        pending > 0
          ? `Sin conexión · ${plural(pending, "cambio pendiente", "cambios pendientes")}`
          : "Sin conexión · tus datos están guardados en el móvil",
    },
    syncing: { icon: RefreshCw, tone: "text-muted", text: "Sincronizando…" },
    error: {
      icon: TriangleAlert,
      tone: "text-warning",
      text: `No se pudo sincronizar${syncError ? ` (${syncError})` : ""}; se reintentará`,
    },
    issues: {
      icon: TriangleAlert,
      tone: "text-warning",
      text: `${plural(issues, "cambio no se pudo subir", "cambios no se pudieron subir")} (se conservan en el móvil)`,
    },
    pending: {
      icon: UploadCloud,
      tone: "text-muted",
      text: `${plural(pending, "cambio pendiente", "cambios pendientes")} de subir`,
    },
    synced: { icon: Check, tone: "text-success", text: "Sincronizado" },
  }[status];

  const Icon = content.icon;
  return (
    <div
      role="status"
      className={`flex min-h-7 w-full items-center justify-center gap-1.5 border-b border-border bg-background px-4 text-xs ${content.tone}`}
    >
      <Icon
        aria-hidden
        className={`size-3.5 shrink-0 ${status === "syncing" ? "animate-spin" : ""}`}
      />
      <span className="truncate">
        {content.text}
        {isOfflineSession && status !== "offline" ? " · renovando sesión" : ""}
      </span>
    </div>
  );
}
