import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressCard } from "@/features/diary/progress-card";
import type { Progress } from "@/features/diary/progress";

const base = {
  days: 14,
  from: "2026-12-05",
  to: "2026-12-18",
  averageKcal: 2347,
  averageGoalKcal: 2547,
  differenceKcal: -200,
  currentWeightKg: 86,
  weightSource: "log" as const,
  lostKg: 4,
  targetWeightKg: 80,
};

describe("ProgressCard", () => {
  it("shows a loading state while the weights load", () => {
    render(<ProgressCard progress={undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("Calculando tu progreso…");
  });

  it("congratulates when it goes better than planned", () => {
    const progress: Progress = {
      ...base,
      kind: "ahead",
      dailyDeficit: 536,
      weeklyLossKg: 0.49,
      remainingKg: 6,
      daysLeft: 87,
      planDaysLeft: 138,
      arrivalDate: "2027-03-16",
      daysSaved: 51,
    };
    render(<ProgressCard progress={progress} />);
    expect(
      screen.getByRole("heading", { name: "¡Enhorabuena! Vas mejor de lo previsto" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ya llevas 4 kg menos desde que empezaste el plan."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/unas 12 semanas \(hacia marzo de 2027\).*51 días antes/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("warns as an alert, without estimates, when the intake is not healthy", () => {
    const progress: Progress = {
      ...base,
      kind: "unhealthy",
      averageKcal: 1300,
      differenceKcal: -1247,
      reasons: ["minKcal", "deficit"],
      minKcal: 1500,
      maxDeficit: 577,
      dailyDeficit: 1583,
    };
    render(<ProgressCard progress={progress} />);
    expect(
      screen.getByRole("heading", { name: "Tu ingesta está muy por debajo de lo saludable" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("dietista-nutricionista");
    expect(screen.getByRole("alert")).not.toHaveTextContent("semanas");
  });

  it("links to Objetivos without a plan", () => {
    render(<ProgressCard progress={{ kind: "noPlan" }} />);
    expect(screen.getByRole("link", { name: "Ir a Objetivos" })).toHaveAttribute("href", "/goals");
  });
});
