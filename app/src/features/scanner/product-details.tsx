"use client";

import { Info, NotebookPen, RefreshCw, Salad, Trash2 } from "lucide-react";
import type { Food } from "@/features/foods/api";
import { formatAmount, unitShortLabels } from "@/features/foods/nutrition";
import { NovaBadge, NutriScoreBadge } from "@/features/scanner/badges";
import type { ScanRecord } from "@/features/scanner/history";
import { hasNutrition, type ScannedProduct } from "@/features/scanner/product";

type NutrientKey = "kcal" | "fat" | "satFat" | "carbs" | "sugar" | "fiber" | "protein" | "salt";

const rows: { key: NutrientKey; label: string; sub?: boolean }[] = [
  { key: "kcal", label: "Energía (kcal)" },
  { key: "fat", label: "Grasas" },
  { key: "satFat", label: "de las cuales saturadas", sub: true },
  { key: "carbs", label: "Hidratos de carbono" },
  { key: "sugar", label: "de los cuales azúcares", sub: true },
  { key: "fiber", label: "Fibra" },
  { key: "protein", label: "Proteínas" },
  { key: "salt", label: "Sal" },
];

function cell(value: number | null, factor = 1, isKcal = false): string {
  if (value === null) {
    return "—";
  }
  const scaled = value * factor;
  return isKcal
    ? formatAmount(Math.round(scaled))
    : `${formatAmount(Math.round(scaled * 10) / 10)} g`;
}

/** Nutrition table per 100 g/ml and per serving (when Open Food Facts has one). */
export function NutritionTable({ product }: { product: ScannedProduct }) {
  const short = unitShortLabels[product.unit];
  const serving = product.servingSize;
  if (!hasNutrition(product)) {
    return (
      <p className="rounded-lg bg-surface-raised p-3 text-sm text-muted">
        Open Food Facts no tiene la información nutricional de este producto. Puedes pasarlo a «Mis
        alimentos» y completarla con la etiqueta.
      </p>
    );
  }
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Información nutricional</caption>
      <thead>
        <tr className="text-xs text-muted">
          <th scope="col" className="py-1 text-left font-medium">
            Valores
          </th>
          <th scope="col" className="py-1 text-right font-medium">
            100 {short}
          </th>
          {serving ? (
            <th scope="col" className="py-1 text-right font-medium">
              Ración ({formatAmount(serving)} {short})
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, label, sub }) => (
          <tr key={key} className="border-t border-border/60">
            <th
              scope="row"
              className={`py-1.5 text-left font-normal ${sub ? "pl-3 text-xs text-muted" : ""}`}
            >
              {label}
            </th>
            <td className="py-1.5 text-right tabular-nums">
              {cell(product[key], 1, key === "kcal")}
            </td>
            {serving ? (
              <td className="py-1.5 text-right tabular-nums">
                {cell(product[key], serving / 100, key === "kcal")}
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TagSection({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li key={item} className="rounded-full bg-surface-raised px-2.5 py-1 text-xs">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

/** Front photo from Open Food Facts (needs connection; hidden if it fails). */
export function ProductImage({
  url,
  name,
  size,
}: {
  url: string | null;
  name: string;
  size: string;
}) {
  if (!url) {
    return (
      <div
        aria-hidden
        className={`flex shrink-0 items-center justify-center rounded-lg bg-surface-raised ${size}`}
      >
        <Salad className="size-6 text-muted" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote photo, static export
    <img
      src={url}
      alt={`Foto de ${name}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={(event) => {
        event.currentTarget.style.visibility = "hidden";
      }}
      className={`shrink-0 rounded-lg bg-white object-contain ${size}`}
    />
  );
}

interface ProductDetailsProps {
  record: ScanRecord;
  /** The live food this product was moved to, if any. */
  linkedFood: Food | null;
  busy: boolean;
  onAddToDiary: () => void;
  onMoveToFoods: () => void;
  onOpenFood: (food: Food) => void;
  onRefresh: () => void;
  onRemove: () => void;
}

/**
 * "Ficha del producto" (spec §8): photo, Nutri-Score, NOVA, nutrition per
 * 100 g/ml and per serving, allergens, traces, ingredients and additives.
 */
export function ProductDetails({
  record,
  linkedFood,
  busy,
  onAddToDiary,
  onMoveToFoods,
  onOpenFood,
  onRefresh,
  onRemove,
}: ProductDetailsProps) {
  const fetched = new Date(record.fetchedAt).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <article aria-label={record.name} className="flex flex-col gap-4">
      <header className="flex gap-3">
        <ProductImage url={record.imageUrl} name={record.name} size="size-24" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-lg leading-tight font-semibold">{record.name}</h2>
          {record.brand ? <p className="text-sm text-muted">{record.brand}</p> : null}
          {record.quantityLabel ? (
            <p className="text-xs text-muted">{record.quantityLabel}</p>
          ) : null}
          <p className="text-xs text-muted tabular-nums">Código {record.barcode}</p>
          {linkedFood ? (
            <p className="mt-1 text-xs font-medium text-success">En Mis alimentos</p>
          ) : null}
        </div>
      </header>

      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 rounded-xl bg-surface p-3">
        <NutriScoreBadge grade={record.nutriScore} />
        <span className="text-sm">
          {record.nutriScore ? "Nutri-Score: calidad nutricional" : "Sin Nutri-Score"}
        </span>
        <div className="col-span-2">
          <NovaBadge group={record.nova} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onAddToDiary}
          disabled={busy}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
        >
          <NotebookPen aria-hidden className="size-4" />
          Añadir al diario
        </button>
        {linkedFood ? (
          <button
            type="button"
            onClick={() => onOpenFood(linkedFood)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
          >
            <Salad aria-hidden className="size-4 text-success" />
            Ver en Mis alimentos
          </button>
        ) : (
          <button
            type="button"
            onClick={onMoveToFoods}
            disabled={busy}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium disabled:opacity-60"
          >
            <Salad aria-hidden className="size-4 text-success" />
            Pasar a Mis alimentos
          </button>
        )}
      </div>

      <section aria-label="Información nutricional" className="rounded-xl bg-surface p-3">
        <NutritionTable product={record} />
        {record.servingLabel && !record.servingSize ? (
          <p className="mt-2 text-xs text-muted">Ración indicada: {record.servingLabel}</p>
        ) : null}
      </section>

      <div className="flex flex-col gap-4 rounded-xl bg-surface p-3">
        <TagSection
          title="Alérgenos"
          items={record.allergens}
          empty="No declara alérgenos (revisa la etiqueta)."
        />
        <TagSection title="Trazas" items={record.traces} empty="No declara trazas." />
        <TagSection title="Aditivos" items={record.additives} empty="Sin aditivos registrados." />
        <section aria-label="Ingredientes" className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Ingredientes</h3>
          <p className="text-sm leading-relaxed">
            {record.ingredients ?? "Open Food Facts no tiene la lista de ingredientes."}
          </p>
        </section>
      </div>

      <p className="flex gap-2 text-xs text-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        Datos de Open Food Facts (consultados el {fetched}), una base abierta que puede contener
        errores. Revisa la etiqueta si algo no cuadra.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-muted disabled:opacity-60"
        >
          <RefreshCw aria-hidden className="size-4" />
          Actualizar datos
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-danger disabled:opacity-60"
        >
          <Trash2 aria-hidden className="size-4" />
          Quitar del histórico
        </button>
      </div>
    </article>
  );
}
