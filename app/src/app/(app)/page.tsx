"use client";

import {
  Bike,
  ChevronRight,
  Flag,
  LayoutDashboard,
  MoonStar,
  Plus,
  Scale,
  Sprout,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { listActivityLogs, type ActivityLog } from "@/features/activity/api";
import { weeklyActivity } from "@/features/activity/frequency";
import { listHabitEvents, listHabits, type Habit, type HabitEvent } from "@/features/habits/api";
import { habitDays } from "@/features/habits/streak";
import { listMilestones, type Milestone } from "@/features/milestones/api";
import { getProfileSettings } from "@/features/profile/api";
import { listSleepLogs, type SleepLog } from "@/features/sleep/api";
import { estimatedSleepMinutes, formatSleepDuration } from "@/features/sleep/duration";
import { listWeightLogs, type WeightLog } from "@/features/weight/api";
import { bmiWhoRange, calculateBmi } from "@/features/weight/bmi";
import { formatDateEs, formatDeltaKg, formatKg } from "@/features/weight/stats";
import { daysBetween, todayIsoDate } from "@/lib/dates";

function isNetworkError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "isNetworkError" in error &&
    (error as { isNetworkError: boolean }).isNetworkError
  );
}

export default function DashboardPage() {
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitEvents, setHabitEvents] = useState<HabitEvent[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [weightLogs, settings, habitList, eventList, milestoneList, sleepList, activityList] =
          await Promise.all([
            listWeightLogs(),
            getProfileSettings(),
            listHabits(),
            listHabitEvents(),
            listMilestones(),
            listSleepLogs(),
            listActivityLogs(),
          ]);
        if (!active) {
          return;
        }
        setLogs(weightLogs);
        setHeightCm(settings?.heightCm ?? null);
        setHabits(habitList);
        setHabitEvents(eventList);
        setMilestones(milestoneList);
        setSleepLogs(sleepList);
        setActivityLogs(activityList);
      } catch (error) {
        if (!active) {
          return;
        }
        setLoadError(
          isNetworkError(error)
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

  const activeHabits = habits.filter((habit) => habit.isActive);
  const featuredMilestone = milestones.find((milestone) => milestone.isFeatured) ?? null;
  // listSleepLogs returns newest night first.
  const incompleteSleep = sleepLogs.find((log) => !log.isComplete) ?? null;
  const latestCompleteSleep = sleepLogs.find((log) => log.isComplete) ?? null;
  const latestSleepMinutes = latestCompleteSleep
    ? estimatedSleepMinutes(latestCompleteSleep.bedtime, latestCompleteSleep.wakeTime)
    : null;
  const currentWeek = weeklyActivity(activityLogs, 1)[0];
  const hasActivityThisWeek = currentWeek.sessions > 0;

  if (
    logs.length === 0 &&
    activeHabits.length === 0 &&
    !featuredMilestone &&
    sleepLogs.length === 0 &&
    activityLogs.length === 0
  ) {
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
  const latest = logs.length > 0 ? logs[0] : null;
  const previous = logs.length > 1 ? logs[1] : null;
  const bmi = latest ? calculateBmi(latest.weightKg, heightCm) : null;

  // The "main" habit is the active one with the longest streak.
  const mainHabit = activeHabits.reduce<{ habit: Habit; days: number } | null>((best, habit) => {
    const days = habitDays(
      habit,
      habitEvents.filter((event) => event.habitTrackerId === habit.id),
    );
    return best === null || days > best.days ? { habit, days } : best;
  }, null);

  const today = todayIsoDate();

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {latest ? (
        <>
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
                <p className="text-xs text-muted">
                  Configura tu altura en el perfil para ver el IMC.
                </p>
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
        </>
      ) : null}

      {mainHabit ? (
        <Link
          href="/habits"
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
        >
          <div className="rounded-full bg-surface-raised p-3">
            <Sprout aria-hidden className="size-5 text-accent" />
          </div>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="text-sm font-medium text-muted">Hábito</h2>
            <p className="text-sm font-medium">{mainHabit.habit.name}</p>
            <p className="text-xs text-muted">
              <span className="font-semibold text-accent">{mainHabit.days}</span>{" "}
              {mainHabit.days === 1 ? "día acumulado" : "días acumulados"}
            </p>
          </div>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </Link>
      ) : null}

      {featuredMilestone ? (
        <Link
          href="/milestones"
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
        >
          <div className="rounded-full bg-surface-raised p-3">
            <Flag aria-hidden className="size-5 text-accent" />
          </div>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="text-sm font-medium text-muted">Hito destacado</h2>
            <p className="text-sm font-medium">{featuredMilestone.title}</p>
            <p className="text-xs text-muted">
              <span className="font-semibold text-accent">
                {daysBetween(featuredMilestone.occurredAt, today)}
              </span>{" "}
              días desde entonces
            </p>
          </div>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </Link>
      ) : null}

      {incompleteSleep ? (
        <Link
          href="/sleep"
          className="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4"
        >
          <div className="rounded-full bg-surface-raised p-3">
            <MoonStar aria-hidden className="size-5 text-warning" />
          </div>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="text-sm font-medium text-warning">Completar noche</h2>
            <p className="text-sm font-medium">
              Marca cómo has dormido la noche del {formatDateEs(incompleteSleep.sleepDate)}.
            </p>
          </div>
          <ChevronRight aria-hidden className="size-5 text-warning" />
        </Link>
      ) : latestCompleteSleep ? (
        <Link
          href="/sleep"
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
        >
          <div className="rounded-full bg-surface-raised p-3">
            <MoonStar aria-hidden className="size-5 text-accent" />
          </div>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="text-sm font-medium text-muted">Último sueño</h2>
            <p className="text-sm font-medium">
              {latestSleepMinutes !== null
                ? formatSleepDuration(latestSleepMinutes)
                : "Sin duración"}
            </p>
            <p className="text-xs text-muted">{formatDateEs(latestCompleteSleep.sleepDate)}</p>
          </div>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </Link>
      ) : null}

      {hasActivityThisWeek ? (
        <Link
          href="/activity"
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
        >
          <div className="rounded-full bg-surface-raised p-3">
            <Bike aria-hidden className="size-5 text-accent" />
          </div>
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="text-sm font-medium text-muted">Actividad esta semana</h2>
            <p className="text-sm font-medium">
              <span className="font-semibold text-accent">{currentWeek.sessions}</span>{" "}
              {currentWeek.sessions === 1 ? "sesión" : "sesiones"}
            </p>
          </div>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </Link>
      ) : null}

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
