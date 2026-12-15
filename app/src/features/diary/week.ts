import { addDays } from "@/lib/dates";

/** Monday of the week containing the date (weeks start on Monday in Spain). */
export function startOfWeek(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay(); // 0 = Sunday
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(isoDate, offset);
}

/** The 7 dates (Monday → Sunday) of the week containing the date. */
export function weekDates(isoDate: string): string[] {
  const monday = startOfWeek(isoDate);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Short weekday letter, Spanish convention: L M X J V S D. */
const weekdayLetters = ["L", "M", "X", "J", "V", "S", "D"];
const weekdayNames = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export function weekdayLetter(index: number): string {
  return weekdayLetters[index];
}

export function weekdayName(index: number): string {
  return weekdayNames[index];
}

/** Day of the month of a YYYY-MM-DD date, e.g. "2026-12-07" → 7. */
export function dayOfMonth(isoDate: string): number {
  return Number(isoDate.slice(8, 10));
}

/** Compact date for the header, e.g. "16 dic" (adds the year if not the current one). */
export function shortDateLabel(isoDate: string, todayIso: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const label = new Date(year, month - 1, day)
    .toLocaleDateString("es-ES", { day: "numeric", month: "short" })
    .replace(".", "");
  return year === Number(todayIso.slice(0, 4)) ? label : `${label} ${year}`;
}
