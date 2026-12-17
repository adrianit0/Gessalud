// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalDb } from "@/features/diary/local-db";
import { defaultPortion } from "@/features/foods/nutrition";
import { createFood, deleteFood, DuplicateBarcodeError } from "@/features/foods/repository";
import {
  HISTORY_LIMIT,
  listScanHistory,
  saveScannedProduct,
  touchScannedProduct,
} from "@/features/scanner/history";
import { resolveBarcode } from "@/features/scanner/lookup";
import type { ScannedProduct } from "@/features/scanner/product";
import {
  buildScanEntry,
  candidateNames,
  moveToMyFoods,
  productAsFood,
} from "@/features/scanner/to-food";

// Only the local database is exercised here; no Supabase client needed.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const dbs: LocalDb[] = [];

function openDb(): LocalDb {
  const db = new LocalDb(`test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

function product(overrides: Partial<ScannedProduct> = {}): ScannedProduct {
  return {
    barcode: "8400000000017",
    name: "Galletas integrales",
    brand: "Marca Ficticia",
    quantityLabel: "300 g",
    unit: "gr",
    kcal: 450,
    fat: 15,
    satFat: 2,
    carbs: 65,
    sugar: 20,
    fiber: 8,
    protein: 9,
    salt: 0.8,
    servingSize: 30,
    servingLabel: "30 g",
    nutriScore: "c",
    nova: 4,
    allergens: ["Gluten"],
    traces: [],
    ingredients: "Harina integral…",
    additives: ["E322"],
    imageUrl: null,
    ...overrides,
  };
}

function offAnswer(body: unknown, status = 200) {
  return vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
}

describe("scan history (device only)", () => {
  it("adds, counts and moves products to the top", async () => {
    const db = openDb();
    await saveScannedProduct(db, product(), "2026-12-17T10:00:00.000Z");
    await saveScannedProduct(
      db,
      product({ barcode: "12345678", name: "Zumo" }),
      "2026-12-17T11:00:00.000Z",
    );
    let history = await listScanHistory(db);
    expect(history.map((item) => item.barcode)).toEqual(["12345678", "8400000000017"]);

    const touched = await touchScannedProduct(db, "8400000000017", "2026-12-17T12:00:00.000Z");
    expect(touched?.scanCount).toBe(2);
    history = await listScanHistory(db);
    expect(history[0].barcode).toBe("8400000000017");
    expect(history[0].firstScannedAt).toBe("2026-12-17T10:00:00.000Z");

    // Never queued for sync.
    expect(await db.syncQueue.count()).toBe(0);
  });

  it("keeps the link to my food when the data is refreshed", async () => {
    const db = openDb();
    await saveScannedProduct(db, product());
    await db.scannedProducts.update("8400000000017", { foodId: "food-1" });
    const refreshed = await saveScannedProduct(db, product({ kcal: 455 }));
    expect(refreshed.foodId).toBe("food-1");
    expect(refreshed.kcal).toBe(455);
    expect(refreshed.scanCount).toBe(2);
  });

  it(`keeps at most ${HISTORY_LIMIT} products, dropping the oldest`, async () => {
    const db = openDb();
    const base = Date.parse("2026-01-01T00:00:00.000Z");
    await db.scannedProducts.bulkPut(
      Array.from({ length: HISTORY_LIMIT }, (_, index) => ({
        ...product({ barcode: String(10_000_000 + index) }),
        foodId: null,
        firstScannedAt: new Date(base + index * 1000).toISOString(),
        lastScannedAt: new Date(base + index * 1000).toISOString(),
        scanCount: 1,
        fetchedAt: new Date(base + index * 1000).toISOString(),
      })),
    );
    await saveScannedProduct(db, product(), "2026-12-17T10:00:00.000Z");
    expect(await db.scannedProducts.count()).toBe(HISTORY_LIMIT);
    expect(await db.scannedProducts.get("10000000")).toBeUndefined();
    expect(await db.scannedProducts.get("8400000000017")).toBeDefined();
  });
});

describe("resolveBarcode", () => {
  it("asks Open Food Facts once and then works from the history without network", async () => {
    const db = openDb();
    const online = offAnswer({
      status: 1,
      product: { product_name: "Yogur natural", nutriments: { "energy-kcal_100g": 61 } },
    });
    const first = await resolveBarcode(db, "8400000000024", online);
    expect(first).toMatchObject({ kind: "product", fromHistory: false });
    expect(online).toHaveBeenCalledTimes(1);

    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const second = await resolveBarcode(db, "8400000000024", offline);
    expect(second).toMatchObject({ kind: "product", fromHistory: true });
    expect(offline).not.toHaveBeenCalled();
    if (second.kind === "product") {
      expect(second.record.kcal).toBe(61);
      expect(second.record.scanCount).toBe(2);
    }
  });

  it("opens my food first when a live food has the code", async () => {
    const db = openDb();
    const food = await createFood(db, {
      name: "Mis galletas",
      unit: "gr",
      caloriesReference: 440,
      caloriesPending: false,
      barcode: "8400000000017",
    });
    const fetchFn = vi.fn();
    const result = await resolveBarcode(db, "8400 0000 00017", fetchFn);
    expect(result).toMatchObject({ kind: "food", food: { id: food.id }, record: null });
    expect(fetchFn).not.toHaveBeenCalled();

    // A deleted food no longer catches the code.
    await deleteFood(db, food.id);
    const afterDelete = await resolveBarcode(db, "8400000000017", offAnswer({ status: 0 }, 404));
    expect(afterDelete).toEqual({ kind: "not_found", barcode: "8400000000017" });
  });

  it("links the history to a food created by hand with the same code", async () => {
    const db = openDb();
    await saveScannedProduct(db, product());
    const food = await createFood(db, {
      name: "Galletas a mano",
      unit: "gr",
      caloriesReference: 450,
      caloriesPending: false,
      barcode: "8400000000017",
    });
    const result = await resolveBarcode(db, "8400000000017");
    expect(result.kind).toBe("food");
    expect((await db.scannedProducts.get("8400000000017"))?.foodId).toBe(food.id);
  });

  it("does not store anything when the product is not found", async () => {
    const db = openDb();
    const result = await resolveBarcode(db, "12345678", offAnswer({ status: 0 }, 404));
    expect(result).toEqual({ kind: "not_found", barcode: "12345678" });
    expect(await db.scannedProducts.count()).toBe(0);
  });
});

describe("moving to «Mis alimentos» and logging", () => {
  it("creates the food in one tap with every value and the barcode, and keeps the history", async () => {
    const db = openDb();
    const record = await saveScannedProduct(db, product());
    const food = await moveToMyFoods(db, record);
    expect(food).toMatchObject({
      name: "Galletas integrales",
      brand: "Marca Ficticia",
      unit: "gr",
      caloriesReference: 450,
      caloriesPending: false,
      servingSize: 30,
      fat: 15,
      satFat: 2,
      carbs: 65,
      sugar: 20,
      fiber: 8,
      protein: 9,
      salt: 0.8,
      barcode: "8400000000017",
    });
    const stored = await db.scannedProducts.get("8400000000017");
    expect(stored?.foodId).toBe(food.id);
    // The food syncs like any other.
    expect(await db.syncQueue.count()).toBe(1);
  });

  it("picks a free name when mine is taken, and marks kcal pending when missing", async () => {
    const db = openDb();
    await createFood(db, {
      name: "Galletas integrales",
      unit: "gr",
      caloriesReference: 400,
      caloriesPending: false,
    });
    const record = await saveScannedProduct(db, product({ kcal: null }));
    const food = await moveToMyFoods(db, record);
    expect(food.name).toBe("Galletas integrales (Marca Ficticia)");
    expect(food.caloriesPending).toBe(true);
    expect(food.caloriesReference).toBeNull();
  });

  it("links to the existing food when the barcode is already mine", async () => {
    const db = openDb();
    const mine = await createFood(db, {
      name: "Otra cosa",
      unit: "gr",
      caloriesReference: 400,
      caloriesPending: false,
      barcode: "8400000000017",
    });
    const record = await saveScannedProduct(db, product());
    const food = await moveToMyFoods(db, record);
    expect(food.id).toBe(mine.id);
    expect(await db.foods.count()).toBe(1);
  });

  it("refuses two live foods with the same barcode", async () => {
    const db = openDb();
    const input = {
      unit: "gr" as const,
      caloriesReference: 100,
      caloriesPending: false,
      barcode: "12345678",
    };
    await createFood(db, { ...input, name: "Uno" });
    await expect(createFood(db, { ...input, name: "Dos" })).rejects.toBeInstanceOf(
      DuplicateBarcodeError,
    );
  });

  it("suggests names that fit the 60-character limit", () => {
    const names = candidateNames({ name: "x".repeat(70), brand: "Marca" });
    expect(names[0]).toHaveLength(60);
    expect(names.every((name) => name.length <= 60)).toBe(true);
    expect(names[1].endsWith("(Marca)")).toBe(true);
    expect(names[2].endsWith("(2)")).toBe(true);
  });

  it("logs a portion without a food behind it", () => {
    const scanned = product();
    const portion = defaultPortion(productAsFood(scanned));
    expect(portion).toMatchObject({ id: "serving", size: 30 });
    const entry = buildScanEntry(scanned, portion, 2, {
      entryDate: "2026-12-17",
      meal: "afternoon_snack",
      entryTime: "17:30",
    });
    expect(entry).toMatchObject({
      foodId: null,
      recipeId: null,
      name: "Galletas integrales (Marca Ficticia)",
      quantity: 60,
      unit: "gr",
      kcal: 270,
      carbs: 39,
      protein: 5.4,
      fat: 9,
      source: "manual",
    });
  });
});
