import { describe, expect, it } from "vitest";
import {
  foodHasCalories,
  ingredientCalories,
  recipeCaloriesPerServing,
  recipeTotalCalories,
} from "./calories";

describe("ingredientCalories", () => {
  it("multiplica por unidades cuando el tipo es 'ud'", () => {
    expect(ingredientCalories("ud", 80, 3)).toBe(240);
  });

  it("escala por 100 ml para líquidos", () => {
    expect(ingredientCalories("ml", 42, 250)).toBe(105);
  });

  it("escala por 100 gr para pesos", () => {
    expect(ingredientCalories("gr", 350, 150)).toBe(525);
  });

  it("devuelve null si el alimento no tiene calorías", () => {
    expect(ingredientCalories("gr", null, 150)).toBeNull();
  });
});

describe("recipeTotalCalories", () => {
  it("suma las calorías de los ingredientes", () => {
    const total = recipeTotalCalories([
      { unit: "gr", caloriesReference: 350, quantity: 100 }, // 350
      { unit: "ud", caloriesReference: 80, quantity: 2 }, // 160
    ]);
    expect(total).toBe(510);
  });

  it("una receta vacía suma 0", () => {
    expect(recipeTotalCalories([])).toBe(0);
  });

  it("es desconocida (null) si falta algún dato", () => {
    const total = recipeTotalCalories([
      { unit: "gr", caloriesReference: 350, quantity: 100 },
      { unit: "ud", caloriesReference: null, quantity: 2 },
    ]);
    expect(total).toBeNull();
  });
});

describe("recipeCaloriesPerServing", () => {
  it("divide entre las raciones", () => {
    expect(recipeCaloriesPerServing(600, 4)).toBe(150);
  });

  it("usa 1 ración cuando no hay raciones", () => {
    expect(recipeCaloriesPerServing(600, null)).toBe(600);
    expect(recipeCaloriesPerServing(600, 0)).toBe(600);
  });

  it("propaga el total desconocido", () => {
    expect(recipeCaloriesPerServing(null, 4)).toBeNull();
  });
});

describe("foodHasCalories", () => {
  it("distingue alimentos con y sin calorías", () => {
    expect(foodHasCalories({ caloriesReference: 100 })).toBe(true);
    expect(foodHasCalories({ caloriesReference: 0 })).toBe(true);
    expect(foodHasCalories({ caloriesReference: null })).toBe(false);
  });
});
