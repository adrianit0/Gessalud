import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WeightApiError } from "@/features/weight/api";
import { todayIsoDate } from "@/features/weight/schemas";
import { WeightForm } from "./weight-form";

vi.mock("@/features/weight/api", () => {
  class WeightApiError extends Error {
    constructor(
      message: string,
      readonly isNetworkError = false,
    ) {
      super(message);
      this.name = "WeightApiError";
    }
  }
  return {
    WeightApiError,
    listWeightLogs: vi.fn(),
    addWeightLog: vi.fn(),
    updateWeightLog: vi.fn(),
    deleteWeightLog: vi.fn(),
  };
});

const onSubmit = vi.fn();

describe("WeightForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra errores de validación y no envía con el peso vacío", async () => {
    const user = userEvent.setup();
    render(
      <WeightForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(await screen.findByText("El peso es obligatorio")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("envía los datos parseados (coma decimal y nota vacía → null)", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(
      <WeightForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText("Peso (kg)"), "72,5");
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        weightKg: 72.5,
        recordedAt: todayIsoDate(),
        note: null,
      });
    });
  });

  it("limpia el peso y la nota tras un alta correcta", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(
      <WeightForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText("Peso (kg)"), "72,5");
    await user.type(screen.getByLabelText("Nota (opcional)"), "tras desayunar");
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Peso (kg)")).toHaveValue("");
      expect(screen.getByLabelText("Nota (opcional)")).toHaveValue("");
    });
  });

  it("muestra el error de red sin perder lo escrito", async () => {
    onSubmit.mockRejectedValueOnce(new WeightApiError("fetch failed", true));
    const user = userEvent.setup();
    render(
      <WeightForm submitLabel="Registrar" submittingLabel="Registrando…" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText("Peso (kg)"), "72,5");
    await user.type(screen.getByLabelText("Nota (opcional)"), "tras desayunar");
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
    );
    expect(screen.getByLabelText("Peso (kg)")).toHaveValue("72,5");
    expect(screen.getByLabelText("Nota (opcional)")).toHaveValue("tras desayunar");
  });

  it("rellena los valores iniciales al editar y permite cancelar", async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <WeightForm
        initial={{ weightKg: "80.5", recordedAt: "2026-06-01", note: "ayunas" }}
        submitLabel="Guardar cambios"
        submittingLabel="Guardando…"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByLabelText("Peso (kg)")).toHaveValue("80.5");
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-06-01");
    expect(screen.getByLabelText("Nota (opcional)")).toHaveValue("ayunas");

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
