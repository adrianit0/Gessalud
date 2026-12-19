import { TriangleAlert } from "lucide-react";
import { KcalBarChart } from "@/components/charts/kcal-bar-chart";
import { formatGramsValue, formatKcalValue } from "@/features/diary/nutrition";
import type { PeriodReport, ReportPeriod } from "@/features/diary/reports";
import { mealLabels } from "@/features/diary/schemas";

interface ReportViewProps {
  report: PeriodReport;
  period: ReportPeriod;
  dates: string[];
  today: string;
}

const macroRows = [
  { key: "carbs", label: "Carbohidratos", dot: "bg-carbs" },
  { key: "fat", label: "Grasas", dot: "bg-fat" },
  { key: "protein", label: "Proteínas", dot: "bg-protein" },
] as const;

function dateOf(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "lun 14" */
function dayLabel(isoDate: string): string {
  return dateOf(isoDate)
    .toLocaleDateString("es-ES", { weekday: "short", day: "numeric" })
    .replace(",", "")
    .replace(".", "");
}

const formatShare = (value: number) => value.toLocaleString("es-ES", { maximumFractionDigits: 0 });

const cardClass = "flex flex-col gap-3 rounded-xl border border-border bg-surface p-4";

/**
 * Body of a report with at least one logged day (It-12): daily average, kcal
 * per day against the goal, share per meal, top foods and the per-day list
 * (the chart's table view). Today is shown "en curso" and left out of the
 * averages (It-18).
 */
export function ReportView({ report, period, dates, today }: ReportViewProps) {
  const includesToday = dates.includes(today);
  return (
    <>
      <section aria-labelledby="report-average" className={cardClass}>
        <h3 id="report-average" className="text-sm font-medium text-muted">
          Media diaria
        </h3>
        {report.loggedDays > 0 ? (
          <p>
            <span className="text-3xl font-bold">{formatKcalValue(report.average.kcal)}</span>{" "}
            <span className="text-sm text-muted">
              / {formatKcalValue(report.averageGoalKcal)} kcal de objetivo
            </span>
          </p>
        ) : (
          <p className="text-sm">
            Aún no hay días terminados en este periodo: hoy entra en la media a partir de mañana.
          </p>
        )}
        {includesToday && report.loggedDays > 0 ? (
          <p className="text-xs text-muted">Sin contar hoy, que aún está en curso.</p>
        ) : null}
        <dl className="grid grid-cols-3 gap-2">
          {macroRows.map(({ key, label, dot }) => (
            <div key={key} className="flex min-w-0 flex-col gap-0.5">
              <dt className="flex items-center gap-1.5 text-xs text-muted">
                <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
                <span className="truncate">{label}</span>
              </dt>
              <dd className="text-sm font-semibold">{formatGramsValue(report.average[key])} g</dd>
            </div>
          ))}
        </dl>
        <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted">Días registrados</dt>
            <dd className="text-sm font-semibold">
              {report.loggedDays} de {dates.length}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted">Por encima del objetivo</dt>
            <dd className="flex items-center gap-1 text-sm font-semibold">
              {report.daysOver > 0 ? (
                <TriangleAlert aria-hidden className="size-4 text-warning" />
              ) : null}
              {report.daysOver === 1 ? "1 día" : `${report.daysOver} días`}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="report-chart" className={cardClass}>
        <h3 id="report-chart" className="text-sm font-medium text-muted">
          Calorías por día
        </h3>
        <KcalBarChart
          ariaLabel={`Calorías por día: media de ${formatKcalValue(report.average.kcal)} kcal, ${report.daysOver} días por encima del objetivo. El detalle está en la lista de días.`}
          data={report.days.map((day) => ({
            label:
              period === "week"
                ? dayLabel(day.date).split(" ")[0]
                : String(Number(day.date.slice(8))),
            tooltipLabel: dayLabel(day.date),
            kcal: Math.round(day.totals.kcal),
            goal: Math.round(day.goals.kcal),
          }))}
        />
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-kcal" />
            Comido
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="w-4 border-t-2 border-dashed border-muted" />
            Objetivo (incluye ejercicio)
          </span>
        </p>
      </section>

      <section aria-labelledby="report-meals" className={cardClass}>
        <h3 id="report-meals" className="text-sm font-medium text-muted">
          Reparto por comida
        </h3>
        <ul className="flex flex-col gap-3">
          {report.meals.map((meal) => (
            <li key={meal.meal} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{mealLabels[meal.meal]}</span>
                <span>
                  <span className="font-semibold">{formatShare(meal.share)} %</span>{" "}
                  <span className="text-muted">· {formatKcalValue(meal.kcal)} kcal</span>
                </span>
              </div>
              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-raised">
                <div
                  className="h-full rounded-full bg-kcal"
                  style={{ width: `${Math.min(100, meal.share)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="report-foods" className={cardClass}>
        <h3 id="report-foods" className="text-sm font-medium text-muted">
          Alimentos que más kcal aportan
        </h3>
        {report.topFoods.length > 0 ? (
          <ol className="flex flex-col">
            {report.topFoods.map((food, index) => (
              <li
                key={food.key}
                className="flex min-h-11 items-center gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="w-5 text-right text-sm text-muted">{index + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{food.name}</span>
                  <span className="text-xs text-muted">
                    {food.count === 1 ? "1 vez" : `${food.count} veces`}
                  </span>
                </span>
                <span className="text-sm font-semibold whitespace-nowrap">
                  {formatKcalValue(food.kcal)} kcal
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No hay alimentos registrados en este periodo.</p>
        )}
        {report.importedKcal > 0 ? (
          <p className="text-xs text-muted">
            No incluye {formatKcalValue(report.importedKcal)} kcal importadas de MyFitnessPal: son
            totales de comidas, no alimentos.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="report-days" className={cardClass}>
        <h3 id="report-days" className="text-sm font-medium text-muted">
          Detalle por día
        </h3>
        <ul className="flex flex-col">
          {report.days
            .filter((day) => day.hasEntries)
            .map((day) => (
              <li
                key={day.date}
                className="flex flex-col gap-0.5 border-b border-border py-2 last:border-b-0"
              >
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium capitalize">
                    {dayLabel(day.date)}
                    {day.date === today ? " · en curso" : day.date > today ? " · planificado" : ""}
                  </span>
                  <span>
                    <span className="font-semibold">{formatKcalValue(day.totals.kcal)}</span>{" "}
                    <span className="text-muted">/ {formatKcalValue(day.goals.kcal)} kcal</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    Carb. {formatGramsValue(day.totals.carbs)} g · Grasa{" "}
                    {formatGramsValue(day.totals.fat)} g · Prot.{" "}
                    {formatGramsValue(day.totals.protein)} g
                  </span>
                  {day.isOver ? (
                    <span className="flex shrink-0 items-center gap-1 font-medium whitespace-nowrap text-warning">
                      <TriangleAlert aria-hidden className="size-3.5" />
                      Por encima
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
        </ul>
      </section>
    </>
  );
}
