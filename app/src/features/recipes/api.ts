import { pullSince, pushItems } from "@/lib/data-gateway";
import { toIsoTimestamp } from "@/lib/dates";
import { supabase } from "@/lib/supabase";

const BUCKET = "gessalud";

export interface RecipeIngredient {
  id: string;
  foodId: string;
  quantity: number;
}

export interface RecipeStep {
  id: string;
  instruction: string | null;
  imagePath: string | null;
}

export interface RecipeRating {
  id: string;
  recipeId: string;
  stars: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  syncedAt: string | null;
}

/**
 * A recipe with its ingredients and steps, as stored on the device (Dexie) and
 * synced as one document (It-10, ADR-007). Soft-deleted with `deletedAt`.
 */
export interface LocalRecipe {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  prepMinutes: number | null;
  isDraft: boolean;
  createdAt: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  updatedAt: string;
  deletedAt: string | null;
  syncedAt: string | null;
}

/** A recipe as the UI uses it: the local recipe plus its ratings (newest first). */
export interface Recipe extends LocalRecipe {
  ratings: RecipeRating[];
}

/** A single ingredient to persist: a food and its quantity. */
export interface IngredientDraft {
  foodId: string;
  quantity: number;
}

/** A single step to persist: its instruction text and an optional photo path. */
export interface StepDraft {
  instruction: string | null;
  imagePath: string | null;
}

export class RecipeApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "RecipeApiError";
  }
}

interface RecipeIngredientRow {
  id: string;
  food_id: string;
  quantity: number | string;
  position: number;
}

interface RecipeStepRow {
  id: string;
  instruction: string | null;
  image_path: string | null;
  position: number;
}

interface RecipeRow {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  prep_minutes: number | null;
  is_draft: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
  gessalud_recipe_ingredients: RecipeIngredientRow[] | null;
  gessalud_recipe_steps: RecipeStepRow[] | null;
}

interface RecipeRatingRow {
  id: string;
  recipe_id: string;
  stars: number;
  note: string | null;
  created_at: string;
  updated_at: string;
  synced_at: string;
}

export function toLocalRecipe(row: RecipeRow): LocalRecipe {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    servings: row.servings,
    prepMinutes: row.prep_minutes,
    isDraft: row.is_draft,
    createdAt: toIsoTimestamp(row.created_at),
    ingredients: (row.gessalud_recipe_ingredients ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((item) => ({ id: item.id, foodId: item.food_id, quantity: Number(item.quantity) })),
    steps: (row.gessalud_recipe_steps ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((step) => ({ id: step.id, instruction: step.instruction, imagePath: step.image_path })),
    updatedAt: toIsoTimestamp(row.updated_at),
    deletedAt: row.deleted_at ? toIsoTimestamp(row.deleted_at) : null,
    syncedAt: row.synced_at,
  };
}

function toRating(row: RecipeRatingRow): RecipeRating {
  return {
    id: row.id,
    recipeId: row.recipe_id,
    stars: row.stars,
    note: row.note,
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    syncedAt: row.synced_at,
  };
}

/** Sync download: recipes (with ingredients and steps) changed after the cursor. */
export async function pullRecipes(since: string | null, limit: number): Promise<LocalRecipe[]> {
  return (await pullSince<RecipeRow>("gessalud-recipes", since, limit)).map(toLocalRecipe);
}

/** Sync upload: each recipe as a document (its ingredients and steps replace the stored ones). */
export async function pushRecipes(recipes: LocalRecipe[]): Promise<void> {
  await pushItems(
    "gessalud-recipes",
    recipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      description: recipe.description,
      servings: recipe.servings,
      prepMinutes: recipe.prepMinutes,
      isDraft: recipe.isDraft,
      ingredients: recipe.ingredients.map(({ foodId, quantity }) => ({ foodId, quantity })),
      steps: recipe.steps.map(({ instruction, imagePath }) => ({ instruction, imagePath })),
      createdAt: recipe.createdAt,
      updatedAt: recipe.updatedAt,
      deletedAt: recipe.deletedAt,
    })),
  );
}

export async function pullRecipeRatings(
  since: string | null,
  limit: number,
): Promise<RecipeRating[]> {
  return (await pullSince<RecipeRatingRow>("gessalud-recipe-ratings", since, limit)).map(toRating);
}

export async function pushRecipeRatings(ratings: RecipeRating[]): Promise<void> {
  await pushItems(
    "gessalud-recipe-ratings",
    ratings.map(({ id, recipeId, stars, note, createdAt, updatedAt }) => ({
      id,
      recipeId,
      stars,
      note,
      createdAt,
      updatedAt,
    })),
  );
}

/**
 * Storage path for a new step photo: "<uid>/steps/<file>". It only needs the
 * user folder for the Storage RLS, so it can be decided offline, before the
 * recipe exists; the photo is uploaded later by the sync (It-10).
 */
export function newStepPhotoPath(userId: string, fileName: string): string {
  const extension = fileName.includes(".") ? fileName.split(".").pop() : "jpg";
  return `${userId}/steps/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
}

/**
 * Uploads a photo kept on the device (offline) to its final path. Storage stays
 * a direct token-scoped call (ADR-006 exception). Repeating it is harmless.
 */
export async function uploadPendingPhoto(upload: {
  path: string;
  blob: Blob;
  contentType: string;
}): Promise<void> {
  let result;
  try {
    result = await supabase.storage.from(BUCKET).upload(upload.path, upload.blob, {
      upsert: true,
      contentType: upload.contentType || undefined,
    });
  } catch (error) {
    throw new RecipeApiError(error instanceof Error ? error.message : "Error de red", true);
  }
  if (result.error) {
    const message = result.error.message;
    throw new RecipeApiError(message, /fetch|network|failed to fetch/i.test(message));
  }
}

/** Best effort: removes photos no recipe uses any more (needs connection). */
export async function removeRecipeImages(paths: string[]): Promise<void> {
  if (paths.length === 0) {
    return;
  }
  try {
    await supabase.storage.from(BUCKET).remove(paths);
  } catch {
    // Offline: the orphan photo stays in Storage; harmless.
  }
}

/** Signed URL to display a private recipe photo (1 hour). Needs connection. */
export async function recipeImageUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) {
    return null;
  }
  return data.signedUrl;
}
