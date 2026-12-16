"use client";

import { HydrationTracker } from "@/features/hydration/hydration-tracker";
import { useResource } from "@/features/shared/data-cache";
import { hydrationLogsResource, hydrationSettingsResource } from "@/features/shared/resources";

interface QuickWaterProps {
  onConfigure: () => void;
}

/** Today's water counter in the bottom bar quick add (one tap per glass). */
export function QuickWater({ onConfigure }: QuickWaterProps) {
  const settingsRes = useResource(hydrationSettingsResource);
  const logsRes = useResource(hydrationLogsResource);

  if (!settingsRes.loaded || !logsRes.loaded) {
    const error = settingsRes.error ?? logsRes.error;
    if (error && !settingsRes.isLoading && !logsRes.isLoading) {
      return (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
            {error}
          </p>
          <button
            type="button"
            onClick={() => {
              void settingsRes.refresh();
              void logsRes.refresh();
            }}
            className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return <p className="py-6 text-center text-sm text-muted">Cargando hidratación…</p>;
  }

  return <HydrationTracker onConfigure={onConfigure} />;
}
