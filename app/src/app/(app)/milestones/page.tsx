"use client";

import { Flag, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  addMilestone,
  deleteMilestone,
  MilestoneApiError,
  setFeaturedMilestone,
  updateMilestone,
  type Milestone,
} from "@/features/milestones/api";
import { MilestoneForm } from "@/features/milestones/milestone-form";
import type { MilestoneInput } from "@/features/milestones/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { milestonesResource } from "@/features/shared/resources";
import { daysBetween, todayIsoDate } from "@/lib/dates";

function formatDateEs(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function sortTimeline(list: Milestone[]): Milestone[] {
  return list.slice().sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export default function MilestonesPage() {
  const milestonesRes = useResource(milestonesResource);
  useRegisterPageRefresh(milestonesRes.refresh);
  const milestones = sortTimeline(milestonesRes.data ?? []);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function toErrorMessage(error: unknown, fallback: string): string {
    return error instanceof MilestoneApiError && error.isNetworkError
      ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
      : fallback;
  }

  async function handleCreate(input: MilestoneInput) {
    const created = await addMilestone(input);
    milestonesRes.setData(sortTimeline([created, ...(milestonesRes.data ?? [])]));
    setShowCreateForm(false);
  }

  async function handleUpdate(input: MilestoneInput) {
    if (!editingMilestone) {
      return;
    }
    const updated = await updateMilestone(editingMilestone.id, input);
    milestonesRes.setData(
      sortTimeline(
        (milestonesRes.data ?? []).map((item) => (item.id === updated.id ? updated : item)),
      ),
    );
    setEditingMilestone(null);
  }

  async function handleDelete(milestone: Milestone) {
    if (!window.confirm(`¿Eliminar el hito "${milestone.title}"?`)) {
      return;
    }
    setActionError(null);
    setBusyId(milestone.id);
    try {
      await deleteMilestone(milestone.id);
      milestonesRes.setData((milestonesRes.data ?? []).filter((item) => item.id !== milestone.id));
    } catch (error) {
      setActionError(toErrorMessage(error, "No se pudo eliminar el hito. Inténtalo de nuevo."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleFeatured(milestone: Milestone) {
    setActionError(null);
    setBusyId(milestone.id);
    try {
      await setFeaturedMilestone(milestone.id, !milestone.isFeatured);
      milestonesRes.setData(
        (milestonesRes.data ?? []).map((item) =>
          item.id === milestone.id
            ? { ...item, isFeatured: !milestone.isFeatured }
            : { ...item, isFeatured: false },
        ),
      );
    } catch (error) {
      setActionError(toErrorMessage(error, "No se pudo actualizar el hito. Inténtalo de nuevo."));
    } finally {
      setBusyId(null);
    }
  }

  if (!milestonesRes.loaded && milestonesRes.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando hitos…</p>
      </div>
    );
  }

  if (!milestonesRes.loaded && milestonesRes.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {milestonesRes.error}
        </p>
        <button
          type="button"
          onClick={() => void milestonesRes.refresh()}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const today = todayIsoDate();

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {editingMilestone ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar hito</h2>
          <div className="mt-3">
            <MilestoneForm
              key={editingMilestone.id}
              initial={{
                title: editingMilestone.title,
                occurredAt: editingMilestone.occurredAt,
                description: editingMilestone.description ?? "",
              }}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingMilestone(null)}
            />
          </div>
        </section>
      ) : showCreateForm || milestones.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Nuevo hito</h2>
          <div className="mt-3">
            <MilestoneForm
              submitLabel="Registrar hito"
              submittingLabel="Registrando…"
              onSubmit={handleCreate}
              onCancel={milestones.length > 0 ? () => setShowCreateForm(false) : undefined}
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
          Nuevo hito
        </button>
      )}

      {actionError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      {milestones.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="Aún no hay hitos"
          description="Registra momentos importantes (tu primer día sin un hábito, una meta alcanzada…) y destaca uno para ver sus días acumulados en el Resumen."
        />
      ) : (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Línea temporal</h2>
          <ol className="mt-2">
            {milestones.map((milestone) => (
              <li
                key={milestone.id}
                className="relative border-l-2 border-border pb-4 pl-4 last:pb-0"
              >
                <span
                  aria-hidden
                  className={`absolute top-1.5 -left-[5px] size-2 rounded-full ${
                    milestone.isFeatured ? "bg-accent" : "bg-border"
                  }`}
                />
                <div className="flex items-start gap-2">
                  <div className="flex flex-1 flex-col gap-0.5">
                    <p className="text-xs text-muted">{formatDateEs(milestone.occurredAt)}</p>
                    <h3 className="text-sm font-semibold">{milestone.title}</h3>
                    {milestone.description ? (
                      <p className="text-sm text-muted">{milestone.description}</p>
                    ) : null}
                    {milestone.isFeatured ? (
                      <p className="text-xs font-medium text-accent">
                        Destacado · {daysBetween(milestone.occurredAt, today)} días — visible en el
                        Resumen
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(milestone)}
                    disabled={busyId === milestone.id}
                    aria-pressed={milestone.isFeatured}
                    aria-label={
                      milestone.isFeatured
                        ? `Quitar el destacado de "${milestone.title}"`
                        : `Destacar "${milestone.title}" en el Resumen`
                    }
                    className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border disabled:opacity-50 ${
                      milestone.isFeatured ? "text-accent" : "text-muted"
                    }`}
                  >
                    <Star
                      aria-hidden
                      className="size-4"
                      fill={milestone.isFeatured ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingMilestone(milestone)}
                    aria-label={`Editar el hito "${milestone.title}"`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                  >
                    <Pencil aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(milestone)}
                    disabled={busyId === milestone.id}
                    aria-label={`Eliminar el hito "${milestone.title}"`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-danger disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
