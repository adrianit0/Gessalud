import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoodForm } from "./food-form";

vi.mock("@/features/foods/api", () => {
  class FoodApiError extends Error {
    constructor(
      message: string,
      readonly isNetworkError = false,
    ) {
      super(message);
      this.name = "FoodApiError";
    }
  }
  return {
    FoodApiError,
    listFoods: vi.fn(),
    addFood: vi.fn(),
    updateFood: vi.fn(),
    deleteFood: vi.fn(),
  };
});

const onSubmit = vi.fn();

describe("FoodForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("envía nombre, unidad y calorías parseadas", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<FoodForm submitLabel="Crear" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre del alimento"), "Arroz");
    await user.type(screen.getByLabelText("kcal por 100 gr"), "350");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Arroz",
        unit: "gr",
        caloriesReference: 350,
        caloriesPending: false,
      });
    });
  });

  it("con 'Se pondrá más tarde' oculta el campo y envía calorías nulas", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<FoodForm submitLabel="Crear" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre del alimento"), "Pan");
    await user.click(screen.getByLabelText("Se pondrá más tarde"));
    expect(screen.queryByLabelText("kcal por 100 gr")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Crear" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Pan",
        unit: "gr",
        caloriesReference: null,
        caloriesPending: true,
      });
    });
  });

  it("bloquea la edición del tipo de medición", () => {
    render(
      <FoodForm
        initial={{ name: "Aceite", unit: "ml", caloriesReference: "884", caloriesPending: false }}
        lockUnit
        submitLabel="Guardar"
        submittingLabel="Guardando…"
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByLabelText("Tipo de medición")).toBeDisabled();
  });
});
