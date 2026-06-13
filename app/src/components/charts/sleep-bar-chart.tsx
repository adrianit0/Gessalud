"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatSleepDuration } from "@/features/sleep/duration";
import { formatDateEs } from "@/features/weight/stats";

interface SleepBarChartProps {
  /** Points ordered oldest first. */
  data: { sleepDate: string; minutes: number }[];
  ariaLabel: string;
}

/**
 * Project wrapper around Recharts (ADR-004): screens never use the library
 * directly, and every color comes from the theme tokens (ADR-002).
 */
export function SleepBarChart({ data, ariaLabel }: SleepBarChartProps) {
  const points = data.map((point) => ({
    ...point,
    hours: Math.round((point.minutes / 60) * 10) / 10,
    label: formatDateEs(point.sleepDate),
  }));

  return (
    <div role="img" aria-label={ariaLabel} className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            interval="preserveStartEnd"
          />
          <YAxis
            width={32}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            tickFormatter={(value: number) => `${value} h`}
          />
          <Tooltip
            formatter={(_value, _name, item) => [
              formatSleepDuration((item.payload as { minutes: number }).minutes),
              "Sueño",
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
            dataKey="hours"
            fill="var(--color-accent)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
