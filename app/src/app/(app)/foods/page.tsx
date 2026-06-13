"use client";

import { Pencil, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { addFood, deleteFood, FoodApiError, updateFood, type Food } from "@/features/foods/api";
import { foodHasCalories, formatKcal } from "@/features/foods/calories";
import { FoodForm, type FoodFormValues } from "@/features/foods/food-form";
import { caloriesUnitLabels, unitOptionLabels, type FoodInput } from "@/features/foods/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { foodsResource } from "@/features/shared/resources";

function sortByName(foods: Food[]): Food[] {
  return foods.slice().sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function valuesFromFood(food: Food): FoodFormValues {
  return {
    name: food.name,
    unit: food.unit,
    caloriesReference: food.caloriesReference !== null ? String(food.caloriesReference) : "",
    caloriesPending: food.caloriesPending,
  };
}

function caloriesLabel(food: Food): string {
  if (food.caloriesReference === null) {
    return "Sin calorías";
  }
  const per = caloriesUnitLabels[food.unit].replace("kcal ", "");
  return `${formatKcal(food.caloriesReference)} ${per}`;
}

export default function FoodsPage() {
  const foodsRes = useResource(foodsResource);
  useRegisterPageRefresh(foodsRes.refresh);
  const allFoods = foodsRes.data ?? [];
  const foods = sortByName(allFoods.filter((food) => food.deletedAt === null));

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Food | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function upsert(saved: Food) {
    const current = foodsRes.data ?? [];
    const exists = current.some((food) => food.id === saved.id);
    foodsRes.setData(
      exists ? current.map((food) => (food.id === saved.id ? saved : food)) : [...current, saved],
    );
  }

  async function handleCreate(input: FoodInput) {
    upsert(await addFood(input));
    setShowCreate(false);
  }

  async function handleUpdate(input: FoodInput) {
    if (!editing) {
      return;
    }
    upsert(await updateFood(editing.id, input));
    setEditing(null);
  }

  async function handleDelete(food: Food) {
    if (
      !window.confirm(
        `¿Borrar "${food.name}"? Dejará de aparecer en el catálogo y en los selectores, pero las recetas que ya lo usan lo seguirán mostrando.`,
      )
    ) {
      return;
    }
    setActionError(null);
    setDeletingId(food.id);
    try {
      upsert(await deleteFood(food.id));
    } catch (error) {
      setActionError(
        error instanceof FoodApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo borrar el alimento. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (!foodsRes.loaded && foodsRes.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando alimentos…</p>
      </div>
    );
  }

  if (!foodsRes.loaded && foodsRes.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {foodsRes.error}
        </p>
        <button
          type="button"
          onClick={() => void foodsRes.refresh()}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        {editing ? (
          <>
            <h2 className="text-sm font-medium text-muted">Editar alimento</h2>
            <p className="mt-1 text-xs text-muted">{unitOptionLabels[editing.unit]}</p>
            <div className="mt-3">
              <FoodForm
                key={editing.id}
                initial={valuesFromFood(editing)}
                lockUnit
                submitLabel="Guardar cambios"
                submittingLabel="Guardando…"
                onSubmit={handleUpdate}
                onCancel={() => setEditing(null)}
              />
            </div>
          </>
        ) : showCreate || foods.length === 0 ? (
          <>
            <h2 className="text-sm font-medium text-muted">Nuevo alimento</h2>
            <div className="mt-3">
              <FoodForm
                submitLabel="Crear alimento"
                submittingLabel="Creando…"
                onSubmit={handleCreate}
                onCancel={foods.length > 0 ? () => setShowCreate(false) : undefined}
              />
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
          >
            <Utensils aria-hidden className="size-4" />
            Nuevo alimento
          </button>
        )}
      </section>

      {foods.length === 0 ? (
        <EmptyState
          icon={Utensils}
          title="Tu catálogo está vacío"
          description="Crea tu primer alimento con el formulario de arriba. Luego podrás usarlo como ingrediente en tus recetas."
        />
      ) : (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Catálogo</h2>
          {actionError ? (
            <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {actionError}
            </p>
          ) : null}
          <ul className="mt-2 divide-y divide-border">
            {foods.map((food) => {
              const missing = !foodHasCalories(food);
              return (
                <li key={food.id} className="flex items-center gap-3 py-3">
                  <div className="flex flex-1 flex-col gap-0.5">
                    <p className={`text-base font-semibold ${missing ? "text-warning" : ""}`}>
                      {food.name}
                      {missing ? " (!)" : ""}
                    </p>
                    <p className="text-xs text-muted">
                      {unitOptionLabels[food.unit]} · {caloriesLabel(food)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(food)}
                    aria-label={`Editar ${food.name}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(food)}
                    disabled={deletingId === food.id}
                    aria-label={`Borrar ${food.name}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="px-4 pb-2 text-center text-xs text-muted">
        Los alimentos en amarillo con (!) aún no tienen calorías de referencia. Edítalos para
        añadirlas y que las recetas las calculen.
      </p>
    </div>
  );
}
