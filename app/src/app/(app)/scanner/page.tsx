"use client";

import { ChevronLeft, CircleCheck, PackageSearch, Plus } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { PortionPicker, type PickerTarget } from "@/features/diary/portion-picker";
import {
  clearQuickAdd,
  mealForTime,
  peekQuickAdd,
  subscribeQuickAdd,
} from "@/features/diary/quick-add";
import { createEntries } from "@/features/diary/repository";
import { mealLabels, type NewEntryInput } from "@/features/diary/schemas";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useFoods } from "@/features/diary/local-hooks";
import type { Food } from "@/features/foods/api";
import { emptyFoodValues, FoodForm, valuesFromFood } from "@/features/foods/food-form";
import { createFood, updateFood } from "@/features/foods/repository";
import { unitOptionLabels, type FoodInput } from "@/features/foods/schemas";
import { BarcodeEntry } from "@/features/scanner/barcode-entry";
import {
  clearScanHistory,
  listScanHistory,
  removeScannedProduct,
} from "@/features/scanner/history";
import { refreshProduct, resolveBarcode, type ScanResolution } from "@/features/scanner/lookup";
import { ProductLookupError } from "@/features/scanner/product";
import { ProductDetails } from "@/features/scanner/product-details";
import { ScanHistoryList } from "@/features/scanner/scan-history-list";
import { moveToMyFoods } from "@/features/scanner/to-food";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";
import { currentTimeHhmm, todayIsoDate } from "@/lib/dates";

type View =
  | { kind: "home" }
  | { kind: "product"; barcode: string }
  | { kind: "add"; target: PickerTarget; back: View }
  | { kind: "editFood"; food: Food; back: View }
  | { kind: "newFood"; barcode: string };

/**
 * "Escáner" (It-16, spec escaner-codigo-barras.md): scan or type a barcode,
 * see the product from Open Food Facts, keep it in a device-only history,
 * log it in today's diary or move it to "Mis alimentos" in one tap.
 */
