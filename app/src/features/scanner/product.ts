import { isValidBarcode, normalizeBarcode } from "@/features/foods/schemas";

/**
 * A packaged product read from Open Food Facts (It-16, ADR-009), with what the
 * app needs: name, brand, kcal and nutrients per 100 g / 100 ml (the same
 * reference as "Mis alimentos"), serving, Nutri-Score, NOVA, allergens,
 * traces, ingredients, additives and the front photo.
 */
export interface ScannedProduct {
  barcode: string;
  name: string;
  brand: string | null;
  /** Package size as printed ("400 g"), or null. */
  quantityLabel: string | null;
  /** Grams for solids, millilitres for drinks. */
  unit: "gr" | "ml";
  /** kcal per 100 g/ml, or null when Open Food Facts has no energy. */
  kcal: number | null;
  fat: number | null;
  satFat: number | null;
  carbs: number | null;
  sugar: number | null;
  fiber: number | null;
  protein: number | null;
  salt: number | null;
  /** Serving in g/ml, or null. */
  servingSize: number | null;
  /** Serving as printed ("30 g (2 galletas)"), or null. */
  servingLabel: string | null;
  nutriScore: NutriScore | null;
  nova: NovaGroup | null;
  /** Allergens in Spanish (the 14 EU allergens are translated). */
  allergens: string[];
  traces: string[];
  ingredients: string | null;
  /** E-numbers, e.g. "E322". */
  additives: string[];
  /** https URL of the front photo (small), or null. */
  imageUrl: string | null;
}

export type NutriScore = "a" | "b" | "c" | "d" | "e";
export type NovaGroup = 1 | 2 | 3 | 4;

export const novaLabels: Record<NovaGroup, string> = {
  1: "Sin procesar o mínimamente procesado",
  2: "Ingrediente culinario procesado",
  3: "Procesado",
  4: "Ultraprocesado",
};

/** Fields asked to Open Food Facts (keeps the answer small). */
export const OFF_FIELDS = [
  "code",
  "product_name",
  "product_name_es",
  "generic_name",
  "generic_name_es",
  "brands",
  "quantity",
  "product_quantity_unit",
  "serving_size",
  "serving_quantity",
  "nutriments",
  "nutriscore_grade",
  "nova_group",
  "allergens_tags",
  "traces_tags",
  "additives_tags",
  "ingredients_text",
  "ingredients_text_es",
  "image_front_small_url",
] as const;

/** The 14 allergens of EU Regulation 1169/2011, as Open Food Facts tags them. */
const allergenLabels: Record<string, string> = {
  "en:gluten": "Gluten",
  "en:crustaceans": "Crustáceos",
  "en:eggs": "Huevo",
  "en:fish": "Pescado",
  "en:peanuts": "Cacahuetes",
  "en:soybeans": "Soja",
  "en:milk": "Leche",
  "en:nuts": "Frutos de cáscara",
  "en:celery": "Apio",
  "en:mustard": "Mostaza",
  "en:sesame-seeds": "Sésamo",
  "en:sulphur-dioxide-and-sulphites": "Sulfitos",
  "en:lupin": "Altramuces",
  "en:molluscs": "Moluscos",
};

type Json = Record<string, unknown>;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** A non-negative finite number (Open Food Facts sends numbers or strings), else null. */
function asAmount(value: unknown): number | null {
  const number =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(number) && number >= 0 ? round2(number) : null;
}

/** "en:sesame-seeds" → "Sésamo"; an unknown tag → "sesame seeds" with a capital letter. */
export function tagLabel(tag: string): string {
  const known = allergenLabels[tag];
  if (known) {
    return known;
  }
  const plain = tag
    .replace(/^[a-z]{2}:/, "")
    .replace(/-/g, " ")
    .trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

function tagList(value: unknown, label: (tag: string) => string): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const labels = value.filter((tag): tag is string => typeof tag === "string").map(label);
  return [...new Set(labels)].filter((item) => item !== "");
}

/** "en:e322i" → "E322i", "en:e150d" → "E150d". */
function additiveLabel(tag: string): string {
  const code = tag.replace(/^[a-z]{2}:/, "").toLowerCase();
  return code.startsWith("e") ? `E${code.slice(1)}` : code;
}

/** Drinks are measured in ml: package unit ml/cl/l, or a quantity such as "1,5 l". */
export function detectUnit(quantityUnit: unknown, quantity: string | null): "gr" | "ml" {
  const unit = typeof quantityUnit === "string" ? quantityUnit.trim().toLowerCase() : "";
  if (unit === "ml" || unit === "cl" || unit === "l") {
    return "ml";
  }
  if (unit === "g" || unit === "kg") {
    return "gr";
  }
  return quantity && /\d\s*(ml|cl|l)\b/i.test(quantity) ? "ml" : "gr";
}

