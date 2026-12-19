import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/components/app-header";
import type { SyncStatus } from "@/features/diary/local-data-provider";
import { diaryStreak, type DiaryStreak } from "@/features/diary/streak";

const state = vi.hoisted(() => ({
  status: "synced" as SyncStatus,
  refresh: vi.fn<() => Promise<void>>(),
  streak: undefined as DiaryStreak | undefined,
}));

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/features/diary/local-data-provider", () => ({
  useLocalData: () => ({ status: state.status, pending: 0, issues: 0 }),
}));
vi.mock("@/features/diary/local-hooks", () => ({
  useDiaryStreak: () => state.streak,
}));
vi.mock("@/features/shared/data-cache", () => ({
  usePageRefresh: () => ({ refresh: state.refresh, canRefresh: true }),
}));

describe("AppHeader refresh button", () => {
  beforeEach(() => {
    state.status = "synced";
    state.refresh.mockReset();
    state.streak = undefined;
  });

  it("is white and usable when nothing is syncing", async () => {
    state.refresh.mockResolvedValue();
    render(<AppHeader />);
    const button = screen.getByRole("button", { name: "Actualizar esta página" });
    expect(button).toBeEnabled();
    expect(button).toHaveClass("text-foreground");
    await userEvent.click(button);
    expect(state.refresh).toHaveBeenCalledOnce();
  });

  it("turns green, spins and is disabled while syncing", () => {
    state.status = "syncing";
    render(<AppHeader />);
    const button = screen.getByRole("button", { name: "Sincronizando…" });
    expect(button).toBeDisabled();
    expect(button).toHaveClass("text-success");
    expect(button.querySelector("svg")).toHaveClass("animate-spin");
  });

  it("stays busy while its own refresh runs", async () => {
    let finish!: () => void;
    state.refresh.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    render(<AppHeader />);
    await userEvent.click(screen.getByRole("button", { name: "Actualizar esta página" }));
    expect(screen.getByRole("button", { name: "Sincronizando…" })).toBeDisabled();
    finish();
    expect(await screen.findByRole("button", { name: "Actualizar esta página" })).toBeEnabled();
  });

  it("has no visible sync bar, only a status for screen readers", () => {
    render(<AppHeader />);
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    expect(screen.getByRole("status")).toHaveTextContent("Sincronizado");
  });
});

describe("AppHeader streak badge", () => {
  const TODAY = "2026-12-18";

  it("shows the flame and the streak days left of Actualizar, linking to Resumen", () => {
    state.streak = diaryStreak(["2026-12-16", "2026-12-17", TODAY], TODAY);
    render(<AppHeader />);
    const badge = screen.getByRole("link", { name: "Racha del diario: 3 días. Ver en Resumen" });
    expect(badge).toHaveAttribute("href", "/summary");
    expect(badge).toHaveTextContent("3");
    expect(badge).toHaveClass("text-streak");
    // Right before the refresh button.
    expect(badge.nextElementSibling).toBe(
      screen.getByRole("button", { name: "Actualizar esta página" }),
    );
  });

  it("says when today is still missing, and is grey without a streak", () => {
    state.streak = diaryStreak(["2026-12-17"], TODAY);
    const { unmount } = render(<AppHeader />);
    expect(
      screen.getByRole("link", {
        name: "Racha del diario: 1 día, hoy aún sin registrar. Ver en Resumen",
      }),
    ).toBeInTheDocument();
    unmount();

    state.streak = diaryStreak([], TODAY);
    render(<AppHeader />);
    expect(screen.getByRole("link", { name: /Racha del diario: 0 días/ })).toHaveClass(
      "text-muted",
    );
  });

  it("celebrates when today's first entry extends the streak", () => {
    state.streak = diaryStreak(["2026-12-15", "2026-12-16", "2026-12-17"], TODAY);
    const { rerender } = render(<AppHeader />);
    expect(screen.queryByText(/Racha de/)).not.toBeInTheDocument();

    state.streak = diaryStreak(["2026-12-15", "2026-12-16", "2026-12-17", TODAY], TODAY);
    rerender(<AppHeader />);
    expect(screen.getByText("¡Racha de 4 días! Sigue así.")).toBeInTheDocument();
  });

  it("does not celebrate on load when today is already logged", () => {
    state.streak = undefined;
    const { rerender } = render(<AppHeader />);
    state.streak = diaryStreak([TODAY], TODAY);
    rerender(<AppHeader />);
    expect(screen.queryByText(/racha/i, { selector: "p" })).not.toBeInTheDocument();
  });
});
