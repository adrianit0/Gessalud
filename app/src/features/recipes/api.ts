import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import { supabase } from "@/lib/supabase";
import type { RecipeMetaInput } from "@/features/recipes/schemas";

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
  stars: number;
  note: string | null;
  createdAt: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  prepMinutes: number | null;
  isDraft: boolean;
  createdAt: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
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

interface RecipeRatingRow {
  id: string;
  stars: number;
  note: string | null;
  created_at: string;
}

interface RecipeRow {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  prep_minutes: number | null;
  is_draft: boolean;
  created_at: string;
  gessalud_recipe_ingredients: RecipeIngredientRow[] | null;
  gessalud_recipe_steps: RecipeStepRow[] | null;
  gessalud_recipe_ratings: RecipeRatingRow[] | null;
}

function toRecipe(row: RecipeRow): Recipe {
  const ingredients = (row.gessalud_recipe_ingredients ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((item) => ({ id: item.id, foodId: item.food_id, quantity: Number(item.quantity) }));
  const steps = (row.gessalud_recipe_steps ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((step) => ({ id: step.id, instruction: step.instruction, imagePath: step.image_path }));
  const ratings = (row.gessalud_recipe_ratings ?? [])
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((rating) => ({
      id: rating.id,
      stars: rating.stars,
      note: rating.note,
      createdAt: rating.created_at,
    }));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    servings: row.servings,
    prepMinutes: row.prep_minutes,
    isDraft: row.is_draft,
    createdAt: row.created_at,
    ingredients,
    steps,
    ratings,
  };
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-recipes", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new RecipeApiError(error.message, error.isNetworkError);
    }
    throw new RecipeApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new RecipeApiError(error.message);
  }
  if (!data.session) {
    throw new RecipeApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Returns the user's recipes (with ingredients and steps), newest first. */
export async function listRecipes(): Promise<Recipe[]> {
  const rows = await call<RecipeRow[]>("GET");
  return rows.map(toRecipe);
}

export async function addRecipe(
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  steps: StepDraft[],
): Promise<Recipe> {
  return toRecipe(await call<RecipeRow>("POST", { meta, isDraft, ingredients, steps }));
}

export async function updateRecipe(
  id: string,
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  steps: StepDraft[],
): Promise<Recipe> {
  return toRecipe(await call<RecipeRow>("PUT", { id, meta, isDraft, ingredients, steps }));
}

export async function deleteRecipe(recipe: Recipe): Promise<void> {
  await call<null>("DELETE", { id: recipe.id });
  // Best effort: drop the step photos too (rows cascade on the DB side).
  const paths = recipe.steps
    .map((step) => step.imagePath)
    .filter((path): path is string => path !== null);
  if (paths.length > 0) {
    await supabase.storage.from(BUCKET).remove(paths);
  }
}

/**
 * Uploads a recipe step photo to "<uid>/steps/<file>" and returns its path.
 * The path only needs the user folder for the Storage RLS, so we can upload
 * before the recipe exists (no recipe id required). Storage stays a direct
 * token-scoped call: same per-user security model as the gateway, and proxying
 * binary adds no benefit.
 */
export async function uploadStepImage(file: File): Promise<string> {
  const userId = await requireUserId();
  const extension = file.name.includes(".") ? file.name.split(".").pop() : "jpg";
  const path = `${userId}/steps/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type || undefined });
  if (error) {
    throw new RecipeApiError(error.message, error.message.toLowerCase().includes("fetch"));
  }
  return path;
}

export async function removeRecipeImage(path: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([path]);
}

interface RecipeRatingRowFull extends RecipeRatingRow {
  recipe_id: string;
}

/** Adds a rating after cooking a recipe (1-5 stars + optional note). */
export async function addRecipeRating(
  recipeId: string,
  stars: number,
  note: string | null,
): Promise<RecipeRating> {
  try {
    const row = await invokeRest<RecipeRatingRowFull>("gessalud-recipe-ratings", "POST", {
      recipeId,
      stars,
      note,
    });
    return { id: row.id, stars: row.stars, note: row.note, createdAt: row.created_at };
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new RecipeApiError(error.message, error.isNetworkError);
    }
    throw new RecipeApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Signed URL to display a private recipe photo (1 hour). */
export async function recipeImageUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) {
    return null;
  }
  return data.signedUrl;
}
