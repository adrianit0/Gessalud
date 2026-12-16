"use client";

import { Dumbbell, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import type { ActivityType } from "@/features/activity/api";
import {
  createActivityType,
  deleteActivityType,
  updateActivityType,
} from "@/features/activity/repository";
import { ActivityTypeForm } from "@/features/activity/activity-type-form";
import type { ActivityTypeInput } from "@/features/activity/schemas";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs, useActivityTypes } from "@/features/diary/local-hooks";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";

function byName(types: ActivityType[]): ActivityType[] {
  return types.slice().sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function defaultsLabel(type: ActivityType): string {
  const parts: string[] = [];
  if (type.durationMinutes !== null) {
    parts.push(`${type.durationMinutes} min`);
  }
  if (type.calories !== null) {
    parts.push(`${type.calories} kcal`);
  }
  return parts.length > 0 ? parts.join(" · ") : "Sin duración ni kcal";
}

/**
 * "Mis deportes" (It-9): manage own activity types — name, approximate
 * duration and kcal burned. Predefined (global) types are read-only.
 * Offline-first since It-10 (local database, ADR-007); deleting is a soft delete.
 */
export default function ActivityTypesPage() {
  const { db, userId, requestSync, refresh } = useLocalData();
  const allTypes = useActivityTypes();
  const logs = useActivityLogs() ?? [];
  useRegisterPageRefresh(refresh);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const types = (allTypes ?? []).filter((type) => type.deletedAt === null);
  const own = byName(types.filter((type) => type.userId !== null));
  const global = byName(types.filter((type) => type.userId === null));

  function usageCount(typeId: string): number {
    return logs.filter((log) => log.activityTypeId === typeId).length;
  }

  async function handleCreate(input: ActivityTypeInput) {
    await createActivityType(db, userId, input);
    void requestSync();
    setShowCreate(false);
  }

  async function handleUpdate(type: ActivityType, input: ActivityTypeInput) {
    await updateActivityType(db, type.id, input);
    void requestSync();
    setEditingId(null);
  }

  async function handleDelete(type: ActivityType) {
    const used = usageCount(type.id);
    if (used > 0) {
      setActionError(
        `«${type.name}» tiene ${used} ${used === 1 ? "actividad registrada" : "actividades registradas"}: no se puede borrar. Puedes renombrarlo o cambiar su duración y kcal.`,
      );
      return;
    }
    if (!window.confirm(`¿Borrar el deporte «${type.name}»?`)) {
      return;
    }
    setActionError(null);
    await deleteActivityType(db, type.id);
    void requestSync();
  }

  if (allTypes === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando deportes…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {showCreate ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-medium text-muted">Nuevo deporte</h2>
          <ActivityTypeForm
            submitLabel="Crear deporte"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
        >
          <Plus aria-hidden className="size-4" />
          Nuevo deporte
        </button>
      )}

      {actionError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      {own.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Aún no tienes deportes propios"
          description="Crea uno con su duración aproximada y las kcal que gastas; al registrarlo en el diario, esas kcal se suman a tu objetivo del día."
        />
      ) : (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Mis deportes</h2>
          <ul className="mt-2 divide-y divide-border">
            {own.map((type) =>
              editingId === type.id ? (
                <li key={type.id} className="py-3">
                  <ActivityTypeForm
                    type={type}
                    submitLabel="Guardar cambios"
                    onSubmit={(input) => handleUpdate(type, input)}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              ) : (
                <li key={type.id} className="flex items-center gap-2 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="truncate text-base font-semibold">{type.name}</p>
                    <p className="text-xs text-muted">{defaultsLabel(type)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setEditingId(type.id);
                    }}
                    aria-label={`Editar ${type.name}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(type)}
                    aria-label={`Borrar ${type.name}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ),
            )}
          </ul>
        </section>
      )}

      {global.length > 0 ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Deportes predefinidos</h2>
          <p className="mt-1 text-xs text-muted">
            No se pueden editar: indica la duración y las kcal al registrar la actividad, o crea tu
            propia versión arriba.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {global.map((type) => (
              <li
                key={type.id}
                className="rounded-full border border-border px-3 py-1 text-sm text-muted"
              >
                {type.name}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