export default function ScannerPage() {
  const { db, requestSync, refresh } = useLocalData();
  const foods = useFoods();
  const history = useLiveQuery(() => listScanHistory(db), [db]);
  useRegisterPageRefresh(refresh);

  const [view, setView] = useState<View>({ kind: "home" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // "+" → Escanear opens the camera on arrival and when the page is open.
  const [scanRequest, setScanRequest] = useState(() => (peekQuickAdd() === "scan" ? 1 : 0));

  useEffect(() => {
    if (peekQuickAdd() === "scan") {
      clearQuickAdd();
    }
    return subscribeQuickAdd((kind) => {
      if (kind !== "scan") {
        return;
      }
      clearQuickAdd();
      setView({ kind: "home" });
      setScanRequest((value) => value + 1);
    });
  }, []);

  const liveFoods = (foods ?? []).filter((food) => food.deletedAt === null);
  const foodsById = new Map(liveFoods.map((food) => [food.id, food]));
  const linkedFoodOf = (foodId: string | null) => (foodId ? (foodsById.get(foodId) ?? null) : null);
  const linkedBarcodes = new Set(
    (history ?? [])
      .filter((record) => linkedFoodOf(record.foodId) !== null)
      .map((record) => record.barcode),
  );

  function show(resolution: ScanResolution) {
    if (resolution.kind === "not_found") {
      setNotFound(resolution.barcode);
      setView({ kind: "home" });
      return;
    }
    if (resolution.kind === "food" && !resolution.record) {
      // Created by hand with its barcode: nothing from Open Food Facts to show.
      setView({
        kind: "add",
        target: { kind: "food", food: resolution.food },
        back: { kind: "home" },
      });
      return;
    }
    const barcode =
      resolution.kind === "food" ? resolution.food.barcode! : resolution.record.barcode;
    setView({ kind: "product", barcode });
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    setNotFound(null);
    try {
      await task();
    } catch (cause) {
      setError(
        cause instanceof ProductLookupError || cause instanceof Error
          ? cause.message
          : "Algo ha fallado. Inténtalo de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleCode(code: string) {
    void run(async () => show(await resolveBarcode(db, code)));
  }

  async function handleAdd(input: NewEntryInput) {
    await createEntries(db, [input]);
    void requestSync();
    setNotice(`Añadido a ${mealLabels[input.meal]} de hoy: ${input.name ?? "producto"}.`);
    setView(view.kind === "add" ? view.back : { kind: "home" });
  }

  async function handleSaveFood(food: Food, input: FoodInput, back: View) {
    await updateFood(db, food.id, input);
    void requestSync();
    setNotice("Alimento guardado.");
    setView(back);
  }

  async function handleCreateFood(input: FoodInput) {
    const food = await createFood(db, input);
    void requestSync();
    setNotice(`«${food.name}» creado en Mis alimentos.`);
    setView({ kind: "add", target: { kind: "food", food }, back: { kind: "home" } });
  }

  function backButton(to: View, label = "Volver") {
    return (
      <button
        type="button"
        onClick={() => {
          setError(null);
          setView(to);
        }}
        className="flex min-h-11 items-center gap-1 self-start text-sm font-medium text-accent"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {label}
      </button>
    );
  }

  const messages = (
    <>
      {notice ? (
        <p role="status" className="flex gap-2 rounded-lg bg-success/10 p-3 text-sm text-success">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </>
  );

  if (view.kind === "add") {
    return (
      <div className="flex flex-1 flex-col gap-3 p-4">
        {backButton(view.back)}
        <section className="rounded-xl border border-border bg-surface p-4">
          {view.target.kind === "food" ? (
            <p className="mb-2 text-xs font-medium text-success">En Mis alimentos</p>
          ) : null}
          <PortionPicker
            target={view.target}
            date={todayIsoDate()}
            initialMeal={mealForTime(currentTimeHhmm())}
            defaultTime={currentTimeHhmm()}
            onAdd={handleAdd}
          />
        </section>
      </div>
    );
  }

  if (view.kind === "editFood") {
    return (
      <div className="flex flex-1 flex-col gap-3 p-4">
        {backButton(view.back)}
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar alimento</h2>
          <p className="mt-1 text-xs text-muted">
            {unitOptionLabels[view.food.unit]} · Los días ya registrados no cambian al editarlo.
          </p>
          <div className="mt-3">
            <FoodForm
              key={view.food.id}
              initial={valuesFromFood(view.food)}
              lockUnit
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={(input) => handleSaveFood(view.food, input, view.back)}
              onCancel={() => setView(view.back)}
            />
          </div>
        </section>
      </div>
    );
  }

  if (view.kind === "newFood") {
    return (
      <div className="flex flex-1 flex-col gap-3 p-4">
        {backButton({ kind: "home" })}
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Nuevo alimento</h2>
          <p className="mt-1 text-xs text-muted">
            Copia los valores de la etiqueta. Al volver a escanear este código se abrirá este
            alimento.
          </p>
          <div className="mt-3">
            <FoodForm
              initial={{ ...emptyFoodValues(), barcode: view.barcode }}
              submitLabel="Crear alimento"
              submittingLabel="Creando…"
              onSubmit={handleCreateFood}
              onCancel={() => setView({ kind: "home" })}
            />
          </div>
        </section>
      </div>
    );
  }

  if (view.kind === "product") {
    const record = history?.find((item) => item.barcode === view.barcode);
    if (!record) {
      return (
        <div className="flex flex-1 flex-col gap-3 p-4">
          {backButton({ kind: "home" })}
          <p className="text-sm text-muted">Este producto ya no está en el histórico.</p>
        </div>
      );
    }
    const linkedFood = linkedFoodOf(record.foodId);
    return (
      <div className="flex flex-1 flex-col gap-3 p-4">
        {backButton({ kind: "home" }, "Escáner")}
        {messages}
        <ProductDetails
          record={record}
          linkedFood={linkedFood}
          busy={busy}
          onAddToDiary={() =>
            setView({
              kind: "add",
              // The user's food wins: it may have corrected values.
              target: linkedFood
                ? { kind: "food", food: linkedFood }
                : { kind: "scan", product: record },
              back: view,
            })
          }
          onMoveToFoods={() =>
            void run(async () => {
              const food = await moveToMyFoods(db, record);
              void requestSync();
              setNotice(`«${food.name}» está ahora en Mis alimentos.`);
            })
          }
          onOpenFood={(food) => setView({ kind: "editFood", food, back: view })}
          onRefresh={() =>
            void run(async () => {
              const resolution = await refreshProduct(db, record.barcode);
              if (resolution.kind === "not_found") {
                setError("Open Food Facts ya no tiene este producto; se conservan los datos.");
                return;
              }
              setNotice("Datos actualizados desde Open Food Facts.");
            })
          }
          onRemove={() => {
            if (window.confirm(`¿Quitar «${record.name}» del histórico?`)) {
              void removeScannedProduct(db, record.barcode);
              setView({ kind: "home" });
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <p className="text-sm text-muted">
          Escanea un producto envasado para ver sus calorías, macros, Nutri-Score, alérgenos e
          ingredientes. Se guarda en tu histórico, no en Mis alimentos.
        </p>
        <BarcodeEntry onCode={handleCode} busy={busy} scanRequest={scanRequest} />
        {busy ? (
          <p role="status" className="text-sm text-muted">
            Buscando el producto…
          </p>
        ) : null}
      </section>

      {messages}

      {notFound ? (
        <section className="flex flex-col gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4">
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
        </section>
      ) : null}

      {history === undefined ? (
        <p className="text-sm text-muted">Cargando histórico…</p>
      ) : (
        <ScanHistoryList
          records={history}
          linkedBarcodes={linkedBarcodes}
          onOpen={(record) => {
            setNotice(null);
            setError(null);
            setView({ kind: "product", barcode: record.barcode });
          }}
          onClear={() => {
            if (window.confirm("¿Vaciar todo el histórico de productos escaneados?")) {
              void clearScanHistory(db);
            }
          }}
        />
      )}
    </div>
  );
}
