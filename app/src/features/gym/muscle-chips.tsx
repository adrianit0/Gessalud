"use client";

import { muscleGroups, muscleLabels, type MuscleGroup } from "@/features/gym/catalog";

interface MuscleChipsProps {
  label: string;
  selected: MuscleGroup[];
  onChange: (selected: MuscleGroup[]) => void;
  /** Muscles not offered (e.g. the primary ones in the secondary list). */
  exclude?: MuscleGroup[];
  /** One scrollable row (filters) instead of wrapping lines (forms). */
  scroll?: boolean;
}

/** Multi-select muscle groups as toggle chips (It-19). */
export function MuscleChips({
  label,
  selected,
  onChange,
  exclude = [],
  scroll = false,
}: MuscleChipsProps) {
  function toggle(muscle: MuscleGroup) {
    onChange(
      selected.includes(muscle)
        ? selected.filter((item) => item !== muscle)
        : muscleGroups.filter((item) => item === muscle || selected.includes(item)),
    );
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-2 ${scroll ? "-mx-4 overflow-x-auto px-4 pb-1" : "flex-wrap"}`}
    >
      {muscleGroups
        .filter((muscle) => !exclude.includes(muscle))
        .map((muscle) => {
          const active = selected.includes(muscle);
          return (
            <button
              key={muscle}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(muscle)}
              className={`min-h-11 shrink-0 rounded-full border px-3 text-sm font-medium ${
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border text-muted active:bg-surface-raised"
              }`}
            >
              {muscleLabels[muscle]}
            </button>
          );
        })}
    </div>
  );
}
