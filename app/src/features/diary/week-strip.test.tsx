import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GoalBar } from "@/components/goal-bar";
import { DaySummary } from "@/features/diary/day-summary";
import { ZERO_TOTALS } from "@/features/diary/nutrition";
import { shortDateLabel, startOfWeek, weekDates } from "@/features/diary/week";
import { SWIPE_THRESHOLD, WeekStrip } from "@/features/diary/week-strip";

describe("week helpers", () => {
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-12-16")).toBe("2026-12-14"); // Wednesday → Monday
    expect(startOfWeek("2026-12-20")).toBe("2026-12-14"); // Sunday → same week
    expect(startOfWeek("2026-12-14")).toBe("2026-12-14");
    expect(weekDates("2026-12-31")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("labels the header date, adding the year only when it is not the current one", () => {
    expect(shortDateLabel("2026-12-11", "2026-12-16")).toBe("11 dic");
    expect(shortDateLabel("2025-12-11", "2026-12-16")).toBe("11 dic 2025");
  });
});

function renderStrip(onChange = vi.fn()) {
  render(
    <WeekStrip
      date="2026-12-16"
      today="2026-12-16"
      loggedDates={new Set(["2026-12-14", "2026-12-16"])}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe("WeekStrip", () => {
  it("shows the 7 days of the week with their logged state", () => {
    renderStrip();
    const days = screen.getAllByRole("button", { name: /registros/ });
    expect(days).toHaveLength(7);
    expect(
      screen.getByRole("button", { name: /^lunes 14 de diciembre, con registros/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^martes 15 de diciembre, sin registros/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /miércoles 16 de diciembre, hoy/ })).toHaveAttribute(
      "aria-current",
      "date",
    );
  });

  it("selects a day with a tap", async () => {
    const onChange = renderStrip();
    await userEvent.click(screen.getByRole("button", { name: /^viernes 18/ }));
    expect(onChange).toHaveBeenCalledWith("2026-12-18");
  });

  it("changes week with the arrows (same weekday)", async () => {
    const onChange = renderStrip();
    await userEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(onChange).toHaveBeenLastCalledWith("2026-12-23");
    await userEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(onChange).toHaveBeenLastCalledWith("2026-12-09");
  });

  it("changes week with a horizontal swipe", () => {
    const onChange = renderStrip();
    const strip = screen.getByTestId("week-strip");
    fireEvent.pointerDown(strip, { clientX: 300 });
    fireEvent.pointerMove(strip, { clientX: 300 - SWIPE_THRESHOLD - 20 });
    fireEvent.pointerUp(strip, { clientX: 300 - SWIPE_THRESHOLD - 20 });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-23");

    fireEvent.pointerDown(strip, { clientX: 100 });
    fireEvent.pointerUp(strip, { clientX: 100 + SWIPE_THRESHOLD + 20 });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-09");
  });

  it("ignores short drags", () => {
    const onChange = renderStrip();
    const strip = screen.getByTestId("week-strip");
    fireEvent.pointerDown(strip, { clientX: 200 });
    fireEvent.pointerUp(strip, { clientX: 180 });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("GoalBar and DaySummary", () => {
  it("draws the excess as a separate striped segment", () => {
    const { rerender } = render(<GoalBar value={50} goal={100} color="protein" />);
    expect(screen.getByTestId("goal-bar-fill")).toHaveStyle({ width: "50%" });
    expect(screen.queryByTestId("goal-bar-over")).not.toBeInTheDocument();

    rerender(<GoalBar value={150} goal={100} color="protein" />);
    expect(screen.getByTestId("goal-bar-over")).toBeInTheDocument();
  });

  it("states remaining kcal, and the excess in text when over the goal", () => {
    const goals = { kcal: 2000, carbs: 250, fat: 66.7, protein: 100 };
    const { rerender } = render(
      <DaySummary totals={{ ...ZERO_TOTALS, kcal: 1262 }} goals={goals} isDefaultGoal={false} />,
    );
    expect(screen.getByText("738")).toBeInTheDocument();
    expect(screen.getByText("restantes")).toBeInTheDocument();

    rerender(
      <DaySummary
        totals={{ ...ZERO_TOTALS, kcal: 2100, protein: 135 }}
        goals={goals}
        isDefaultGoal={false}
      />,
    );
    expect(screen.getByText("por encima")).toBeInTheDocument();
    expect(screen.getByText("+35,0 g de más")).toBeInTheDocument();
  });
});
