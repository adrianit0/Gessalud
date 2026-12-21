"use client";

import { Check, Pencil, X } from "lucide-react";
import { useState } from "react";
import { gymNameSchema } from "@/features/gym/schemas";

interface InlineNameProps {
  id: string;
  value: string;
  /** Accessible name of the field and the edit button, e.g. "nombre del día". */
  label: string;
  onSave: (name: string) => Promise<void>;
  className?: string;
}

/** A name with a pencil that turns into a field (routines and days, HU-100/101). */
export function InlineName({ id, value, label, onSave, className = "" }: InlineNameProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(value);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = gymNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Nombre no válido");
      return;
    }
    await onSave(parsed.data);
    setError(null);
    setEditing(false);
  }

  if (!editing) {
    return (
      <div className={`flex min-w-0 flex-1 items-center gap-1 ${className}`}>
        <span className="min-w-0 flex-1 truncate">{value}</span>
        <button
          type="button"
          onClick={() => {
            setName(value);
            setEditing(true);
          }}
          aria-label={`Cambiar ${label}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-accent"
        >
          <Pencil aria-hidden className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
        />
        <button
          type="submit"
          aria-label="Guardar nombre"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-accent"
        >
          <Check aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setError(null);
          }}
          aria-label="Cancelar"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
