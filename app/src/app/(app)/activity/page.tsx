"use client";

import { Bike, ChevronRight, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  ActivityApiError,
  addActivityLog,
  addActivityType,
  deleteActivityLog,
  updateActivityLog,
  type ActivityLog,
  type ActivityType,
} from "@/features/activity/api";
import { ActivityForm, activityLogToFormValues } from "@/features/activity/activity-form";
import { weeklyActivity } from "@/features/activity/frequency";
import {
  completionLabels,
  type ActivityLogInput,
  type ActivityTypeInput,
} from "@/features/activity/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { activityLogsResource, activityTypesResource } from "@/features/shared/resources";
import { formatDateEs } from "@/features/weight/stats";
import { isoDateOfTimestamp } from "@/lib/dates";

function sortLogs(logs: ActivityLog[]): ActivityLog[] {
  return logs.slice().sort((a, b) => b.performedAt.localeCompare(a.performedAt));
}

export default function ActivityPage() {
  const typesRes = useResource(activityTypesResource);
  const logsRes = useResource(activityLogsResource);
  useRegisterPageRefresh(typesRes.refresh, logsRes.refresh);
  const types = typesRes.data ?? [];
  const logs = sortLogs(logsRes.data ?? []);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingLog, setEditingLog] = useState<ActivityLog | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function typeName(id: string): string {
    return types.find((type) => type.id === id)?.name ?? "Actividad";
  }

  async function handleCreateType(input: ActivityTypeInput): Promise<ActivityType> {
    const created = await addActivityType(input);
    typesRes.setData(
      [...(typesRes.data ?? []), created].sort((a, b) => a.name.localeCompare(b.name, "es")),
    );
    return created;
  }

  async function handleAdd(input: ActivityLogInput) {
    const created = await addActivityLog(input);
    logsRes.setData(sortLogs([created, ...(logsRes.data ?? [])]));
    setShowCreateForm(false);
  }

  async function handleUpdate(input: ActivityLogInput) {
    if (!editingLog) {
      return;
    }
    const updated = await updateActivityLog(editingLog.id, input);
    logsRes.setData(
      sortLogs((logsRes.data ?? []).map((log) => (log.id === updated.id ? updated : log))),
    );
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
      logsRes.setData((logsRes.data ?? []).filter((item) => item.id !== log.id));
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
  const bothLoaded = typesRes.loaded && logsRes.loaded;

  if (!bothLoaded && (typesRes.isLoading || logsRes.isLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando actividades…</p>
      </div>
    );
  }

  if (!bothLoaded && (typesRes.error || logsRes.error)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {typesRes.error ?? logsRes.error}
        </p>
        <button
          type="button"
          onClick={() => {
            void typesRes.refresh();
            void logsRes.refresh();
          }}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <Link
        href="/activity-types"
        className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium"
      >
        <Bike aria-hidden className="size-4 text-accent" />
        <span className="flex-1">Mis deportes: duración y kcal</span>
        <ChevronRight aria-hidden className="size-4 text-muted" />
      </Link>

      {editingLog ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar actividad</h2>
          <div className="mt-3">
            <ActivityForm
              key={editingLog.id}
              types={types}
              onCreateType={handleCreateType}
              initial={activityLogToFormValues(editingLog)}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingLog(null)}
            />
          </div>
        </section>
      ) : showCreateForm || logs.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Registrar actividad</h2>
          <div className="mt-3">
            <ActivityForm
              types={types}
              onCreateType={handleCreateType}
              submitLabel="Registrar"
              submittingLabel="Registrando…"
              onSubmit={handleAdd}
              onCancel={logs.length > 0 ? () => setShowCreateForm(false) : undefined}
            />
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setShowCreateForm(true)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
        >
          <Plus aria-hidden className="size-4" />
          Nueva actividad
        </button>
      )}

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
                      {log.durationMinutes ? ` · ${log.durationMinutes} min` : ""}
                      {log.calories !== null ? ` · ${Math.round(log.calories)} kcal` : ""}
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
