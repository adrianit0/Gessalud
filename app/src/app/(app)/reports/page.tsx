"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs, useNutritionGoals } from "@/features/diary/local-hooks";
import { buildProgress, PROGRESS_MAX_DAYS } from "@/features/diary/progress";
import { ProgressCard } from "@/features/diary/progress-card";
import { PROGRESS_DISCLAIMER } from "@/features/diary/progress-messages";
import {
  buildReport,
  periodDates,
  periodLabel,
  shiftPeriod,
  type ReportPeriod,
} from "@/features/diary/reports";
import { ReportView } from "@/features/diary/report-view";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { weightLogsResource } from "@/features/shared/resources";
import { addDays, todayIsoDate } from "@/lib/dates";

const periodOptions: { value: ReportPeriod; label: string }[] = [
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
];

/**
 * Reports (It-12): week or month of the nutrition diary — kcal per day against
 * the goal, daily average, days over the goal, share of kcal per meal and the
 * foods that bring the most kcal. Computed on the device from the local
 * database, so it works offline (ADR-007). Today is not in the averages: it is
 * not over yet (It-18).
 *
 * On top, "Tu progreso" (It-18): the last consecutive days logged before today
 * against the weight plan, with encouragement and the time left, or a direct
 * warning when the intake is not healthy. The weight logs come from the shared
 * cache (fetched once, ADR-005); without them the plan's start weight is used.
 */
export default function ReportsPage() {
  const { db, refresh } = useLocalData();
  const [today] = useState(todayIsoDate);
  const [period, setPeriod] = useState<ReportPeriod>("week");
  const [anchor, setAnchor] = useState(today);

  const dates = periodDates(period, anchor);
  const start = dates[0];
  const end = dates[dates.length - 1];
  const entries = useLiveQuery(
    async () => ({
      start,
      end,
      rows: await db.diaryEntries.where("entryDate").between(start, end, true, true).toArray(),
    }),
    [db, start, end],
  );
  const activityLogs = useActivityLogs();
  const goals = useNutritionGoals();
  const weightsRes = useResource(weightLogsResource);

  // Progress: the days before today, up to the most the estimate uses.
  const progressStart = addDays(today, -PROGRESS_MAX_DAYS);
  const progressEnd = addDays(today, -1);
  const recentEntries = useLiveQuery(
    () =>
      db.diaryEntries.where("entryDate").between(progressStart, progressEnd, true, true).toArray(),
    [db, progressStart, progressEnd],
  );

  useRegisterPageRefresh(refresh, weightsRes.refresh);

  const isCurrentOrLater = end >= today;
  const ready =
    entries !== undefined &&
    entries.start === start &&
    entries.end === end &&
    activityLogs !== undefined &&
    goals !== undefined;
  const report = ready ? buildReport(entries.rows, activityLogs, goals, dates, today) : null;
  const hasEntriesUpToToday = report?.days.some((day) => day.hasEntries && day.date <= today);

  const weightLogs = weightsRes.loaded
    ? (weightsRes.data ?? [])
    : weightsRes.error
      ? null
      : undefined;
  const progress =
    recentEntries !== undefined &&
    activityLogs !== undefined &&
    goals !== undefined &&
    weightLogs !== undefined
      ? buildProgress({ entries: recentEntries, activityLogs, goals, weightLogs, today })
      : undefined;

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <ProgressCard progress={progress} />

      <div
        role="radiogroup"
        aria-label="Periodo del informe"
        className="grid grid-cols-2 gap-1 rounded-lg bg-surface-raised p-1"
      >
        {periodOptions.map((option) => {
          const checked = period === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => setPeriod(option.value)}
              className={`min-h-11 rounded-md text-sm font-medium ${
                checked ? "bg-primary text-white" : "text-muted"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAnchor(shiftPeriod(period, anchor, -1))}
          aria-label={period === "week" ? "Semana anterior" : "Mes anterior"}
          className="flex size-11 items-center justify-center rounded-full text-muted active:text-accent"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <h2 aria-live="polite" className="text-base font-semibold">
          {periodLabel(period, dates)}
        </h2>
        <button
          type="button"
          onClick={() => setAnchor(shiftPeriod(period, anchor, 1))}
          disabled={isCurrentOrLater}
          aria-label={period === "week" ? "Semana siguiente" : "Mes siguiente"}
          className="flex size-11 items-center justify-center rounded-full text-muted active:text-accent disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>

      {report === null ? (
        <p role="status" className="py-8 text-center text-sm text-muted">
          Cargando informe…
        </p>
      ) : !hasEntriesUpToToday ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-6 text-center">
          <p className="text-base font-semibold">Sin registros en este periodo</p>
          <p className="text-sm text-muted">
            Cuando registres comidas en el diario verás aquí tus medias, el reparto por comida y los
            alimentos que más kcal aportan.
          </p>
          <Link
            href="/"
            className="flex min-h-11 items-center rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
          >
            Ir al diario
          </Link>
        </div>
      ) : (
        <ReportView report={report} period={period} dates={dates} today={today} />
      )}

      <p className="text-xs text-muted">{PROGRESS_DISCLAIMER}</p>
    </div>
  );
}
