"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { Food } from "@/features/foods/api";
import { FoodForm } from "@/features/foods/food-form";
import type { FoodInput } from "@/features/foods/schemas";

interface FoodSelectorProps {
  /** Active foods (deleted ones are filtered out by the caller). */
  foods: Food[];
  value: string;
  onChange: (foodId: string) => void;
  /** Creates a food and returns it; the selector then selects it. */
  onCreateFood: (input: FoodInput) => Promise<Food>;
  error?: string;
}

/** Food picker with inline "create on the fly" for the recipe ingredients. */
export function FoodSelector({ foods, value, onChange, onCreateFood, error }: FoodSelectorProps) {
  const [showNew, setShowNew] = useState(false);

  async function handleCreate(input: FoodInput) {
    const created = await onCreateFood(input);
    onChange(created.id);
    setShowNew(false);
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label="Alimento"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
      >
        <option value="">Elige un alimento…</option>
        {foods.map((food) => (
          <option key={food.id} value={food.id}>
            {food.name}
          </option>
        ))}
      </select>
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {showNew ? (
        <div className="mt-2 rounded-lg bg-surface-raised p-3">
          <p className="mb-2 text-sm font-medium">Nuevo alimento</p>
          <FoodForm
            submitLabel="Crear alimento"
            submittingLabel="Creando…"
            onSubmit={handleCreate}
            onCancel={() => setShowNew(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="mt-1 flex items-center gap-1 self-start text-sm font-medium text-accent"
        >
          <Plus aria-hidden className="size-4" />
          Nuevo alimento
        </button>
      )}
    </div>
  );
}
