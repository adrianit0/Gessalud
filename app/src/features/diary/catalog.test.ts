// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_FOOD_NUTRITION, type Food } from "@/features/foods/api";
import { defaultPortion, portionOptions } from "@/features/foods/nutrition";
import {
  buildFoodEntry,
  buildRecipeEntry,
  copyOfEntry,
  repeatEntry,
} from "@/features/diary/from-catalog";
import { LocalDb } from "@/features/diary/local-db";
import { sumNutrients } from "@/features/diary/nutrition";
import { createEntries, createEntry, listDayEntries } from "@/features/diary/repository";
import {
  createSavedMeal,
  entriesFromSavedMeal,
  itemFromEntry,
  listSavedMeals,
} from "@/features/diary/saved-meals";
import type { DiaryEntry } from "@/features/diary/schemas";
import { frequentSuggestions, recentSuggestions } from "@/features/diary/suggestions";

// Only the local database is exercised here; no Supabase client needed.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const slot = { entryDate: "2026-12-16", meal: "breakfast" as const, entryTime: "08:00" };

function food(overrides: Partial<Food> = {}): Food {
  return {
    id: "oats",
    name: "Avena",
    unit: "gr",
    caloriesReference: 375,
    caloriesPending: false,
    deletedAt: null,
    ...EMPTY_FOOD_NUTRITION,
    brand: "Marca Ficticia",
    servingSize: 40,
    fat: 7,
    carbs: 60,
    protein: 13,
    ...overrides,
  };
}

const dbs: LocalDb[] = [];
function freshDb(): LocalDb {
  const db = new LocalDb(`test-${Math.random().toString(36).slice(2)}`);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

describe("entries from the catalog", () => {
  it("logs N portions of a food as its total amount, with copied values", () => {
    const serving = portionOptions(food()).find((option) => option.id === "serving")!;
    const entry = buildFoodEntry(food(), serving, 2, slot);
    expect(entry).toMatchObject({
      foodId: "oats",
      name: "Avena (Marca Ficticia)",
      quantity: 80,
      unit: "gr",
      servings: 2,
      kcal: 300,
      protein: 10.4,
      source: "manual",
    });
  });

  it("logs a recipe in servings", () => {
    const entry = buildRecipeEntry(
      { id: "r1", name: "Gachas" },
      {
        kcal: 265,
        fat: 5,
        satFat: null,
        carbs: 40,
        sugar: null,
        fiber: null,
        protein: 13,
        salt: null,
      },
      1.5,
      slot,
    );
    expect(entry).toMatchObject({ recipeId: "r1", unit: "serving", quantity: 1.5, kcal: 397.5 });
  });

  it("repeats a previous entry with the food's current values", () => {
    const previous = { ...buildFoodEntry(food(), defaultPortion(food()), 1, slot) } as DiaryEntry;
    const repeated = repeatEntry(
      previous,
      { ...slot, entryDate: "2026-12-17" },
      {
        food: food({ caloriesReference: 400 }),
      },
    );
    expect(repeated).toMatchObject({ entryDate: "2026-12-17", quantity: 40, kcal: 160 });
  });

  it("copies an imported entry as manual (import key never collides)", () => {
    const imported = {
      ...slot,
      id: "x",
      source: "import_mfp",
      kcal: 1650,
    } as unknown as DiaryEntry;
    expect(copyOfEntry(imported, "2026-12-20", "dinner")).toMatchObject({
      entryDate: "2026-12-20",
      meal: "dinner",
      kcal: 1650,
      source: "manual",
    });
  });
});

describe("history is not rewritten", () => {
  it("editing a food afterwards does not change entries already logged", async () => {
    const db = freshDb();
    const original = food();
    const logged = await createEntry(
      db,
      buildFoodEntry(original, defaultPortion(original), 1, slot),
    );

    // The food is edited later (new kcal and macros)…
    const edited = { ...original, caloriesReference: 999, protein: 50 };
    expect(edited.caloriesReference).toBe(999);

    // …but the diary keeps the copy made at log time.
    const stored = await db.diaryEntries.get(logged.id);
    expect(stored).toMatchObject({ kcal: 150, protein: 5.2 });
  });
});

describe("Recientes / Frecuentes", () => {
  function entry(id: string, foodId: string | null, createdAt: string, name = "Café"): DiaryEntry {
    return {
      ...(buildFoodEntry(
        food({ id: foodId ?? "x" }),
        defaultPortion(food()),
        1,
        slot,
      ) as DiaryEntry),
      foodId,
      name,
      id,
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
      syncedAt: null,
    };
  }

  it("lists distinct items, newest first, and counts repetitions", () => {
    const entries = [
      entry("1", "oats", "2026-12-10T08:00:00.000Z"),
      entry("2", "milk", "2026-12-11T08:00:00.000Z"),
      entry("3", "oats", "2026-12-12T08:00:00.000Z"),
      entry("4", null, "2026-12-13T08:00:00.000Z", "Tostada"),
      entry("5", "oats", "2026-12-14T08:00:00.000Z"),
    ];
    expect(recentSuggestions(entries).map((item) => item.entry.id)).toEqual(["5", "4", "2"]);
    const frequent = frequentSuggestions(entries);
    expect(frequent[0]).toMatchObject({ key: "food:oats", count: 3 });
    expect(frequent[0].entry.id).toBe("5");
  });
});

describe("saved meals", () => {
  it("saves a meal and adds it back, recalculating foods that still exist", async () => {
    const db = freshDb();
    const created = await createEntries(db, [
      buildFoodEntry(food(), defaultPortion(food()), 1, slot),
      {
        ...buildFoodEntry(food(), defaultPortion(food()), 1, slot),
        foodId: null,
        name: "Zumo",
        kcal: 90,
      },
    ]);
    const saved = await createSavedMeal(db, "Desayuno habitual", created.map(itemFromEntry));
    expect(await db.syncQueue.where("table").equals("savedMeals").count()).toBe(1);
    expect((await listSavedMeals(db)).map((meal) => meal.name)).toEqual(["Desayuno habitual"]);

    const inputs = entriesFromSavedMeal(
      saved,
      { entryDate: "2026-12-17", meal: "breakfast", entryTime: null },
      {
        foodsById: new Map([["oats", food({ caloriesReference: 400 })]]),
        recipePerServingById: new Map(),
      },
    );
    expect(inputs.map((input) => input.kcal)).toEqual([160, 90]);

    await createEntries(db, inputs);
    const nextDay = await listDayEntries(db, "2026-12-17");
    expect(sumNutrients(nextDay).kcal).toBe(250);
  });
});
