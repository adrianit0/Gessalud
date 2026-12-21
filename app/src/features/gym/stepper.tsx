"use client";

import { Minus, Plus } from "lucide-react";

interface StepperProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onStep: (steps: -1 | 1) => void;
  inputMode: "decimal" | "numeric";
  invalid?: boolean;
  /** Text after the value for screen readers, e.g. "kg". */
  unit?: string;
}

/**
 * Number field with − / + buttons (It-19): one tap per change in the gym,
 * typing still allowed (decimal comma or point). The value stays as typed.
 */
export function Stepper({
  id,
  label,
  value,
  onChange,
  onStep,
  inputMode,
  invalid,
  unit,
}: StepperProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label={`Bajar ${label.toLowerCase()}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-l-lg border border-border bg-surface-raised text-foreground active:bg-surface"
        >
          <Minus aria-hidden className="size-4" />
        </button>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          inputMode={inputMode}
          autoComplete="off"
          aria-invalid={invalid ? true : undefined}
          aria-label={unit ? `${label} (${unit})` : undefined}
          className="min-h-11 w-full min-w-0 border-y border-border bg-surface-raised px-1 text-center text-base font-semibold text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
        />
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label={`Subir ${label.toLowerCase()}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-r-lg border border-border bg-surface-raised text-foreground active:bg-surface"
        >
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
