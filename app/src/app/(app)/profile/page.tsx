"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { logout } from "@/features/auth/api";
import { fieldErrors } from "@/features/auth/schemas";
import { useSession } from "@/features/auth/session-provider";
import {
  ProfileApiError,
  upsertProfileSettings,
  type ProfileSettings,
} from "@/features/profile/api";
import { profileSettingsSchema } from "@/features/profile/schemas";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import { profileSettingsResource } from "@/features/shared/resources";

interface SettingsFormValues {
  heightCm: string;
  initialWeightKg: string;
  goals: string;
  unitSystem: "metric" | "imperial";
}

/**
 * Health-data form. Seeded from `initial` via useState initializers (the parent
 * remounts it with a key when the cached settings change), so there is no
 * setState-in-effect to mirror the cache.
 */
function ProfileSettingsForm({
  initial,
  onSaved,
}: {
  initial: SettingsFormValues;
  onSaved: (settings: ProfileSettings) => void;
}) {
  const [heightCm, setHeightCm] = useState(initial.heightCm);
  const [initialWeightKg, setInitialWeightKg] = useState(initial.initialWeightKg);
  const [goals, setGoals] = useState(initial.goals);
  const [unitSystem, setUnitSystem] = useState(initial.unitSystem);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setIsSaved(false);

    const parsed = profileSettingsSchema.safeParse({
      heightCm,
      initialWeightKg,
      goals,
      unitSystem,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSaving(true);

    try {
      await upsertProfileSettings(parsed.data);
      // Update the shared cache so /health and the dashboard see the new height.
      onSaved(parsed.data);
      setIsSaved(true);
    } catch (error) {
      setFormError(
        error instanceof ProfileApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudieron guardar los cambios. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-3 flex flex-col gap-4">
      <FormField
        id="heightCm"
        label="Altura (cm)"
        value={heightCm}
        onChange={setHeightCm}
        error={errors.heightCm}
        inputMode="decimal"
      />
      <FormField
        id="initialWeightKg"
        label="Peso inicial (kg)"
        value={initialWeightKg}
        onChange={setInitialWeightKg}
        error={errors.initialWeightKg}
        inputMode="decimal"
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="goals" className="text-sm font-medium">
          Objetivos
        </label>
        <textarea
          id="goals"
          name="goals"
          value={goals}
          onChange={(event) => setGoals(event.target.value)}
          rows={3}
          placeholder="Ej.: mantener un peso estable y dormir mejor"
          className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="unitSystem" className="text-sm font-medium">
          Sistema de unidades
        </label>
        <select
          id="unitSystem"
          name="unitSystem"
          value={unitSystem}
          onChange={(event) => setUnitSystem(event.target.value as "metric" | "imperial")}
          className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent"
        >
          <option value="metric">Métrico (kg, cm)</option>
          <option value="imperial">Imperial (lb, in)</option>
        </select>
        <p className="text-xs text-muted">
          Por ahora la interfaz muestra siempre kg y cm; la conversión imperial llegará más
          adelante.
        </p>
      </div>

      {formError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {formError}
        </p>
      ) : null}
      {isSaved ? (
        <p role="status" className="rounded-lg bg-success/10 p-3 text-sm text-success">
          Cambios guardados.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSaving}
        className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
      >
        {isSaving ? "Guardando…" : "Guardar cambios"}
      </button>
    </form>
  );
}

export default function ProfilePage() {
  const { session } = useSession();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const settings = useResource(profileSettingsResource);
  useRegisterPageRefresh(settings.refresh);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  const initialValues: SettingsFormValues = {
    heightCm: settings.data?.heightCm?.toString() ?? "",
    initialWeightKg: settings.data?.initialWeightKg?.toString() ?? "",
    goals: settings.data?.goals ?? "",
    unitSystem: settings.data?.unitSystem ?? "metric",
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">Cuenta</h2>
        <p className="mt-1 text-sm">{session?.user.email ?? "—"}</p>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">Datos de salud</h2>

        {!settings.loaded && settings.isLoading ? (
          <p className="mt-3 text-sm text-muted">Cargando configuración…</p>
        ) : !settings.loaded && settings.error ? (
          <div className="mt-3 flex flex-col gap-3">
            <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {settings.error}
            </p>
            <button
              type="button"
              onClick={() => void settings.refresh()}
              className="min-h-11 self-start rounded-lg border border-border px-4 text-sm font-medium text-accent"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <ProfileSettingsForm
            key={JSON.stringify(settings.data ?? null)}
            initial={initialValues}
            onSaved={settings.setData}
          />
        )}
      </section>

      <p className="px-2 text-xs text-muted">
        La exportación y el borrado de datos llegan en la iteración 9.
      </p>

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-danger disabled:opacity-50"
      >
        {isLoggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </div>
  );
}
