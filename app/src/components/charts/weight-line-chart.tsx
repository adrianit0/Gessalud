"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateEs, formatKg } from "@/features/weight/stats";

interface WeightLineChartProps {
  /** Points ordered oldest first. */
  data: { recordedAt: string; weightKg: number }[];
  ariaLabel: string;
}

/**
 * Project wrapper around Recharts (ADR-004): screens never use the library
 * directly, and every color comes from the theme tokens (ADR-002).
 */
export function WeightLineChart({ data, ariaLabel }: WeightLineChartProps) {
  const points = data.map((point) => ({
    ...point,
    label: formatDateEs(point.recordedAt),
  }));

  return (
    <div role="img" aria-label={ariaLabel} className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={["dataMin - 1", "dataMax + 1"]}
            width={40}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--color-muted)" }}
            tickFormatter={(value: number) => value.toLocaleString("es-ES")}
          />
          <Tooltip
            formatter={(value) => [formatKg(Number(value)), "Peso"]}
            contentStyle={{
              backgroundColor: "var(--color-surface-raised)",
              border: "1px solid var(--color-border)",
              borderRadius: "0.5rem",
              color: "var(--color-foreground)",
            }}
            labelStyle={{ color: "var(--color-muted)" }}
          />
          <Line
            type="monotone"
            dataKey="weightKg"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--color-accent)", stroke: "none" }}
            activeDot={{ r: 5, fill: "var(--color-accent)" }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
