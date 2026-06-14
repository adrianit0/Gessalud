"use client";

import { useState } from "react";
import { fieldErrors } from "@/features/auth/schemas";
import { HydrationApiError, upsertHydrationSettings } from "@/features/hydration/api";
import { HydrationTracker } from "@/features/hydration/hydration-tracker";
import {
  DEFAULT_DAILY_GOAL_ML,
  DEFAULT_GLASS_SIZE_ML,
  glassSizeValues,
  hydrationSettingsSchema,
} from "@/features/hydration/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { hydrationLogsResource, hydrationSettingsResource } from "@/features/shared/resources";

export default function HydrationPage() {
  const settingsRes = useResource(hydrationSettingsResource);
  const logsRes = useResource(hydrationLogsResource);
  useRegisterPageRefresh(settingsRes.refresh, logsRes.refresh);

  const settings = settingsRes.data ?? null;
  const dailyGoalMl = settings?.dailyGoalMl ?? DEFAULT_DAILY_GOAL_ML;
  const glassSizeMl = settings?.glassSizeMl ?? DEFAULT_GLASS_SIZE_ML;

  const [editing, setEditing] = useState(false);
  const [goalInput, setGoalInput] = useState(String(dailyGoalMl));
  const [sizeInput, setSizeInput] = useState(String(glassSizeMl));
  const [settingsErrors, setSettingsErrors] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  function openSettings() {
    setGoalInput(String(dailyGoalMl));
    setSizeInput(String(glassSizeMl));
    setSettingsErrors({});
    setEditing(true);
  }

  async function saveSettings() {
    const parsed = hydrationSettingsSchema.safeParse({
      dailyGoalMl: goalInput,
      glassSizeMl: sizeInput,
    });
    if (!parsed.success) {
      setSettingsErrors(fieldErrors(parsed.error));
      return;
    }
    setSettingsErrors({});
    setSavingSettings(true);
    try {
      await upsertHydrationSettings(parsed.data);
      settingsRes.setData({
        dailyGoalMl: parsed.data.dailyGoalMl,
        glassSizeMl: parsed.data.glassSizeMl,
      });
      setEditing(false);
    } catch (error) {
      setSettingsErrors({
        form:
          error instanceof HydrationApiError && error.isNetworkError
            ? "No se pudo conectar. Inténtalo de nuevo."
            : "No se pudo guardar la configuración. Inténtalo de nuevo más tarde.",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  const bothLoaded = settingsRes.loaded && logsRes.loaded;

  if (!bothLoaded && (settingsRes.isLoading || logsRes.isLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando hidratación…</p>
      </div>
    );
  }

  if (!bothLoaded && (settingsRes.error || logsRes.error)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {settingsRes.error ?? logsRes.error}
        </p>
        <button
          type="button"
          onClick={() => {
            void settingsRes.refresh();
            void logsRes.refresh();
          }}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <HydrationTracker onConfigure={openSettings} />

      {editing ? (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-medium text-muted">Configuración</h2>
          <div className="mt-3 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="dailyGoal" className="text-sm font-medium">
                Objetivo diario (ml)
              </label>
              <input
                id="dailyGoal"
                inputMode="numeric"
                value={goalInput}
                onChange={(event) => setGoalInput(event.target.value)}
                aria-invalid={Boolean(settingsErrors.dailyGoalMl)}
                className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent aria-[invalid=true]:border-danger"
              />
              {settingsErrors.dailyGoalMl ? (
                <p className="text-sm text-danger">{settingsErrors.dailyGoalMl}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">Tamaño de vaso (ml)</span>
              <div className="flex gap-2" role="radiogroup" aria-label="Tamaño de vaso">
                {glassSizeValues.map((size) => {
                  const selected = Number(sizeInput) === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSizeInput(String(size))}
                      className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-medium ${
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border text-muted active:bg-surface-raised"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {settingsErrors.glassSizeMl ? (
                <p className="text-sm text-danger">{settingsErrors.glassSizeMl}</p>
              ) : null}
            </div>

            {settingsErrors.form ? (
              <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
                {settingsErrors.form}
              </p>
            ) : null}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void saveSettings()}
                disabled={savingSettings}
                className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
              >
                {savingSettings ? "Guardando…" : "Guardar"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={savingSettings}
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