/** kcal per 100: the kcal value, or the kJ converted (1 kcal = 4,184 kJ). */
function kcalPer100(nutriments: Json): number | null {
  const kcal = asAmount(nutriments["energy-kcal_100g"]);
  if (kcal !== null) {
    return kcal;
  }
  const kj = asAmount(nutriments["energy-kj_100g"]);
  return kj === null ? null : Math.round(kj / 4.184);
}

/** Salt per 100, or sodium × 2,5 when only sodium is declared. */
function saltPer100(nutriments: Json): number | null {
  const salt = asAmount(nutriments.salt_100g);
  if (salt !== null) {
    return salt;
  }
  const sodium = asAmount(nutriments.sodium_100g);
  return sodium === null ? null : round2(sodium * 2.5);
}

/** Maps the `product` object of the Open Food Facts answer to what the app keeps. */
export function parseOffProduct(barcode: string, product: Json): ScannedProduct {
  const nutriments = (
    product.nutriments && typeof product.nutriments === "object" ? product.nutriments : {}
  ) as Json;
  const quantityLabel = asText(product.quantity);
  const grade = asText(product.nutriscore_grade)?.toLowerCase();
  const nova = Number(product.nova_group);
  const image = asText(product.image_front_small_url);
  const serving = asAmount(product.serving_quantity);
  const brand = asText(product.brands)?.split(",")[0]?.trim() || null;

  return {
    barcode,
    name:
      asText(product.product_name_es) ??
      asText(product.product_name) ??
      asText(product.generic_name_es) ??
      asText(product.generic_name) ??
      `Producto ${barcode}`,
    brand,
    quantityLabel,
    unit: detectUnit(product.product_quantity_unit, quantityLabel),
    kcal: kcalPer100(nutriments),
    fat: asAmount(nutriments.fat_100g),
    satFat: asAmount(nutriments["saturated-fat_100g"]),
    carbs: asAmount(nutriments.carbohydrates_100g),
    sugar: asAmount(nutriments.sugars_100g),
    fiber: asAmount(nutriments.fiber_100g),
    protein: asAmount(nutriments.proteins_100g),
    salt: saltPer100(nutriments),
    servingSize: serving !== null && serving > 0 ? serving : null,
    servingLabel: asText(product.serving_size),
    nutriScore: grade && /^[a-e]$/.test(grade) ? (grade as NutriScore) : null,
    nova: nova >= 1 && nova <= 4 && Number.isInteger(nova) ? (nova as NovaGroup) : null,
    allergens: tagList(product.allergens_tags, tagLabel),
    traces: tagList(product.traces_tags, tagLabel),
    ingredients: asText(product.ingredients_text_es) ?? asText(product.ingredients_text),
    additives: tagList(product.additives_tags, additiveLabel),
    imageUrl: image && image.startsWith("https://") ? image : null,
  };
}

/** Whether Open Food Facts gave any nutrition value at all. */
export function hasNutrition(product: ScannedProduct): boolean {
  return [
    product.kcal,
    product.fat,
    product.carbs,
    product.protein,
    product.sugar,
    product.salt,
  ].some((value) => value !== null);
}

/** No connection, or Open Food Facts did not answer properly. */
export class ProductLookupError extends Error {
  constructor(
    message: string,
    readonly isNetworkError: boolean,
  ) {
    super(message);
    this.name = "ProductLookupError";
  }
}

export type ProductLookup = { kind: "found"; product: ScannedProduct } | { kind: "not_found" };

const OFF_URL = "https://world.openfoodfacts.org/api/v2/product";
const TIMEOUT_MS = 10_000;

/**
 * Asks Open Food Facts for a barcode (ADR-009): a plain GET with only the
 * code, straight from the device (no Edge Function, no user data).
 */
export async function fetchOffProduct(
  rawBarcode: string,
  fetchFn: typeof fetch = fetch,
): Promise<ProductLookup> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!isValidBarcode(barcode)) {
    throw new ProductLookupError("El código debe tener entre 8 y 14 cifras.", false);
  }
  const url = `${OFF_URL}/${barcode}?lc=es&fields=${OFF_FIELDS.join(",")}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchFn(url, { signal: controller.signal, credentials: "omit" });
  } catch {
    throw new ProductLookupError(
      "Sin conexión: no se pudo consultar Open Food Facts. Inténtalo de nuevo con red.",
      true,
    );
  } finally {
    clearTimeout(timer);
  }

  let body: Json | null = null;
  try {
    body = (await response.json()) as Json;
  } catch {
    body = null;
  }
  const product = body?.product;
  if (response.ok && body?.status === 1 && product && typeof product === "object") {
    return { kind: "found", product: parseOffProduct(barcode, product as Json) };
  }
  if (response.status === 404 || body?.status === 0) {
    return { kind: "not_found" };
  }
  throw new ProductLookupError(
    "Open Food Facts no responde ahora mismo. Inténtalo de nuevo en un rato.",
    false,
  );
}
