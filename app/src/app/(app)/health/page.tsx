"use client";

import { Heart, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WeightLineChart } from "@/components/charts/weight-line-chart";
import { EmptyState } from "@/components/empty-state";
import { getProfileSettings } from "@/features/profile/api";
import {
  addWeightLog,
  deleteWeightLog,
  listWeightLogs,
  updateWeightLog,
  WeightApiError,
  type WeightLog,
} from "@/features/weight/api";
import { bmiWhoRange, calculateBmi } from "@/features/weight/bmi";
import type { WeightLogInput } from "@/features/weight/schemas";
import {
  formatDateEs,
  formatDeltaKg,
  formatKg,
  logsInLastDays,
  periodDeltaKg,
} from "@/features/weight/stats";
import { WeightForm } from "@/features/weight/weight-form";

function sortLogs(logs: WeightLog[]): WeightLog[] {
  return logs.slice().sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

export default function HealthPage() {
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [editingLog, setEditingLog] = useState<WeightLog | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [weightLogs, settings] = await Promise.all([listWeightLogs(), getProfileSettings()]);
        if (!active) {
          return;
        }
        setLogs(sortLogs(weightLogs));
        setHeightCm(settings?.heightCm ?? null);
      } catch (error) {
        if (!active) {
          return;
        }
        setLoadError(
          error instanceof WeightApiError && error.isNetworkError
            ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
            : "No se pudieron cargar tus registros. Inténtalo de nuevo.",
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadToken]);

  function handleRetry() {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((token) => token + 1);
  }

  async function handleAdd(input: WeightLogInput) {
    const created = await addWeightLog(input);
    setLogs((current) => sortLogs([created, ...current]));
  }

  async function handleUpdate(input: WeightLogInput) {
    if (!editingLog) {
      return;
    }
    const updated = await updateWeightLog(editingLog.id, input);
    setLogs((current) => sortLogs(current.map((log) => (log.id === updated.id ? updated : log))));
    setEditingLog(null);
  }

  async function handleDelete(log: WeightLog) {
    if (
      !window.confirm(
        `¿Eliminar el registro de ${formatKg(log.weightKg)} del ${formatDateEs(log.recordedAt)}?`,
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeletingId(log.id);
    try {
      await deleteWeightLog(log.id);
      setLogs((current) => current.filter((item) => item.id !== log.id));
      if (editingLog?.id === log.id) {
        setEditingLog(null);
      }
    } catch (error) {
      setDeleteError(
        error instanceof WeightApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo eliminar el registro. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const rangeLogs = logsInLastDays(logs, rangeDays);
  const rangeDelta = periodDeltaKg(rangeLogs);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando registros…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {loadError}
        </p>
        <button
          type="button"
          onClick={handleRetry}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">
          {editingLog ? "Editar registro" : "Registrar peso"}
        </h2>
        <div className="mt-3">
          {editingLog ? (
            <WeightForm
              key={editingLog.id}
              initial={{
                weightKg: editingLog.weightKg.toString(),
                recordedAt: editingLog.recordedAt,
                note: editingLog.note ?? "",
              }}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingLog(null)}
            />
          ) : (
            <WeightForm
              submitLabel="Registrar"
              submittingLabel="Registrando…"
              onSubmit={handleAdd}
            />
          )}
        </div>
      </section>

      {logs.length > 0 && heightCm === null ? (
        <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
          Configura tu altura para ver el IMC junto a cada registro.{" "}
          <Link href="/profile" className="font-medium text-accent underline">
            Ir al perfil
          </Link>
        </p>
      ) : null}

      {logs.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Aún no hay registros de peso"
          description="Registra tu primer peso con el formulario de arriba; aquí verás tu historial, tu IMC y la evolución en una gráfica."
        />
      ) : (
        <>
          <section className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-muted">Evolución</h2>
              <div className="flex gap-1" role="group" aria-label="Período de la gráfica">
                {([7, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRangeDays(days)}
                    aria-pressed={rangeDays === days}
                    className={`min-h-11 rounded-lg px-3 text-sm font-medium ${
                      rangeDays === days
                        ? "bg-surface-raised font-semibold text-accent"
                        : "text-muted"
                    }`}
                  >
                    {days} días
                  </button>
                ))}
              </div>
            </div>

            {rangeLogs.length >= 2 ? (
              <div className="mt-3 flex flex-col gap-2">
                <WeightLineChart
                  data={rangeLogs}
                  ariaLabel={`Evolución del peso en los últimos ${rangeDays} días`}
                />
                {rangeDelta !== null ? (
                  <p className="text-sm text-muted">
                    Variación en los últimos {rangeDays} días:{" "}
                    <span className="font-medium text-foreground">{formatDeltaKg(rangeDelta)}</span>
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Necesitas al menos dos registros en los últimos {rangeDays} días para ver la
                evolución.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-muted">Historial</h2>
            {deleteError ? (
              <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
                {deleteError}
              </p>
            ) : null}
            <ul className="mt-2 divide-y divide-border">
              {logs.map((log) => {
                const bmi = calculateBmi(log.weightKg, heightCm);
                return (
                  <li key={log.id} className="flex items-center gap-3 py-3">
                    <div className="flex flex-1 flex-col gap-0.5">
                      <p className="text-base font-semibold">{formatKg(log.weightKg)}</p>
                      <p className="text-xs text-muted">{formatDateEs(log.recordedAt)}</p>
                      {bmi !== null ? (
                        <p className="text-xs text-muted">
                          IMC {bmi.toLocaleString("es-ES")} · {bmiWhoRange(bmi)}
                        </p>
                      ) : null}
                      {log.note ? <p className="text-xs text-muted">{log.note}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingLog(log)}
                      aria-label={`Editar registro del ${formatDateEs(log.recordedAt)}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      disabled={deletingId === log.id}
                      aria-label={`Eliminar registro del ${formatDateEs(log.recordedAt)}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      <p className="px-4 pb-2 text-center text-xs text-muted">
        El IMC y sus rangos OMS son datos orientativos, no un diagnóstico. Consulta con un
        profesional sanitario si tienes dudas sobre tu salud.
      </p>
    </div>
  );
}
