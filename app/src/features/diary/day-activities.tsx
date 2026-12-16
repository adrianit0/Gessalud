import { Flame } from "lucide-react";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { completionLabels } from "@/features/activity/schemas";
import { formatKcalValue } from "@/features/diary/nutrition";

interface DayActivitiesProps {
  logs: ActivityLog[];
  types: ActivityType[];
  /** Future days cannot have activity (it is logged once done). */
  isFuture: boolean;
  onAdd: () => void;
  onSelect: (log: ActivityLog) => void;
}

/**
 * Physical activity of the day in the diary (It-9): its kcal burned are added
 * to the day's goal. How it ended and its quality are shown as feedback only.
 * Same layout as a meal: icon, title, "Registrar" and the logs below.
 */
export function DayActivities({ logs, types, isFuture, onAdd, onSelect }: DayActivitiesProps) {
  const total = logs.reduce((sum, log) => sum + (log.calories ?? 0), 0);

  function typeName(id: string): string {
    return types.find((type) => type.id === id)?.name ?? "Actividad";
  }

  return (
    <section
      aria-labelledby="day-activity"
      className="flex flex-col rounded-2xl border border-border bg-surface"
    >
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 py-3 pr-3 pl-4">
        <span
          aria-hidden
          className="mr-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-protein"
        >
          <Flame className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 id="day-activity" className="truncate text-base font-semibold">
            Actividad física
          </h3>
          <p className="text-sm font-medium">
            {logs.length > 0 ? `+${formatKcalValue(total)} kcal` : "0 kcal"}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={isFuture}
          aria-label="Registrar actividad física"
          className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-white active:bg-primary-strong disabled:opacity-50"
        >
          Registrar
        </button>
        <p className="col-span-2 col-start-2 text-xs text-muted">
          {isFuture
            ? "La actividad se registra el día que la haces, no por adelantado."
            : logs.length > 0
              ? "Sumadas al objetivo del día"
              : "Las kcal gastadas se suman a tu objetivo del día"}
        </p>
      </div>

      {logs.length > 0 ? (
        <ul className="border-t border-border">
          {logs.map((log) => (
            <li key={log.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => onSelect(log)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-raised"
              >
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-medium">{typeName(log.activityTypeId)}</span>
                  <span className="text-xs text-muted">
                    {[
                      log.durationMinutes ? `${log.durationMinutes} min` : null,
                      log.completion ? completionLabels[log.completion] : null,
                      log.quality ? `${log.quality}/5` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="text-sm font-medium">
                  {log.calories !== null ? `${formatKcalValue(log.calories)} kcal` : "— kcal"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
