"use client";

import { ChevronRight, LayoutDashboard, Plus, Scale } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { getProfileSettings } from "@/features/profile/api";
import { listWeightLogs, WeightApiError, type WeightLog } from "@/features/weight/api";
import { bmiWhoRange, calculateBmi } from "@/features/weight/bmi";
import { formatDateEs, formatDeltaKg, formatKg } from "@/features/weight/stats";

export default function DashboardPage() {
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [weightLogs, settings] = await Promise.all([listWeightLogs(), getProfileSettings()]);
        if (!active) {
          return;
        }
        setLogs(weightLogs);
        setHeightCm(settings?.heightCm ?? null);
      } catch (error) {
        if (!active) {
          return;
        }
        setLoadError(
          error instanceof WeightApiError && error.isNetworkError
            ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
            : "No se pudo cargar tu resumen. Inténtalo de nuevo.",
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadToken]);

  function handleRetry() {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((token) => token + 1);
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando resumen…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {loadError}
        </p>
        <button
          type="button"
          onClick={handleRetry}
          className="min-h-11 rounded-lg border border-border px-6 text-sm font-medium text-accent"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <EmptyState
        icon={LayoutDashboard}
        title="Aún no hay nada que resumir"
        description="Cuando registres tu peso, sueño, actividad o hábitos, aquí verás tu estado general y tu progreso de un vistazo."
      >
        <Link
          href="/health"
          className="mt-1 flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
        >
          <Plus aria-hidden className="size-4" />
          Registrar peso
        </Link>
      </EmptyState>
    );
  }

  // listWeightLogs returns newest first.
  const latest = logs[0];
  const previous = logs.length > 1 ? logs[1] : null;
  const bmi = calculateBmi(latest.weightKg, heightCm);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <Link
        href="/health"
        className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <div className="rounded-full bg-surface-raised p-3">
          <Scale aria-hidden className="size-5 text-accent" />
        </div>
        <div className="flex flex-1 flex-col gap-0.5">
          <h2 className="text-sm font-medium text-muted">Peso actual</h2>
          <p className="text-xl font-semibold">{formatKg(latest.weightKg)}</p>
          {bmi !== null ? (
            <p className="text-xs text-muted">
              IMC {bmi.toLocaleString("es-ES")} · {bmiWhoRange(bmi)}
            </p>
          ) : (
            <p className="text-xs text-muted">Configura tu altura en el perfil para ver el IMC.</p>
          )}
          {previous ? (
            <p className="text-xs text-muted">
              {formatDeltaKg(latest.weightKg - previous.weightKg)} desde el registro anterior
            </p>
          ) : null}
        </div>
        <ChevronRight aria-hidden className="size-5 text-muted" />
      </Link>

      <Link
        href="/health"
        className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <div className="flex flex-1 flex-col gap-0.5">
          <h2 className="text-sm font-medium text-muted">Último registro</h2>
          <p className="text-sm font-medium">{formatDateEs(latest.recordedAt)}</p>
          {latest.note ? <p className="text-xs text-muted">{latest.note}</p> : null}
        </div>
        <ChevronRight aria-hidden className="size-5 text-muted" />
      </Link>

      <Link
        href="/health"
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
      >
        <Plus aria-hidden className="size-4" />
        Registrar peso
      </Link>
    </div>
  );
}
