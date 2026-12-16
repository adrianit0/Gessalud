"use client";

import { Copy, CopyPlus, MoveRight } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { mealLabels, mealValues, type DiaryEntry, type Meal } from "@/features/diary/schemas";

interface EntryActionsProps {
  entry: DiaryEntry;
  onDuplicate: () => Promise<void>;
  onMove: (date: string, meal: Meal) => Promise<void>;
  onCopy: (date: string, meal: Meal) => Promise<void>;
}

/** Duplicate an entry, or move/copy it to another date and meal (It-9). */
export function EntryActions({ entry, onDuplicate, onMove, onCopy }: EntryActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(entry.entryDate);
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [isBusy, setIsBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setIsBusy(true);
    try {
      await action();
    } finally {
      setIsBusy(false);
    }
  }

  const secondary =
    "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium disabled:opacity-50";

  return (
    <section
      aria-label="Más acciones"
      className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
    >
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => run(onDuplicate)}
          className={secondary}
        >
          <CopyPlus aria-hidden className="size-4 text-accent" />
          Duplicar
        </button>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((value) => !value)}
          className={secondary}
        >
          <MoveRight aria-hidden className="size-4 text-accent" />
          Mover o copiar
        </button>
      </div>

      {isOpen ? (
        <div className="flex flex-col gap-3 rounded-xl bg-surface-raised p-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="move-date" label="Fecha" type="date" value={date} onChange={setDate} />
            <div className="flex flex-col gap-1">
              <label htmlFor="move-meal" className="text-sm font-medium">
                Comida
              </label>
              <select
                id="move-meal"
                value={meal}
                onChange={(event) => setMeal(event.target.value as Meal)}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-base text-foreground outline-none focus:border-accent"
              >
                {mealValues.map((value) => (
                  <option key={value} value={value}>
                    {mealLabels[value]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isBusy || !date}
              onClick={() => run(() => onMove(date, meal))}
              className="min-h-11 flex-1 rounded-lg bg-primary px-3 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
            >
              Mover
            </button>
            <button
              type="button"
              disabled={isBusy || !date}
              onClick={() => run(() => onCopy(date, meal))}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium disabled:opacity-50"
            >
              <Copy aria-hidden className="size-4 text-accent" />
              Copiar
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
