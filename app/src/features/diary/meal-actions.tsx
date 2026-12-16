"use client";

import { Save } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { CopyFrom } from "@/features/diary/copy-from";
import { mealLabels, type Meal } from "@/features/diary/schemas";

interface MealActionsProps {
  date: string;
  meal: Meal;
  entryCount: number;
  onCopyFrom: (fromDate: string) => Promise<void>;
  onSaveAsMeal: (name: string) => Promise<void>;
}

/** Options of one meal: copy it from another day, or save it as a saved meal. */
export function MealActions({
  date,
  meal,
  entryCount,
  onCopyFrom,
  onSaveAsMeal,
}: MealActionsProps) {
  const [name, setName] = useState(mealLabels[meal]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim() === "") {
      setError("Ponle un nombre");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSaveAsMeal(name);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Copiar {mealLabels[meal].toLowerCase()}</h3>
        <CopyFrom date={date} what="esta comida" onCopy={onCopyFrom} />
      </section>

      <form onSubmit={handleSave} noValidate className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Guardar como comida</h3>
        {entryCount === 0 ? (
          <p className="text-sm text-muted">Añade algo a esta comida para poder guardarla.</p>
        ) : (
          <>
            <FormField
              id="saved-meal-name"
              label="Nombre de la comida guardada"
              value={name}
              onChange={setName}
              error={error ?? undefined}
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={isSaving}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
            >
              <Save aria-hidden className="size-4" />
              {isSaving
                ? "Guardando…"
                : `Guardar ${entryCount} ${entryCount === 1 ? "alimento" : "alimentos"}`}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
