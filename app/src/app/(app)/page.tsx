"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { UndoToast } from "@/components/undo-toast";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { ActivityForm, activityLogToFormValues } from "@/features/activity/activity-form";
import { burnedCalories, logsOfDay } from "@/features/activity/calories";
import {
  createActivityLog,
  createActivityType,
  deleteActivityLog,
  restoreActivityLog,
  updateActivityLog,
} from "@/features/activity/repository";
import type { ActivityLogInput, ActivityTypeInput } from "@/features/activity/schemas";
import { AddSheet } from "@/features/diary/add-sheet";
import { DayActivities } from "@/features/diary/day-activities";
import { CopyFrom } from "@/features/diary/copy-from";
import { DayNoteEditor } from "@/features/diary/day-note-editor";
import { DaySummary } from "@/features/diary/day-summary";
import { EntryActions } from "@/features/diary/entry-actions";
import { EntryForm, type EntryFormResult } from "@/features/diary/entry-form";
import { copyOfEntry } from "@/features/diary/from-catalog";
import { addedExerciseKcal, dailyGoalsFor } from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import {
  useActivityLogs,
  useActivityTypes,
  useDiaryStreak,
  useFoods,
  useNutritionGoals,
  useRecipes,
} from "@/features/diary/local-hooks";
import { MealActions } from "@/features/diary/meal-actions";
import {
  clearQuickAdd,
  isDiaryQuickAdd,
  mealForTime,
  peekQuickAdd,
  subscribeQuickAdd,
  type QuickAddKind,
} from "@/features/diary/quick-add";
import { MealSection, entryDisplayName } from "@/features/diary/meal-section";
import { groupByMeal, sumNutrients } from "@/features/diary/nutrition";
import {
  createEntries,
  createEntry,
  deleteEntry,
  listDayEntries,
  moveEntry,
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
import { celebrationMessage } from "@/features/diary/streak";
import { StreakCard } from "@/features/diary/streak-card";
import { StreakDetails } from "@/features/diary/streak-details";
import { StreakToast } from "@/features/diary/streak-toast";
import { shortDateLabel, weekDates } from "@/features/diary/week";
import { WeekStrip } from "@/features/diary/week-strip";
import type { Food } from "@/features/foods/api";
import { createFood } from "@/features/foods/repository";
import type { FoodInput } from "@/features/foods/schemas";
import { resolveBarcode } from "@/features/scanner/lookup";
import { useRegisterPageRefresh } from "@/features/shared/data-cache";
import { addDays, currentTimeHhmm, isoDateOfTimestamp, todayIsoDate } from "@/lib/dates";

const EMPTY_DATES: ReadonlySet<string> = new Set();
const NO_ENTRIES: DiaryEntry[] = [];
const HISTORY_DAYS = 90;
/** "Comidas", "Ejercicio", "Notas": titles over the cards, on the background. */
const sectionTitle = "mt-2 text-xl font-bold";

type SheetState =
  | { mode: "add"; meal: Meal; time: string }
  | { mode: "quick"; meal: Meal; time: string }
  | { mode: "edit"; entry: DiaryEntry }
  | { mode: "meal"; meal: Meal }
  | { mode: "activity" }
  | { mode: "activityEdit"; log: ActivityLog }
  | { mode: "streak" }
  | null;

interface UndoState {
  message: string;
  undo: () => Promise<void>;
}

function foodErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === "DuplicateNameError") {
    return `La comida está guardada, pero no se creó el alimento: ${error.message}`;
  }
  return "La comida está guardada, pero no se ha podido crear el alimento.";
}

