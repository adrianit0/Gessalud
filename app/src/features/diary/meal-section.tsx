import { Ellipsis, Plus } from "lucide-react";
import {
  formatGramsValue,
  formatKcalValue,
  sumNutrients,
  toInputValue,
} from "@/features/diary/nutrition";
import { entryUnitLabels, mealLabels, type DiaryEntry, type Meal } from "@/features/diary/schemas";

interface MealSectionProps {
  meal: Meal;
  entries: DiaryEntry[];
  onAdd: (meal: Meal) => void;
  /** Opens the meal's options (copy from…, save as meal). */
  onActions: (meal: Meal) => void;
  onSelect: (entry: DiaryEntry) => void;
}

/** Display name of an entry: its name, or a label by origin. */
export function entryDisplayName(entry: DiaryEntry): string {
  if (entry.name) {
    return entry.name;
  }
  return entry.source === "quick" ? "Registro rápido" : "Entrada";
}

function entryDetail(entry: DiaryEntry): string {
  const parts: string[] = [];
  if (entry.quantity !== null) {
    parts.push(`${toInputValue(entry.quantity)} ${entryUnitLabels[entry.unit ?? "ud"]}`);
  }
  if (entry.entryTime) {
    parts.push(entry.entryTime);
  }
  return parts.join(" · ");
}

/** One meal of the day: totals, its entries and the "+" button. */
export function MealSection({ meal, entries, onAdd, onActions, onSelect }: MealSectionProps) {
  const totals = sumNutrients(entries);
  const label = mealLabels[meal];

  return (
    <section
      aria-labelledby={`meal-${meal}`}
      className="flex flex-col rounded-2xl border border-border bg-surface"
    >
      <div className="flex items-center gap-3 px-4 pt-3 pb-2">
        <div className="flex flex-1 flex-col">
          <h2 id={`meal-${meal}`} className="text-base font-semibold">
            {label}
          </h2>
          <p className="text-xs text-muted">
            <span className="font-medium text-foreground">{formatKcalValue(totals.kcal)} kcal</span>
            {" · "}G {formatGramsValue(totals.fat)} · C {formatGramsValue(totals.carbs)} · P{" "}
            {formatGramsValue(totals.protein)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onActions(meal)}
          aria-label={`Opciones de ${label}`}
          className="flex size-11 items-center justify-center rounded-full text-muted active:text-accent"
        >
          <Ellipsis aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => onAdd(meal)}
          aria-label={`Añadir a ${label}`}
          className="flex size-11 items-center justify-center rounded-full bg-primary text-white active:bg-primary-strong"
        >
          <Plus aria-hidden className="size-5" />
        </button>
      </div>

      {entries.length > 0 ? (
        <ul className="border-t border-border">
          {entries.map((entry) => {
            const detail = entryDetail(entry);
            return (
              <li key={entry.id} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-raised"
                >
                  <span className="flex flex-1 flex-col">
                    <span className="text-sm font-medium">{entryDisplayName(entry)}</span>
                    {detail ? <span className="text-xs text-muted">{detail}</span> : null}
                  </span>
                  <span className="text-sm font-medium">{formatKcalValue(entry.kcal)} kcal</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 pb-3 text-xs text-muted">Sin registros.</p>
      )}
    </section>
  );
}
