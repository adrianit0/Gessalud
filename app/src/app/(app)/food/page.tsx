"use client";

import { Pencil, Plus, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { addFood, type Food } from "@/features/foods/api";
import { formatKcal } from "@/features/foods/calories";
import { unitLabels, type FoodInput } from "@/features/foods/schemas";
import {
  addFoodLog,
  deleteFoodLog,
  FoodLogApiError,
  updateFoodLog,
  type FoodLog,
} from "@/features/food/api";
import { FoodForm, emptyFoodValues, type FoodFormValues } from "@/features/food/food-form";
import { mealTypeLabels, type FoodLogInput } from "@/features/food/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { foodLogsResource, foodsResource, recipesResource } from "@/features/shared/resources";
import { formatDateEs } from "@/features/weight/stats";
import { isoDateOfTimestamp } from "@/lib/dates";

function sortLogs(logs: FoodLog[]): FoodLog[] {
  return logs.slice().sort((a, b) => b.eatenAt.localeCompare(a.eatenAt));
}

function toFormValues(log: FoodLog): FoodFormValues {
  const source = log.recipeId ? "recipe" : log.foodId ? "food" : "free";
  return {
    source,
    eatenAt: isoDateOfTimestamp(log.eatenAt),
    mealType: log.mealType,
    recipeId: log.recipeId ?? "",
    servings: log.servings !== null ? String(log.servings) : "1",
    foodId: log.foodId ?? "",
    quantity: log.quantity !== null ? String(log.quantity) : "",
    description: source === "free" ? (log.description ?? "") : "",
    calories: source === "free" && log.calories !== null ? String(log.calories) : "",
    note: log.note ?? "",
  };
}

/** Groups logs (already newest-first) into [day, meals[]] preserving order. */
function groupByDay(logs: FoodLog[]): { day: string; meals: FoodLog[] }[] {
  const groups: { day: string; meals: FoodLog[] }[] = [];
  for (const log of logs) {
    const day = isoDateOfTimestamp(log.eatenAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) {
      last.meals.push(log);
    } else {
      groups.push({ day, meals: [log] });
    }
  }
  return groups;
}

function dayCalories(meals: FoodLog[]): number | null {
  let total = 0;
  let known = false;
  for (const meal of meals) {
    if (meal.calories !== null) {
      total += meal.calories;
      known = true;
    }
  }
  return known ? total : null;
}

export default function FoodPage() {
  const recipesRes = useResource(recipesResource);
  const foodsRes = useResource(foodsResource);
  const logsRes = useResource(foodLogsResource);
  useRegisterPageRefresh(recipesRes.refresh, foodsRes.refresh, logsRes.refresh);

  const allFoods = foodsRes.data ?? [];
  const activeFoods = allFoods
    .filter((food) => food.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const foodsById = new Map(allFoods.map((food) => [food.id, food]));
  const finalizedRecipes = (recipesRes.data ?? [])
    .filter((recipe) => !recipe.isDraft)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const logs = sortLogs(logsRes.data ?? []);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleCreateFood(input: FoodInput): Promise<Food> {
    const created = await addFood(input);
    foodsRes.setData([...(foodsRes.data ?? []), created]);
    return created;
  }

  async function handleAdd(input: FoodLogInput) {
    const created = await addFoodLog(input);
    logsRes.setData(sortLogs([created, ...(logsRes.data ?? [])]));
    setShowCreateForm(false);
  }

  async function handleUpdate(input: FoodLogInput) {
    if (!editingLog) {
      return;
    }
    const updated = await updateFoodLog(editingLog.id, input);
    logsRes.setData(
      sortLogs((logsRes.data ?? []).map((log) => (log.id === updated.id ? updated : log))),
    );
    setEditingLog(null);
  }

  async function handleDelete(log: FoodLog) {
    if (!window.confirm(`¿Eliminar "${log.description ?? "comida"}"?`)) {
      return;
    }
    setDeleteError(null);
    setDeletingId(log.id);
    try {
      await deleteFoodLog(log.id);
      logsRes.setData((logsRes.data ?? []).filter((item) => item.id !== log.id));
      if (editingLog?.id === log.id) {
        setEditingLog(null);
      }
    } catch (error) {
      setDeleteError(
        error instanceof FoodLogApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo eliminar la comida. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const allLoaded = recipesRes.loaded && foodsRes.loaded && logsRes.loaded;
  const anyLoading = recipesRes.isLoading || foodsRes.isLoading || logsRes.isLoading;
  const firstError = recipesRes.error ?? foodsRes.error ?? logsRes.error;

  if (!allLoaded && anyLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando alimentación…</p>
      </div>
    );
  }

  if (!allLoaded && firstError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {firstError}
        </p>
        <button
          type="button"
          onClick={() => {
            void recipesRes.refresh();
            void foodsRes.refresh();
            void logsRes.refresh();
          }}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const days = groupByDay(logs);

  function renderForm(editing: boolean) {
    return (
      <FoodForm
        key={editingLog?.id ?? "new"}
        recipes={finalizedRecipes}
        foods={activeFoods}
        foodsById={foodsById}
        onCreateFood={handleCreateFood}
        initial={editing && editingLog ? toFormValues(editingLog) : emptyFoodValues()}
        submitLabel={editing ? "Guardar cambios" : "Registrar"}
        submittingLabel="Guardando…"
        onSubmit={editing ? handleUpdate : handleAdd}
        onCancel={
          editing
            ? () => setEditingLog(null)
            : logs.length > 0
              ? () => setShowCreateForm(false)
              : undefined
        }
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {editingLog ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar comida</h2>
          <div className="mt-3">{renderForm(true)}</div>
        </section>
      ) : showCreateForm || logs.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Registrar comida</h2>
          <div className="mt-3">{renderForm(false)}</div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setShowCreateForm(true)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
        >
          <Plus aria-hidden className="size-4" />
          Registrar comida
        </button>
      )}

      {deleteError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {deleteError}
        </p>
      ) : null}

      {logs.length === 0 ? (
        <EmptyState
          icon={Utensils}
          title="Aún no hay comidas registradas"
          description="Registra qué has comido eligiendo una receta, un alimento del catálogo o una entrada libre; aquí verás tu historial por día."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {days.map(({ day, meals }) => {
            const total = dayCalories(meals);
            return (
              <section key={day} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-medium text-muted">{formatDateEs(day)}</h2>
                  <p className="text-xs text-muted">
                    {total === null ? "Calorías desconocidas" : `${formatKcal(total)} en total`}
                  </p>
                </div>
                <ul className="mt-2 divide-y divide-border">
                  {meals.map((meal) => (
                    <li key={meal.id} className="flex items-center gap-3 py-3">
                      <div className="flex flex-1 flex-col gap-0.5">
                        <p className="text-base font-semibold">{meal.description ?? "Comida"}</p>
                        <p className="text-xs text-muted">
                          {mealTypeLabels[meal.mealType]}
                          {meal.servings !== null
                            ? ` · ${meal.servings} ${meal.servings === 1 ? "ración" : "raciones"}`
                            : ""}
                          {meal.quantity !== null && meal.unit !== null
                            ? ` · ${meal.quantity} ${unitLabels[meal.unit]}`
                            : ""}
                          {meal.calories !== null
                            ? ` · ${formatKcal(meal.calories)}`
                            : " · sin calorías (!)"}
                        </p>
                        {meal.note ? <p className="text-xs text-muted">{meal.note}</p> : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingLog(meal)}
                        aria-label={`Editar ${meal.description ?? "comida"}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                      >
                        <Pencil aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(meal)}
                        disabled={deletingId === meal.id}
                        aria-label={`Eliminar ${meal.description ?? "comida"}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
