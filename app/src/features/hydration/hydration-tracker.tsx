"use client";

import { GlassWater, Minus, Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  HydrationApiError,
  setHydrationGlasses,
  type HydrationLog,
} from "@/features/hydration/api";
import { glassesGoal, litersLabel } from "@/features/hydration/glasses";
import { DEFAULT_DAILY_GOAL_ML, DEFAULT_GLASS_SIZE_ML } from "@/features/hydration/schemas";
import { useResource } from "@/features/shared/data-cache";
import { hydrationLogsResource, hydrationSettingsResource } from "@/features/shared/resources";
import { todayIsoDate } from "@/lib/dates";

interface HydrationTrackerProps {
  /** When set, "Configurar" calls this (inline editor). Otherwise links to /hydration. */
  onConfigure?: () => void;
}

/**
 * Today's water tracker: glasses grid + "Beber"/quitar + progress text, with a
 * congratulations message once the daily goal is reached. Self-contained (reads
 * the shared hydration cache), so it works on both /hydration and the dashboard.
 */
export function HydrationTracker({ onConfigure }: HydrationTrackerProps) {
  const settingsRes = useResource(hydrationSettingsResource);
  const logsRes = useResource(hydrationLogsResource);

  const settings = settingsRes.data ?? null;
  const dailyGoalMl = settings?.dailyGoalMl ?? DEFAULT_DAILY_GOAL_ML;
  const glassSizeMl = settings?.glassSizeMl ?? DEFAULT_GLASS_SIZE_ML;

  const today = todayIsoDate();
  const logs = logsRes.data ?? [];
  const todayGlasses = logs.find((log) => log.day === today)?.glasses ?? 0;
  const goal = glassesGoal(dailyGoalMl, glassSizeMl);
  const gridCount = Math.max(goal, todayGlasses);
  const reached = goal > 0 && todayGlasses >= goal;

  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setTodayInCache(glasses: number) {
    const current = logsRes.data ?? [];
    const exists = current.some((log) => log.day === today);
    const next: HydrationLog[] = exists
      ? current.map((log) => (log.day === today ? { ...log, glasses } : log))
      : [{ day: today, glasses }, ...current];
    logsRes.setData(next);
  }

  async function changeGlasses(delta: number) {
    const next = Math.max(0, todayGlasses + delta);
    if (next === todayGlasses) {
      return;
    }
    setActionError(null);
    setBusy(true);
    try {
      await setHydrationGlasses(today, next);
      setTodayInCache(next);
    } catch (error) {
      setActionError(
        error instanceof HydrationApiError && error.isNetworkError
          ? "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo."
          : "No se pudo actualizar el contador. Inténtalo de nuevo más tarde.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-medium text-muted">
          <GlassWater aria-hidden className="size-4 text-accent" />
          Agua de hoy
        </h2>
        {onConfigure ? (
          <button
            type="button"
            onClick={onConfigure}
            aria-label="Configurar hidratación"
            className="flex min-h-11 items-center gap-1 text-sm font-medium text-accent"
          >
            <Settings2 aria-hidden className="size-4" />
            Configurar
          </button>
        ) : (
          <Link
            href="/hydration"
            aria-label="Configurar hidratación"
            className="flex min-h-11 items-center gap-1 text-sm font-medium text-accent"
          >
            <Settings2 aria-hidden className="size-4" />
            Configurar
          </Link>
        )}
      </div>

      <p className="mt-2 text-sm" aria-live="polite">
        <span className="font-semibold text-accent">
          {todayGlasses}/{goal}
        </span>{" "}
        <span className="text-muted">vasos · {litersLabel(todayGlasses, glassSizeMl)}</span>
        <span className="text-muted"> de {litersLabel(goal, glassSizeMl)}</span>
        {settings === null ? <span className="text-muted"> · valores por defecto</span> : null}
      </p>

      <div className="mt-3 flex flex-wrap gap-2" aria-hidden>
        {Array.from({ length: gridCount }).map((_, index) => (
          <GlassWater
            key={index}
            className={`size-7 ${
              index < todayGlasses
                ? index < goal
                  ? "fill-accent/30 text-accent"
                  : "fill-primary/30 text-primary"
                : "text-border"
            }`}
          />
        ))}
      </div>

      {reached ? (
        <p className="mt-3 rounded-lg bg-success/10 p-3 text-sm font-medium text-success">
          ¡Enhorabuena! Has alcanzado tu objetivo de hidratación de hoy 💧
        </p>
      ) : null}

      {actionError ? (
        <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => void changeGlasses(1)}
          disabled={busy}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          <Plus aria-hidden className="size-4" />
          Beber un vaso
        </button>
        <button
          type="button"
          onClick={() => void changeGlasses(-1)}
          disabled={busy || todayGlasses === 0}
          aria-label="Quitar un vaso"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted disabled:opacity-40"
        >
          <Minus aria-hidden className="size-4" />
        </button>
      </div>
    </section>
  );
}
