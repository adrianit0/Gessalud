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
  Utensils,
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { EmptyState } from "@/components/empty-state";
import { weeklyActivity } from "@/features/activity/frequency";
import { requestDiaryDate } from "@/features/diary/date-request";
import { useLocalData } from "@/features/diary/local-data-provider";
import { useActivityLogs, useDiaryStreak } from "@/features/diary/local-hooks";
import { formatKcalValue, sumNutrients } from "@/features/diary/nutrition";
import { listDayEntries } from "@/features/diary/repository";
import { StreakCard } from "@/features/diary/streak-card";
import { StreakDetails } from "@/features/diary/streak-details";
import { type Habit } from "@/features/habits/api";
import { habitDays } from "@/features/habits/streak";
import { HydrationTracker } from "@/features/hydration/hydration-tracker";
import { ShoppingSummaryCard } from "@/features/shopping/shopping-summary-card";
import { estimatedSleepMinutes, formatSleepDuration } from "@/features/sleep/duration";
import { useRegisterPageRefresh, useResource } from "@/features/shared/data-cache";
import {
  habitEventsResource,
  habitsResource,
  hydrationLogsResource,
  hydrationSettingsResource,
  milestonesResource,
  profileSettingsResource,
  shoppingItemsResource,
  sleepLogsResource,
  weightLogsResource,
} from "@/features/shared/resources";
import { bmiWhoRange, calculateBmi } from "@/features/weight/bmi";
import { formatDateEs, formatDeltaKg, formatKg } from "@/features/weight/stats";
import { addDays, daysBetween, todayIsoDate } from "@/lib/dates";

export default function DashboardPage() {
  const weightsRes = useResource(weightLogsResource);
  const settingsRes = useResource(profileSettingsResource);
  const habitsRes = useResource(habitsResource);
  const eventsRes = useResource(habitEventsResource);
  const milestonesRes = useResource(milestonesResource);
  const sleepRes = useResource(sleepLogsResource);
  const hydrationSettingsRes = useResource(hydrationSettingsResource);
  const hydrationLogsRes = useResource(hydrationLogsResource);
  // Products to buy (It-20): a notice right under the streak. Not part of the
  // loading gate: the summary never waits for (or fails on) the list.
  const shoppingRes = useResource(shoppingItemsResource);
  // Nutrition diary (It-8): today's entries from the local database (ADR-007).
  const { db } = useLocalData();
  const localActivityLogs = useActivityLogs();
  const todayEntries = useLiveQuery(() => listDayEntries(db, todayIsoDate()), [db]) ?? [];

  // Food diary streak (It-17): on top of the summary, details in a sheet.
  // "Completar ayer" opens the diary on yesterday.
  const router = useRouter();
  const [streakToday] = useState(todayIsoDate);
  const streak = useDiaryStreak(streakToday);
  const [showStreak, setShowStreak] = useState(false);
  const closeStreak = useCallback(() => setShowStreak(false), []);
  const streakSection = streak ? (
    <>
      <StreakCard
        streak={streak}
        onOpenDetails={() => setShowStreak(true)}
        onRecover={() => {
          requestDiaryDate(addDays(streakToday, -1));
          router.push("/");
        }}
      />
      {showStreak ? (
        <BottomSheet title="Racha del diario" onClose={closeStreak}>
          <StreakDetails streak={streak} today={streakToday} />
        </BottomSheet>
      ) : null}
    </>
  ) : null;
  const shoppingSection = <ShoppingSummaryCard items={shoppingRes.data ?? []} />;

  useRegisterPageRefresh(
    weightsRes.refresh,
    settingsRes.refresh,
    habitsRes.refresh,
    eventsRes.refresh,
    milestonesRes.refresh,
    sleepRes.refresh,
    hydrationSettingsRes.refresh,
    hydrationLogsRes.refresh,
    shoppingRes.refresh,
  );

  const resources = [
    weightsRes,
    settingsRes,
    habitsRes,
    eventsRes,
    milestonesRes,
    sleepRes,
    hydrationSettingsRes,
    hydrationLogsRes,
  ];
  const allLoaded = resources.every((resource) => resource.loaded);
  const anyLoading = resources.some((resource) => resource.isLoading);
  const firstError = resources.find((resource) => resource.error)?.error ?? null;

  const logs = weightsRes.data ?? [];
  const heightCm = settingsRes.data?.heightCm ?? null;
  const habits = habitsRes.data ?? [];
  const habitEvents = eventsRes.data ?? [];
  const milestones = milestonesRes.data ?? [];
  const sleepLogs = sleepRes.data ?? [];
  // Physical activity lives in the local database since It-10 (ADR-007).
  const activityLogs = localActivityLogs ?? [];

  if (!allLoaded && anyLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted">Cargando resumen…</p>
      </div>
    );
  }

  if (!allLoaded && firstError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {firstError}
        </p>
        <button
          type="button"
          onClick={() => resources.forEach((resource) => void resource.refresh())}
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
    activityLogs.length === 0 &&
    todayEntries.length === 0
  ) {
    // Hydration always has its space on the dashboard, even on a fresh start.
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        {streakSection}
        {shoppingSection}
        <HydrationTracker />
        <EmptyState
          icon={LayoutDashboard}
          title="Aún no hay nada que resumir"
          description="Bebe agua desde aquí y, cuando registres tu peso, sueño, actividad o comidas, verás tu estado general de un vistazo."
        >
          <Link
            href="/health"
            className="mt-1 flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong"
          >
            <Plus aria-hidden className="size-4" />
            Registrar peso
          </Link>
        </EmptyState>
      </div>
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

  // Diario: kcal y entradas de hoy.
  const todayKcal = sumNutrients(todayEntries).kcal;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {streakSection}
      {shoppingSection}
      {/* Hydration has its own interactive space at the top of the dashboard. */}
      <HydrationTracker />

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
        href="/"
        className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <div className="rounded-full bg-surface-raised p-3">
          <Utensils aria-hidden className="size-5 text-accent" />
        </div>
        <div className="flex flex-1 flex-col gap-0.5">
          <h2 className="text-sm font-medium text-muted">Diario de hoy</h2>
          {todayEntries.length > 0 ? (
            <p className="text-sm font-medium">
              <span className="font-semibold text-accent">{formatKcalValue(todayKcal)}</span> kcal
              <span className="text-muted">
                {" "}
                · {todayEntries.length} {todayEntries.length === 1 ? "entrada" : "entradas"}
              </span>
            </p>
          ) : (
            <p className="text-sm font-medium">Sin registros · Registrar comida</p>
          )}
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
