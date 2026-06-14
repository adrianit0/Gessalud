import type { RecipeRating } from "@/features/recipes/api";

/**
 * Average stars of a recipe, or null when it has no ratings yet. Pure helper
 * (no network imports) so it can be unit-tested and reused in the card/viewer.
 */
export function averageStars(ratings: RecipeRating[]): number | null {
  if (ratings.length === 0) {
    return null;
  }
  return ratings.reduce((sum, rating) => sum + rating.stars, 0) / ratings.length;
}
