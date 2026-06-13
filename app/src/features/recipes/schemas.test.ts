import { describe, expect, it } from "vitest";
import { recipeFinalBlocker, recipeMetaSchema } from "./schemas";

describe("recipeMetaSchema", () => {
  it("parsea los campos opcionales vacíos como null", () => {
    const result = recipeMetaSchema.safeParse({
      name: "Tortilla",
      description: "",
      servings: "",
      instructions: "",
      prepMinutes: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.servings).toBeNull();
      expect(result.data.prepMinutes).toBeNull();
      expect(result.data.description).toBeNull();
    }
  });

  it("exige el nombre", () => {
    const result = recipeMetaSchema.safeParse({
      name: "  ",
      description: "",
      servings: "2",
      instructions: "",
      prepMinutes: "",
    });
    expect(result.success).toBe(false);
  });

  it("rechaza raciones no positivas", () => {
    const result = recipeMetaSchema.safeParse({
      name: "Tortilla",
      description: "",
      servings: "0",
      instructions: "",
      prepMinutes: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("recipeFinalBlocker", () => {
  const meta = {
    name: "Tortilla",
    description: null,
    servings: 2,
    instructions: null,
    prepMinutes: null,
  };

  it("no bloquea una receta válida", () => {
    expect(recipeFinalBlocker(meta, 3)).toBeNull();
  });

  it("bloquea si faltan raciones", () => {
    expect(recipeFinalBlocker({ ...meta, servings: null }, 3)).not.toBeNull();
  });

  it("bloquea si no hay ingredientes", () => {
    expect(recipeFinalBlocker(meta, 0)).not.toBeNull();
  });
});
