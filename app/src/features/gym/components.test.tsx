import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { GymExercise } from "@/features/gym/api";
import { ExercisePicker } from "@/features/gym/exercise-picker";
import { SetRow } from "@/features/gym/set-row";

function exercise(overrides: Partial<GymExercise> & Pick<GymExercise, "id" | "name">): GymExercise {
  return {
    userId: null,
    primaryMuscles: ["chest"],
    secondaryMuscles: [],
    equipment: "barbell",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...overrides,
  };
}

describe("SetRow", () => {
  it("steps weight and reps and marks the set in one tap", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onToggleDone = vi.fn();
    render(
      <ul>
        <SetRow
          idPrefix="s"
          number={1}
          set={{ weight: "40", reps: "10", doneAt: null }}
          onChange={onChange}
          onToggleDone={onToggleDone}
        />
      </ul>,
    );
    await user.click(screen.getByRole("button", { name: "Subir peso (kg)" }));
    expect(onChange).toHaveBeenLastCalledWith({ weight: "42,5" });
    await user.click(screen.getByRole("button", { name: "Bajar repeticiones" }));
    expect(onChange).toHaveBeenLastCalledWith({ reps: "9" });
    await user.click(screen.getByRole("button", { name: "Marcar la serie 1 como hecha" }));
    expect(onToggleDone).toHaveBeenCalledOnce();
  });

  it("cannot be marked with invalid values and says why", () => {
    render(
      <ul>
        <SetRow
          idPrefix="s"
          number={2}
          set={{ weight: "900", reps: "10", doneAt: null }}
          onChange={() => {}}
          onToggleDone={() => {}}
        />
      </ul>,
    );
    expect(screen.getByRole("button", { name: "Marcar la serie 2 como hecha" })).toBeDisabled();
    expect(screen.getByText(/Peso entre 0 y 500 kg/)).toBeInTheDocument();
  });
});

describe("ExercisePicker", () => {
  const exercises = [
    exercise({ id: "bench", name: "Press de banca con barra" }),
    exercise({ id: "fly", name: "Aperturas con mancuernas", equipment: "dumbbell" }),
    exercise({ id: "curl", name: "Curl con barra", primaryMuscles: ["biceps"] }),
  ];

  it("starts filtered by the original's muscles, excludes it and picks in one tap", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(
      <ExercisePicker
        exercises={exercises}
        initialMuscles={["chest"]}
        excludeId="bench"
        onPick={onPick}
      />,
    );
    expect(screen.getByRole("button", { name: "Pecho" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Press de banca con barra")).not.toBeInTheDocument();
    expect(screen.queryByText("Curl con barra")).not.toBeInTheDocument();
    await user.click(screen.getByText("Aperturas con mancuernas"));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: "fly" }));
  });

  it("removing the muscle filter and searching by name finds the rest", async () => {
    const user = userEvent.setup();
    render(<ExercisePicker exercises={exercises} initialMuscles={["chest"]} onPick={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Pecho" }));
    await user.type(screen.getByLabelText("Buscar ejercicio"), "curl");
    expect(screen.getByText("Curl con barra")).toBeInTheDocument();
    expect(screen.queryByText("Aperturas con mancuernas")).not.toBeInTheDocument();
  });
});
