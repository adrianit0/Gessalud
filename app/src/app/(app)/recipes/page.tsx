"use client";

import { ChefHat, Clock, Pencil, ShoppingCart, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { addFood, type Food } from "@/features/foods/api";
import {
  formatKcal,
  recipeCaloriesPerServing,
  recipeTotalCalories,
} from "@/features/foods/calories";
import { unitLabels, type FoodInput } from "@/features/foods/schemas";
import {
  addRecipe,
  addRecipeRating,
  deleteRecipe,
  RecipeApiError,
  removeRecipeImage,
  updateRecipe,
  uploadStepImage,
  type Recipe,
  type StepDraft,
} from "@/features/recipes/api";
import { averageStars } from "@/features/recipes/ratings";
import { RecipeImage } from "@/features/recipes/recipe-image";
import { StarsDisplay } from "@/features/recipes/recipe-stars";
import { RecipeViewer } from "@/features/recipes/recipe-viewer";
import {
  emptyRecipeWizardValues,
  RecipeWizard,
  valuesFromRecipe,
  type StepSubmission,
} from "@/features/recipes/recipe-wizard";
import type { recipeMetaSchema } from "@/features/recipes/schemas";
import { formatGramsValue } from "@/features/diary/nutrition";
import { recipeNutrientsPerServing } from "@/features/foods/nutrition";
import { useRegisterPageRefresh, useResource, useSetCache } from "@/features/shared/data-cache";
import { foodsResource, recipesResource, shoppingItemsResource } from "@/features/shared/resources";
import { sendToShopping, ShoppingApiError } from "@/features/shopping/api";
import { itemsFromRecipe } from "@/features/shopping/schemas";

type RecipeMeta = ReturnType<typeof recipeMetaSchema.parse>;

/** Calories per serving of a saved recipe, resolving foods (incl. deleted). */
function recipePerServing(recipe: Recipe, foodsById: Map<string, Food>): number | null {
  const resolved = recipe.ingredients.map((item) => {
    const food = foodsById.get(item.foodId);
    return {
      unit: food?.unit ?? "gr",
      caloriesReference: food?.caloriesReference ?? null,
      quantity: item.quantity,
    };
  });
  return recipeCaloriesPerServing(recipeTotalCalories(resolved), recipe.servings);
}

/** Listing thumbnail: the last step's photo (closest to the finished dish). */
function coverPath(recipe: Recipe): string | null {
  for (let i = recipe.steps.length - 1; i >= 0; i -= 1) {
    if (recipe.steps[i].imagePath) {
      return recipe.steps[i].imagePath;
    }
  }
  return null;
}

/** Uploads any new step photos and returns the steps ready to persist. */
async function resolveSteps(steps: StepSubmission[]): Promise<StepDraft[]> {
  const drafts: StepDraft[] = [];
  for (const step of steps) {
    const imagePath = step.file ? await uploadStepImage(step.file) : step.keepPath;
    drafts.push({ instruction: step.instruction, imagePath });
  }
  return drafts;
}

export default function RecipesPage() {
  const recipesRes = useResource(recipesResource);
  const foodsRes = useResource(foodsResource);
  useRegisterPageRefresh(recipesRes.refresh, foodsRes.refresh);

  const recipes = recipesRes.data ?? [];
  const allFoods = foodsRes.data ?? [];
  const activeFoods = allFoods
    .filter((food) => food.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const foodsById = new Map(allFoods.map((food) => [food.id, food]));

  const setCache = useSetCache();

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [viewing, setViewing] = useState<Recipe | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  function upsert(saved: Recipe) {
    const current = recipesRes.data ?? [];
    const exists = current.some((recipe) => recipe.id === saved.id);
    recipesRes.setData(
      exists
        ? current.map((recipe) => (recipe.id === saved.id ? saved : recipe))
        : [saved, ...current],
    );
  }

  async function handleCreateFood(input: FoodInput): Promise<Food> {
    const created = await addFood(input);
    foodsRes.setData([...(foodsRes.data ?? []), created]);
    return created;
  }

  async function handleCreate(
    meta: RecipeMeta,
    isDraft: boolean,
    ingredients: { foodId: string; quantity: number }[],
    steps: StepSubmission[],
  ) {
    const stepDrafts = await resolveSteps(steps);
    const created = await addRecipe(meta, isDraft, ingredients, stepDrafts);
    upsert(created);
    setShowCreate(false);
  }

  async function handleUpdate(
    meta: RecipeMeta,
    isDraft: boolean,
    ingredients: { foodId: string; quantity: number }[],
    steps: StepSubmission[],
  ) {
    if (!editing) {
      return;
    }
    const stepDrafts = await resolveSteps(steps);
    const saved = await updateRecipe(editing.id, meta, isDraft, ingredients, stepDrafts);
    upsert(saved);
    // Best effort: drop step photos that are no longer referenced.
    const keptPaths = new Set(stepDrafts.map((step) => step.imagePath).filter(Boolean));
    for (const step of editing.steps) {
      if (step.imagePath && !keptPaths.has(step.imagePath)) {
        void removeRecipeImage(step.imagePath);
      }
    }
    setEditing(null);
  }

  async function handleSendToShopping(recipe: Recipe) {
    const items = itemsFromRecipe(recipe, foodsById);
    if (items.length === 0) {
      return;
    }
    setActionError(null);
    setSentId(null);
    setSendingId(recipe.id);
    try {
      // The function returns the full active list; cache it so /shopping shows
      // it without a refetch (ADR-005).
      setCache(shoppingItemsResource, await sendToShopping(items));
      setSentId(recipe.id);
    } catch (error) {
      setActionError(
        error instanceof ShoppingApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo enviar a la compra. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setSendingId(null);
    }
  }

  async function handleRate(recipe: Recipe, stars: number, note: string | null) {
    const rating = await addRecipeRating(recipe.id, stars, note);
    const updated = { ...recipe, ratings: [rating, ...recipe.ratings] };
    upsert(updated);
    setViewing(null);
  }

  async function handleDelete(recipe: Recipe) {
    if (!window.confirm(`¿Eliminar la receta "${recipe.name}"?`)) {
      return;
    }
    setActionError(null);
    setDeletingId(recipe.id);
    try {
      await deleteRecipe(recipe);
      recipesRes.setData((recipesRes.data ?? []).filter((item) => item.id !== recipe.id));
      if (editing?.id === recipe.id) {
        setEditing(null);
      }
    } catch (error) {
      setActionError(
        error instanceof RecipeApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo eliminar la receta. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const bothLoaded = recipesRes.loaded && foodsRes.loaded;

  if (!bothLoaded && (recipesRes.isLoading || foodsRes.isLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando recetas…</p>
      </div>
    );
  }

  if (!bothLoaded && (recipesRes.error || foodsRes.error)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {recipesRes.error ?? foodsRes.error}
        </p>
        <button
          type="button"
          onClick={() => {
            void recipesRes.refresh();
            void foodsRes.refresh();
          }}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (viewing) {
    return (
      <RecipeViewer
        key={viewing.id}
        recipe={viewing}
        foodsById={foodsById}
        onClose={() => setViewing(null)}
        onRate={(stars, note) => handleRate(viewing, stars, note)}
      />
    );
  }

  if (editing || showCreate) {
    const isEditing = Boolean(editing);
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">
            {isEditing ? "Editar receta" : "Nueva receta"}
          </h2>
          <div className="mt-3">
            <RecipeWizard
              key={editing?.id ?? "new"}
              foods={activeFoods}
              foodsById={foodsById}
              onCreateFood={handleCreateFood}
              initial={editing ? valuesFromRecipe(editing) : emptyRecipeWizardValues()}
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

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <button
        type="button"
        onClick={() => setShowCreate(true)}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        <ChefHat aria-hidden className="size-4" />
        Nueva receta
      </button>

      {actionError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      {recipes.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Aún no tienes recetas"
          description="Crea tu primera receta con sus ingredientes y pasos; las calorías por ración se calculan solas a partir de tus alimentos."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {recipes.map((recipe) => {
            const perServing = recipePerServing(recipe, foodsById);
            // It-9: a recipe is used as a food — show its macros per serving.
            const macros = recipeNutrientsPerServing(recipe, foodsById);
            const cover = coverPath(recipe);
            return (
              <li
                key={recipe.id}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <div className="flex items-start">
                  <button
                    type="button"
                    onClick={() => setViewing(recipe)}
                    aria-label={`Ver y cocinar ${recipe.name}`}
                    className="min-w-0 flex-1 text-left"
                  >
                    {cover ? (
                      <RecipeImage
                        path={cover}
                        alt={recipe.name}
                        className="h-36 w-full object-cover"
                      />
                    ) : null}
                    <div className="flex flex-col gap-1 p-4">
                      <p className="text-base font-semibold">
                        {recipe.name}
                        {recipe.isDraft ? (
                          <span className="text-danger"> (!!)</span>
                        ) : perServing === null ? (
                          <span className="text-warning"> (!)</span>
                        ) : null}
                      </p>
                      {recipe.isDraft ? (
                        <p className="text-xs font-medium text-danger">Borrador sin terminar</p>
                      ) : null}
                      {recipe.description ? (
                        <p className="text-xs text-muted">{recipe.description}</p>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        {recipe.servings !== null ? (
                          <span className="flex items-center gap-1">
                            <Users aria-hidden className="size-3.5" />
                            {recipe.servings} {recipe.servings === 1 ? "ración" : "raciones"}
                          </span>
                        ) : null}
                        {recipe.prepMinutes !== null ? (
                          <span className="flex items-center gap-1">
                            <Clock aria-hidden className="size-3.5" />
                            {recipe.prepMinutes} min
                          </span>
                        ) : null}
                        {recipe.steps.length > 0 ? (
                          <span>
                            {recipe.steps.length} {recipe.steps.length === 1 ? "paso" : "pasos"}
                          </span>
                        ) : null}
                        <span className={perServing === null ? "text-warning" : ""}>
                          {perServing === null
                            ? "Calorías/ración: desconocidas (!)"
                            : `${formatKcal(perServing)} / ración`}
                        </span>
                        {perServing !== null ? (
                          <span>
                            C {formatGramsValue(macros.carbs ?? 0)} g · G{" "}
                            {formatGramsValue(macros.fat ?? 0)} g · P{" "}
                            {formatGramsValue(macros.protein ?? 0)} g
                          </span>
                        ) : null}
                        {averageStars(recipe.ratings) !== null ? (
                          <span className="flex items-center gap-1">
                            <StarsDisplay value={averageStars(recipe.ratings) as number} />
                            {(averageStars(recipe.ratings) as number).toFixed(1)} (
                            {recipe.ratings.length})
                          </span>
                        ) : null}
                      </div>
                      {recipe.ingredients.length > 0 ? (
                        <p className="text-xs text-muted">
                          {recipe.ingredients
                            .map((item) => {
                              const food = foodsById.get(item.foodId);
                              const name = food?.name ?? "alimento";
                              const unit = food ? unitLabels[food.unit] : "";
                              return `${name} (${item.quantity} ${unit})`.trim();
                            })
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </button>
                  <div className="flex shrink-0 flex-col gap-2 p-4">
                    <button
                      type="button"
                      onClick={() => setEditing(recipe)}
                      aria-label={`Editar ${recipe.name}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(recipe)}
                      disabled={deletingId === recipe.id}
                      aria-label={`Eliminar ${recipe.name}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </div>
                </div>
                {recipe.ingredients.length > 0 ? (
                  <div className="flex items-center gap-3 border-t border-border px-4 py-2">
                    <button
                      type="button"
                      onClick={() => handleSendToShopping(recipe)}
                      disabled={sendingId === recipe.id}
                      className="flex min-h-11 items-center gap-2 text-sm font-medium text-accent disabled:opacity-50"
                    >
                      <ShoppingCart aria-hidden className="size-4" />
                      {sendingId === recipe.id ? "Enviando…" : "Enviar a comprar"}
                    </button>
                    {sentId === recipe.id ? (
                      <span className="text-xs text-success" role="status">
                        Añadido a la compra
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <p className="px-4 pb-2 text-center text-xs text-muted">
        Las recetas en rojo con (!!) son borradores sin terminar. En amarillo con (!), faltan
        calorías de algún ingrediente para calcular el total.
      </p>
    </div>
  );
}
