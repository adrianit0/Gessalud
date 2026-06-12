import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HabitApiError } from "@/features/habits/api";
import { todayIsoDate } from "@/lib/dates";
import { HabitForm } from "./habit-form";

vi.mock("@/features/habits/api", () => {
  class HabitApiError extends Error {
    constructor(
      message: string,
      readonly isNetworkError = false,
    ) {
      super(message);
      this.name = "HabitApiError";
    }
  }
  return {
    HabitApiError,
    listHabits: vi.fn(),
    listHabitEvents: vi.fn(),
    addHabit: vi.fn(),
    updateHabit: vi.fn(),
    setHabitActive: vi.fn(),
    deleteHabit: vi.fn(),
    addHabitEvent: vi.fn(),
  };
});

const onSubmit = vi.fn();

describe("HabitForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra el error de validación y no envía sin nombre", async () => {
    const user = userEvent.setup();
    render(<HabitForm submitLabel="Crear hábito" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Crear hábito" }));

    expect(await screen.findByText("El nombre es obligatorio")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("envía los datos parseados con los valores por defecto", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<HabitForm submitLabel="Crear hábito" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre"), "Sin bebidas energéticas");
    await user.click(screen.getByRole("button", { name: "Crear hábito" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Sin bebidas energéticas",
        description: null,
        startedAt: todayIsoDate(),
        motivation: null,
        resetOnRelapse: true,
      });
    });
  });

  it("permite desmarcar el reinicio por recaída", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<HabitForm submitLabel="Crear hábito" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre"), "Caminar a diario");
    await user.click(screen.getByLabelText("Una recaída reinicia el contador de días"));
    await user.click(screen.getByRole("button", { name: "Crear hábito" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ resetOnRelapse: false }));
    });
  });

  it("muestra el error de red sin perder lo escrito", async () => {
    onSubmit.mockRejectedValueOnce(new HabitApiError("fetch failed", true));
    const user = userEvent.setup();
    render(<HabitForm submitLabel="Crear hábito" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre"), "Sin bebidas energéticas");
    await user.type(screen.getByLabelText("Motivación (opcional)"), "dormir mejor");
    await user.click(screen.getByRole("button", { name: "Crear hábito" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
    );
    expect(screen.getByLabelText("Nombre")).toHaveValue("Sin bebidas energéticas");
    expect(screen.getByLabelText("Motivación (opcional)")).toHaveValue("dormir mejor");
  });

  it("rellena los valores iniciales al editar y permite cancelar", async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <HabitForm
        initial={{
          name: "Caminar a diario",
          description: "30 minutos",
          startedAt: "2026-06-01",
          motivation: "más energía",
          resetOnRelapse: false,
        }}
        submitLabel="Guardar cambios"
        submittingLabel="Guardando…"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByLabelText("Nombre")).toHaveValue("Caminar a diario");
    expect(screen.getByLabelText("Fecha de inicio")).toHaveValue("2026-06-01");
    expect(screen.getByLabelText("Una recaída reinicia el contador de días")).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
