"use client";

import { Bike, ChevronRight, Dumbbell, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { ActivityForm, activityLogToFormValues } from "@/features/activity/activity-form";
import { weeklyActivity } from "@/features/activity/frequency";
import {
  completionLabels,
  type ActivityLogInput,
  type ActivityTypeInput,
} from "@/features/activity/schemas";
import {
  createActivityLog,
  createActivityType,
  deleteActivityLog,
  updateActivityLog,
} from "@/features/activity/repository";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs, useActivityTypes } from "@/features/diary/local-hooks";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";
import { formatDateEs } from "@/features/weight/stats";
import { isoDateOfTimestamp } from "@/lib/dates";

/**
 * Deporte (It-4; offline-first since It-10): log activities with how they
 * ended, quality, duration and kcal; weekly frequency and history. Reads and
 * writes the local database (ADR-007).
 */
export default function ActivityPage() {
  const { db, userId, requestSync, refresh } = useLocalData();
  const allTypes = useActivityTypes();
  const allLogs = useActivityLogs();
  useRegisterPageRefresh(refresh);
  const types = allTypes ?? [];
  const logs = allLogs ?? [];

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingLog, setEditingLog] = useState<ActivityLog | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Deleted types stay for old logs' names, but are not offered for new ones.
  const selectableTypes = types.filter(
    (type) => type.deletedAt === null || type.id === editingLog?.activityTypeId,
  );

  function typeName(id: string): string {
    return types.find((type) => type.id === id)?.name ?? "Actividad";
  }

  async function handleCreateType(input: ActivityTypeInput): Promise<ActivityType> {
    const created = await createActivityType(db, userId, input);
    void requestSync();
    return created;
  }

  async function handleAdd(input: ActivityLogInput) {
    await createActivityLog(db, input);
    void requestSync();
    setShowCreateForm(false);
  }

  async function handleUpdate(input: ActivityLogInput) {
    if (!editingLog) {
      return;
    }
    await updateActivityLog(db, editingLog.id, input);
    void requestSync();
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
    try {
      await deleteActivityLog(db, log.id);
      void requestSync();
      if (editingLog?.id === log.id) {
        setEditingLog(null);
      }
    } catch {
      setDeleteError("No se pudo eliminar la actividad.");
    }
  }

  const weeks = weeklyActivity(logs, 4);

  if (allTypes === undefined || allLogs === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando actividades…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/activity-types"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
        >
          <Bike aria-hidden className="size-4 shrink-0 text-accent" />
          <span className="flex-1">Mis deportes</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
        </Link>
        <Link
          href="/gym"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
        >
          <Dumbbell aria-hidden className="size-4 shrink-0 text-accent" />
          <span className="flex-1">Gimnasio</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
        </Link>
      </div>

      {editingLog ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar actividad</h2>
          <div className="mt-3">
            <ActivityForm
              key={editingLog.id}
              types={selectableTypes}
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
              types={selectableTypes}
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
