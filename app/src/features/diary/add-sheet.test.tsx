import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_FOOD_NUTRITION, type Food } from "@/features/foods/api";
import { AddSheet } from "@/features/diary/add-sheet";
import type { SavedMeal } from "@/features/diary/saved-meals";
import type { DiaryEntry } from "@/features/diary/schemas";
import type { ScanResolution } from "@/features/scanner/lookup";
import type { ScanRecord } from "@/features/scanner/history";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const oats: Food = {
  id: "oats",
  name: "Avena",
  unit: "gr",
  caloriesReference: 375,
  caloriesPending: false,
  deletedAt: null,
  ...EMPTY_FOOD_NUTRITION,
  servingSize: 40,
  fat: 7,
  carbs: 60,
  protein: 13,
  isFavorite: true,
};

const yogurt: Food = {
  ...oats,
  id: "yogurt",
  name: "Yogur natural",
  unit: "ud",
  caloriesReference: 60,
  servingSize: null,
  fat: 3,
  carbs: 5,
  protein: 4,
  isFavorite: false,
};

const pastEntry: DiaryEntry = {
  id: "e1",
  entryDate: "2026-12-15",
  meal: "breakfast",
  foodId: "yogurt",
  recipeId: null,
  name: "Yogur natural",
  quantity: 2,
  unit: "ud",
  servings: 2,
  kcal: 120,
  fat: 6,
  satFat: null,
  carbs: 10,
  sugar: null,
  fiber: null,
  protein: 8,
  salt: null,
  entryTime: "08:00",
  note: null,
  source: "manual",
  createdAt: "2026-12-15T08:00:00.000Z",
  updatedAt: "2026-12-15T08:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};

const savedMeal: SavedMeal = {
  id: "m1",
  name: "Desayuno de siempre",
  items: [
    {
      foodId: "oats",
      recipeId: null,
      name: "Avena",
      quantity: 40,
      unit: "gr",
      servings: 1,
      kcal: 150,
      fat: 2.8,
      satFat: null,
      carbs: 24,
      sugar: null,
      fiber: null,
      protein: 5.2,
      salt: null,
    },
  ],
  createdAt: "2026-12-15T08:00:00.000Z",
  updatedAt: "2026-12-15T08:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};

const scannedCookies: ScanRecord = {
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
  ingredients: null,
  additives: [],
  imageUrl: null,
  foodId: null,
  firstScannedAt: "2026-12-17T10:00:00.000Z",
  lastScannedAt: "2026-12-17T10:00:00.000Z",
  scanCount: 1,
  fetchedAt: "2026-12-17T10:00:00.000Z",
};

function renderSheet(onResolveBarcode?: (code: string) => Promise<ScanResolution>) {
  const onAddEntries = vi.fn().mockResolvedValue(undefined);
  render(
    <AddSheet
      date="2026-12-16"
      meal="breakfast"
      defaultTime="08:30"
      foods={[oats, yogurt]}
      recipes={[]}
      savedMeals={[savedMeal]}
      history={[pastEntry]}
      onAddEntries={onAddEntries}
      onQuickLog={vi.fn()}
      onCreateFood={vi.fn()}
      onResolveBarcode={onResolveBarcode}
    />,
  );
  return onAddEntries;
}

describe("AddSheet · barcode (It-16)", () => {
  it("hides the scan button without a resolver", () => {
    renderSheet();
    expect(
      screen.queryByRole("button", { name: "Escanear código de barras" }),
    ).not.toBeInTheDocument();
  });

  it("a typed code opens the portion picker and logs the product without a food", async () => {
    const resolve = vi.fn(
      async (): Promise<ScanResolution> => ({
        kind: "product",
        record: scannedCookies,
        fromHistory: false,
      }),
    );
    const onAddEntries = renderSheet(resolve);
    await userEvent.click(screen.getByRole("button", { name: "Escanear código de barras" }));
    await userEvent.type(screen.getByLabelText("Código de barras"), "8400000000017");
    await userEvent.click(screen.getByRole("button", { name: "Buscar código" }));
    expect(resolve).toHaveBeenCalledWith("8400000000017");
    expect(
      await screen.findByRole("heading", { name: "Galletas integrales (Marca Ficticia)" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Añadir" }));
    expect(onAddEntries).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: null, meal: "breakfast", quantity: 30, kcal: 135 }),
    ]);
  });

  it("a code of my own food opens that food", async () => {
    const resolve = vi.fn(
      async (): Promise<ScanResolution> => ({ kind: "food", food: oats, record: null }),
    );
    renderSheet(resolve);
    await userEvent.click(screen.getByRole("button", { name: "Escanear código de barras" }));
    await userEvent.type(screen.getByLabelText("Código de barras"), "12345678");
    await userEvent.click(screen.getByRole("button", { name: "Buscar código" }));
    expect(await screen.findByRole("heading", { name: "Avena" })).toBeInTheDocument();
  });

  it("offers to create the food when Open Food Facts does not have it", async () => {
    const resolve = vi.fn(
      async (): Promise<ScanResolution> => ({ kind: "not_found", barcode: "12345678" }),
    );
    renderSheet(resolve);
    await userEvent.click(screen.getByRole("button", { name: "Escanear código de barras" }));
    await userEvent.type(screen.getByLabelText("Código de barras"), "12345678");
    await userEvent.click(screen.getByRole("button", { name: "Buscar código" }));
    expect(await screen.findByText(/no está en Open Food Facts/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Crear alimento con este código" }));
    expect(screen.getByLabelText("Código de barras (opcional)")).toHaveValue("12345678");
  });
});

describe("AddSheet", () => {
  it("repeats a recent item with one tap on its +", async () => {
    const onAddEntries = renderSheet();
    await userEvent.click(screen.getByRole("button", { name: "Añadir Yogur natural otra vez" }));
    expect(onAddEntries).toHaveBeenCalledWith([
      expect.objectContaining({
        entryDate: "2026-12-16",
        meal: "breakfast",
        foodId: "yogurt",
        quantity: 2,
        kcal: 120,
        entryTime: "08:30",
      }),
    ]);
  });

  it("lists favorites and adds the default portion", async () => {
    const onAddEntries = renderSheet();
    await userEvent.click(screen.getByRole("tab", { name: "Favoritos" }));
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Avena")).toBeInTheDocument();
    expect(within(panel).queryByText("Yogur natural")).not.toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: /Añadir Avena/ }));
    expect(onAddEntries).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: "oats", quantity: 40, kcal: 150 }),
    ]);
  });

  it("searches foods and saved meals, ignoring accents", async () => {
    renderSheet();
    await userEvent.type(screen.getByLabelText(/Buscar alimentos/), "yogur");
    expect(screen.getByRole("region", { name: "Mis alimentos" })).toHaveTextContent(
      "Yogur natural",
    );
    await userEvent.clear(screen.getByLabelText(/Buscar alimentos/));
    await userEvent.type(screen.getByLabelText(/Buscar alimentos/), "desayuno de SIEMPRE");
    expect(screen.getByRole("region", { name: "Comidas guardadas" })).toHaveTextContent(
      "Desayuno de siempre",
    );
  });

  it("adds a whole saved meal with one tap", async () => {
    const onAddEntries = renderSheet();
    await userEvent.click(
      screen.getByRole("button", { name: "Añadir la comida Desayuno de siempre" }),
    );
    expect(onAddEntries).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: "oats", kcal: 150 }),
    ]);
  });

  it("opens the portion picker and recalculates live before adding", async () => {
    const onAddEntries = renderSheet();
    await userEvent.click(screen.getByRole("tab", { name: "Favoritos" }));
    await userEvent.click(screen.getByRole("button", { name: /^Avena/ }));

    expect(screen.getByLabelText("Ración")).toHaveValue("serving");
    const count = screen.getByLabelText("Cantidad");
    await userEvent.clear(count);
    await userEvent.type(count, "2");
    expect(screen.getByRole("region", { name: "Valores de esta ración" })).toHaveTextContent("300");

    await userEvent.selectOptions(screen.getByLabelText("Ración"), "hundred");
    expect(screen.getByRole("region", { name: "Valores de esta ración" })).toHaveTextContent("750");

    await userEvent.click(screen.getByRole("button", { name: "Añadir" }));
    expect(onAddEntries).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: "oats", quantity: 200, servings: 2, kcal: 750 }),
    ]);
  });
});
