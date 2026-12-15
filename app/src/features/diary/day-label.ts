import { addDays } from "@/lib/dates";

/** "Hoy" / "Ayer" / "Mañana", or e.g. "mar, 15 dic 2026" for other dates. */
export function dayLabel(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) {
    return "Hoy";
  }
  if (isoDate === addDays(todayIso, -1)) {
    return "Ayer";
  }
  if (isoDate === addDays(todayIso, 1)) {
    return "Mañana";
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
