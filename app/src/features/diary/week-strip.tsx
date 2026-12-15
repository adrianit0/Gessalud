"use client";

import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import {
  dayOfMonth,
  shortDateLabel,
  weekDates,
  weekdayLetter,
  weekdayName,
} from "@/features/diary/week";
import { addDays } from "@/lib/dates";

interface WeekStripProps {
  date: string;
  today: string;
  /** Dates of the visible week that have at least one entry. */
  loggedDates: ReadonlySet<string>;
  onChange: (date: string) => void;
}

/** Horizontal movement (px) that counts as a swipe to the previous/next week. */
export const SWIPE_THRESHOLD = 50;

function longDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
  });
}

/**
 * Date header + week strip (Monday → Sunday). Tap a day to open it; swipe the
 * strip to change week (same weekday ± 7). The arrows do the same for anyone
 * who cannot swipe, and the date button opens a calendar for any date.
 */
export function WeekStrip({ date, today, loggedDates, onChange }: WeekStripProps) {
  const pickerRef = useRef<HTMLInputElement>(null);
  const startX = useRef<number | null>(null);
  const moved = useRef(false);
  const [dragX, setDragX] = useState(0);
  const days = weekDates(date);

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

  function changeWeek(direction: -1 | 1) {
    onChange(addDays(date, direction * 7));
  }

  function handlePointerDown(event: React.PointerEvent) {
    startX.current = event.clientX;
    moved.current = false;
  }

  function handlePointerMove(event: React.PointerEvent) {
    if (startX.current === null) {
      return;
    }
    const delta = event.clientX - startX.current;
    if (Math.abs(delta) > 10) {
      moved.current = true;
    }
    setDragX(delta);
  }

  function endSwipe(clientX: number | null) {
    if (startX.current === null) {
      return;
    }
    const delta = clientX === null ? 0 : clientX - startX.current;
    startX.current = null;
    setDragX(0);
    if (delta <= -SWIPE_THRESHOLD) {
      changeWeek(1); // finger to the left → next week
    } else if (delta >= SWIPE_THRESHOLD) {
      changeWeek(-1);
    }
  }

  function handleDayClick(day: string) {
    if (moved.current) {
      moved.current = false; // the tap ended a swipe: do not select
      return;
    }
    onChange(day);
  }

  const arrowClass =
    "flex size-11 items-center justify-center rounded-full text-muted active:text-accent";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={openPicker}
          aria-label={`Elegir fecha. Fecha actual: ${longDateLabel(date)}`}
          className="flex min-h-11 items-center gap-1 rounded-lg pr-2 text-3xl font-bold"
        >
          {shortDateLabel(date, today)}
          <ChevronDown aria-hidden className="size-6 text-muted" />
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
        <div className="ml-auto flex items-center">
          {date !== today ? (
            <button
              type="button"
              onClick={() => onChange(today)}
              className="min-h-11 rounded-full px-3 text-sm font-semibold text-accent"
            >
              Hoy
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => changeWeek(-1)}
            aria-label="Semana anterior"
            className={arrowClass}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => changeWeek(1)}
            aria-label="Semana siguiente"
            className={arrowClass}
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
      </div>

      <div
        data-testid="week-strip"
        className="touch-pan-y select-none overflow-hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => endSwipe(event.clientX)}
        onPointerCancel={() => endSwipe(null)}
        onPointerLeave={(event) => endSwipe(event.clientX)}
      >
        <ul
          aria-label="Días de la semana"
          className={`grid grid-cols-7 ${dragX === 0 ? "transition-transform duration-200" : ""}`}
          style={{ transform: `translateX(${dragX}px)` }}
        >
          {days.map((day, index) => {
            const isSelected = day === date;
            const isToday = day === today;
            const isLogged = loggedDates.has(day);
            return (
              <li key={day} className="flex justify-center">
                <button
                  type="button"
                  onClick={() => handleDayClick(day)}
                  aria-current={isSelected ? "date" : undefined}
                  aria-label={`${weekdayName(index)} ${longDateLabel(day)}${
                    isToday ? ", hoy" : ""
                  }${isLogged ? ", con registros" : ", sin registros"}`}
                  className={`flex min-h-20 w-full max-w-12 flex-col items-center justify-center gap-1 rounded-xl ${
                    isSelected ? "bg-surface-raised" : ""
                  }`}
                >
                  <span aria-hidden className="text-[0.7rem] text-muted">
                    {weekdayLetter(index)}
                  </span>
                  <span
                    aria-hidden
                    className={`text-base ${
                      isSelected
                        ? "font-bold text-foreground"
                        : isToday
                          ? "font-semibold text-accent"
                          : "text-muted"
                    }`}
                  >
                    {dayOfMonth(day)}
                  </span>
                  <span
                    aria-hidden
                    className={`flex size-7 items-center justify-center rounded-full ${
                      isLogged ? "bg-foreground text-background" : "border-2 border-border"
                    }`}
                  >
                    {isLogged ? <Check className="size-4" strokeWidth={3} /> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
