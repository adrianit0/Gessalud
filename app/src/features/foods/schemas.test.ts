import { describe, expect, it } from "vitest";
import { foodSchema, ingredientSchema, parseDecimal } from "./schemas";

describe("parseDecimal", () => {
  it("acepta la coma como separador decimal", () => {
    expect(parseDecimal("1,5")).toBe(1.5);
  });

  it("acepta el punto", () => {
    expect(parseDecimal("2.25")).toBe(2.25);
  });

  it("convierte el vacío en null", () => {
    expect(parseDecimal("   ")).toBeNull();
  });

  it("devuelve NaN ante texto no numérico", () => {
    expect(Number.isNaN(parseDecimal("abc"))).toBe(true);
  });
});

describe("foodSchema", () => {
  const base = { name: "Arroz", unit: "gr", caloriesPending: false };

  it("parsea un alimento con calorías", () => {
    const result = foodSchema.safeParse({ ...base, caloriesReference: "350" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.caloriesReference).toBe(350);
    }
  });

  it("permite calorías vacías (se pondrán más tarde)", () => {
    const result = foodSchema.safeParse({ ...base, caloriesReference: "", caloriesPending: true });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.caloriesReference).toBeNull();
    }
  });

  it("rechaza un tipo de medición inválido", () => {
    const result = foodSchema.safeParse({ ...base, unit: "kg", caloriesReference: "10" });
    expect(result.success).toBe(false);
  });

  it("rechaza un nombre vacío", () => {
    const result = foodSchema.safeParse({ ...base, name: "  ", caloriesReference: "10" });
    expect(result.success).toBe(false);
  });

  it("rechaza calorías negativas", () => {
    const result = foodSchema.safeParse({ ...base, caloriesReference: "-5" });
    expect(result.success).toBe(false);
  });
});

describe("ingredientSchema", () => {
  it("acepta una cantidad decimal con coma", () => {
    const result = ingredientSchema.safeParse({ foodId: "abc", quantity: "1,5" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.quantity).toBe(1.5);
    }
  });

  it("rechaza una cantidad de 0 o menos", () => {
    expect(ingredientSchema.safeParse({ foodId: "abc", quantity: "0" }).success).toBe(false);
    expect(ingredientSchema.safeParse({ foodId: "abc", quantity: "-2" }).success).toBe(false);
  });

  it("exige elegir un alimento", () => {
    expect(ingredientSchema.safeParse({ foodId: "", quantity: "2" }).success).toBe(false);
  });
});