/** Sheet opened by the bottom bar "+" button (quick add). */
function quickAddSheet(kind: QuickAddKind | null): SheetState {
  if (kind === "food") {
    const time = currentTimeHhmm();
    return { mode: "quick", meal: mealForTime(time), time };
  }
  return kind === "activity" ? { mode: "activity" } : null;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Nutrition diary (It-8 + It-9): one day with its 5 meals, totals and goal
 * summary; add from my foods, saved meals and recipes (Recientes, Frecuentes,
 * Favoritos) or quick log; edit, move, copy, duplicate and delete with undo;
 * copy a meal or the whole day from another date; day note; physical activity
 * (It-9). Everything reads the local database reactively and writes
 * local-first, so it works offline (ADR-007, It-10).
 */
export default function DiaryPage() {
  const { db, userId, requestSync, refresh } = useLocalData();
  const [today] = useState(todayIsoDate);
  const [date, setDate] = useState(today);
  // A quick add asked for before navigating here opens on mount.
  const [sheet, setSheet] = useState<SheetState>(() => quickAddSheet(peekQuickAdd()));
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Catalog for the "Añadir" sheet (local database, It-10).
  const foods = useFoods();
  const recipes = useRecipes();

  // Physical activity: its kcal burned raise the day's goal.
  const allActivityTypes = useActivityTypes() ?? [];
  const activityLogs = useActivityLogs() ?? [];
  const dayActivities = logsOfDay(activityLogs, date);
  const burnedKcal = burnedCalories(dayActivities);

  // Goals of the viewed day (plan kcal + share of exercise kcal, It-12/It-13).
  const storedGoals = useNutritionGoals();
  const goals = storedGoals ?? null;
  const dayGoals = dailyGoalsFor(goals, burnedKcal);
  const addedKcal = addedExerciseKcal(goals, burnedKcal);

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

  // Food diary streak (It-17). When today goes from "nothing logged" to
  // "logged" while the page is open, the streak grew: celebrate it. Adjusted
  // during render (not in an effect) so the first load never celebrates.
  const streak = useDiaryStreak(today);
  const loggedToday = streak?.loggedToday;
  const [seenLoggedToday, setSeenLoggedToday] = useState(loggedToday);
  const [celebration, setCelebration] = useState<string | null>(null);
  if (loggedToday !== seenLoggedToday) {
    setSeenLoggedToday(loggedToday);
    if (seenLoggedToday === false && loggedToday === true && streak) {
      setCelebration(celebrationMessage(streak.current));
    }
  }
  const dismissCelebration = useCallback(() => setCelebration(null), []);

  // The header "Actualizar" button runs a full sync pass (upload + download).
  useRegisterPageRefresh(refresh);

  // Quick add from the bottom bar: the pending request is consumed here, and
  // later requests (with the diary open) open their sheet on the viewed day.
  useEffect(() => {
    if (isDiaryQuickAdd(peekQuickAdd())) {
      clearQuickAdd();
    }
    return subscribeQuickAdd((kind) => {
      if (!isDiaryQuickAdd(kind)) {
        return; // sleep: its page opens it
      }
      clearQuickAdd();
      setSheet(quickAddSheet(kind));
    });
  }, []);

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

  async function handleCreateFood(input: FoodInput): Promise<Food> {
    const food = await createFood(db, input);
    void requestSync();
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
        const food = await createFood(db, {
          name: result.name,
          unit: "ud",
          caloriesReference: result.kcal,
          caloriesPending: false,
          servingSize: 1,
          fat: result.fat,
          carbs: result.carbs,
          protein: result.protein,
        });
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
    // An imported entry becomes "manual" when moved (import key, It-11).
    await moveEntry(db, entry.id, toDate, toMeal);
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

  async function handleCreateActivityType(input: ActivityTypeInput): Promise<ActivityType> {
    const created = await createActivityType(db, userId, input);
    void requestSync();
    return created;
  }

  async function handleAddActivity(input: ActivityLogInput) {
    const created = await createActivityLog(db, input);
    void requestSync();
    setSheet(null);
    const loggedDate = isoDateOfTimestamp(created.performedAt);
    setNotice(
      loggedDate === date ? null : `Actividad registrada el ${shortDateLabel(loggedDate, today)}.`,
    );
  }

  async function handleUpdateActivity(log: ActivityLog, input: ActivityLogInput) {
    await updateActivityLog(db, log.id, input);
    done();
  }

  async function handleDeleteActivity(log: ActivityLog) {
    await deleteActivityLog(db, log.id);
    done({
      message: "Actividad eliminada",
      undo: async () => {
        await restoreActivityLog(db, log.id);
      },
    });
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

      {notice ? (
        <p role="alert" className="rounded-lg bg-warning/10 p-3 text-sm text-warning">
          {notice}
        </p>
      ) : null}

      {streak ? (
        <StreakCard
          streak={streak}
          onOpenDetails={() => setSheet({ mode: "streak" })}
          onRecover={() => setDate(addDays(today, -1))}
        />
      ) : null}

      {groups === null ? (
        <p role="status" className="py-8 text-center text-sm text-muted">
          Cargando diario…
        </p>
      ) : (
        <>
          <DaySummary
            totals={totals}
            goals={dayGoals}
            burnedKcal={addedKcal}
            exercisePercent={goals?.exercisePercent}
            isDefaultGoal={!storedGoals?.plan}
          />
          <section aria-labelledby="diary-meals" className="flex flex-col gap-3">
            <h2 id="diary-meals" className={sectionTitle}>
              Comidas
            </h2>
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
          </section>
          <section aria-labelledby="diary-exercise" className="flex flex-col gap-3">
            <h2 id="diary-exercise" className={sectionTitle}>
              Ejercicio
            </h2>
            <DayActivities
              logs={dayActivities}
              types={allActivityTypes}
              isFuture={date > today}
              onAdd={() => setSheet({ mode: "activity" })}
              onSelect={(log) => setSheet({ mode: "activityEdit", log })}
            />
          </section>
        </>
      )}

      {current ? (
        <section aria-labelledby="diary-notes" className="flex flex-col gap-3">
          <h2 id="diary-notes" className={sectionTitle}>
            Notas
          </h2>
          <DayNoteEditor
            key={date}
            initialNote={current.note?.note ?? ""}
            onSave={handleSaveNote}
          />
        </section>
      ) : null}

      {/* Rarely used: last on the page. */}
      {groups !== null ? (
        <section
          aria-labelledby="diary-copy-day"
          className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
        >
          <h2 id="diary-copy-day" className="text-base font-semibold">
            Copiar el día entero
          </h2>
          <CopyFrom
            date={date}
            what="el día"
            onCopy={(fromDate) => handleCopyFrom(fromDate, null)}
          />
        </section>
      ) : null}

      {sheet?.mode === "add" ? (
        <BottomSheet title={`Añadir a ${mealLabels[sheet.meal]}`} onClose={closeSheet}>
          <AddSheet
            date={date}
            meal={sheet.meal}
            defaultTime={sheet.time}
            foods={foods}
            recipes={recipes}
            savedMeals={savedMeals}
            history={history}
            onAddEntries={handleAddEntries}
            onQuickLog={handleQuickLog}
            onCreateFood={handleCreateFood}
            onResolveBarcode={(code) => resolveBarcode(db, code)}
          />
        </BottomSheet>
      ) : null}

      {sheet?.mode === "quick" ? (
        <BottomSheet title="Registrar alimento" onClose={closeSheet}>
          <EntryForm initialMeal={sheet.meal} defaultTime={sheet.time} onSubmit={handleQuickLog} />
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
            types={allActivityTypes.filter((type) => type.deletedAt === null)}
            onCreateType={handleCreateActivityType}
            defaultDate={date > today ? today : date}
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
            types={allActivityTypes.filter(
              (type) => type.deletedAt === null || type.id === sheet.log.activityTypeId,
            )}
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

      {sheet?.mode === "streak" && streak ? (
        <BottomSheet title="Racha del diario" onClose={closeSheet}>
          <StreakDetails streak={streak} today={today} />
        </BottomSheet>
      ) : null}

      {celebration ? (
        <StreakToast key={celebration} message={celebration} onDismiss={dismissCelebration} />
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
