import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import { supabase } from "@/lib/supabase";
import type { RecipeMetaInput } from "@/features/recipes/schemas";

const BUCKET = "gessalud";

export interface RecipeIngredient {
  id: string;
  foodId: string;
  quantity: number;
}

export interface Recipe {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  instructions: string | null;
  prepMinutes: number | null;
  imagePath: string | null;
  isDraft: boolean;
  createdAt: string;
  ingredients: RecipeIngredient[];
}

/** A single ingredient to persist: a food and its quantity. */
export interface IngredientDraft {
  foodId: string;
  quantity: number;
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

interface RecipeRow {
  id: string;
  name: string;
  description: string | null;
  servings: number | null;
  instructions: string | null;
  prep_minutes: number | null;
  image_path: string | null;
  is_draft: boolean;
  created_at: string;
  gessalud_recipe_ingredients: RecipeIngredientRow[] | null;
}

function toRecipe(row: RecipeRow): Recipe {
  const ingredients = (row.gessalud_recipe_ingredients ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((item) => ({ id: item.id, foodId: item.food_id, quantity: Number(item.quantity) }));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    servings: row.servings,
    instructions: row.instructions,
    prepMinutes: row.prep_minutes,
    imagePath: row.image_path,
    isDraft: row.is_draft,
    createdAt: row.created_at,
    ingredients,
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

/** Returns the user's recipes (with their ingredients), newest first. */
export async function listRecipes(): Promise<Recipe[]> {
  const rows = await call<RecipeRow[]>("GET");
  return rows.map(toRecipe);
}

export async function addRecipe(
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  imagePath: string | null,
): Promise<Recipe> {
  return toRecipe(await call<RecipeRow>("POST", { meta, isDraft, ingredients, imagePath }));
}

export async function updateRecipe(
  id: string,
  meta: RecipeMetaInput,
  isDraft: boolean,
  ingredients: IngredientDraft[],
  imagePath: string | null,
): Promise<Recipe> {
  return toRecipe(await call<RecipeRow>("PUT", { id, meta, isDraft, ingredients, imagePath }));
}

export async function deleteRecipe(recipe: Recipe): Promise<void> {
  await call<null>("DELETE", { id: recipe.id });
  // Best effort: drop the photo too (ingredients cascade on the DB side).
  if (recipe.imagePath) {
    await supabase.storage.from(BUCKET).remove([recipe.imagePath]);
  }
}

/** Sets the photo path of an already-created recipe (after uploading it). */
export async function setRecipeImagePath(id: string, path: string | null): Promise<void> {
  await call<null>("PATCH", { id, imagePath: path });
}

/**
 * Uploads a recipe photo to "<uid>/<recipeId>/<file>" and returns its path.
 * Storage stays a direct token-scoped call: the per-user bucket policies are
 * the same security model as the gateway, and proxying binary adds no benefit.
 */
export async function uploadRecipeImage(recipeId: string, file: File): Promise<string> {
  const userId = await requireUserId();
  const extension = file.name.includes(".") ? file.name.split(".").pop() : "jpg";
  const path = `${userId}/${recipeId}/${Date.now()}.${extension}`;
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

/** Signed URL to display a private recipe photo (1 hour). */
export async function recipeImageUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) {
    return null;
  }
  return data.signedUrl;
}
