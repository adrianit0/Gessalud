import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EntryForm } from "@/features/diary/entry-form";
import type { DiaryEntry } from "@/features/diary/schemas";

const loggedEntry: DiaryEntry = {
  id: "entry-1",
  entryDate: "2026-12-16",
  meal: "lunch",
  foodId: "food-1",
  recipeId: null,
  name: "Arroz",
  quantity: 100,
  unit: "gr",
  servings: null,
  kcal: 130,
  fat: 0.3,
  satFat: 0.1,
  carbs: 28,
  sugar: null,
  fiber: 0.4,
  protein: 2.7,
  salt: 0,
  entryTime: "14:00",
  note: null,
  source: "manual",
  createdAt: "2026-12-16T13:00:00.000Z",
  updatedAt: "2026-12-16T13:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};

describe("EntryForm", () => {
  it("submits a quick log with the parsed values", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EntryForm initialMeal="dinner" defaultTime="21:30" onSubmit={onSubmit} />);

    // Macros first (they fill the kcal), then the kcal adjusted by hand.
    await userEvent.type(screen.getByLabelText("Proteína"), "32,5");
    await userEvent.clear(screen.getByLabelText("Kcal"));
    await userEvent.type(screen.getByLabelText("Kcal"), "650");
    await userEvent.click(screen.getByRole("button", { name: "Añadir" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        meal: "dinner",
        kcal: 650,
        protein: 32.5,
        fat: null,
        time: "21:30",
        saveAsFood: false,
      }),
    );
  });

  it("fills the kcal from the macros (4/4/9) and leaves the macros alone when kcal change", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EntryForm initialMeal="lunch" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Grasa"), "10");
    expect(screen.getByLabelText("Kcal")).toHaveValue("90");
    await userEvent.type(screen.getByLabelText("Carbohidratos"), "50");
    expect(screen.getByLabelText("Kcal")).toHaveValue("290");
    await userEvent.type(screen.getByLabelText("Proteína"), "20,5");
    expect(screen.getByLabelText("Kcal")).toHaveValue("372"); // 90 + 200 + 82

    await userEvent.clear(screen.getByLabelText("Kcal"));
    await userEvent.type(screen.getByLabelText("Kcal"), "380");
    expect(screen.getByLabelText("Grasa")).toHaveValue("10");
    expect(screen.getByLabelText("Carbohidratos")).toHaveValue("50");
    expect(screen.getByLabelText("Proteína")).toHaveValue("20,5");

    await userEvent.click(screen.getByRole("button", { name: "Añadir" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ kcal: 380, fat: 10, carbs: 50, protein: 20.5 }),
    );
  });

  it("shows an error and does not submit without kcal", async () => {
    const onSubmit = vi.fn();
    render(<EntryForm initialMeal="breakfast" onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole("button", { name: "Añadir" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Las kcal son obligatorias")).toBeInTheDocument();
  });

  it("rescales the values live when editing the quantity", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EntryForm entry={loggedEntry} initialMeal="lunch" onSubmit={onSubmit} />);

    const quantity = screen.getByLabelText("Cantidad (gr)");
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "150");
    expect(screen.getByLabelText("Kcal")).toHaveValue("195");
    expect(screen.getByLabelText("Carbohidratos")).toHaveValue("42");

    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        quantity: 150,
        kcal: 195,
        extras: { satFat: 0.15, sugar: null, fiber: 0.6, salt: 0 },
      }),
    );
  });
});
