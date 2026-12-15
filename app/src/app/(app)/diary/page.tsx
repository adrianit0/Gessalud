"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { UndoToast } from "@/components/undo-toast";
import { DayNoteEditor } from "@/features/diary/day-note-editor";
import { DaySummary } from "@/features/diary/day-summary";
import { EntryForm, type EntryFormResult } from "@/features/diary/entry-form";
import { DEFAULT_GOALS } from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import { MealSection, entryDisplayName } from "@/features/diary/meal-section";
import { groupByMeal, sumNutrients } from "@/features/diary/nutrition";
import {
  createEntry,
  deleteEntry,
  listDayEntries,
  restoreEntry,
  saveDayNote,
  updateEntry,
} from "@/features/diary/repository";
import { mealLabels, mealValues, type DiaryEntry, type Meal } from "@/features/diary/schemas";
import { weekDates } from "@/features/diary/week";
import { WeekStrip } from "@/features/diary/week-strip";
import { addFood, FoodApiError, type Food } from "@/features/foods/api";
import { useRegisterPageRefresh, useUpdateCache } from "@/features/shared/data-cache";
import { foodsResource } from "@/features/shared/resources";
import { currentTimeHhmm, todayIsoDate } from "@/lib/dates";

const EMPTY_DATES: ReadonlySet<string> = new Set();

type SheetState = { mode: "create"; meal: Meal } | { mode: "edit"; entry: DiaryEntry } | null;

function foodErrorMessage(error: unknown): string {
  if (error instanceof FoodApiError && error.isNetworkError) {
    return "La comida está guardada, pero sin conexión no se ha podido crear el alimento.";
  }
  if (error instanceof Error && /duplicate|unique/i.test(error.message)) {
    return "La comida está guardada, pero ya existe un alimento con ese nombre.";
  }
  return "La comida está guardada, pero no se ha podido crear el alimento.";
}

/**
 * Nutrition diary (It-8, HU-080..085): one day with its 5 meals, totals and
 * goal summary, quick log, editing and delete with undo, and a day note. Reads
 * the local database reactively and writes local-first (ADR-007).
 */
export default function DiaryPage() {
  const { db, requestSync, isSyncing, syncError } = useLocalData();
  const [today] = useState(todayIsoDate);
  const [date, setDate] = useState(today);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const updateCache = useUpdateCache();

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

  // The header "Actualizar" button runs a sync pass for this page.
  useRegisterPageRefresh(requestSync);

  const closeSheet = useCallback(() => setSheet(null), []);
  const dismissUndo = useCallback(() => setUndo(null), []);

  async function handleCreate(result: EntryFormResult) {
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
    setSheet(null);
    setNotice(null);
    void requestSync();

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
        updateCache(foodsResource, (previous: Food[]) =>
          [...previous, food].sort((a, b) => a.name.localeCompare(b.name, "es")),
        );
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
    setSheet(null);
    void requestSync();
  }

  async function handleDelete(entry: DiaryEntry) {
    await deleteEntry(db, entry.id);
    setSheet(null);
    setUndo({ id: entry.id, name: entryDisplayName(entry) });
    void requestSync();
  }

  async function handleUndo() {
    if (!undo) {
      return;
    }
    await restoreEntry(db, undo.id);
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
          {pending} {pending === 1 ? "cambio pendiente" : "cambios pendientes"} de subir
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
          <DaySummary totals={totals} goals={DEFAULT_GOALS} isDefaultGoal />
          {mealValues.map((meal) => (
            <MealSection
              key={meal}
              meal={meal}
              entries={groups[meal]}
              onAdd={(selected) => setSheet({ mode: "create", meal: selected })}
              onSelect={(entry) => setSheet({ mode: "edit", entry })}
            />
          ))}
        </>
      )}

      {current ? (
        <DayNoteEditor key={date} initialNote={current.note?.note ?? ""} onSave={handleSaveNote} />
      ) : null}

      {sheet?.mode === "create" ? (
        <BottomSheet title={`Registro rápido · ${mealLabels[sheet.meal]}`} onClose={closeSheet}>
          <EntryForm
            initialMeal={sheet.meal}
            defaultTime={currentTimeHhmm()}
            onSubmit={handleCreate}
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
        </BottomSheet>
      ) : null}

      {undo ? (
        <UndoToast
          message={`«${undo.name}» borrada`}
          onUndo={() => void handleUndo()}
          onDismiss={dismissUndo}
        />
      ) : null}
    </div>
  );
}
