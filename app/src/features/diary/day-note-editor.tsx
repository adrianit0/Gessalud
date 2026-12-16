"use client";

import { useState } from "react";

interface DayNoteEditorProps {
  initialNote: string;
  onSave: (note: string) => Promise<void>;
}

/** Free-text note of the day (cravings, context…). Saved locally first. */
export function DayNoteEditor({ initialNote, onSave }: DayNoteEditorProps) {
  const [note, setNote] = useState(initialNote);
  const [savedNote, setSavedNote] = useState(initialNote);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDirty = note.trim() !== savedNote.trim();

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    try {
      await onSave(note);
      setSavedNote(note);
    } catch {
      setError("No se pudo guardar la nota.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <label htmlFor="day-note" className="text-base font-semibold">
        Nota del día
      </label>
      <textarea
        id="day-note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="Antojos, contexto, cómo te has sentido…"
        className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex items-center justify-end gap-3">
        {!isDirty && savedNote.trim() !== "" ? (
          <span className="text-xs text-muted">Guardada</span>
        ) : null}
        <button
          type="button"
          onClick={handleSave}
          disabled={!isDirty || isSaving}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-accent disabled:opacity-50"
        >
          {isSaving ? "Guardando…" : "Guardar nota"}
        </button>
      </div>
    </section>
  );
}
