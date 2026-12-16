"use client";

import { CalendarDays, History } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { addDays } from "@/lib/dates";

interface CopyFromProps {
  /** Date being viewed: "ayer" is relative to it. */
  date: string;
  /** What is copied, for the labels: "esta comida" / "el día". */
  what: string;
  onCopy: (fromDate: string) => Promise<void>;
}

/** "Copiar desde ayer" shortcut and "Copiar desde…" another date. */
export function CopyFrom({ date, what, onCopy }: CopyFromProps) {
  const [isPicking, setIsPicking] = useState(false);
  const [fromDate, setFromDate] = useState(addDays(date, -1));
  const [isBusy, setIsBusy] = useState(false);

  async function run(source: string) {
    setIsBusy(true);
    try {
      await onCopy(source);
      setIsPicking(false);
    } finally {
      setIsBusy(false);
    }
  }

  const buttonClass =
    "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium disabled:opacity-50";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => run(addDays(date, -1))}
          className={buttonClass}
          aria-label={`Copiar ${what} desde ayer`}
        >
          <History aria-hidden className="size-4 text-accent" />
          Copiar desde ayer
        </button>
        <button
          type="button"
          aria-expanded={isPicking}
          onClick={() => setIsPicking((value) => !value)}
          className={buttonClass}
          aria-label={`Copiar ${what} desde otra fecha`}
        >
          <CalendarDays aria-hidden className="size-4 text-accent" />
          Copiar desde…
        </button>
      </div>
      {isPicking ? (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <FormField
              id={`copy-from-${what.replace(/\s/g, "-")}`}
              label="Copiar desde la fecha"
              type="date"
              value={fromDate}
              onChange={setFromDate}
            />
          </div>
          <button
            type="button"
            disabled={isBusy || !fromDate || fromDate === date}
            onClick={() => run(fromDate)}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
          >
            Copiar
          </button>
        </div>
      ) : null}
    </div>
  );
}
