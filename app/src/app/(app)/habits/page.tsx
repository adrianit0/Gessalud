"use client";

import { Plus, Sprout } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  addHabit,
  addHabitEvent,
  deleteHabit,
  HabitApiError,
  listHabitEvents,
  listHabits,
  setHabitActive,
  updateHabit,
  type Habit,
  type HabitEvent,
} from "@/features/habits/api";
import { HabitForm } from "@/features/habits/habit-form";
import type { HabitEventType, HabitInput } from "@/features/habits/schemas";
import { habitDays } from "@/features/habits/streak";

const eventTypeLabels: Record<HabitEventType, string> = {
  relapse: "Recaída",
  risk: "Riesgo",
  note: "Nota",
};

const eventTypeStyles: Record<HabitEventType, string> = {
  relapse: "text-danger",
  risk: "text-warning",
  note: "text-muted",
};

function formatTimestampEs(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateEs(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [events, setEvents] = useState<HabitEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [eventDraft, setEventDraft] = useState<{ habitId: string; type: HabitEventType } | null>(
    null,
  );
  const [eventNote, setEventNote] = useState("");
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [habitList, eventList] = await Promise.all([listHabits(), listHabitEvents()]);
        if (!active) {
          return;
        }
        setHabits(habitList);
        setEvents(eventList);
      } catch (error) {
        if (!active) {
          return;
        }
        setLoadError(
          error instanceof HabitApiError && error.isNetworkError
            ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
            : "No se pudieron cargar tus hábitos. Inténtalo de nuevo.",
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

  function eventsOf(habitId: string): HabitEvent[] {
    return events.filter((event) => event.habitTrackerId === habitId);
  }

  function toErrorMessage(error: unknown, fallback: string): string {
    return error instanceof HabitApiError && error.isNetworkError
      ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
      : fallback;
  }

  async function handleCreate(input: HabitInput) {
    const created = await addHabit(input);
    setHabits((current) => [...current, created]);
    setShowCreateForm(false);
  }

  async function handleUpdate(input: HabitInput) {
    if (!editingHabit) {
      return;
    }
    const updated = await updateHabit(editingHabit.id, input);
    setHabits((current) => current.map((habit) => (habit.id === updated.id ? updated : habit)));
    setEditingHabit(null);
  }

  async function handleSetActive(habit: Habit, isActive: boolean) {
    if (!isActive && !window.confirm(`¿Archivar el hábito "${habit.name}"?`)) {
      return;
    }
    setActionError(null);
    setBusyId(habit.id);
    try {
      const updated = await setHabitActive(habit.id, isActive);
      setHabits((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setActionError(toErrorMessage(error, "No se pudo actualizar el hábito. Inténtalo de nuevo."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(habit: Habit) {
    if (!window.confirm(`¿Eliminar el hábito "${habit.name}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    setActionError(null);
    setBusyId(habit.id);
    try {
      await deleteHabit(habit.id);
      setHabits((current) => current.filter((item) => item.id !== habit.id));
      if (expandedId === habit.id) {
        setExpandedId(null);
      }
    } catch (error) {
      setActionError(toErrorMessage(error, "No se pudo eliminar el hábito. Inténtalo de nuevo."));
    } finally {
      setBusyId(null);
    }
  }

  function openEventDraft(habitId: string, type: HabitEventType) {
    setEventDraft({ habitId, type });
    setEventNote("");
    setExpandedId(habitId);
    setActionError(null);
  }

  async function handleSaveEvent() {
    if (!eventDraft) {
      return;
    }
    setIsSavingEvent(true);
    setActionError(null);
    try {
      const note = eventNote.trim();
      const created = await addHabitEvent(eventDraft.habitId, {
        eventType: eventDraft.type,
        note: note === "" ? null : note,
      });
      setEvents((current) => [created, ...current]);
      setEventDraft(null);
      setEventNote("");
    } catch (error) {
      setActionError(toErrorMessage(error, "No se pudo guardar el evento. Inténtalo de nuevo."));
    } finally {
      setIsSavingEvent(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando hábitos…</p>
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

  const activeHabits = habits.filter((habit) => habit.isActive);
  const archivedHabits = habits.filter((habit) => !habit.isActive);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {editingHabit ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Editar hábito</h2>
          <div className="mt-3">
            <HabitForm
              key={editingHabit.id}
              initial={{
                name: editingHabit.name,
                description: editingHabit.description ?? "",
                startedAt: editingHabit.startedAt,
                motivation: editingHabit.motivation ?? "",
                resetOnRelapse: editingHabit.resetOnRelapse,
              }}
              submitLabel="Guardar cambios"
              submittingLabel="Guardando…"
              onSubmit={handleUpdate}
              onCancel={() => setEditingHabit(null)}
            />
          </div>
        </section>
      ) : showCreateForm || habits.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Nuevo hábito</h2>
          <div className="mt-3">
            <HabitForm
              submitLabel="Crear hábito"
              submittingLabel="Creando…"
              onSubmit={handleCreate}
              onCancel={habits.length > 0 ? () => setShowCreateForm(false) : undefined}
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
          Nuevo hábito
        </button>
      )}

      {actionError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      {habits.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="Aún no sigues ningún hábito"
          description="Crea tu primer hábito con el formulario de arriba; aquí verás tus días acumulados y podrás registrar recaídas y riesgos."
        />
      ) : (
        <>
          {activeHabits.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {activeHabits.map((habit) => {
                const habitEvents = eventsOf(habit.id);
                const days = habitDays(habit, habitEvents);
                const expanded = expandedId === habit.id;
                return (
                  <li key={habit.id} className="rounded-xl border border-border bg-surface p-4">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : habit.id)}
                      aria-expanded={expanded}
                      className="flex min-h-11 w-full items-center gap-3 text-left"
                    >
                      <div className="flex flex-1 flex-col gap-0.5">
                        <h3 className="text-base font-semibold">{habit.name}</h3>
                        <p className="text-xs text-muted">
                          Desde el {formatDateEs(habit.startedAt)}
                        </p>
                      </div>
                      <p className="text-right">
                        <span className="text-xl font-semibold text-accent">{days}</span>{" "}
                        <span className="text-xs text-muted">{days === 1 ? "día" : "días"}</span>
                      </p>
                    </button>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEventDraft(habit.id, "risk")}
                        className="min-h-11 flex-1 rounded-lg border border-border px-3 text-sm font-medium text-warning"
                      >
                        Riesgo
                      </button>
                      <button
                        type="button"
                        onClick={() => openEventDraft(habit.id, "relapse")}
                        className="min-h-11 flex-1 rounded-lg border border-border px-3 text-sm font-medium text-danger"
                      >
                        Recaída
                      </button>
                      <button
                        type="button"
                        onClick={() => openEventDraft(habit.id, "note")}
                        className="min-h-11 flex-1 rounded-lg border border-border px-3 text-sm font-medium text-muted"
                      >
                        Nota
                      </button>
                    </div>

                    {eventDraft?.habitId === habit.id ? (
                      <div className="mt-3 flex flex-col gap-2 rounded-lg bg-surface-raised p-3">
                        {habit.motivation ? (
                          <p className="text-sm">
                            <span className="text-muted">Tu motivación:</span> {habit.motivation}
                          </p>
                        ) : null}
                        <label htmlFor={`event-note-${habit.id}`} className="text-sm font-medium">
                          {eventTypeLabels[eventDraft.type]} — nota (opcional)
                        </label>
                        <textarea
                          id={`event-note-${habit.id}`}
                          value={eventNote}
                          onChange={(event) => setEventNote(event.target.value)}
                          rows={2}
                          placeholder="¿Qué ha pasado? ¿Qué lo ha provocado?"
                          className="rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-accent"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleSaveEvent}
                            disabled={isSavingEvent}
                            className="min-h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
                          >
                            {isSavingEvent ? "Guardando…" : "Guardar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEventDraft(null)}
                            disabled={isSavingEvent}
                            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {expanded ? (
                      <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                        {habit.description ? <p className="text-sm">{habit.description}</p> : null}
                        {habit.motivation && eventDraft?.habitId !== habit.id ? (
                          <p className="text-sm">
                            <span className="text-muted">Tu motivación:</span> {habit.motivation}
                          </p>
                        ) : null}
                        <p className="text-xs text-muted">
                          {habit.resetOnRelapse
                            ? "Una recaída reinicia el contador de días."
                            : "Las recaídas se anotan sin reiniciar el contador."}
                        </p>

                        {habitEvents.length > 0 ? (
                          <ul className="flex flex-col gap-2">
                            {habitEvents.map((event) => (
                              <li key={event.id} className="flex flex-col gap-0.5 text-sm">
                                <p>
                                  <span
                                    className={`font-medium ${eventTypeStyles[event.eventType]}`}
                                  >
                                    {eventTypeLabels[event.eventType]}
                                  </span>{" "}
                                  <span className="text-xs text-muted">
                                    · {formatTimestampEs(event.occurredAt)}
                                  </span>
                                </p>
                                {event.note ? <p className="text-muted">{event.note}</p> : null}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-muted">Sin eventos registrados.</p>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingHabit(habit)}
                            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-accent"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetActive(habit, false)}
                            disabled={busyId === habit.id}
                            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
                          >
                            Archivar
                          </button>
                          {habitEvents.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(habit)}
                              disabled={busyId === habit.id}
                              className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-danger disabled:opacity-50"
                            >
                              Eliminar
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              No tienes hábitos activos. Crea uno nuevo o reactiva uno archivado.
            </p>
          )}

          {archivedHabits.length > 0 ? (
            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-sm font-medium text-muted">Archivados</h2>
              <ul className="mt-2 divide-y divide-border">
                {archivedHabits.map((habit) => (
                  <li key={habit.id} className="flex items-center gap-3 py-3">
                    <p className="flex-1 text-sm">{habit.name}</p>
                    <button
                      type="button"
                      onClick={() => handleSetActive(habit, true)}
                      disabled={busyId === habit.id}
                      className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-accent disabled:opacity-50"
                    >
                      Reactivar
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <p className="px-4 pb-2 text-center text-xs text-muted">
        Una recaída es un dato más, no un fracaso: registrarla te ayuda a entender qué la provoca.
      </p>
    </div>
  );
}
