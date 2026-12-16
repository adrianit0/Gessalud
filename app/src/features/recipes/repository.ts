import { writeRecord, type LocalDb } from "@/features/diary/local-db";
import { newId, nextTimestamp } from "@/features/diary/repository";
import {
  newStepPhotoPath,
  removeRecipeImages,
  type IngredientDraft,
  type LocalRecipe,
  type RecipeRating,
  type StepDraft,
} from "@/features/recipes/api";
import type { RecipeMetaInput } from "@/features/recipes/schemas";

/**
 * Recipe writes, local-first (It-10, ADR-007). A recipe is one document (info
 * + ingredients + steps). Step photos are kept on the device under their final
 * Storage path and uploaded by the sync before the recipe.
 */

/** Keeps a new step photo on the device and returns its future Storage path. */
export async function stageStepPhoto(db: LocalDb, userId: string, file: File): Promise<string> {
  const path = newStepPhotoPath(userId, file.name);
  await db.pendingUploads.put({
    path,
    blob: file,
    contentType: file.type,
    createdAt: new Date().toISOString(),
  });
  return path;
}

function buildRecipe(
  base: Pick<LocalRecipe, "id" | "createdAt" | "syncedAt">,
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  steps: StepDraft[],
): LocalRecipe {
  return {
    ...base,
    name: meta.name,
    description: meta.description,
    servings: meta.servings,
    prepMinutes: meta.prepMinutes,
    isDraft,
    ingredients: ingredients.map((item) => ({ id: newId(), ...item })),
    steps: steps.map((step) => ({ id: newId(), ...step })),
    updatedAt: nextTimestamp(),
    deletedAt: null,
  };
}

export async function createRecipe(
  db: LocalDb,
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  steps: StepDraft[],
): Promise<LocalRecipe> {
  const recipe = buildRecipe(
    { id: newId(), createdAt: nextTimestamp(), syncedAt: null },
    meta,
    isDraft,
    ingredients,
    steps,
  );
  await writeRecord(db, "recipes", recipe.id, recipe);
  return recipe;
}

/** Photos of `previous` that `next` no longer uses. */
function droppedPhotos(previous: LocalRecipe, next: Pick<LocalRecipe, "steps"> | null): string[] {
  const kept = new Set((next?.steps ?? []).map((step) => step.imagePath).filter(Boolean));
  return previous.steps
    .map((step) => step.imagePath)
    .filter((path): path is string => path !== null && !kept.has(path));
}

/** Discards photos no longer used: still-pending ones locally, uploaded ones best effort. */
async function discardPhotos(db: LocalDb, paths: string[]): Promise<void> {
  const uploaded: string[] = [];
  for (const path of paths) {
    if (await db.pendingUploads.get(path)) {
      await db.pendingUploads.delete(path);
    } else {
      uploaded.push(path);
    }
  }
  void removeRecipeImages(uploaded);
}

export async function updateRecipe(
  db: LocalDb,
  id: string,
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  steps: StepDraft[],
): Promise<LocalRecipe> {
  const current = await db.recipes.get(id);
  if (!current) {
    throw new Error("La receta ya no existe");
  }
  const recipe = buildRecipe(current, meta, isDraft, ingredients, steps);
  await writeRecord(db, "recipes", id, recipe);
  await discardPhotos(db, droppedPhotos(current, recipe));
  return recipe;
}

/** Soft delete (the diary keeps its copied values); its photos are discarded. */
export async function deleteRecipe(db: LocalDb, id: string): Promise<void> {
  const current = await db.recipes.get(id);
  if (!current) {
    return;
  }
  await writeRecord(db, "recipes", id, {
    ...current,
    deletedAt: nextTimestamp(),
    updatedAt: nextTimestamp(),
  });
  await discardPhotos(db, droppedPhotos(current, null));
}

/** Rating after cooking (1-5 stars + optional note). */
export async function addRecipeRating(
  db: LocalDb,
  recipeId: string,
  stars: number,
  note: string | null,
): Promise<RecipeRating> {
  const now = nextTimestamp();
  const rating: RecipeRating = {
    id: newId(),
    recipeId,
    stars,
    note,
    createdAt: now,
    updatedAt: now,
    syncedAt: null,
  };
  await writeRecord(db, "recipeRatings", rating.id, rating);
  return rating;
}
