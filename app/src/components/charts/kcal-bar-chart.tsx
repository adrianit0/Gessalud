"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatKcalValue } from "@/features/diary/nutrition";

interface KcalBarChartProps {
  /** One point per day, oldest first. */
  data: { label: string; tooltipLabel: string; kcal: number; goal: number }[];
  ariaLabel: string;
}

/**
 * kcal eaten per day (bars) against the day's goal (dashed step line), for
 * the reports (It-12). Project wrapper around Recharts (ADR-004): screens
 * never use the library directly, and every color comes from the theme tokens
 * (ADR-002). One axis only; the per-day list below the chart is its table view.
 */
export function KcalBarChart({ data, ariaLabel }: KcalBarChartProps) {
  return (
    <div role="img" aria-label={ariaLabel} className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            interval="preserveStartEnd"
          />
          <YAxis
            width={40}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            tickFormatter={(value: number) => formatKcalValue(value)}
          />
          <Tooltip
            cursor={{ fill: "var(--color-surface-raised)" }}
            labelFormatter={(_label, payload) =>
              (payload?.[0]?.payload as { tooltipLabel?: string } | undefined)?.tooltipLabel ?? ""
            }
            formatter={(value, name) => [
              `${formatKcalValue(Number(value))} kcal`,
              name === "goal" ? "Objetivo" : "Comido",
            ]}
            contentStyle={{
              backgroundColor: "var(--color-surface-raised)",
              border: "1px solid var(--color-border)",
              borderRadius: "0.5rem",
              color: "var(--color-foreground)",
            }}
            labelStyle={{ color: "var(--color-muted)" }}
          />
          <Bar
            dataKey="kcal"
            name="kcal"
            fill="var(--color-kcal)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Line
            dataKey="goal"
            name="goal"
            type="step"
            stroke="var(--color-muted)"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
