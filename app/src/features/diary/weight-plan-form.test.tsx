import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_PLAN_FORM } from "@/features/diary/weight-plan-schemas";
import { WeightPlanForm } from "./weight-plan-form";

/** Fills the questionnaire with the fictitious profile of the specification. */
async function fill(user: ReturnType<typeof userEvent.setup>, weeks: string, target = "75") {
  await user.type(screen.getByLabelText("Edad (años)"), "30");
  await user.type(screen.getByLabelText("Altura (cm)"), "180");
  await user.click(screen.getByRole("radio", { name: "Hombre" }));
  await user.type(screen.getByLabelText("Peso actual (kg)"), "90");
  await user.type(screen.getByLabelText("Peso objetivo (kg)"), target);
  await user.type(screen.getByLabelText("Plazo deseado (semanas)"), weeks);
  await user.click(screen.getByRole("radio", { name: /^Moderado/ }));
}

describe("WeightPlanForm", () => {
  it("blocks an unsafe time frame and lets the user take the proposed one", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WeightPlanForm initial={EMPTY_PLAN_FORM} onSubmit={onSubmit} />);

    expect(screen.getByText("Completa los datos para ver tu objetivo calculado.")).toBeTruthy();
    await fill(user, "9");

    expect(screen.getByText("Plazo no permitido")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Guardar objetivo" });
    expect((save as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByRole("button", { name: /Plazo mínimo permitido: 29 semanas/ }));
    expect((screen.getByLabelText("Plazo deseado (semanas)") as HTMLInputElement).value).toBe("29");
    expect(screen.queryByText("Plazo no permitido")).toBeNull();
    expect(screen.getByText(/Plazo recomendado: 34 semanas/)).toBeTruthy();

    // Without the screening box nothing is saved.
    await user.click(screen.getByRole("button", { name: "Guardar objetivo" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/profesional sanitario/);

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Guardar objetivo" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ weeks: 29, zone: "caution", tdee: 2914 });
  });

  it("shows the goal without warning for a gradual plan", async () => {
    const user = userEvent.setup();
    render(<WeightPlanForm initial={EMPTY_PLAN_FORM} onSubmit={vi.fn()} />);
    await fill(user, "30", "80");
    expect(screen.getByText(`${(2547).toLocaleString("es-ES")} kcal/día`)).toBeTruthy();
    expect(screen.getByText(/dentro del rango preferido/)).toBeTruthy();
  });
});
