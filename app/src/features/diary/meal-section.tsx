import {
  Coffee,
  CookingPot,
  Croissant,
  Ellipsis,
  Popcorn,
  Sandwich,
  type LucideIcon,
} from "lucide-react";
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

// Icon and colour (tokens, ADR-002) shown left of each meal's name.
const mealIcons: Record<Meal, { icon: LucideIcon; tone: string }> = {
  breakfast: { icon: Coffee, tone: "text-warning" },
  lunch: { icon: Sandwich, tone: "text-protein" },
  afternoon_snack: { icon: Croissant, tone: "text-fat" },
  dinner: { icon: CookingPot, tone: "text-kcal" },
  snack: { icon: Popcorn, tone: "text-carbs" },
};

/** One meal of the day: icon, totals, its entries and the "Registrar" button. */
export function MealSection({ meal, entries, onAdd, onActions, onSelect }: MealSectionProps) {
  const totals = sumNutrients(entries);
  const label = mealLabels[meal];
  const { icon: Icon, tone } = mealIcons[meal];

  return (
    <section
      aria-labelledby={`meal-${meal}`}
      className="flex flex-col rounded-2xl border border-border bg-surface"
    >
      {/* Icon · name and kcal · options · Registrar; macros on their own row
          under the name, so the narrow (360 px) layout does not wrap them. */}
      <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-2 py-3 pr-3 pl-4">
        <span
          aria-hidden
          className={`mr-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised ${tone}`}
        >
          <Icon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 id={`meal-${meal}`} className="truncate text-base font-semibold">
            {label}
          </h3>
          <p className="text-sm font-medium">{formatKcalValue(totals.kcal)} kcal</p>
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
          aria-label={`Registrar en ${label}`}
          className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-white active:bg-primary-strong"
        >
          Registrar
        </button>
        <p className="col-span-3 col-start-2 text-xs text-muted">
          G {formatGramsValue(totals.fat)} · C {formatGramsValue(totals.carbs)} · P{" "}
          {formatGramsValue(totals.protein)}
        </p>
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
