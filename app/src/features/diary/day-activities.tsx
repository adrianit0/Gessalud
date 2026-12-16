import { Flame, Plus } from "lucide-react";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { completionLabels } from "@/features/activity/schemas";
import { formatKcalValue } from "@/features/diary/nutrition";

interface DayActivitiesProps {
  logs: ActivityLog[];
  types: ActivityType[];
  /** Future days cannot have activity (it is logged once done). */
  isFuture: boolean;
  /** The activity catalog could not be loaded (offline). */
  unavailable: boolean;
  onAdd: () => void;
  onSelect: (log: ActivityLog) => void;
}

/**
 * Physical activity of the day in the diary (It-9): its kcal burned are added
 * to the day's goal. How it ended and its quality are shown as feedback only.
 */
export function DayActivities({
  logs,
  types,
  isFuture,
  unavailable,
  onAdd,
  onSelect,
}: DayActivitiesProps) {
  const total = logs.reduce((sum, log) => sum + (log.calories ?? 0), 0);

  function typeName(id: string): string {
    return types.find((type) => type.id === id)?.name ?? "Actividad";
  }

  return (
    <section
      aria-labelledby="day-activity"
      className="flex flex-col rounded-xl border border-border bg-surface"
    >
      <div className="flex items-center gap-3 px-4 pt-3 pb-2">
        <div className="flex flex-1 flex-col">
          <h2 id="day-activity" className="text-base font-semibold">
            Actividad física
          </h2>
          <p className="text-xs text-muted">
            {logs.length > 0
              ? `+${formatKcalValue(total)} kcal al objetivo del día`
              : "Las kcal gastadas se suman a tu objetivo del día"}
          </p>
        </div>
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
                <Flame aria-hidden className="size-4 shrink-0 text-protein" />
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

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={onAdd}
          disabled={isFuture || unavailable}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium disabled:opacity-50"
        >
          <Plus aria-hidden className="size-4 text-accent" />
          Añadir actividad física
        </button>
        {isFuture ? (
          <p className="mt-2 text-center text-xs text-muted">
            La actividad se registra el día que la haces, no por adelantado.
          </p>
        ) : unavailable ? (
          <p className="mt-2 text-center text-xs text-muted">
            No se pudo cargar el deporte. Comprueba tu conexión.
          </p>
        ) : null}
      </div>
    </section>
  );
}
