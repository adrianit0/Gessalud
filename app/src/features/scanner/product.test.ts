import { describe, expect, it, vi } from "vitest";
import { isValidBarcode, normalizeBarcode } from "@/features/foods/schemas";
import {
  detectUnit,
  fetchOffProduct,
  hasNutrition,
  parseOffProduct,
  ProductLookupError,
  tagLabel,
} from "@/features/scanner/product";

// Fictional product shaped like an Open Food Facts answer (no real brand data).
const offProduct = {
  code: "8400000000017",
  product_name: "Chocolate spread",
  product_name_es: "Crema de cacao",
  brands: "Marca Ficticia, Submarca",
  quantity: "400 g",
  product_quantity_unit: "g",
  serving_size: "15 g",
  serving_quantity: 15,
  nutriments: {
    "energy-kcal_100g": 539,
    "energy-kj_100g": 2252,
    fat_100g: 30.9,
    "saturated-fat_100g": 10.6,
    carbohydrates_100g: 57.5,
    sugars_100g: 56.3,
    fiber_100g: 0,
    proteins_100g: 6.3,
    salt_100g: 0.107,
  },
  nutriscore_grade: "e",
  nova_group: 4,
  allergens_tags: ["en:milk", "en:nuts", "en:soybeans"],
  traces_tags: ["en:gluten", "en:some-new-thing"],
  additives_tags: ["en:e322", "en:e150d", "en:e322"],
  ingredients_text_es: "Azúcar, aceite vegetal, avellanas 13 %…",
  ingredients_text: "Sugar, vegetable oil…",
  image_front_small_url: "https://images.example.org/front.200.jpg",
};

describe("parseOffProduct", () => {
  it("keeps everything the app needs, per 100 g", () => {
    const product = parseOffProduct("8400000000017", offProduct);
    expect(product).toEqual({
      barcode: "8400000000017",
      name: "Crema de cacao",
      brand: "Marca Ficticia",
      quantityLabel: "400 g",
      unit: "gr",
      kcal: 539,
      fat: 30.9,
      satFat: 10.6,
      carbs: 57.5,
      sugar: 56.3,
      fiber: 0,
      protein: 6.3,
      salt: 0.11,
      servingSize: 15,
      servingLabel: "15 g",
      nutriScore: "e",
      nova: 4,
      allergens: ["Leche", "Frutos de cáscara", "Soja"],
      traces: ["Gluten", "Some new thing"],
      ingredients: "Azúcar, aceite vegetal, avellanas 13 %…",
      additives: ["E322", "E150d"],
      imageUrl: "https://images.example.org/front.200.jpg",
    });
    expect(hasNutrition(product)).toBe(true);
  });

  it("falls back to kJ, sodium, other names and the code", () => {
    const product = parseOffProduct("12345678", {
      generic_name: "Agua con gas",
      quantity: "1,5 l",
      nutriments: { "energy-kj_100g": "418.4", sodium_100g: "0.02" },
      nutriscore_grade: "not-applicable",
      nova_group: "7",
      image_front_small_url: "http://insecure.example.org/a.jpg",
      serving_quantity: 0,
    });
    expect(product.name).toBe("Agua con gas");
    expect(product.unit).toBe("ml");
    expect(product.kcal).toBe(100);
    expect(product.salt).toBe(0.05);
    expect(product.nutriScore).toBeNull();
    expect(product.nova).toBeNull();
    expect(product.imageUrl).toBeNull();
    expect(product.servingSize).toBeNull();
    expect(product.brand).toBeNull();
    expect(product.allergens).toEqual([]);
    expect(product.ingredients).toBeNull();

    const empty = parseOffProduct("12345678", {});
    expect(empty.name).toBe("Producto 12345678");
    expect(empty.kcal).toBeNull();
    expect(hasNutrition(empty)).toBe(false);
  });

  it("detects drinks by package unit or quantity", () => {
    expect(detectUnit("ml", null)).toBe("ml");
    expect(detectUnit("l", null)).toBe("ml");
    expect(detectUnit("g", "33 cl")).toBe("gr");
    expect(detectUnit(undefined, "33 cl")).toBe("ml");
    expect(detectUnit(undefined, "6 x 1 L")).toBe("ml");
    expect(detectUnit(undefined, "500 g")).toBe("gr");
    expect(detectUnit(undefined, null)).toBe("gr");
  });

  it("translates the 14 EU allergens and cleans unknown tags", () => {
    expect(tagLabel("en:sulphur-dioxide-and-sulphites")).toBe("Sulfitos");
    expect(tagLabel("en:sesame-seeds")).toBe("Sésamo");
    expect(tagLabel("fr:something-else")).toBe("Something else");
  });
});

describe("barcode helpers", () => {
  it("normalizes and validates EAN/UPC codes", () => {
    expect(normalizeBarcode(" 8 400000-000017 ")).toBe("8400000000017");
    expect(isValidBarcode("12345678")).toBe(true);
    expect(isValidBarcode("12345678901234")).toBe(true);
    expect(isValidBarcode("1234567")).toBe(false);
    expect(isValidBarcode("123456789012345")).toBe(false);
    expect(isValidBarcode("84000000000a7")).toBe(false);
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("fetchOffProduct", () => {
  it("asks only for the barcode and the needed fields", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { status: 1, product: offProduct }));
    const result = await fetchOffProduct("8400000000017", fetchFn);
    expect(result.kind).toBe("found");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(
      /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/8400000000017\?lc=es&fields=/,
    );
    expect(url).toContain("nutriments");
    expect(init.credentials).toBe("omit");
  });

  it("reports a product that is not there (404 or status 0)", async () => {
    await expect(
      fetchOffProduct(
        "12345678",
        vi.fn(async () => jsonResponse(404, { status: 0 })),
      ),
    ).resolves.toEqual({ kind: "not_found" });
    await expect(
      fetchOffProduct(
        "12345678",
        vi.fn(async () => jsonResponse(200, { status: 0 })),
      ),
    ).resolves.toEqual({ kind: "not_found" });
  });

  it("fails clearly without connection or when the service breaks", async () => {
    const offline = fetchOffProduct(
      "12345678",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(offline).rejects.toMatchObject({ isNetworkError: true });

    const broken = fetchOffProduct(
      "12345678",
      vi.fn(async () => new Response("oops", { status: 502 })),
    );
    await expect(broken).rejects.toMatchObject({ isNetworkError: false });
  });

  it("never calls the network for an invalid code", async () => {
    const fetchFn = vi.fn();
    await expect(fetchOffProduct("123", fetchFn)).rejects.toBeInstanceOf(ProductLookupError);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
