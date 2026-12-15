"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { dayLabel } from "@/features/diary/day-label";
import { addDays } from "@/lib/dates";

interface DayNavigatorProps {
  date: string;
  today: string;
  onChange: (date: string) => void;
}

/**
 * Previous/next day arrows, a calendar picker (any past or future date) and a
 * "Hoy" shortcut when away from today.
 */
export function DayNavigator({ date, today, onChange }: DayNavigatorProps) {
  const pickerRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    const input = pickerRef.current;
    if (!input) {
      return;
    }
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        // Some WebViews refuse showPicker; fall back to focusing the input.
      }
    }
    input.focus();
    input.click();
  }

  const arrowClass =
    "flex size-11 items-center justify-center rounded-full border border-border bg-surface text-foreground active:text-accent";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(addDays(date, -1))}
          aria-label="Día anterior"
          className={arrowClass}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={openPicker}
          aria-label={`Elegir fecha. Fecha actual: ${dayLabel(date, today)}`}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-3 text-sm font-semibold"
        >
          <CalendarDays aria-hidden className="size-4 text-accent" />
          {dayLabel(date, today)}
        </button>
        <button
          type="button"
          onClick={() => onChange(addDays(date, 1))}
          aria-label="Día siguiente"
          className={arrowClass}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
        <input
          ref={pickerRef}
          type="date"
          value={date}
          onChange={(event) => {
            if (event.target.value) {
              onChange(event.target.value);
            }
          }}
          aria-label="Fecha del diario"
          tabIndex={-1}
          className="sr-only"
        />
      </div>
      {date !== today ? (
        <button
          type="button"
          onClick={() => onChange(today)}
          className="self-center text-sm font-medium text-accent underline-offset-2 active:underline"
        >
          Volver a hoy
        </button>
      ) : null}
    </div>
  );
}
