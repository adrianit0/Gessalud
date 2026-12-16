"use client";

import { Pencil, Search, Star, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  addFood,
  deleteFood,
  FoodApiError,
  setFoodFavorite,
  updateFood,
  type Food,
} from "@/features/foods/api";
import { foodHasCalories } from "@/features/foods/calories";
import { FoodForm, valuesFromFood } from "@/features/foods/food-form";
import {
  formatAmount,
  normalizeSearch,
  toServing,
  unitShortLabels,
} from "@/features/foods/nutrition";
import { unitOptionLabels, type FoodInput } from "@/features/foods/schemas";
import { foodDisplayName } from "@/features/diary/from-catalog";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { foodsResource } from "@/features/shared/resources";

function sortByName(foods: Food[]): Food[] {
  return foods.slice().sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** "120 kcal · ración 30 g" or "350 kcal / 100 g". */
function caloriesLabel(food: Food): string {
  if (food.caloriesReference === null) {
    return "Sin calorías";
  }
  const short = unitShortLabels[food.unit];
  const perServing = toServing(food.caloriesReference, food.unit, food.servingSize);
  if (perServing !== null) {
    return `${formatAmount(Math.round(perServing))} kcal / ración (${formatAmount(food.servingSize!)} ${short})`;
  }
  const per = food.unit === "ud" ? "ud" : `100 ${short}`;
  return `${formatAmount(Math.round(food.caloriesReference))} kcal / ${per}`;
}

/** "Mis alimentos" (It-9): catalog with full nutrition, search and favorites. */
export default function FoodsPage() {
  const foodsRes = useResource(foodsResource);
  useRegisterPageRefresh(foodsRes.refresh);
  const allFoods = foodsRes.data ?? [];

  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Food | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const normalizedQuery = normalizeSearch(query);
  const foods = sortByName(
    allFoods.filter(
      (food) =>
        food.deletedAt === null &&
        (normalizedQuery === "" ||
          normalizeSearch(`${food.name} ${food.brand ?? ""}`).includes(normalizedQuery)),
    ),
  );

  function upsert(saved: Food) {
    const current = foodsRes.data ?? [];
    const exists = current.some((food) => food.id === saved.id);
    foodsRes.setData(
      exists ? current.map((food) => (food.id === saved.id ? saved : food)) : [...current, saved],
    );
  }

  function connectionAwareMessage(error: unknown, fallback: string): string {
    return error instanceof FoodApiError && error.isNetworkError
      ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
      : fallback;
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

  async function handleToggleFavorite(food: Food) {
    setActionError(null);
    setBusyId(food.id);
    try {
      upsert(await setFoodFavorite(food.id, !food.isFavorite));
    } catch (error) {
      setActionError(connectionAwareMessage(error, "No se pudo cambiar el favorito."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(food: Food) {
    if (
      !window.confirm(
        `¿Borrar "${food.name}"? Dejará de aparecer en tus alimentos y en los selectores, pero las recetas y el diario que ya lo usan lo seguirán mostrando.`,
      )
    ) {
      return;
    }
    setActionError(null);
    setBusyId(food.id);
    try {
      upsert(await deleteFood(food.id));
    } catch (error) {
      setActionError(
        connectionAwareMessage(
          error,
          "No se pudo borrar el alimento. Inténtalo de nuevo más tarde.",
        ),
      );
    } finally {
      setBusyId(null);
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

  if (editing || showCreate) {
    const isEditing = Boolean(editing);
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">
            {isEditing ? "Editar alimento" : "Nuevo alimento"}
          </h2>
          {editing ? (
            <p className="mt-1 text-xs text-muted">
              {unitOptionLabels[editing.unit]} · Los días ya registrados no cambian al editarlo.
            </p>
          ) : null}
          <div className="mt-3">
            <FoodForm
              key={editing?.id ?? "new"}
              initial={editing ? valuesFromFood(editing) : undefined}
              lockUnit={isEditing}
              submitLabel={isEditing ? "Guardar cambios" : "Crear alimento"}
              submittingLabel={isEditing ? "Guardando…" : "Creando…"}
              onSubmit={isEditing ? handleUpdate : handleCreate}
              onCancel={() => {
                setEditing(null);
                setShowCreate(false);
              }}
            />
          </div>
        </section>
      </div>
    );
  }

  const hasAny = allFoods.some((food) => food.deletedAt === null);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <button
        type="button"
        onClick={() => setShowCreate(true)}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        <Utensils aria-hidden className="size-4" />
        Nuevo alimento
      </button>

      {!hasAny ? (
        <EmptyState
          icon={Utensils}
          title="Aún no tienes alimentos"
          description="Crea tu primer alimento con el botón de arriba. Luego podrás añadirlo al diario o usarlo como ingrediente en tus recetas."
        />
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
          <label htmlFor="foods-search" className="sr-only">
            Buscar en mis alimentos
          </label>
          <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 focus-within:border-accent">
            <Search aria-hidden className="size-4 text-muted" />
            <input
              id="foods-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nombre o marca"
              className="min-h-11 flex-1 bg-transparent text-base text-foreground outline-none"
            />
          </div>
          {actionError ? (
            <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {actionError}
            </p>
          ) : null}
          {foods.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">Ningún alimento coincide.</p>
          ) : (
            <ul className="divide-y divide-border">
              {foods.map((food) => {
                const missing = !foodHasCalories(food);
                return (
                  <li key={food.id} className="flex items-center gap-2 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(food)}
                      disabled={busyId === food.id}
                      aria-pressed={food.isFavorite}
                      aria-label={`Favorito: ${food.name}`}
                      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-warning disabled:opacity-50"
                    >
                      <Star
                        aria-hidden
                        className="size-5"
                        fill={food.isFavorite ? "currentColor" : "none"}
                      />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p
                        className={`truncate text-base font-semibold ${missing ? "text-warning" : ""}`}
                      >
                        {foodDisplayName(food)}
                        {missing ? " (!)" : ""}
                      </p>
                      <p className="text-xs text-muted">{caloriesLabel(food)}</p>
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
                      disabled={busyId === food.id}
                      aria-label={`Borrar ${food.name}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <p className="px-4 pb-2 text-center text-xs text-muted">
        Los alimentos en amarillo con (!) aún no tienen calorías. Edítalos para añadirlas.
      </p>
    </div>
  );
}
