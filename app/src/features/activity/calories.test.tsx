import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { ActivityForm } from "@/features/activity/activity-form";
import { burnedCalories, caloriesForDuration, logsOfDay } from "@/features/activity/calories";
import { activityLogSchema, activityTypeSchema } from "@/features/activity/schemas";
import { DaySummary } from "@/features/diary/day-summary";
import { DEFAULT_GOALS, goalsWithExercise } from "@/features/diary/goals";
import { ZERO_TOTALS } from "@/features/diary/nutrition";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const padel: ActivityType = {
  id: "padel",
  userId: "user-1",
  name: "Pádel",
  durationMinutes: 90,
  calories: 600,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};
const walking: ActivityType = {
  id: "walk",
  userId: null,
  name: "Caminar",
  durationMinutes: null,
  calories: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  deletedAt: null,
  syncedAt: null,
};

function log(overrides: Partial<ActivityLog>): ActivityLog {
  return {
    id: "l1",
    activityTypeId: "padel",
    performedAt: new Date("2026-12-16T12:00:00").toISOString(),
    completion: "complete",
    quality: 4,
    note: null,
    durationMinutes: 90,
    calories: 600,
    createdAt: "2026-12-16T12:00:00.000Z",
    updatedAt: "2026-12-16T12:00:00.000Z",
    deletedAt: null,
    syncedAt: null,
    ...overrides,
  };
}

describe("activity kcal", () => {
  it("scales the type's kcal to the minutes", () => {
    expect(caloriesForDuration(padel, 45)).toBe(300);
    expect(caloriesForDuration(padel, 60)).toBe(400);
    expect(caloriesForDuration(walking, 60)).toBeNull();
  });

  it("adds up the kcal of a day, whatever the completion or quality", () => {
    const logs = [
      log({ id: "a", completion: "partial", quality: 1 }),
      log({ id: "b", completion: "exceeded", quality: 5, calories: 250 }),
      log({ id: "c", calories: null }),
      log({ id: "d", performedAt: new Date("2026-12-15T12:00:00").toISOString() }),
    ];
    const today = logsOfDay(logs, "2026-12-16");
    expect(today.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(burnedCalories(today)).toBe(850);
  });
});

describe("goals with exercise", () => {
  it("adds the kcal burned and grows the macros in proportion", () => {
    // 2000 + 500 → ×1.25
    expect(goalsWithExercise(DEFAULT_GOALS, 500)).toEqual({
      kcal: 2500,
      carbs: 312.5,
      fat: 83.4,
      protein: 125,
    });
    expect(goalsWithExercise(DEFAULT_GOALS, 0)).toBe(DEFAULT_GOALS);
  });

  it("tells, in the summary, how many kcal come from activity", () => {
    render(
      <DaySummary
        totals={{ ...ZERO_TOTALS, kcal: 1262 }}
        goals={goalsWithExercise(DEFAULT_GOALS, 340)}
        burnedKcal={340}
        isDefaultGoal={false}
      />,
    );
    expect(screen.getByText("/ 2.340 kcal")).toBeInTheDocument();
    expect(screen.getByText("+340")).toBeInTheDocument();
    expect(screen.getByText("1.078")).toBeInTheDocument();
  });
});

describe("activity schemas", () => {
  it("parses optional duration and kcal", () => {
    const parsed = activityLogSchema.safeParse({
      activityTypeId: "padel",
      performedAt: "2026-12-01",
      completion: "partial",
      quality: "0",
      note: "",
      durationMinutes: "45",
      calories: "300,5",
    });
    expect(parsed.data).toMatchObject({ durationMinutes: 45, calories: 300.5 });
    expect(
      activityTypeSchema.safeParse({ name: "Pádel", durationMinutes: "0", calories: "" }).success,
    ).toBe(false);
    expect(
      activityTypeSchema.safeParse({ name: "Pádel", durationMinutes: "", calories: "" }).data,
    ).toEqual({ name: "Pádel", durationMinutes: null, calories: null });
  });
});

describe("ActivityForm duration and kcal", () => {
  function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
    render(
      <ActivityForm
        types={[padel, walking]}
        onCreateType={vi.fn()}
        defaultDate="2026-12-16"
        submitLabel="Registrar"
        submittingLabel="Registrando…"
        onSubmit={onSubmit}
      />,
    );
    return onSubmit;
  }

  it("fills the type's defaults, rescales kcal with the minutes and keeps kcal editable", async () => {
    const onSubmit = renderForm();
    await userEvent.selectOptions(screen.getByLabelText("Tipo de actividad"), "padel");
    expect(screen.getByLabelText("Duración (min)")).toHaveValue("90");
    expect(screen.getByLabelText("Kcal gastadas")).toHaveValue("600");

    await userEvent.clear(screen.getByLabelText("Duración (min)"));
    await userEvent.type(screen.getByLabelText("Duración (min)"), "45");
    expect(screen.getByLabelText("Kcal gastadas")).toHaveValue("300");

    await userEvent.clear(screen.getByLabelText("Kcal gastadas"));
    await userEvent.type(screen.getByLabelText("Kcal gastadas"), "320");
    await userEvent.click(screen.getByRole("radio", { name: "Excedido" }));
    // How it ended does not touch the kcal.
    expect(screen.getByLabelText("Kcal gastadas")).toHaveValue("320");

    await userEvent.click(screen.getByRole("button", { name: "Registrar" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        activityTypeId: "padel",
        completion: "exceeded",
        durationMinutes: 45,
        calories: 320,
      }),
    );
  });

  it("leaves duration and kcal empty for types without defaults", async () => {
    renderForm();
    await userEvent.selectOptions(screen.getByLabelText("Tipo de actividad"), "walk");
    expect(screen.getByLabelText("Duración (min)")).toHaveValue("");
    expect(screen.getByLabelText("Kcal gastadas")).toHaveValue("");
  });
});
