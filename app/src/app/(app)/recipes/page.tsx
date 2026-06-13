"use client";

import { ChefHat, Clock, Pencil, Trash2, Users } from "lucide-react";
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
  deleteRecipe,
  RecipeApiError,
  removeRecipeImage,
  setRecipeImagePath,
  updateRecipe,
  uploadRecipeImage,
  type Recipe,
} from "@/features/recipes/api";
import { RecipeImage } from "@/features/recipes/recipe-image";
import {
  emptyRecipeValues,
  RecipeForm,
  type ImageAction,
  type RecipeFormValues,
} from "@/features/recipes/recipe-form";
import type { recipeMetaSchema } from "@/features/recipes/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { foodsResource, recipesResource } from "@/features/shared/resources";

type RecipeMeta = ReturnType<typeof recipeMetaSchema.parse>;

function valuesFromRecipe(recipe: Recipe): RecipeFormValues {
  return {
    name: recipe.name,
    description: recipe.description ?? "",
    servings: recipe.servings !== null ? String(recipe.servings) : "",
    instructions: recipe.instructions ?? "",
    prepMinutes: recipe.prepMinutes !== null ? String(recipe.prepMinutes) : "",
    ingredients:
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((item) => ({
            foodId: item.foodId,
            quantity: String(item.quantity),
          }))
        : [{ foodId: "", quantity: "" }],
  };
}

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

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
    image: ImageAction,
  ) {
    let created = await addRecipe(meta, isDraft, ingredients, null);
    if (image.type === "replace") {
      const path = await uploadRecipeImage(created.id, image.file);
      await setRecipeImagePath(created.id, path);
      created = { ...created, imagePath: path };
    }
    upsert(created);
    setShowCreate(false);
  }

  async function handleUpdate(
    meta: RecipeMeta,
    isDraft: boolean,
    ingredients: { foodId: string; quantity: number }[],
    image: ImageAction,
  ) {
    if (!editing) {
      return;
    }
    let imagePath = editing.imagePath;
    if (image.type === "remove" && editing.imagePath) {
      await removeRecipeImage(editing.imagePath);
      imagePath = null;
    } else if (image.type === "replace") {
      if (editing.imagePath) {
        await removeRecipeImage(editing.imagePath);
      }
      imagePath = await uploadRecipeImage(editing.id, image.file);
    }
    const saved = await updateRecipe(editing.id, meta, isDraft, ingredients, imagePath);
    upsert(saved);
    setEditing(null);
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

  if (editing || showCreate) {
    const isEditing = Boolean(editing);
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">
            {isEditing ? "Editar receta" : "Nueva receta"}
          </h2>
          <div className="mt-3">
            <RecipeForm
              key={editing?.id ?? "new"}
              foods={activeFoods}
              foodsById={foodsById}
              onCreateFood={handleCreateFood}
              initial={editing ? valuesFromRecipe(editing) : emptyRecipeValues()}
              existingImagePath={editing?.imagePath ?? null}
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
          description="Crea tu primera receta con sus ingredientes; las calorías por ración se calculan solas a partir de tus alimentos."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {recipes.map((recipe) => {
            const perServing = recipePerServing(recipe, foodsById);
            return (
              <li
                key={recipe.id}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                {recipe.imagePath ? (
                  <RecipeImage
                    path={recipe.imagePath}
                    alt={recipe.name}
                    className="h-36 w-full object-cover"
                  />
                ) : null}
                <div className="flex items-start gap-3 p-4">
                  <div className="flex flex-1 flex-col gap-1">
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
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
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
                      <span className={perServing === null ? "text-warning" : ""}>
                        {perServing === null
                          ? "Calorías/ración: desconocidas (!)"
                          : `${formatKcal(perServing)} / ración`}
                      </span>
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
                  <div className="flex flex-col gap-2">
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
