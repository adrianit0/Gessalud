"use client";

import { addWeightLog } from "@/features/weight/api";
import type { WeightLogInput } from "@/features/weight/schemas";
import { WeightForm } from "@/features/weight/weight-form";
import { useUpdateCache } from "@/features/shared/data-cache";
import { weightLogsResource } from "@/features/shared/resources";

interface QuickWeightProps {
  onSaved: () => void;
}

/**
 * Weight form of the bottom bar quick add. Saves without loading the history:
 * the cached list (if Salud was already visited) gets the new record.
 */
export function QuickWeight({ onSaved }: QuickWeightProps) {
  const updateCache = useUpdateCache();

  async function handleSubmit(input: WeightLogInput) {
    const created = await addWeightLog(input);
    updateCache(weightLogsResource, (logs) => [created, ...logs]);
    onSaved();
  }

  return (
    <WeightForm submitLabel="Guardar peso" submittingLabel="Guardando…" onSubmit={handleSubmit} />
  );
}
