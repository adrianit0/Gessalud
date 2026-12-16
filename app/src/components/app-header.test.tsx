import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/components/app-header";
import type { SyncStatus } from "@/features/diary/local-data-provider";

const state = vi.hoisted(() => ({
  status: "synced" as SyncStatus,
  refresh: vi.fn<() => Promise<void>>(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/features/diary/local-data-provider", () => ({
  useLocalData: () => ({ status: state.status, pending: 0, issues: 0 }),
}));
vi.mock("@/features/shared/data-cache", () => ({
  usePageRefresh: () => ({ refresh: state.refresh, canRefresh: true }),
}));

describe("AppHeader refresh button", () => {
  beforeEach(() => {
    state.status = "synced";
    state.refresh.mockReset();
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
