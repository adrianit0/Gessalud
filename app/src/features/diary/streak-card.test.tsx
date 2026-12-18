import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { diaryStreak } from "@/features/diary/streak";
import { StreakCard } from "@/features/diary/streak-card";
import { StreakDetails } from "@/features/diary/streak-details";

const TODAY = "2026-12-18";

function renderCard(dates: string[]) {
  const onOpenDetails = vi.fn();
  const onRecover = vi.fn();
  render(
    <StreakCard
      streak={diaryStreak(dates, TODAY)}
      onOpenDetails={onOpenDetails}
      onRecover={onRecover}
    />,
  );
  return { onOpenDetails, onRecover };
}

describe("StreakCard", () => {
  it("shows the streak, the record and the progress to the next milestone", async () => {
    const { onOpenDetails } = renderCard(["2026-12-16", "2026-12-17", TODAY]);
    expect(screen.getByRole("heading", { name: "Racha del diario" })).toBeInTheDocument();
    expect(screen.getByText("3 días")).toBeInTheDocument();
    expect(screen.getByText("Récord: 3 días")).toBeInTheDocument();
    expect(screen.getByText("¡Tu mejor racha! Siguiente hito: 7 días.")).toBeInTheDocument();
    expect(screen.getByTestId("streak-progress")).toHaveStyle({ width: `${(3 / 7) * 100}%` });

    await userEvent.click(screen.getByRole("button", { name: "Ver racha" }));
    expect(onOpenDetails).toHaveBeenCalled();
  });

  it("warns while today is not logged, without progress bar", () => {
    renderCard(["2026-12-16", "2026-12-17"]);
    expect(
      screen.getByText("Registra algo hoy para no perder tu racha de 2 días."),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("streak-progress")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Completar ayer" })).not.toBeInTheDocument();
  });

  it("offers to complete yesterday when it was skipped", async () => {
    const { onRecover } = renderCard(["2026-12-15", "2026-12-16"]);
    expect(screen.getByText("0 días")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Completar ayer" }));
    expect(onRecover).toHaveBeenCalled();
  });
});

describe("StreakDetails", () => {
  it("lists stats, the calendar and the reached milestones", () => {
    const dates = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", TODAY];
    render(<StreakDetails streak={diaryStreak(dates, TODAY)} today={TODAY} />);
    expect(screen.getByText("Días registrados")).toBeInTheDocument();
    expect(screen.getByText(/viernes, 18 de diciembre, hoy, registrado/)).toBeInTheDocument();
    expect(screen.getByText(/sábado, 12 de diciembre, sin registrar/)).toBeInTheDocument();
    expect(screen.getByText("3 días").closest("li")).toHaveTextContent("conseguido");
    expect(screen.getByText("7 días").closest("li")).toHaveTextContent("pendiente");
  });
});
