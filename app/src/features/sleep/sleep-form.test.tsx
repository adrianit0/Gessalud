import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SleepTag } from "@/features/sleep/api";
import { SleepForm, type SleepFormValues } from "./sleep-form";

vi.mock("@/features/sleep/api", () => {
  class SleepApiError extends Error {
    constructor(
      message: string,
      readonly isNetworkError = false,
    ) {
      super(message);
      this.name = "SleepApiError";
    }
  }
  return {
    SleepApiError,
    listSleepLogs: vi.fn(),
    listSleepTags: vi.fn(),
    addSleepLog: vi.fn(),
    addSleepTag: vi.fn(),
    updateSleepLog: vi.fn(),
    deleteSleepLog: vi.fn(),
  };
});

const onSubmit = vi.fn();
const onCreateTag = vi.fn();

const tags: SleepTag[] = [
  { id: "t1", userId: null, name: "Ronquidos" },
  { id: "t2", userId: null, name: "Apnea" },
];

const initial: SleepFormValues = {
  sleepDate: "2026-06-13",
  bedtime: "23:00",
  wakeTime: "07:00",
  note: "",
  tagIds: [],
};

function renderForm(showTags: boolean) {
  render(
    <SleepForm
      initial={initial}
      showTags={showTags}
      tags={tags}
      onCreateTag={onCreateTag}
      submitLabel="Guardar"
      submittingLabel="Guardando…"
      onSubmit={onSubmit}
    />,
  );
}

describe("SleepForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra la duración estimada de las horas prefijadas", () => {
    renderForm(false);
    expect(screen.getByText("8 h")).toBeInTheDocument();
  });

  it("en modo registro no muestra checks y envía sin etiquetas", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    renderForm(false);

    expect(screen.queryByRole("button", { name: "Ronquidos" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { sleepDate: "2026-06-13", bedtime: "23:00", wakeTime: "07:00", note: null },
        [],
      );
    });
  });

  it("en modo completar permite marcar checks y los envía", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    renderForm(true);

    await user.click(screen.getByRole("button", { name: "Ronquidos" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { sleepDate: "2026-06-13", bedtime: "23:00", wakeTime: "07:00", note: null },
        ["t1"],
      );
    });
  });
});
