import { toCsv } from "@/features/diary/csv";
import { mealValues, type DiaryEntry, type Meal } from "@/features/diary/schemas";

/**
 * Diary export to CSV (It-11):
 *   - summary: same columns as the MyFitnessPal nutrition export, one total per
 *     date and meal (Gessalud can re-import it; columns it does not track go
 *     to 0);
 *   - detailed: one row per diary entry.
 */

/** Exact header of the MyFitnessPal nutrition export (Spanish). */
export const MFP_NUTRITION_HEADER = [
  "Fecha",
  "Comida",
  "Calorías",
  "Grasa (g)",
  "Grasas saturadas",
  "Grasas poliinsaturadas",
  "Grasas monoinsaturadas",
  "Grasas trans",
  "Colesterol",
  "Sodio (mg)",
  "Potasio",
  "Carbohidratos (g)",
  "Fibra",
  "Azúcar",
  "Proteínas (g)",
  "Vitamina A",
  "Vitamina C",
  "Calcio",
  "Hierro",
  "export_headers.note",
];

/** Meal names as MyFitnessPal writes them (Merienda has no MyFitnessPal equivalent). */
const MFP_MEAL_NAMES: Record<Meal, string> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  snack: "Aperitivos",
};

const DETAILED_HEADER = [
  "Fecha",
  "Comida",
  "Hora",
  "Nombre",
  "Cantidad",
  "Unidad",
  "Calorías",
  "Grasa (g)",
  "Grasas saturadas (g)",
  "Carbohidratos (g)",
  "Azúcar (g)",
  "Fibra (g)",
  "Proteínas (g)",
  "Sal (g)",
  "Origen",
];

const SOURCE_LABELS: Record<DiaryEntry["source"], string> = {
  manual: "Manual",
  quick: "Registro rápido",
  import_mfp: "Importado",
};

/** One decimal with a dot, as in the MyFitnessPal export: 1650 → "1650.0". */
function decimal(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function liveInRange(entries: DiaryEntry[], from: string, to: string): DiaryEntry[] {
  return entries.filter(
    (entry) => !entry.deletedAt && entry.entryDate >= from && entry.entryDate <= to,
  );
}

const mealOrder = (meal: Meal) => mealValues.indexOf(meal);

/** Summary CSV: one row per date and meal with its totals. */
export function buildSummaryCsv(entries: DiaryEntry[], from: string, to: string): string {
  const groups = new Map<string, DiaryEntry[]>();
  for (const entry of liveInRange(entries, from, to)) {
    const key = `${entry.entryDate}|${entry.meal}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const rows = [...groups.entries()]
    .map(([key, group]) => {
      const [date, meal] = key.split("|") as [string, Meal];
      const sum = (pick: (entry: DiaryEntry) => number | null) =>
        group.reduce((total, entry) => total + (pick(entry) ?? 0), 0);
      return {
        date,
        meal,
        cells: [
          date,
          MFP_MEAL_NAMES[meal],
          decimal(sum((entry) => entry.kcal)),
          decimal(sum((entry) => entry.fat)),
          decimal(sum((entry) => entry.satFat)),
          "0.0",
          "0.0",
          "0.0",
          "0.0",
          // Salt (g) → sodium (mg): salt = sodium × 2.5.
          decimal(sum((entry) => entry.salt) * 400),
          "0.0",
          decimal(sum((entry) => entry.carbs)),
          decimal(sum((entry) => entry.fiber)),
          decimal(sum((entry) => entry.sugar)),
          decimal(sum((entry) => entry.protein)),
          "0.0",
          "0.0",
          "0.0",
          "0.0",
          "",
        ],
      };
    })
    .sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? -1 : 1) : mealOrder(a.meal) - mealOrder(b.meal),
    );
  return toCsv([MFP_NUTRITION_HEADER, ...rows.map((row) => row.cells)]);
}

/** Detailed CSV: one row per entry, by date, meal and time. */
export function buildDetailedCsv(entries: DiaryEntry[], from: string, to: string): string {
  const optional = (value: number | null) => (value === null ? "" : decimal(value));
  const rows = liveInRange(entries, from, to)
    .sort(
      (a, b) =>
        a.entryDate.localeCompare(b.entryDate) ||
        mealOrder(a.meal) - mealOrder(b.meal) ||
        (a.entryTime ?? "99:99").localeCompare(b.entryTime ?? "99:99") ||
        a.createdAt.localeCompare(b.createdAt),
    )
    .map((entry) => [
      entry.entryDate,
      MFP_MEAL_NAMES[entry.meal],
      entry.entryTime ?? "",
      entry.name ?? "",
      entry.quantity === null ? "" : String(entry.quantity),
      entry.unit === "serving" ? "ración" : (entry.unit ?? ""),
      decimal(entry.kcal),
      optional(entry.fat),
      optional(entry.satFat),
      optional(entry.carbs),
      optional(entry.sugar),
      optional(entry.fiber),
      optional(entry.protein),
      optional(entry.salt),
      SOURCE_LABELS[entry.source],
    ]);
  return toCsv([DETAILED_HEADER, ...rows]);
}
