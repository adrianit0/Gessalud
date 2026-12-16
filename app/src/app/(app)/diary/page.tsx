"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { UndoToast } from "@/components/undo-toast";
import {
  addActivityLog,
  addActivityType,
  deleteActivityLog,
  updateActivityLog,
  type ActivityLog,
  type ActivityType,
} from "@/features/activity/api";
import { ActivityForm, activityLogToFormValues } from "@/features/activity/activity-form";
import { burnedCalories, logsOfDay } from "@/features/activity/calories";
import type { ActivityLogInput, ActivityTypeInput } from "@/features/activity/schemas";
import { AddSheet } from "@/features/diary/add-sheet";
import { DayActivities } from "@/features/diary/day-activities";
import { CopyFrom } from "@/features/diary/copy-from";
import { DayNoteEditor } from "@/features/diary/day-note-editor";
import { DaySummary } from "@/features/diary/day-summary";
import { EntryActions } from "@/features/diary/entry-actions";
import { EntryForm, type EntryFormResult } from "@/features/diary/entry-form";
import { copyOfEntry } from "@/features/diary/from-catalog";
import { DEFAULT_GOALS, goalsWithExercise } from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import { MealActions } from "@/features/diary/meal-actions";
import { MealSection, entryDisplayName } from "@/features/diary/meal-section";
import { groupByMeal, sumNutrients } from "@/features/diary/nutrition";
import {
  createEntries,
  createEntry,
  deleteEntry,
  listDayEntries,
  restoreEntry,
  saveDayNote,
  updateEntry,
} from "@/features/diary/repository";
import {
  createSavedMeal,
  deleteSavedMeal,
  itemFromEntry,
  listSavedMeals,
} from "@/features/diary/saved-meals";
import {
  mealLabels,
  mealValues,
  type DiaryEntry,
  type Meal,
  type NewEntryInput,
} from "@/features/diary/schemas";
import { shortDateLabel, weekDates } from "@/features/diary/week";
import { WeekStrip } from "@/features/diary/week-strip";
import { addFood, FoodApiError, type Food } from "@/features/foods/api";
import type { FoodInput } from "@/features/foods/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import {
  activityLogsResource,
  activityTypesResource,
  foodsResource,
  recipesResource,
} from "@/features/shared/resources";
import { addDays, currentTimeHhmm, isoDateOfTimestamp, todayIsoDate } from "@/lib/dates";

const EMPTY_DATES: ReadonlySet<string> = new Set();
const NO_ENTRIES: DiaryEntry[] = [];
const HISTORY_DAYS = 90;

type SheetState =
  | { mode: "add"; meal: Meal; time: string }
  | { mode: "edit"; entry: DiaryEntry }
  | { mode: "meal"; meal: Meal }
  | { mode: "activity" }
  | { mode: "activityEdit"; log: ActivityLog }
  | null;

interface UndoState {
  message: string;
  undo: () => Promise<void>;
}

