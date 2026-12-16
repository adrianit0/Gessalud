"use client";

import { Download, FileUp, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { FormField } from "@/components/form-field";
import { buildDetailedCsv, buildSummaryCsv } from "@/features/diary/csv-export";
import { saveTextFile } from "@/features/diary/file-export";
import { useLocalData } from "@/features/diary/local-data-provider";
import {
  applyImport,
  ImportFormatError,
  parseMfpCsv,
  prepareImport,
  type ImportPreview,
} from "@/features/diary/mfp-import";
import { formatKcalValue } from "@/features/diary/nutrition";
import { shortDateLabel } from "@/features/diary/week";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";
import { addDays, todayIsoDate } from "@/lib/dates";

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;
}

/**
 * "Importar y exportar" (It-11): import MyFitnessPal CSV exports (nutrition
 * and exercise) with a preview and no duplicates, and export the diary to CSV
 * (summary per meal or detailed per entry). Works offline: the import is
 * written locally and uploaded by the sync.
 */
export default function DataTransferPage() {
  const { db, userId, requestSync, refresh } = useLocalData();
  useRegisterPageRefresh(refresh);
  const [today] = useState(todayIsoDate);
  const fileRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow picking the same file again
    if (!file) {
      return;
    }
    setFileName(file.name);
    setPreview(null);
    setImportError(null);
    setImportResult(null);
    setIsReading(true);
    try {
      const parsed = parseMfpCsv(await file.text());
      setPreview(await prepareImport(db, userId, parsed));
    } catch (error) {
      setImportError(
        error instanceof ImportFormatError ? error.message : "No se pudo leer el archivo.",
      );
    } finally {
      setIsReading(false);
    }
  }

  async function handleImport() {
    if (!preview) {
      return;
    }
    setIsImporting(true);
    try {
      const created = await applyImport(db, preview);
      void requestSync();
      setImportResult(
        `${plural(created, "registro importado", "registros importados")}. Se subirán al servidor automáticamente.`,
      );
      setPreview(null);
    } catch {
      setImportError("No se pudo importar. Inténtalo de nuevo.");
    } finally {
      setIsImporting(false);
    }
  }

  async function handleExport(kind: "summary" | "detailed") {
    if (from > to) {
      setExportMessage("La fecha «desde» no puede ser posterior a «hasta».");
      return;
    }
    setIsExporting(true);
    setExportMessage(null);
    try {
      const entries = await db.diaryEntries
        .where("entryDate")
        .between(from, to, true, true)
        .toArray();
      const content =
        kind === "summary"
          ? buildSummaryCsv(entries, from, to)
          : buildDetailedCsv(entries, from, to);
      const name = `gessalud-${kind === "summary" ? "nutricion-resumen" : "nutricion-detalle"}-${from}_${to}.csv`;
      await saveTextFile(name, content);
      setExportMessage(`Archivo «${name}» generado.`);
    } catch {
      setExportMessage("No se pudo generar el archivo.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <h2 className="text-base font-semibold">Importar historial</h2>
        <p className="text-sm text-muted">
          Elige una exportación CSV de MyFitnessPal: la de <strong>nutrición</strong> (un total por
          comida) o la de <strong>ejercicio</strong>. Verás un resumen antes de importar; si vuelves
          a importar el mismo archivo no se repite nada.
        </p>
        <input
          ref={fileRef}
          id="import-file"
          type="file"
          accept=".csv,text/csv,text/comma-separated-values"
          onChange={handleFile}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={isReading || isImporting}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
        >
          <FileUp aria-hidden className="size-4" />
          {isReading ? "Leyendo…" : "Elegir archivo CSV"}
        </button>

        {importError ? (
          <p role="alert" className="flex gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {importError}
          </p>
        ) : null}

        {importResult ? (
          <p role="status" className="rounded-lg bg-success/10 p-3 text-sm text-success">
            {importResult}
          </p>
        ) : null}

        {preview ? (
          <div
            role="region"
            aria-label="Vista previa de la importación"
            className="flex flex-col gap-3 rounded-xl bg-surface-raised p-4"
          >
            <p className="text-sm font-semibold">
              {fileName} · {preview.kind === "nutrition" ? "Nutrición" : "Ejercicio"}
            </p>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted">Filas</dt>
              <dd className="text-right font-medium">
                {preview.totalRows.toLocaleString("es-ES")}
              </dd>
              <dt className="text-muted">Días</dt>
              <dd className="text-right font-medium">{preview.days.toLocaleString("es-ES")}</dd>
              <dt className="text-muted">Fechas</dt>
              <dd className="text-right font-medium">
                {preview.from && preview.to
                  ? `${shortDateLabel(preview.from, "")} – ${shortDateLabel(preview.to, "")}`
                  : "—"}
              </dd>
              <dt className="text-muted">
                {preview.kind === "nutrition" ? "Kcal totales" : "Kcal gastadas"}
              </dt>
              <dd className="text-right font-medium">{formatKcalValue(preview.totalKcal)}</dd>
              <dt className="text-muted">Ya importadas</dt>
              <dd className="text-right font-medium">
                {preview.alreadyImported.toLocaleString("es-ES")}
              </dd>
              <dt className="text-muted">Nuevas</dt>
              <dd className="text-right font-semibold text-accent">
                {(preview.totalRows - preview.alreadyImported).toLocaleString("es-ES")}
              </dd>
            </dl>
            {preview.newActivityTypes.length > 0 ? (
              <p className="text-xs text-muted">
                Se crearán estos deportes: {preview.newActivityTypes.join(", ")}.
              </p>
            ) : null}
            {preview.skipped.length > 0 ? (
              <details className="text-xs text-warning">
                <summary className="cursor-pointer">
                  {plural(preview.skipped.length, "fila omitida", "filas omitidas")}
                </summary>
                <ul className="mt-1 list-disc pl-5">
                  {preview.skipped.slice(0, 20).map((item) => (
                    <li key={item.line}>
                      Línea {item.line}: {item.reason}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {preview.totalRows === preview.alreadyImported ? (
              <p className="text-sm text-muted">Todo este archivo ya estaba importado.</p>
            ) : (
              <button
                type="button"
                onClick={handleImport}
                disabled={isImporting}
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-60"
              >
                {isImporting
                  ? "Importando…"
                  : `Importar ${plural(preview.totalRows - preview.alreadyImported, "fila", "filas")}`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-muted"
            >
              Cancelar
            </button>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <h2 className="text-base font-semibold">Exportar el diario</h2>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="export-from" label="Desde" type="date" value={from} onChange={setFrom} />
          <FormField id="export-to" label="Hasta" type="date" value={to} onChange={setTo} />
        </div>
        <button
          type="button"
          onClick={() => void handleExport("summary")}
          disabled={isExporting}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium disabled:opacity-60"
        >
          <Download aria-hidden className="size-4 text-accent" />
          CSV resumen (un total por comida)
        </button>
        <button
          type="button"
          onClick={() => void handleExport("detailed")}
          disabled={isExporting}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium disabled:opacity-60"
        >
          <Download aria-hidden className="size-4 text-accent" />
          CSV detallado (un alimento por fila)
        </button>
        <p className="text-xs text-muted">
          El resumen usa las mismas columnas que la exportación de nutrición de MyFitnessPal, así
          que también puedes volver a importarlo.
        </p>
        {exportMessage ? (
          <p role="status" className="text-sm text-muted">
            {exportMessage}
          </p>
        ) : null}
      </section>
    </div>
  );
}
