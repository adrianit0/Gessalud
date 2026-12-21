/**
 * Closed lists of the gym catalog (It-19): the same values as the SQL `check`
 * constraints of `gessalud_gym_exercises` (script-017.sql).
 */

export const muscleGroups = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "abs",
  "lower_back",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
  "adductors",
] as const;

export type MuscleGroup = (typeof muscleGroups)[number];

export const muscleLabels: Record<MuscleGroup, string> = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  forearms: "Antebrazos",
  abs: "Abdomen",
  lower_back: "Lumbares",
  glutes: "Glúteos",
  quads: "Cuádriceps",
  hamstrings: "Isquiotibiales",
  calves: "Gemelos",
  adductors: "Aductores",
};

export const equipmentValues = [
  "barbell",
  "dumbbell",
  "machine",
  "cable",
  "bodyweight",
  "other",
] as const;

export type Equipment = (typeof equipmentValues)[number];

export const equipmentLabels: Record<Equipment, string> = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  machine: "Máquina",
  cable: "Polea",
  bodyweight: "Peso corporal",
  other: "Otro",
};

export function isMuscleGroup(value: unknown): value is MuscleGroup {
  return typeof value === "string" && (muscleGroups as readonly string[]).includes(value);
}

export function isEquipment(value: unknown): value is Equipment {
  return typeof value === "string" && (equipmentValues as readonly string[]).includes(value);
}

/** "Pecho, Tríceps" */
export function musclesText(muscles: readonly MuscleGroup[]): string {
  return muscles.map((muscle) => muscleLabels[muscle]).join(", ");
}
