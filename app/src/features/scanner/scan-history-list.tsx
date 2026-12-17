"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { formatAmount, normalizeSearch, unitShortLabels } from "@/features/foods/nutrition";
import { NutriScoreBadge } from "@/features/scanner/badges";
import type { ScanRecord } from "@/features/scanner/history";
import { ProductImage } from "@/features/scanner/product-details";

interface ScanHistoryListProps {
  records: ScanRecord[];
  /** Barcodes moved to a live food of "Mis alimentos". */
  linkedBarcodes: ReadonlySet<string>;
  onOpen: (record: ScanRecord) => void;
  onClear: () => void;
}

function kcalLabel(record: ScanRecord): string {
  if (record.kcal === null) {
    return "Sin kcal";
  }
  return `${formatAmount(Math.round(record.kcal))} kcal / 100 ${unitShortLabels[record.unit]}`;
}

/** Scan history (spec §7): last scanned first, searchable by name or brand. */
export function ScanHistoryList({
  records,
  linkedBarcodes,
  onOpen,
  onClear,
}: ScanHistoryListProps) {
  const [query, setQuery] = useState("");
  const normalized = normalizeSearch(query);
  const visible = normalized
    ? records.filter((record) =>
        normalizeSearch(`${record.name} ${record.brand ?? ""} ${record.barcode}`).includes(
          normalized,
        ),
      )
    : records;

  if (records.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
        Aún no has escaneado nada. Lo que escanees aparecerá aquí para consultarlo cuando quieras,
        también sin conexión.
      </p>
    );
  }

  return (
    <section aria-label="Histórico" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
          Histórico ({records.length})
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 px-2 text-xs font-medium text-muted"
        >
          Vaciar histórico
        </button>
      </div>

      {records.length > 5 ? (
        <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 focus-within:border-accent">
          <Search aria-hidden className="size-4 text-muted" />
          <label htmlFor="history-search" className="sr-only">
            Buscar en el histórico
          </label>
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar en el histórico"
            className="min-h-11 flex-1 bg-transparent text-base text-foreground outline-none"
          />
        </div>
      ) : null}

      <ul className="flex flex-col gap-2">
        {visible.map((record) => (
          <li key={record.barcode}>
            <button
              type="button"
              onClick={() => onOpen(record)}
              className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-2 text-left active:bg-surface-raised"
            >
              <ProductImage url={record.imageUrl} name={record.name} size="size-12" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{record.name}</span>
                <span className="truncate text-xs text-muted">
                  {[record.brand, kcalLabel(record)].filter(Boolean).join(" · ")}
                </span>
                {linkedBarcodes.has(record.barcode) ? (
                  <span className="text-xs font-medium text-success">En Mis alimentos</span>
                ) : null}
              </span>
              <NutriScoreBadge grade={record.nutriScore} size="sm" />
            </button>
          </li>
        ))}
      </ul>
      {visible.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">Nada coincide con «{query}».</p>
      ) : null}
    </section>
  );
}
