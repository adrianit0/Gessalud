"use client";

import { ChevronLeft, PackageSearch, Plus, ScanBarcode, Search, Star, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import type { Food } from "@/features/foods/api";
import { emptyFoodValues, FoodForm } from "@/features/foods/food-form";
import {
  defaultPortion,
  formatAmount,
  normalizeSearch,
  recipeNutrientsPerServing,
  unitShortLabels,
} from "@/features/foods/nutrition";
import type { FoodInput } from "@/features/foods/schemas";
import type { Recipe } from "@/features/recipes/api";
import { EntryForm, type EntryFormResult } from "@/features/diary/entry-form";
import {
  buildFoodEntry,
  buildRecipeEntry,
  foodDisplayName,
  repeatEntry,
} from "@/features/diary/from-catalog";
import { formatKcalValue, sumNutrients } from "@/features/diary/nutrition";
import { PortionPicker, type PickerTarget } from "@/features/diary/portion-picker";
import { entriesFromSavedMeal, type SavedMeal } from "@/features/diary/saved-meals";
import {
  entryUnitLabels,
  type DiaryEntry,
  type Meal,
  type NewEntryInput,
  type Nutrients,
} from "@/features/diary/schemas";
import {
  frequentSuggestions,
  recentSuggestions,
  type Suggestion,
} from "@/features/diary/suggestions";
import { BarcodeEntry } from "@/features/scanner/barcode-entry";
import type { ScanResolution } from "@/features/scanner/lookup";

type Tab = "recent" | "frequent" | "favorites";

type View =
  | { kind: "browse" }
  | { kind: "picker"; target: PickerTarget }
  | { kind: "saved"; meal: SavedMeal }
  | { kind: "quick" }
  | { kind: "newFood"; barcode?: string }
  | { kind: "scan" };

interface AddSheetProps {
  date: string;
  meal: Meal;
  defaultTime: string;
  /** Catalog from the local database; undefined while it opens. */
  foods: Food[] | undefined;
  recipes: Recipe[] | undefined;
  savedMeals: SavedMeal[];
  /** Recent diary entries (last 90 days) for Recientes / Frecuentes. */
  history: DiaryEntry[];
  onAddEntries: (inputs: NewEntryInput[]) => Promise<void>;
  onQuickLog: (result: EntryFormResult) => Promise<void>;
  onCreateFood: (input: FoodInput) => Promise<Food>;
  /** Barcode lookup (It-16): my foods, then the scan history, then Open Food Facts. */
  onResolveBarcode?: (code: string) => Promise<ScanResolution>;
}

const tabLabels: Record<Tab, string> = {
  recent: "Recientes",
  frequent: "Frecuentes",
  favorites: "Favoritos",
};

function entryDetail(entry: DiaryEntry): string {
  const amount =
    entry.quantity !== null
      ? `${formatAmount(entry.quantity)} ${
          entry.unit === "gr" || entry.unit === "ml" || entry.unit === "ud"
            ? unitShortLabels[entry.unit]
            : entryUnitLabels[entry.unit ?? "ud"]
        } · `
      : "";
  return `${amount}${formatKcalValue(entry.kcal)} kcal`;
}

interface RowProps {
  title: string;
  detail: string;
  onOpen?: () => void;
  onQuickAdd: () => void;
  quickAddLabel: string;
}

/** List row: tap opens the detail; the "+" adds right away (≤ 3 taps in total). */
function Row({ title, detail, onOpen, onQuickAdd, quickAddLabel }: RowProps) {
  return (
    <li className="flex items-center gap-2 border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onOpen ?? onQuickAdd}
        className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 text-left"
      >
        <span className="truncate text-sm font-medium">{title}</span>
        <span className="text-xs text-muted">{detail}</span>
      </button>
      <button
        type="button"
        onClick={onQuickAdd}
        aria-label={quickAddLabel}
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-accent active:bg-surface-raised"
      >
        <Plus aria-hidden className="size-5" />
      </button>
    </li>
  );
}

/**
 * "Añadir" sheet (It-9): search my foods, saved meals and recipes, with
 * Recientes / Frecuentes / Favoritos tabs; pick a portion with live values;
 * add a saved meal in one tap; quick log or create a food on the way.
 */
export function AddSheet({
  date,
  meal,
  defaultTime,
  foods,
  recipes,
  savedMeals,
  history,
  onAddEntries,
  onQuickLog,
  onCreateFood,
  onResolveBarcode,
}: AddSheetProps) {
  const [view, setView] = useState<View>({ kind: "browse" });
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("recent");
  const [query, setQuery] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const foodsById = useMemo(() => new Map((foods ?? []).map((food) => [food.id, food])), [foods]);
  const recipePerServing = useMemo(() => {
    const map = new Map<string, Nutrients & { complete: boolean }>();
    for (const recipe of recipes ?? []) {
      map.set(recipe.id, recipeNutrientsPerServing(recipe, foodsById));
    }
    return map;
  }, [recipes, foodsById]);

  const slot = { entryDate: date, meal, entryTime: defaultTime || null };
  const liveFoods = (foods ?? []).filter((food) => food.deletedAt === null);
  const finishedRecipes = (recipes ?? []).filter((recipe) => !recipe.isDraft);

  async function add(inputs: NewEntryInput[]) {
    if (isAdding || inputs.length === 0) {
      return;
    }
    setIsAdding(true);
    try {
      await onAddEntries(inputs);
    } finally {
      setIsAdding(false);
    }
  }

  function openFood(food: Food) {
    setView({ kind: "picker", target: { kind: "food", food } });
  }

  /** A scanned code opens the portion picker: my food if it has the code, else the product. */
  async function handleScanCode(code: string) {
    if (!onResolveBarcode) {
      return;
    }
    setScanBusy(true);
    setScanError(null);
    setNotFound(null);
    try {
      const resolution = await onResolveBarcode(code);
      if (resolution.kind === "not_found") {
        setNotFound(resolution.barcode);
        return;
      }
      if (resolution.kind === "food") {
        openFood(resolution.food);
        return;
      }
      const linked = resolution.record.foodId ? foodsById.get(resolution.record.foodId) : undefined;
      if (linked && linked.deletedAt === null) {
        openFood(linked);
        return;
      }
      setView({ kind: "picker", target: { kind: "scan", product: resolution.record } });
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "No se pudo buscar el producto.");
    } finally {
      setScanBusy(false);
    }
  }

  function openRecipe(recipe: Recipe) {
    const perServing = recipePerServing.get(recipe.id);
    if (perServing) {
      setView({ kind: "picker", target: { kind: "recipe", recipe, perServing } });
    }
  }

  function quickAddFood(food: Food) {
    void add([buildFoodEntry(food, defaultPortion(food), 1, slot)]);
  }

  function quickAddRecipe(recipe: Recipe) {
    const perServing = recipePerServing.get(recipe.id);
    if (perServing) {
      void add([buildRecipeEntry(recipe, perServing, 1, slot)]);
    }
  }

  function addSavedMeal(savedMeal: SavedMeal) {
    void add(
      entriesFromSavedMeal(savedMeal, slot, {
        foodsById,
        recipePerServingById: recipePerServing,
      }),
    );
  }

  function suggestionRow(suggestion: Suggestion) {
    const { entry } = suggestion;
    const food = entry.foodId ? foodsById.get(entry.foodId) : undefined;
    const recipe = entry.recipeId
      ? (recipes ?? []).find((item) => item.id === entry.recipeId)
      : undefined;
    const title = food ? foodDisplayName(food) : (entry.name ?? recipe?.name ?? "Registro rápido");
    const repeat = () =>
      void add([
        repeatEntry(entry, slot, {
          food,
          recipePerServing: recipe ? recipePerServing.get(recipe.id) : undefined,
        }),
      ]);
    return (
      <Row
        key={suggestion.key}
        title={title}
        detail={
          tab === "frequent"
            ? `${entryDetail(entry)} · ${suggestion.count} ${suggestion.count === 1 ? "vez" : "veces"}`
            : entryDetail(entry)
        }
        onOpen={
          food && food.deletedAt === null
            ? () => openFood(food)
            : recipe
              ? () => openRecipe(recipe)
              : undefined
        }
        onQuickAdd={repeat}
        quickAddLabel={`Añadir ${title} otra vez`}
      />
    );
  }

  function backButton() {
    return (
      <button
        type="button"
        onClick={() => setView({ kind: "browse" })}
        className="flex min-h-11 items-center gap-1 self-start text-sm font-medium text-accent"
      >
        <ChevronLeft aria-hidden className="size-4" />
        Volver
      </button>
    );
  }

  if (view.kind === "picker") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        <PortionPicker
          target={view.target}
          date={date}
          initialMeal={meal}
          defaultTime={defaultTime}
          onAdd={(input) => add([input])}
        />
      </div>
    );
  }

  if (view.kind === "saved") {
    const totals = sumNutrients(view.meal.items.map((item) => ({ ...item, deletedAt: null })));
    return (
      <div className="flex flex-col gap-3">
        {backButton()}
        <h3 className="text-lg font-semibold">{view.meal.name}</h3>
        <ul className="rounded-xl border border-border">
          {view.meal.items.map((item, index) => (
            <li
              key={index}
              className="flex justify-between gap-3 border-b border-border px-3 py-2 text-sm last:border-b-0"
            >
              <span className="truncate">{item.name ?? "Registro rápido"}</span>
              <span className="shrink-0 text-muted">{formatKcalValue(item.kcal)} kcal</span>
            </li>
          ))}
        </ul>
        <p className="text-sm">
          Total: <span className="font-semibold">{formatKcalValue(totals.kcal)} kcal</span>
        </p>
        <button
          type="button"
          disabled={isAdding}
          onClick={() => addSavedMeal(view.meal)}
          className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
        >
          {isAdding ? "Añadiendo…" : `Añadir comida (${view.meal.items.length})`}
        </button>
      </div>
    );
  }

  if (view.kind === "quick") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        <EntryForm initialMeal={meal} defaultTime={defaultTime} onSubmit={onQuickLog} />
      </div>
    );
  }

  if (view.kind === "scan") {
    return (
      <div className="flex flex-col gap-3">
        {backButton()}
        <BarcodeEntry
          onCode={(code) => void handleScanCode(code)}
          busy={scanBusy}
          scanRequest={1}
        />
        {scanBusy ? (
          <p role="status" className="text-sm text-muted">
            Buscando el producto…
          </p>
        ) : null}
        {scanError ? (
          <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
            {scanError}
          </p>
        ) : null}
        {notFound ? (
          <div className="flex flex-col gap-2 rounded-lg bg-warning/10 p-3">
            <p className="flex gap-2 text-sm">
              <PackageSearch aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              El código {notFound} no está en Open Food Facts.
            </p>
            <button
              type="button"
              onClick={() => setView({ kind: "newFood", barcode: notFound })}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
            >
              <Plus aria-hidden className="size-4 text-accent" />
              Crear alimento con este código
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  if (view.kind === "newFood") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        <FoodForm
          initial={view.barcode ? { ...emptyFoodValues(), barcode: view.barcode } : undefined}
          submitLabel="Crear y elegir ración"
          submittingLabel="Creando…"
          onSubmit={async (input) => {
            const food = await onCreateFood(input);
            openFood(food);
          }}
        />
      </div>
    );
  }

  // Browse: search or tabs.
  const normalized = normalizeSearch(query);
  const matches = (text: string) => normalizeSearch(text).includes(normalized);
  const foodResults = normalized
    ? liveFoods.filter((food) => matches(`${food.name} ${food.brand ?? ""}`)).slice(0, 30)
    : [];
  const savedResults = normalized ? savedMeals.filter((item) => matches(item.name)) : [];
  const recipeResults = normalized
    ? finishedRecipes.filter((recipe) => matches(recipe.name)).slice(0, 30)
    : [];
  const favorites = liveFoods
    .filter((food) => food.isFavorite)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const suggestions =
    tab === "recent"
      ? recentSuggestions(history)
      : tab === "frequent"
        ? frequentSuggestions(history)
        : [];

  function foodRow(food: Food) {
    const portion = defaultPortion(food);
    const values = buildFoodEntry(food, portion, 1, slot);
    return (
      <Row
        key={food.id}
        title={foodDisplayName(food)}
        detail={`${portion.label} · ${formatKcalValue(values.kcal)} kcal`}
        onOpen={() => openFood(food)}
        onQuickAdd={() => quickAddFood(food)}
        quickAddLabel={`Añadir ${food.name} (${portion.label})`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 focus-within:border-accent">
        <Search aria-hidden className="size-4 text-muted" />
        <label htmlFor="add-search" className="sr-only">
          Buscar alimentos, comidas guardadas y recetas
        </label>
        <input
          id="add-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar alimentos, comidas o recetas"
          className="min-h-11 flex-1 bg-transparent text-base text-foreground outline-none"
        />
        {onResolveBarcode ? (
          <button
            type="button"
            onClick={() => {
              setScanError(null);
              setNotFound(null);
              setView({ kind: "scan" });
            }}
            aria-label="Escanear código de barras"
            className="-mr-2 flex size-11 shrink-0 items-center justify-center text-accent"
          >
            <ScanBarcode aria-hidden className="size-5" />
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setView({ kind: "quick" })}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
        >
          <Zap aria-hidden className="size-4 text-accent" />
          Registro rápido
        </button>
        <button
          type="button"
          onClick={() => setView({ kind: "newFood" })}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
        >
          <Plus aria-hidden className="size-4 text-accent" />
          Nuevo alimento
        </button>
      </div>

      {normalized ? (
        <div className="flex flex-col gap-4">
          {[
            { title: "Mis alimentos", rows: foodResults.map(foodRow) },
            {
              title: "Comidas guardadas",
              rows: savedResults.map((item) => (
                <Row
                  key={item.id}
                  title={item.name}
                  detail={`${item.items.length} alimentos · ${formatKcalValue(
                    sumNutrients(item.items.map((value) => ({ ...value, deletedAt: null }))).kcal,
                  )} kcal`}
                  onOpen={() => setView({ kind: "saved", meal: item })}
                  onQuickAdd={() => addSavedMeal(item)}
                  quickAddLabel={`Añadir la comida ${item.name}`}
                />
              )),
            },
            {
              title: "Recetas",
              rows: recipeResults.map((recipe) => (
                <Row
                  key={recipe.id}
                  title={recipe.name}
                  detail={`Ración · ${formatKcalValue(recipePerServing.get(recipe.id)?.kcal ?? 0)} kcal`}
                  onOpen={() => openRecipe(recipe)}
                  onQuickAdd={() => quickAddRecipe(recipe)}
                  quickAddLabel={`Añadir una ración de ${recipe.name}`}
                />
              )),
            },
          ]
            .filter((group) => group.rows.length > 0)
            .map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                  {group.title}
                </h3>
                <ul>{group.rows}</ul>
              </section>
            ))}
          {foodResults.length + savedResults.length + recipeResults.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">
              Sin resultados. Prueba con el registro rápido o crea un alimento nuevo.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Sugerencias" className="grid grid-cols-3 gap-1">
            {(Object.keys(tabLabels) as Tab[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`min-h-11 rounded-lg text-sm font-medium ${
                  tab === value ? "bg-surface-raised text-foreground" : "text-muted"
                }`}
              >
                {value === "favorites" ? (
                  <Star aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
                ) : null}
                {tabLabels[value]}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={tabLabels[tab]}>
            {tab === "favorites" ? (
              favorites.length > 0 ? (
                <ul>{favorites.map(foodRow)}</ul>
              ) : (
                <p className="py-4 text-center text-sm text-muted">
                  Marca alimentos con la estrella en &ldquo;Mis alimentos&rdquo; para verlos aquí.
                </p>
              )
            ) : suggestions.length > 0 ? (
              <ul>{suggestions.map(suggestionRow)}</ul>
            ) : (
              <p className="py-4 text-center text-sm text-muted">
                Aún no hay nada aquí: lo que registres aparecerá para repetirlo con un toque.
              </p>
            )}
          </div>
        </>
      )}

      {savedMeals.length > 0 && !normalized ? (
        <section aria-label="Comidas guardadas">
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
            Comidas guardadas
          </h3>
          <ul>
            {savedMeals.map((item) => (
              <Row
                key={item.id}
                title={item.name}
                detail={`${item.items.length} alimentos`}
                onOpen={() => setView({ kind: "saved", meal: item })}
                onQuickAdd={() => addSavedMeal(item)}
                quickAddLabel={`Añadir la comida ${item.name}`}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
