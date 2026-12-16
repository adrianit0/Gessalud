import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyFoodValues, FoodForm } from "./food-form";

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
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Arroz",
          unit: "gr",
          caloriesReference: 350,
          caloriesPending: false,
          brand: null,
          fat: null,
          isFavorite: false,
        }),
      );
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
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Pan",
          unit: "gr",
          caloriesReference: null,
          caloriesPending: true,
        }),
      );
    });
  });

  it("bloquea la edición del tipo de medición", () => {
    render(
      <FoodForm
        initial={{ ...emptyFoodValues(), name: "Aceite", unit: "ml", caloriesReference: "884" }}
        lockUnit
        submitLabel="Guardar"
        submittingLabel="Guardando…"
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByLabelText("Tipo de medición")).toBeDisabled();
  });

  it("convierte los valores por ración a la referencia (por 100 g)", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<FoodForm submitLabel="Crear" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre del alimento"), "Avena");
    await user.type(screen.getByLabelText("Tamaño de la ración (g, opcional)"), "40");
    await user.click(screen.getByRole("button", { name: "Por ración" }));
    await user.type(screen.getByLabelText("Proteína (g)"), "5,2");
    // The kcal were filled from the protein (21); set the label's real value.
    expect(screen.getByLabelText("kcal por ración")).toHaveValue("21");
    await user.clear(screen.getByLabelText("kcal por ración"));
    await user.type(screen.getByLabelText("kcal por ración"), "150");
    // Live conversion to the other basis.
    expect(screen.getByText("Por 100 g:")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Crear" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ servingSize: 40, caloriesReference: 375, protein: 13 }),
      );
    });
  });

  it("avisa sin bloquear si las kcal no cuadran con los macros", async () => {
    onSubmit.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<FoodForm submitLabel="Crear" submittingLabel="Creando…" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Nombre del alimento"), "Galleta");
    await user.type(screen.getByLabelText("Carbohidratos (g)"), "60");
    // Auto-filled kcal match the macros: no warning yet.
    expect(screen.getByLabelText("kcal por 100 gr")).toHaveValue("240");
    expect(screen.queryByText(/no cuadran con los macros/)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("kcal por 100 gr"));
    await user.type(screen.getByLabelText("kcal por 100 gr"), "100");
    expect(screen.getByText(/no cuadran con los macros/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Crear" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });
});
