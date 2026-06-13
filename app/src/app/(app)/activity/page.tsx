"use client";

import { Bike, Pencil, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  ActivityApiError,
  addActivityLog,
  addActivityType,
  deleteActivityLog,
  listActivityLogs,
  listActivityTypes,
  updateActivityLog,
  type ActivityLog,
  type ActivityType,
} from "@/features/activity/api";
import { ActivityForm, type ActivityFormValues } from "@/features/activity/activity-form";
import { weeklyActivity } from "@/features/activity/frequency";
import { completionLabels, type ActivityLogInput } from "@/features/activity/schemas";
import { formatDateEs } from "@/features/weight/stats";
import { isoDateOfTimestamp } from "@/lib/dates";

function sortLogs(logs: ActivityLog[]): ActivityLog[] {
  return logs.slice().sort((a, b) => b.performedAt.localeCompare(a.performedAt));
}

function toFormValues(log: ActivityLog): ActivityFormValues {
  return {
    activityTypeId: log.activityTypeId,
    performedAt: isoDateOfTimestamp(log.performedAt),
    completion: log.completion ?? "",
    quality: log.quality?.toString() ?? "0",
    note: log.note ?? "",
  };
}

export default function ActivityPage() {
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [editingLog, setEditingLog] = useState<ActivityLog | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [typeList, logList] = await Promise.all([listActivityTypes(), listActivityLogs()]);
        if (!active) {
          return;
        }
        setTypes(typeList);
        setLogs(sortLogs(logList));
      } catch (error) {
        if (!active) {
          return;
        }
        setLoadError(
          error instanceof ActivityApiError && error.isNetworkError
            ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
            : "No se pudieron cargar tus actividades. Inténtalo de nuevo.",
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

  function typeName(id: string): string {
    return types.find((type) => type.id === id)?.name ?? "Actividad";
  }

  async function handleCreateType(name: string): Promise<ActivityType> {
    const created = await addActivityType(name);
    setTypes((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, "es")));
    return created;
  }

  async function handleAdd(input: ActivityLogInput) {
    const created = await addActivityLog(input);
    setLogs((current) => sortLogs([created, ...current]));
  }

  async function handleUpdate(input: ActivityLogInput) {
    if (!editingLog) {
      return;
    }
    const updated = await updateActivityLog(editingLog.id, input);
    setLogs((current) => sortLogs(current.map((log) => (log.id === updated.id ? updated : log))));
    setEditingLog(null);
  }

  async function handleDelete(log: ActivityLog) {
    if (
      !window.confirm(
        `¿Eliminar la actividad de ${typeName(log.activityTypeId)} del ${formatDateEs(
          isoDateOfTimestamp(log.performedAt),
        )}?`,
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeletingId(log.id);
    try {
      await deleteActivityLog(log.id);
      setLogs((current) => current.filter((item) => item.id !== log.id));
      if (editingLog?.id === log.id) {
        setEditingLog(null);
      }
    } catch (error) {
      setDeleteError(
        error instanceof ActivityApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo eliminar la actividad. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const weeks = weeklyActivity(logs, 4);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando actividades…</p>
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
          {editingLog ? "Editar actividad" : "Registrar actividad"}
        </h2>
        <div className="mt-3">
          {editingLog ? (
            <ActivityForm
              key={editingLog.id}
              types={types}
              onCreateType={handleCreateType}
              initial={toFormValues(editingLog)}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingLog(null)}
            />
          ) : (
            <ActivityForm
              types={types}
              onCreateType={handleCreateType}
              submitLabel="Registrar"
              submittingLabel="Registrando…"
              onSubmit={handleAdd}
            />
          )}
        </div>
      </section>

      {logs.length === 0 ? (
        <EmptyState
          icon={Bike}
          title="Aún no hay actividades"
          description="Registra tu primera actividad con el formulario de arriba; aquí verás tu historial y la frecuencia de las últimas 4 semanas."
        />
      ) : (
        <>
          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-muted">Frecuencia semanal (4 semanas)</h2>
            <ul className="mt-2 divide-y divide-border">
              {weeks.map((week) => (
                <li key={week.weekStart} className="flex items-center gap-3 py-2">
                  <p className="flex-1 text-sm">Semana del {formatDateEs(week.weekStart)}</p>
                  <p className="text-sm">
                    <span className="font-semibold text-accent">{week.sessions}</span>{" "}
                    <span className="text-xs text-muted">
                      {week.sessions === 1 ? "sesión" : "sesiones"}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-muted">Historial</h2>
            {deleteError ? (
              <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
                {deleteError}
              </p>
            ) : null}
            <ul className="mt-2 divide-y divide-border">
              {logs.map((log) => (
                <li key={log.id} className="flex items-center gap-3 py-3">
                  <div className="flex flex-1 flex-col gap-0.5">
                    <p className="text-base font-semibold">{typeName(log.activityTypeId)}</p>
                    <p className="text-xs text-muted">
                      {formatDateEs(isoDateOfTimestamp(log.performedAt))}
                      {log.completion ? ` · ${completionLabels[log.completion]}` : ""}
                    </p>
                    {log.quality !== null ? (
                      <span
                        className="flex items-center gap-0.5"
                        aria-label={`Calidad ${log.quality} de 5`}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            aria-hidden
                            className={`size-3.5 ${
                              value <= (log.quality ?? 0)
                                ? "fill-warning text-warning"
                                : "text-border"
                            }`}
                          />
                        ))}
                      </span>
                    ) : null}
                    {log.note ? <p className="text-xs text-muted">{log.note}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingLog(log)}
                    aria-label={`Editar actividad del ${formatDateEs(isoDateOfTimestamp(log.performedAt))}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(log)}
                    disabled={deletingId === log.id}
                    aria-label={`Eliminar actividad del ${formatDateEs(isoDateOfTimestamp(log.performedAt))}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
