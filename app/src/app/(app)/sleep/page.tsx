"use client";

import { MoonStar, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { SleepBarChart } from "@/components/charts/sleep-bar-chart";
import { EmptyState } from "@/components/empty-state";
import { clearQuickAdd, peekQuickAdd, subscribeQuickAdd } from "@/features/diary/quick-add";
import {
  addSleepLog,
  addSleepTag,
  deleteSleepLog,
  SleepApiError,
  updateSleepLog,
  type SleepLog,
  type SleepTag,
} from "@/features/sleep/api";
import { estimatedSleepMinutes, formatSleepDuration } from "@/features/sleep/duration";
import {
  currentTime,
  DEFAULT_WAKE_TIME,
  defaultSleepDate,
  sleepPhase,
} from "@/features/sleep/phase";
import type { SleepLogInput } from "@/features/sleep/schemas";
import { SleepForm, type SleepFormValues } from "@/features/sleep/sleep-form";
import { averageSleepMinutes, sleepLogsInLastDays } from "@/features/sleep/stats";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { sleepLogsResource, sleepTagsResource } from "@/features/shared/resources";
import { formatDateEs } from "@/features/weight/stats";

function sortLogs(logs: SleepLog[]): SleepLog[] {
  return logs.slice().sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
}

function valuesFromLog(log: SleepLog): SleepFormValues {
  return {
    sleepDate: log.sleepDate,
    bedtime: log.bedtime ?? "23:00",
    wakeTime: log.wakeTime ?? DEFAULT_WAKE_TIME,
    note: log.note ?? "",
    tagIds: log.tagIds,
  };
}

export default function SleepPage() {
  const logsRes = useResource(sleepLogsResource);
  const tagsRes = useResource(sleepTagsResource);
  useRegisterPageRefresh(logsRes.refresh, tagsRes.refresh);
  const logs = sortLogs(logsRes.data ?? []);
  const tags = tagsRes.data ?? [];

  // Quick add from the bottom bar opens the form: a new night, or completing
  // the one registered at bedtime.
  const [showCreateForm, setShowCreateForm] = useState(() => peekQuickAdd() === "sleep");
  const [editingLog, setEditingLog] = useState<SleepLog | null>(null);
  const [forceComplete, setForceComplete] = useState(() => peekQuickAdd() === "sleep");

  useEffect(() => {
    if (peekQuickAdd() === "sleep") {
      clearQuickAdd();
    }
    return subscribeQuickAdd((kind) => {
      if (kind !== "sleep") {
        return;
      }
      clearQuickAdd();
      setEditingLog(null);
      setShowCreateForm(true);
      setForceComplete(true);
    });
  }, []);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Phase fixed at mount so the form does not flip while it is open.
  const [phase] = useState(() => sleepPhase());

  function tagName(id: string): string {
    return tags.find((tag) => tag.id === id)?.name ?? "";
  }

  async function handleCreateTag(name: string): Promise<SleepTag> {
    const created = await addSleepTag(name);
    tagsRes.setData(
      [...(tagsRes.data ?? []), created].sort((a, b) => a.name.localeCompare(b.name, "es")),
    );
    return created;
  }

  function upsertLog(saved: SleepLog) {
    const current = logsRes.data ?? [];
    const exists = current.some((log) => log.id === saved.id);
    const next = exists
      ? current.map((log) => (log.id === saved.id ? saved : log))
      : [saved, ...current];
    logsRes.setData(sortLogs(next));
  }

  // Bedtime: register the night now; quality tags come in the morning.
  async function handleRegisterNight(input: SleepLogInput) {
    upsertLog(await addSleepLog(input, false, []));
    setShowCreateForm(false);
  }

  // Wake with no pending night: register and complete in one go.
  async function handleCreateComplete(input: SleepLogInput, tagIds: string[]) {
    upsertLog(await addSleepLog(input, true, tagIds));
    setShowCreateForm(false);
  }

  // Complete the night registered at bedtime.
  async function handleCompleteNight(id: string, input: SleepLogInput, tagIds: string[]) {
    upsertLog(await updateSleepLog(id, input, true, tagIds));
    setForceComplete(false);
  }

  async function handleUpdate(input: SleepLogInput, tagIds: string[]) {
    if (!editingLog) {
      return;
    }
    const isComplete = editingLog.isComplete || tagIds.length > 0;
    upsertLog(await updateSleepLog(editingLog.id, input, isComplete, tagIds));
    setEditingLog(null);
  }

  async function handleDelete(log: SleepLog) {
    if (
      !window.confirm(
        `¿Eliminar el registro de sueño de la noche del ${formatDateEs(log.sleepDate)}?`,
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeletingId(log.id);
    try {
      await deleteSleepLog(log.id);
      logsRes.setData((logsRes.data ?? []).filter((item) => item.id !== log.id));
      if (editingLog?.id === log.id) {
        setEditingLog(null);
      }
    } catch (error) {
      setDeleteError(
        error instanceof SleepApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo eliminar el registro. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const weekLogs = sleepLogsInLastDays(logs, 7);
  const weekAvgMinutes = averageSleepMinutes(weekLogs);
  const chartData = weekLogs
    .map((log) => ({
      sleepDate: log.sleepDate,
      minutes: estimatedSleepMinutes(log.bedtime, log.wakeTime),
    }))
    .filter((point): point is { sleepDate: string; minutes: number } => point.minutes !== null)
    .sort((a, b) => a.sleepDate.localeCompare(b.sleepDate));

  const bothLoaded = logsRes.loaded && tagsRes.loaded;

  if (!bothLoaded && (logsRes.isLoading || tagsRes.isLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando registros de sueño…</p>
      </div>
    );
  }

  if (!bothLoaded && (logsRes.error || tagsRes.error)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {logsRes.error ?? tagsRes.error}
        </p>
        <button
          type="button"
          onClick={() => {
            void logsRes.refresh();
            void tagsRes.refresh();
          }}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const incomplete = logs.find((log) => !log.isComplete) ?? null;

  const cardClass = "rounded-xl border border-border bg-surface p-4";

  function renderPrimary() {
    if (editingLog) {
      return (
        <section className={cardClass}>
          <h2 className="text-sm font-medium text-muted">Editar registro</h2>
          <div className="mt-3">
            <SleepForm
              key={editingLog.id}
              initial={valuesFromLog(editingLog)}
              showTags
              tags={tags}
              onCreateTag={handleCreateTag}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingLog(null)}
            />
          </div>
        </section>
      );
    }

    // A night is registered but not yet completed: keep the prompt visible.
    if (incomplete) {
      if (phase === "wake" || forceComplete) {
        return (
          <section className={cardClass}>
            <h2 className="text-sm font-medium text-muted">Completar noche</h2>
            <p className="mt-1 text-xs text-muted">
              Noche del {formatDateEs(incomplete.sleepDate)}. Marca cómo has dormido.
            </p>
            <div className="mt-3">
              <SleepForm
                key={incomplete.id}
                initial={valuesFromLog(incomplete)}
                showTags
                tags={tags}
                onCreateTag={handleCreateTag}
                submitLabel="Completar noche"
                submittingLabel="Guardando…"
                onSubmit={(input, tagIds) => handleCompleteNight(incomplete.id, input, tagIds)}
              />
            </div>
          </section>
        );
      }
      return (
        <section className={cardClass}>
          <h2 className="text-sm font-medium text-muted">Noche registrada</h2>
          <p className="mt-1 text-sm text-muted">
            Has registrado la noche del {formatDateEs(incomplete.sleepDate)}. Cuando despiertes
            podrás marcar cómo has dormido.
          </p>
          <button
            type="button"
            onClick={() => setForceComplete(true)}
            className="mt-3 min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-accent"
          >
            Completar ahora
          </button>
        </section>
      );
    }

    // No pending night: the new-entry form is hidden behind a button.
    if (showCreateForm || logs.length === 0) {
      const onCancel = logs.length > 0 ? () => setShowCreateForm(false) : undefined;
      if (phase === "bedtime") {
        return (
          <section className={cardClass}>
            <h2 className="text-sm font-medium text-muted">Registrar noche</h2>
            <p className="mt-1 text-xs text-muted">
              Se guarda con la hora actual; por la mañana podrás marcar cómo has dormido.
            </p>
            <div className="mt-3">
              <SleepForm
                initial={{
                  sleepDate: defaultSleepDate("bedtime"),
                  bedtime: currentTime(),
                  wakeTime: DEFAULT_WAKE_TIME,
                  note: "",
                  tagIds: [],
                }}
                showTags={false}
                tags={tags}
                onCreateTag={handleCreateTag}
                submitLabel="Registrar noche"
                submittingLabel="Registrando…"
                onSubmit={(input) => handleRegisterNight(input)}
                onCancel={onCancel}
              />
            </div>
          </section>
        );
      }
      return (
        <section className={cardClass}>
          <h2 className="text-sm font-medium text-muted">¿Cómo has dormido?</h2>
          <div className="mt-3">
            <SleepForm
              initial={{
                sleepDate: defaultSleepDate("wake"),
                bedtime: "23:00",
                wakeTime: DEFAULT_WAKE_TIME,
                note: "",
                tagIds: [],
              }}
              showTags
              tags={tags}
              onCreateTag={handleCreateTag}
              submitLabel="Registrar"
              submittingLabel="Registrando…"
              onSubmit={handleCreateComplete}
              onCancel={onCancel}
            />
          </div>
        </section>
      );
    }

    return (
      <button
        type="button"
        onClick={() => setShowCreateForm(true)}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        <MoonStar aria-hidden className="size-4" />
        Nuevo registro
      </button>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {renderPrimary()}

      {logs.length === 0 ? (
        <EmptyState
          icon={MoonStar}
          title="Aún no hay registros de sueño"
          description="Registra tu primera noche con el formulario de arriba; aquí verás tu historial y la media de los últimos 7 días."
        />
      ) : (
        <>
          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-sm font-medium text-muted">Últimos 7 días</h2>
            {weekAvgMinutes !== null ? (
              <div className="mt-3 flex flex-col gap-3">
                <div>
                  <p className="text-xl font-semibold text-accent">
                    {formatSleepDuration(weekAvgMinutes)}
                  </p>
                  <p className="text-xs text-muted">Duración media estimada</p>
                </div>
                {chartData.length > 0 ? (
                  <SleepBarChart
                    data={chartData}
                    ariaLabel="Duración del sueño en los últimos 7 días"
                  />
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Registra al menos una noche de los últimos 7 días para ver tu media.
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
                const minutes = estimatedSleepMinutes(log.bedtime, log.wakeTime);
                const tagNames = log.tagIds.map(tagName).filter(Boolean);
                return (
                  <li key={log.id} className="flex items-center gap-3 py-3">
                    <div className="flex flex-1 flex-col gap-0.5">
                      <p className="text-base font-semibold">
                        {minutes !== null ? formatSleepDuration(minutes) : "—"}
                      </p>
                      <p className="text-xs text-muted">
                        {formatDateEs(log.sleepDate)}
                        {log.bedtime && log.wakeTime ? ` · ${log.bedtime}–${log.wakeTime}` : ""}
                      </p>
                      {log.isComplete ? (
                        tagNames.length > 0 ? (
                          <p className="text-xs text-muted">{tagNames.join(" · ")}</p>
                        ) : null
                      ) : (
                        <p className="text-xs font-medium text-warning">Pendiente de completar</p>
                      )}
                      {log.note ? <p className="text-xs text-muted">{log.note}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingLog(log)}
                      aria-label={`Editar registro del ${formatDateEs(log.sleepDate)}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-accent"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      disabled={deletingId === log.id}
                      aria-label={`Eliminar registro del ${formatDateEs(log.sleepDate)}`}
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
        La duración estimada se calcula desde la hora de acostarte hasta la de despertar; es
        orientativa, no una medición clínica del sueño.
      </p>
    </div>
  );
}
