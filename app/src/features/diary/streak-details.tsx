import { Check, Flame } from "lucide-react";
import { STREAK_MILESTONES, daysLabel, type DiaryStreak } from "@/features/diary/streak";
import { dayOfMonth, weekdayLetter } from "@/features/diary/week";

interface StreakDetailsProps {
  streak: DiaryStreak;
  today: string;
}

function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/**
 * Content of the "Racha del diario" sheet (It-17): current streak, record and
 * logged days; the last 4 weeks with the logged days ticked; milestones
 * reached by the best streak; and how a day counts.
 */
export function StreakDetails({ streak, today }: StreakDetailsProps) {
  const stats = [
    { label: "Racha actual", value: daysLabel(streak.current) },
    { label: "Mejor racha", value: daysLabel(streak.best) },
    { label: "Días registrados", value: String(streak.totalDays) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-3 gap-2">
        {stats.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-col gap-1 rounded-xl bg-surface-raised p-3 text-center"
          >
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="streak-calendar" className="flex flex-col gap-2">
        <h3 id="streak-calendar" className="text-sm font-semibold">
          Últimas 4 semanas
        </h3>
        <div aria-hidden className="grid grid-cols-7 text-center text-[0.7rem] text-muted">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index}>{weekdayLetter(index)}</span>
          ))}
        </div>
        <ul className="grid grid-cols-7 gap-y-2">
          {streak.calendar.map((day) => {
            const isToday = day.date === today;
            const state = day.isFuture ? "" : day.logged ? ", registrado" : ", sin registrar";
            return (
              <li key={day.date} className="flex justify-center">
                <span className="sr-only">
                  {longDate(day.date)}
                  {isToday ? ", hoy" : ""}
                  {state}
                </span>
                <span
                  aria-hidden
                  className={`flex size-9 items-center justify-center rounded-full text-sm ${
                    day.logged
                      ? "bg-streak font-semibold text-background"
                      : day.isFuture
                        ? "text-muted/60"
                        : "border-2 border-border text-muted"
                  } ${isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
                >
                  {dayOfMonth(day.date)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="streak-milestones" className="flex flex-col gap-2">
        <h3 id="streak-milestones" className="text-sm font-semibold">
          Hitos
        </h3>
        <ul className="flex flex-wrap gap-2">
          {STREAK_MILESTONES.map((milestone) => {
            const reached = streak.best >= milestone;
            return (
              <li
                key={milestone}
                className={`flex min-h-9 items-center gap-1 rounded-full px-3 text-sm ${
                  reached
                    ? "bg-streak font-semibold text-background"
                    : "border border-border text-muted"
                }`}
              >
                {reached ? (
                  <Check aria-hidden className="size-4" strokeWidth={3} />
                ) : (
                  <Flame aria-hidden className="size-4" />
                )}
                {daysLabel(milestone)}
                <span className="sr-only">{reached ? ", conseguido" : ", pendiente"}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="text-xs text-muted">
        Un día cuenta en la racha cuando tiene al menos un alimento registrado en el diario. Si se
        te olvida un día, puedes completarlo al día siguiente y la racha se recupera.
      </p>
    </div>
  );
}
