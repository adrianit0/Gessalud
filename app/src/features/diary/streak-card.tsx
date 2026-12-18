import { Flame } from "lucide-react";
import { daysLabel, streakMessage, type DiaryStreak } from "@/features/diary/streak";

interface StreakCardProps {
  streak: DiaryStreak;
  /** Opens the streak details (calendar, record, milestones). */
  onOpenDetails: () => void;
  /** Opens yesterday in the diary, to complete it and recover the streak. */
  onRecover: () => void;
}

/**
 * Food diary streak card (It-17), over the day summary: days in a row with
 * the diary filled in, the record and one motivating line that always says
 * what to do today. Lit flame once today is logged; outlined while at risk.
 */
export function StreakCard({ streak, onOpenDetails, onRecover }: StreakCardProps) {
  const isLit = streak.loggedToday;
  const isAlive = streak.current > 0;
  // Bar towards the next milestone (decorative: the message says the days left).
  const progress =
    isLit && streak.nextMilestone !== null ? streak.current / streak.nextMilestone : null;

  return (
    <section
      aria-labelledby="streak-title"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={`flex size-12 shrink-0 items-center justify-center rounded-full ${
            isLit ? "bg-streak text-background" : "bg-surface-raised"
          } ${isAlive && !isLit ? "text-streak" : ""} ${!isAlive ? "text-muted" : ""}`}
        >
          <Flame className="size-7" fill={isLit ? "currentColor" : "none"} strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="streak-title" className="text-sm font-medium text-muted">
            Racha del diario
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className={`text-2xl font-bold ${isAlive ? "text-streak" : ""}`}>
              {daysLabel(streak.current)}
            </span>
            {streak.best > 0 ? (
              <span className="text-sm whitespace-nowrap text-muted">
                Récord: {daysLabel(streak.best)}
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenDetails}
          className="-my-2 flex min-h-11 items-center self-start text-sm font-medium text-accent"
        >
          Ver racha
        </button>
      </div>

      <p className={`text-sm ${streak.atRisk ? "font-medium text-warning" : "text-muted"}`}>
        {streakMessage(streak)}
      </p>

      {progress !== null ? (
        <div aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-background">
          <div
            data-testid="streak-progress"
            className="h-full rounded-full bg-streak"
            style={{ width: `${Math.min(1, progress) * 100}%` }}
          />
        </div>
      ) : null}

      {streak.recoverable > 0 ? (
        <button
          type="button"
          onClick={onRecover}
          className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-foreground active:bg-primary-strong"
        >
          Completar ayer
        </button>
      ) : null}
    </section>
  );
}
