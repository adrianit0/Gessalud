import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { todayIsoDate } from "@/features/sleep/schemas";
import { SleepForm } from "./sleep-form";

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
    addSleepLog: vi.fn(),
    updateSleepLog: vi.fn(),
    deleteSleepLog: vi.fn(),
  };
});

const onSubmit = vi.fn();

function setTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("SleepForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exige las horas y no envía si faltan", async () => {
    const user = userEvent.setup();
    render(
      <SleepForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(await screen.findAllByText("Introduce una hora válida (HH:MM)")).not.toHaveLength(0);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("muestra la duración estimada en cuanto hay las dos horas (cruce de medianoche)", () => {
    render(
      <SleepForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    setTime("Hora de acostarse", "23:30");
    setTime("Hora de despertar", "07:00");

    expect(screen.getByText("7 h 30 min")).toBeInTheDocument();
  });

  it("envía los datos parseados con los opcionales vacíos como null", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(
      <SleepForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    setTime("Hora de acostarse", "23:00");
    setTime("Hora de despertar", "07:00");
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        sleepDate: todayIsoDate(),
        bedtime: "23:00",
        wakeTime: "07:00",
        estimatedSleepTime: null,
        nightAwakenings: null,
        napMinutes: null,
        quality: null,
        daytimeSleepiness: null,
        snoring: false,
        note: null,
      });
    });
  });
});
