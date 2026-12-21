"use client";

import {
  Check,
  ChevronLeft,
  Minus,
  PackageSearch,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { CatalogRow } from "@/features/diary/catalog-row";
import { foodDisplayName } from "@/features/diary/from-catalog";
import type { Food } from "@/features/foods/api";
import { emptyFoodValues, FoodForm } from "@/features/foods/food-form";
import { normalizeSearch } from "@/features/foods/nutrition";
import {
  parseDecimal,
  unitLabels,
  unitValues,
  type FoodInput,
  type Unit,
} from "@/features/foods/schemas";
import { BarcodeEntry } from "@/features/scanner/barcode-entry";
import type { ScanResolution } from "@/features/scanner/lookup";
import { ShoppingApiError, type SendItem, type ShoppingItem } from "@/features/shopping/api";
import {
  formatShoppingQuantity,
  optionalShoppingQuantitySchema,
  productKey,
  recentShoppingProducts,
  shoppingNameSchema,
} from "@/features/shopping/schemas";

type Tab = "recent" | "favorites" | "foods";

const tabLabels: Record<Tab, string> = {
  recent: "Recientes",
  favorites: "Favoritos",
  foods: "Alimentos",
};

/** What the quantity step adds: a food, a recent line or a scanned product. */
interface PickTarget {
  foodId: string | null;
  name: string;
  unit: Unit;
  quantity: number | null;
}

type View =
  | { kind: "browse" }
  | { kind: "picker"; target: PickTarget }
  | { kind: "quick"; name?: string }
  | { kind: "newFood"; barcode?: string }
  | { kind: "scan" };

interface AddShoppingSheetProps {
  /** «Mis alimentos» from the local database; undefined while it opens. */
  foods: Food[] | undefined;
  /** Latest lines (archived included) for «Recientes»; undefined while loading. */
  recent: ShoppingItem[] | undefined;
  recentError?: string | null;
  /** Products still to buy (`productKey`), shown as «En la lista». */
  pendingKeys: Set<string>;
  /** Adds the lines to the list; throws on error. */
  onAdd: (items: SendItem[]) => Promise<void>;
  onCreateFood: (input: FoodInput) => Promise<Food>;
  /** Barcode lookup (It-16): my foods, then the scan history, then Open Food Facts. */
  onResolveBarcode?: (code: string) => Promise<ScanResolution>;
}

function addErrorMessage(error: unknown): string {
  return error instanceof ShoppingApiError && error.isNetworkError
    ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
    : "No se pudo añadir a la lista.";
}

const fieldClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent";

/** − / + step of the quantity: one unit, or 100 g / 100 ml. */
function quantityStep(unit: Unit): number {
  return unit === "ud" ? 1 : 100;
}

function quantityText(value: number): string {
  return String(Math.round(value * 100) / 100).replace(".", ",");
}

interface QuantityFieldsProps {
  idPrefix: string;
  quantity: string;
  unit: Unit;
  error: string | null;
  onQuantityChange: (value: string) => void;
  onUnitChange: (unit: Unit) => void;
}

/** Quantity with − / + and its unit (ud / ml / gr); empty = sin cantidad. */
function QuantityFields({
  idPrefix,
  quantity,
  unit,
  error,
  onQuantityChange,
  onUnitChange,
}: QuantityFieldsProps) {
  const step = quantityStep(unit);
  const current = parseDecimal(quantity);
  const valid = current !== null && Number.isFinite(current) && current > 0;
  const errorId = `${idPrefix}-quantity-error`;

  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium" id={`${idPrefix}-quantity-label`}>
        Cantidad
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onQuantityChange(quantityText(valid ? Math.max(step, current - step) : step))
          }
          aria-label="Menos cantidad"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-accent active:bg-surface-raised"
        >
          <Minus aria-hidden className="size-4" />
        </button>
        <input
          id={`${idPrefix}-quantity`}
          inputMode="decimal"
          autoComplete="off"
          value={quantity}
          onChange={(event) => onQuantityChange(event.target.value)}
          placeholder="Sin cantidad"
          aria-labelledby={`${idPrefix}-quantity-label`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${fieldClass} min-w-0 text-center`}
        />
        <button
          type="button"
          onClick={() => onQuantityChange(quantityText(valid ? current + step : step))}
          aria-label="Más cantidad"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-accent active:bg-surface-raised"
        >
          <Plus aria-hidden className="size-4" />
        </button>
        <label htmlFor={`${idPrefix}-unit`} className="sr-only">
          Unidad
        </label>
        <select
          id={`${idPrefix}-unit`}
          value={unit}
          onChange={(event) => onUnitChange(event.target.value as Unit)}
          className="min-h-11 shrink-0 rounded-lg border border-border bg-surface-raised px-2 text-base text-foreground outline-none focus:border-accent"
        >
          {unitValues.map((value) => (
            <option key={value} value={value}>
              {unitLabels[value]}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Checks the typed quantity; null = sin cantidad, undefined = invalid. */
function parseQuantity(
  quantity: string,
  setError: (message: string | null) => void,
): number | null | undefined {
  const parsed = optionalShoppingQuantitySchema.safeParse(quantity);
  if (!parsed.success) {
    setError(parsed.error.issues[0]?.message ?? "Cantidad no válida");
    return undefined;
  }
  setError(null);
  return parsed.data;
}

interface QuantityStepProps {
  target: PickTarget;
  onAdd: (item: SendItem) => Promise<void>;
}

/** Quantity and unit for a product (1 by default), then «Añadir a la compra». */
function QuantityStep({ target, onAdd }: QuantityStepProps) {
  const [quantity, setQuantity] = useState(
    target.quantity !== null ? quantityText(target.quantity) : "1",
  );
  const [unit, setUnit] = useState<Unit>(target.unit);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = parseQuantity(quantity, setError);
    if (value === undefined) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onAdd({
        foodId: target.foodId,
        name: target.name,
        quantity: value,
        unit: value === null ? null : unit,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" noValidate>
      <h3 className="text-lg font-semibold break-words">{target.name}</h3>
      <QuantityFields
        idPrefix="shopping-pick"
        quantity={quantity}
        unit={unit}
        error={error}
        onQuantityChange={setQuantity}
        onUnitChange={setUnit}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
      >
        {isSubmitting ? "Añadiendo…" : "Añadir a la compra"}
      </button>
    </form>
  );
}

interface QuickStepProps {
  initialName?: string;
  onAdd: (item: SendItem) => Promise<void>;
}

/**
 * «Registro rápido» de la compra: the product name and its quantity — no
 * meal, kcal, macros or time.
 */
function QuickStep({ initialName = "", onAdd }: QuickStepProps) {
  const [name, setName] = useState(initialName);
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState<Unit>("ud");
  const [nameError, setNameError] = useState<string | null>(null);
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsedName = shoppingNameSchema.safeParse(name);
    setNameError(
      parsedName.success ? null : (parsedName.error.issues[0]?.message ?? "Nombre no válido"),
    );
    const value = parseQuantity(quantity, setQuantityError);
    if (!parsedName.success || value === undefined) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onAdd({
        foodId: null,
        name: parsedName.data,
        quantity: value,
        unit: value === null ? null : unit,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="shopping-quick-name" className="text-sm font-medium">
          ¿Qué quieres comprar?
        </label>
        <input
          id="shopping-quick-name"
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Por ejemplo, papel de cocina"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "shopping-quick-error" : undefined}
          className={fieldClass}
        />
        {nameError ? (
          <p id="shopping-quick-error" role="alert" className="text-sm text-danger">
            {nameError}
          </p>
        ) : null}
      </div>
      <QuantityFields
        idPrefix="shopping-quick"
        quantity={quantity}
        unit={unit}
        error={quantityError}
        onQuantityChange={setQuantity}
        onUnitChange={setUnit}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
      >
        {isSubmitting ? "Añadiendo…" : "Añadir a la compra"}
      </button>
    </form>
  );
}

/**
 * «Añadir a la compra» sheet (It-20), like the diary's: search my foods (with
 * the barcode scanner), Recientes / Favoritos / Alimentos tabs, «Registro
 * rápido» (a name and its quantity) and «Nuevo alimento». Every way of adding
 * asks for the quantity (1 by default, − / +, ud / ml / gr; empty = sin
 * cantidad). The sheet stays open to add more.
 */
export function AddShoppingSheet({
  foods,
  recent,
  recentError,
  pendingKeys,
  onAdd,
  onCreateFood,
  onResolveBarcode,
}: AddShoppingSheetProps) {
  const [view, setView] = useState<View>({ kind: "browse" });
  const [tab, setTab] = useState<Tab>("recent");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<string | null>(null);

  const liveFoods = useMemo(
    () =>
      (foods ?? [])
        .filter((food) => food.deletedAt === null)
        .sort((a, b) => a.name.localeCompare(b.name, "es")),
    [foods],
  );
  const foodsById = useMemo(() => new Map((foods ?? []).map((food) => [food.id, food])), [foods]);
  const recentProducts = useMemo(() => recentShoppingProducts(recent ?? []), [recent]);

  /** Adds one line; back to the list with a confirmation, or an error. */
  async function add(item: SendItem) {
    if (isAdding) {
      return;
    }
    const alreadyThere = item.quantity === null && pendingKeys.has(productKey(item));
    setIsAdding(true);
    setError(null);
    setStatus(null);
    try {
      await onAdd([item]);
      setStatus(
        alreadyThere ? `«${item.name}» ya estaba en la lista` : `«${item.name}» añadido a la lista`,
      );
      setView({ kind: "browse" });
    } catch (caught) {
      setError(addErrorMessage(caught));
    } finally {
      setIsAdding(false);
    }
  }

  function foodTarget(food: Food): PickTarget {
    // Shopping counts packs by default (1 ud); gr / ml are one tap away.
    return { foodId: food.id, name: foodDisplayName(food), unit: "ud", quantity: null };
  }

  function openPicker(target: PickTarget) {
    setStatus(null);
    setError(null);
    setView({ kind: "picker", target });
  }

  /** A scanned code opens the quantity step: my food if it has the code, else the product. */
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
        openPicker(foodTarget(resolution.food));
        return;
      }
      const { record } = resolution;
      const linked = record.foodId ? foodsById.get(record.foodId) : undefined;
      if (linked && linked.deletedAt === null) {
        openPicker(foodTarget(linked));
        return;
      }
      openPicker({
        foodId: null,
        name: record.brand ? `${record.name} (${record.brand})` : record.name,
        unit: "ud",
        quantity: null,
      });
    } catch (caught) {
      setScanError(caught instanceof Error ? caught.message : "No se pudo buscar el producto.");
    } finally {
      setScanBusy(false);
    }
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

  const errorBox = error ? (
    <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
      {error}
    </p>
  ) : null;

  if (view.kind === "picker") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        {errorBox}
        <QuantityStep target={view.target} onAdd={add} />
      </div>
    );
  }

  if (view.kind === "quick") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        {errorBox}
        <QuickStep initialName={view.name} onAdd={add} />
      </div>
    );
  }

  if (view.kind === "newFood") {
    return (
      <div className="flex flex-col gap-2">
        {backButton()}
        <FoodForm
          initial={view.barcode ? { ...emptyFoodValues(), barcode: view.barcode } : undefined}
          submitLabel="Crear y elegir cantidad"
          submittingLabel="Creando…"
          onSubmit={async (input) => {
            const food = await onCreateFood(input);
            openPicker(foodTarget(food));
          }}
        />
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
            <button
              type="button"
              onClick={() => setView({ kind: "quick" })}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium"
            >
              <Zap aria-hidden className="size-4 text-accent" />
              Apuntar solo el nombre
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  // Browse: search or tabs.
  const normalized = normalizeSearch(query);
  const matches = (text: string) => normalizeSearch(text).includes(normalized);
  const foodResults = normalized
    ? liveFoods.filter((food) => matches(`${food.name} ${food.brand ?? ""}`)).slice(0, 30)
    : [];
  // Products added by hand (no food) also show up when searching.
  const recentResults = normalized
    ? recentProducts.filter((row) => row.foodId === null && matches(row.name))
    : [];
  const favorites = liveFoods.filter((food) => food.isFavorite);

  function pendingDetail(key: string, fallback: string): string {
    return pendingKeys.has(key) ? "En la lista" : fallback;
  }

  function foodRow(food: Food) {
    const target = foodTarget(food);
    return (
      <CatalogRow
        key={food.id}
        title={target.name}
        detail={pendingDetail(productKey(target), "Toca para elegir la cantidad")}
        onOpen={() => openPicker(target)}
        onQuickAdd={() => openPicker(target)}
        quickAddLabel={`Añadir ${target.name} a la compra`}
      />
    );
  }

  function recentRow(row: ShoppingItem) {
    const food = row.foodId ? foodsById.get(row.foodId) : undefined;
    const name = food ? foodDisplayName(food) : row.name;
    const last = formatShoppingQuantity(row);
    const target: PickTarget = {
      foodId: row.foodId,
      name,
      unit: row.unit ?? "ud",
      quantity: row.quantity,
    };
    return (
      <CatalogRow
        key={row.id}
        title={name}
        detail={pendingDetail(productKey(row), last ? `La última vez: ${last}` : "Sin cantidad")}
        onOpen={() => openPicker(target)}
        onQuickAdd={() => openPicker(target)}
        quickAddLabel={`Añadir ${name} a la compra otra vez`}
      />
    );
  }

  function emptyText(text: string) {
    return <p className="py-4 text-center text-sm text-muted">{text}</p>;
  }

  function tabContent() {
    if (tab === "recent") {
      if (recent === undefined) {
        return recentError ? (
          <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
            {recentError}
          </p>
        ) : (
          emptyText("Cargando lo último que has comprado…")
        );
      }
      return recentProducts.length > 0 ? (
        <ul>{recentProducts.map(recentRow)}</ul>
      ) : (
        emptyText("Aún no hay nada aquí: lo que añadas a la lista aparecerá para repetirlo.")
      );
    }
    if (tab === "favorites") {
      return favorites.length > 0 ? (
        <ul>{favorites.map(foodRow)}</ul>
      ) : (
        emptyText("Marca alimentos con la estrella en «Mis alimentos» para verlos aquí.")
      );
    }
    if (foods === undefined) {
      return emptyText("Cargando tus alimentos…");
    }
    return liveFoods.length > 0 ? (
      <ul>{liveFoods.map(foodRow)}</ul>
    ) : (
      emptyText("Aún no tienes alimentos. Crea uno con «Nuevo alimento».")
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 focus-within:border-accent">
        <Search aria-hidden className="size-4 text-muted" />
        <label htmlFor="shopping-search" className="sr-only">
          Buscar alimentos para la compra
        </label>
        <input
          id="shopping-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar alimentos"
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
          onClick={() => {
            setStatus(null);
            setError(null);
            setView({ kind: "quick" });
          }}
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

      {status ? (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm">
          <Check aria-hidden className="size-4 shrink-0 text-success" />
          {status}
        </p>
      ) : null}
      {errorBox}

      {normalized ? (
        <div className="flex flex-col gap-4">
          {[
            { title: "Mis alimentos", rows: foodResults.map(foodRow) },
            { title: "Recientes", rows: recentResults.map(recentRow) },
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
          {foodResults.length + recentResults.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <p className="text-sm text-muted">Sin resultados.</p>
              <button
                type="button"
                onClick={() => {
                  setStatus(null);
                  setError(null);
                  setView({ kind: "quick", name: query.trim().slice(0, 100) });
                }}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium disabled:opacity-60"
              >
                <Plus aria-hidden className="size-4 text-accent" />
                Añadir «{query.trim()}» a la compra
              </button>
            </div>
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
            {tabContent()}
          </div>
        </>
      )}
    </div>
  );
}
