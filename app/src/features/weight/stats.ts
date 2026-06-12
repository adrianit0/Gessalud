import type { WeightLog } from "@/features/weight/api";
import { todayIsoDate } from "@/features/weight/schemas";

/** Formats a weight in Spanish locale, e.g. "72,5 kg". */
export function formatKg(weightKg: number): string {
  return `${weightKg.toLocaleString("es-ES", { maximumFractionDigits: 2 })} kg`;
}

/** Formats a plain YYYY-MM-DD date as a short Spanish date, e.g. "12 jun 2026". */
export function formatDateEs(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Signed delta in Spanish locale, e.g. "+0,5 kg" / "−1,2 kg" / "sin cambio". */
export function formatDeltaKg(deltaKg: number): string {
  const rounded = Math.round(deltaKg * 100) / 100;
  if (rounded === 0) {
    return "sin cambio";
  }
  const sign = rounded > 0 ? "+" : "−";
  return `${sign}${Math.abs(rounded).toLocaleString("es-ES", { maximumFractionDigits: 2 })} kg`;
}

/** Logs recorded within the last `days` days (today included), oldest first. */
export function logsInLastDays(logs: WeightLog[], days: number): WeightLog[] {
  const today = todayIsoDate();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  const month = String(from.getMonth() + 1).padStart(2, "0");
  const day = String(from.getDate()).padStart(2, "0");
  const fromIso = `${from.getFullYear()}-${month}-${day}`;

  return logs
    .filter((log) => log.recordedAt >= fromIso && log.recordedAt <= today)
    .slice()
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
}

/** Last minus first weight of a period (logs ordered oldest first), or null with < 2 logs. */
export function periodDeltaKg(logs: WeightLog[]): number | null {
  if (logs.length < 2) {
    return null;
  }
  return logs[logs.length - 1].weightKg - logs[0].weightKg;
}