function foodErrorMessage(error: unknown): string {
  if (error instanceof FoodApiError && error.isNetworkError) {
    return "La comida está guardada, pero sin conexión no se ha podido crear el alimento.";
  }
  if (error instanceof Error && /duplicate|unique/i.test(error.message)) {
    return "La comida está guardada, pero ya existe un alimento con ese nombre.";
  }
  return "La comida está guardada, pero no se ha podido crear el alimento.";
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Nutrition diary (It-8 + It-9): one day with its 5 meals, totals and goal
 * summary; add from my foods, saved meals and recipes (Recientes, Frecuentes,
 * Favoritos) or quick log; edit, move, copy, duplicate and delete with undo;
 * copy a meal or the whole day from another date; day note. Reads the local
 * database reactively and writes local-first (ADR-007).
 */
export default function DiaryPage() {
  const { db, requestSync, isSyncing, syncError } = useLocalData();
  const [today] = useState(todayIsoDate);
  const [date, setDate] = useState(today);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Catalog (online, ADR-005) for the "Añadir" sheet.
  const foodsRes = useResource(foodsResource);
  const recipesRes = useResource(recipesResource);
  const catalogError =
    (!foodsRes.loaded && foodsRes.error) || (!recipesRes.loaded && recipesRes.error) || null;

  // Physical activity (online, ADR-005): its kcal burned raise the day's goal.
  const activityTypesRes = useResource(activityTypesResource);
  const activityLogsRes = useResource(activityLogsResource);
  const activityTypes = activityTypesRes.data ?? [];
  const dayActivities = logsOfDay(activityLogsRes.data ?? [], date);
  const burnedKcal = burnedCalories(dayActivities);
  const activityUnavailable = !activityTypesRes.loaded && !activityTypesRes.isLoading;

  // Results carry their date: while a new day loads, the previous day's data
  // is never shown (nor used to seed the note editor).
  const dayData = useLiveQuery(
    async () => ({
      date,
      entries: await listDayEntries(db, date),
      note: (await db.dayNotes.get(date)) ?? null,
    }),
    [db, date],
  );
  const current = dayData?.date === date ? dayData : null;
  const entries = current?.entries;
  const pending = useLiveQuery(() => db.syncQueue.count(), [db]) ?? 0;
  const savedMeals = useLiveQuery(() => listSavedMeals(db), [db]) ?? [];

  // Recientes / Frecuentes: last 90 days, only read while the sheet is open.
  const isAdding = sheet?.mode === "add";
  const history =
    useLiveQuery(
      () =>
        isAdding
          ? db.diaryEntries
              .where("entryDate")
              .between(addDays(today, -HISTORY_DAYS), "9999-12-31", true, true)
              .toArray()
          : Promise.resolve(NO_ENTRIES),
      [db, isAdding, today],
    ) ?? NO_ENTRIES;

  // Days of the visible week with at least one live entry (check marks).
  const week = weekDates(date);
  const weekStart = week[0];
  const weekEnd = week[6];
  const loggedDates = useLiveQuery(async () => {
    const rows = await db.diaryEntries
      .where("entryDate")
      .between(weekStart, weekEnd, true, true)
      .toArray();
    return new Set(rows.filter((row) => !row.deletedAt).map((row) => row.entryDate));
  }, [db, weekStart, weekEnd]);

  // The header "Actualizar" button syncs the diary and reloads the catalog.
  useRegisterPageRefresh(
    requestSync,
    foodsRes.refresh,
    recipesRes.refresh,
    activityTypesRes.refresh,
    activityLogsRes.refresh,
  );

  const closeSheet = useCallback(() => setSheet(null), []);
  const dismissUndo = useCallback(() => setUndo(null), []);

  /** Closes the sheet, offers an undo if given and uploads the change. */
  function done(undoState?: UndoState) {
    setSheet(null);
    setNotice(null);
    if (undoState) {
      setUndo(undoState);
    }
    void requestSync();
  }

  /** Creates entries and offers to undo them (soft delete). */
  async function addWithUndo(inputs: NewEntryInput[], message: string) {
    const created = await createEntries(db, inputs);
    done({
      message,
      undo: async () => {
        for (const entry of created) {
          await deleteEntry(db, entry.id);
        }
      },
    });
  }

  async function handleAddEntries(inputs: NewEntryInput[]) {
    const message =
      inputs.length === 1
        ? `«${inputs[0].name ?? "Entrada"}» añadido`
        : `${plural(inputs.length, "alimento añadido", "alimentos añadidos")}`;
    await addWithUndo(inputs, message);
  }

  function appendFood(food: Food) {
    if (foodsRes.data) {
      foodsRes.setData([...foodsRes.data, food].sort((a, b) => a.name.localeCompare(b.name, "es")));
    }
  }

  async function handleCreateFood(input: FoodInput): Promise<Food> {
    const food = await addFood(input);
    appendFood(food);
    return food;
  }

  async function handleQuickLog(result: EntryFormResult) {
    const entry = await createEntry(db, {
      entryDate: date,
      meal: result.meal,
      foodId: null,
      recipeId: null,
      name: result.name,
      quantity: null,
      unit: null,
      servings: null,
      kcal: result.kcal,
      fat: result.fat,
      satFat: null,
      carbs: result.carbs,
      sugar: null,
      fiber: null,
      protein: result.protein,
      salt: null,
      entryTime: result.time,
      note: null,
      source: "quick",
    });
    done();

    if (result.saveAsFood && result.name) {
      try {
        // Saved per unit (1 ud = the values just logged), so it can be reused.
        const food = await addFood({
          name: result.name,
          unit: "ud",
          caloriesReference: result.kcal,
          caloriesPending: false,
          servingSize: 1,
          fat: result.fat,
          carbs: result.carbs,
          protein: result.protein,
        });
        appendFood(food);
        await updateEntry(db, entry.id, { foodId: food.id, quantity: 1, unit: "ud" });
        void requestSync();
      } catch (error) {
        setNotice(foodErrorMessage(error));
      }
    }
  }

  async function handleEdit(entry: DiaryEntry, result: EntryFormResult) {
    await updateEntry(db, entry.id, {
      meal: result.meal,
      name: result.name,
      kcal: result.kcal,
      fat: result.fat,
      carbs: result.carbs,
      protein: result.protein,
      ...result.extras,
      quantity: entry.quantity !== null ? (result.quantity ?? entry.quantity) : null,
      entryTime: result.time,
    });
    done();
  }

  async function handleDelete(entry: DiaryEntry) {
    await deleteEntry(db, entry.id);
    done({
      message: `«${entryDisplayName(entry)}» borrada`,
      undo: async () => {
        await restoreEntry(db, entry.id);
      },
    });
  }

  async function handleDuplicate(entry: DiaryEntry) {
    await addWithUndo(
      [copyOfEntry(entry, entry.entryDate, entry.meal)],
      `«${entryDisplayName(entry)}» duplicada`,
    );
  }

  async function handleMove(entry: DiaryEntry, toDate: string, toMeal: Meal) {
    await updateEntry(db, entry.id, { entryDate: toDate, meal: toMeal });
    done({
      message: `Movida a ${mealLabels[toMeal].toLowerCase()} del ${shortDateLabel(toDate, today)}`,
      undo: async () => {
        await updateEntry(db, entry.id, { entryDate: entry.entryDate, meal: entry.meal });
      },
    });
  }

  async function handleCopy(entry: DiaryEntry, toDate: string, toMeal: Meal) {
    await addWithUndo(
      [copyOfEntry(entry, toDate, toMeal)],
      `Copiada a ${mealLabels[toMeal].toLowerCase()} del ${shortDateLabel(toDate, today)}`,
    );
  }

  /** Copies the entries of `fromDate` (one meal, or the whole day) into the viewed date. */
  async function handleCopyFrom(fromDate: string, meal: Meal | null) {
    const source = (await listDayEntries(db, fromDate)).filter(
      (entry) => meal === null || entry.meal === meal,
    );
    if (source.length === 0) {
      setSheet(null);
      setNotice(
        `No hay registros ${meal ? `en ${mealLabels[meal].toLowerCase()} ` : ""}del ${shortDateLabel(fromDate, today)} para copiar.`,
      );
      return;
    }
    await addWithUndo(
      source.map((entry) => copyOfEntry(entry, date, entry.meal)),
      `${plural(source.length, "entrada copiada", "entradas copiadas")} del ${shortDateLabel(fromDate, today)}`,
    );
  }

  async function handleSaveAsMeal(meal: Meal, name: string) {
    const mealEntries = (entries ?? []).filter((entry) => entry.meal === meal);
    const saved = await createSavedMeal(db, name, mealEntries.map(itemFromEntry));
    done({
      message: `Comida «${saved.name}» guardada`,
      undo: async () => {
        await deleteSavedMeal(db, saved.id);
      },
    });
  }

  function sortedLogs(logs: ActivityLog[]): ActivityLog[] {
    return logs.slice().sort((a, b) => b.performedAt.localeCompare(a.performedAt));
  }

  async function handleCreateActivityType(input: ActivityTypeInput): Promise<ActivityType> {
    const created = await addActivityType(input);
    activityTypesRes.setData(
      [...activityTypes, created].sort((a, b) => a.name.localeCompare(b.name, "es")),
    );
    return created;
  }

  async function handleAddActivity(input: ActivityLogInput) {
    const created = await addActivityLog(input);
    activityLogsRes.setData(sortedLogs([created, ...(activityLogsRes.data ?? [])]));
    setSheet(null);
    const loggedDate = isoDateOfTimestamp(created.performedAt);
    setNotice(
      loggedDate === date ? null : `Actividad registrada el ${shortDateLabel(loggedDate, today)}.`,
    );
  }

  async function handleUpdateActivity(log: ActivityLog, input: ActivityLogInput) {
    const updated = await updateActivityLog(log.id, input);
    activityLogsRes.setData(
      sortedLogs((activityLogsRes.data ?? []).map((item) => (item.id === log.id ? updated : item))),
    );
    setSheet(null);
  }

  async function handleDeleteActivity(log: ActivityLog) {
    if (!window.confirm("¿Eliminar esta actividad? Sus kcal dejarán de sumarse al objetivo.")) {
      return;
    }
    try {
      await deleteActivityLog(log.id);
      activityLogsRes.setData((activityLogsRes.data ?? []).filter((item) => item.id !== log.id));
      setSheet(null);
    } catch {
      setSheet(null);
      setNotice("No se pudo eliminar la actividad. Comprueba tu conexión.");
    }
  }

  async function handleUndo() {
    if (!undo) {
      return;
    }
    await undo.undo();
    setUndo(null);
    void requestSync();
  }

  async function handleSaveNote(note: string) {
    await saveDayNote(db, date, note);
    void requestSync();
  }

  const groups = entries ? groupByMeal(entries) : null;
  const totals = sumNutrients(entries ?? []);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <WeekStrip
        date={date}
        today={today}
        loggedDates={loggedDates ?? EMPTY_DATES}
        onChange={setDate}
      />

      {syncError ? (
        <p role="alert" className="rounded-lg bg-warning/10 p-3 text-sm text-warning">
          No se pudo sincronizar con el servidor ({syncError}). Tus cambios están guardados en el
          dispositivo.
        </p>
      ) : pending > 0 && !isSyncing ? (
        <p className="text-center text-xs text-muted">
          {plural(pending, "cambio pendiente", "cambios pendientes")} de subir
        </p>
      ) : null}

      {notice ? (
        <p role="alert" className="rounded-lg bg-warning/10 p-3 text-sm text-warning">
          {notice}
        </p>
      ) : null}

      {groups === null ? (
        <p role="status" className="py-8 text-center text-sm text-muted">
          Cargando diario…
        </p>
      ) : (
        <>
          <DaySummary
            totals={totals}
            goals={goalsWithExercise(DEFAULT_GOALS, burnedKcal)}
            burnedKcal={burnedKcal}
            isDefaultGoal
          />
          {mealValues.map((meal) => (
            <MealSection
              key={meal}
              meal={meal}
              entries={groups[meal]}
              onAdd={(selected) =>
                setSheet({ mode: "add", meal: selected, time: currentTimeHhmm() })
              }
              onActions={(selected) => setSheet({ mode: "meal", meal: selected })}
              onSelect={(entry) => setSheet({ mode: "edit", entry })}
            />
          ))}
          <DayActivities
            logs={dayActivities}
            types={activityTypes}
            isFuture={date > today}
            unavailable={activityUnavailable}
            onAdd={() => setSheet({ mode: "activity" })}
            onSelect={(log) => setSheet({ mode: "activityEdit", log })}
          />
          <section
            aria-label="Copiar el día"
            className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4"
          >
            <h2 className="text-base font-semibold">Copiar el día entero</h2>
            <CopyFrom
              date={date}
              what="el día"
              onCopy={(fromDate) => handleCopyFrom(fromDate, null)}
            />
          </section>
        </>
      )}

      {current ? (
        <DayNoteEditor key={date} initialNote={current.note?.note ?? ""} onSave={handleSaveNote} />
      ) : null}

      {sheet?.mode === "add" ? (
        <BottomSheet title={`Añadir a ${mealLabels[sheet.meal]}`} onClose={closeSheet}>
          <AddSheet
            date={date}
            meal={sheet.meal}
            defaultTime={sheet.time}
            foods={foodsRes.data}
            recipes={recipesRes.data}
            catalogError={catalogError}
            savedMeals={savedMeals}
            history={history}
            onAddEntries={handleAddEntries}
            onQuickLog={handleQuickLog}
            onCreateFood={handleCreateFood}
          />
        </BottomSheet>
      ) : null}

      {sheet?.mode === "edit" ? (
        <BottomSheet title={entryDisplayName(sheet.entry)} onClose={closeSheet}>
          <EntryForm
            entry={sheet.entry}
            initialMeal={sheet.entry.meal}
            onSubmit={(result) => handleEdit(sheet.entry, result)}
            onDelete={() => void handleDelete(sheet.entry)}
          />
          <EntryActions
            entry={sheet.entry}
            onDuplicate={() => handleDuplicate(sheet.entry)}
            onMove={(toDate, toMeal) => handleMove(sheet.entry, toDate, toMeal)}
            onCopy={(toDate, toMeal) => handleCopy(sheet.entry, toDate, toMeal)}
          />
        </BottomSheet>
      ) : null}

      {sheet?.mode === "meal" ? (
        <BottomSheet title={`Opciones de ${mealLabels[sheet.meal]}`} onClose={closeSheet}>
          <MealActions
            date={date}
            meal={sheet.meal}
            entryCount={groups?.[sheet.meal].length ?? 0}
            onCopyFrom={(fromDate) => handleCopyFrom(fromDate, sheet.meal)}
            onSaveAsMeal={(name) => handleSaveAsMeal(sheet.meal, name)}
          />
        </BottomSheet>
      ) : null}

      {sheet?.mode === "activity" ? (
        <BottomSheet title="Añadir actividad física" onClose={closeSheet}>
          <ActivityForm
            types={activityTypes}
            onCreateType={handleCreateActivityType}
            defaultDate={date}
            submitLabel="Registrar"
            submittingLabel="Registrando…"
            onSubmit={handleAddActivity}
            onCancel={closeSheet}
          />
        </BottomSheet>
      ) : null}

      {sheet?.mode === "activityEdit" ? (
        <BottomSheet title="Editar actividad física" onClose={closeSheet}>
          <ActivityForm
            key={sheet.log.id}
            types={activityTypes}
            onCreateType={handleCreateActivityType}
            initial={activityLogToFormValues(sheet.log)}
            submitLabel="Guardar cambios"
            submittingLabel="Guardando…"
            onSubmit={(input) => handleUpdateActivity(sheet.log, input)}
            onCancel={closeSheet}
          />
          <button
            type="button"
            onClick={() => void handleDeleteActivity(sheet.log)}
            className="mt-3 min-h-11 w-full rounded-lg border border-danger/40 px-6 text-sm font-medium text-danger"
          >
            Eliminar actividad
          </button>
        </BottomSheet>
      ) : null}

      {undo ? (
        <UndoToast
          key={undo.message}
          message={undo.message}
          onUndo={() => void handleUndo()}
          onDismiss={dismissUndo}
        />
      ) : null}
    </div>
  );
}
