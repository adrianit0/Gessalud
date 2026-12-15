import { barSegments } from "@/features/diary/nutrition";

export type GoalBarColor = "kcal" | "carbs" | "fat" | "protein";

// Static class names so Tailwind generates them (tokens in globals.css, ADR-002).
const fillClass: Record<GoalBarColor, string> = {
  kcal: "bg-kcal",
  carbs: "bg-carbs",
  fat: "bg-fat",
  protein: "bg-protein",
};

interface GoalBarProps {
  value: number;
  goal: number;
  color: GoalBarColor;
  /** Bar thickness. */
  size?: "md" | "lg";
}

/**
 * Progress bar against a goal: solid up to the goal and, if exceeded, the
 * excess drawn striped after a small gap. Decorative (aria-hidden): the caller
 * always shows the values and the excess as text (RAC-04).
 */
export function GoalBar({ value, goal, color, size = "md" }: GoalBarProps) {
  const { fill, over } = barSegments(value, goal);
  const height = size === "lg" ? "h-3" : "h-2.5";

  return (
    <div aria-hidden className={`flex ${height} w-full overflow-hidden rounded-full bg-background`}>
      <div
        data-testid="goal-bar-fill"
        className={`h-full ${fillClass[color]} ${over > 0 ? "rounded-l-full" : "rounded-full"}`}
        style={{ width: `${fill * 100}%` }}
      />
      {over > 0 ? (
        <div
          data-testid="goal-bar-over"
          className="h-full rounded-r-full border-l-2 border-background"
          style={{
            width: `${over * 100}%`,
            minWidth: "0.5rem", // a tiny excess stays visible
            backgroundImage: `repeating-linear-gradient(135deg, var(--color-${color}) 0 4px, var(--color-surface-raised) 4px 7px)`,
          }}
        />
      ) : null}
    </div>
  );
}
