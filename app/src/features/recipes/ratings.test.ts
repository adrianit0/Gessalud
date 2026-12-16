import { describe, expect, it } from "vitest";
import type { RecipeRating } from "./api";
import { averageStars } from "./ratings";

function rating(stars: number): RecipeRating {
  return {
    id: `r${stars}`,
    recipeId: "recipe-1",
    stars,
    note: null,
    createdAt: "2026-06-14T00:00:00Z",
    updatedAt: "2026-06-14T00:00:00Z",
    syncedAt: null,
  };
}

describe("averageStars", () => {
  it("devuelve null sin valoraciones", () => {
    expect(averageStars([])).toBeNull();
  });

  it("calcula la media de las estrellas", () => {
    expect(averageStars([rating(5), rating(4), rating(3)])).toBe(4);
    expect(averageStars([rating(5), rating(2)])).toBe(3.5);
  });
});
