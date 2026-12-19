"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useDiaryStreak } from "@/features/diary/local-hooks";
import { celebrationMessage, daysLabel, type DiaryStreak } from "@/features/diary/streak";
import { StreakToast } from "@/features/diary/streak-toast";
import { todayIsoDate } from "@/lib/dates";

function badgeLabel(streak: DiaryStreak): string {
  const state = streak.atRisk ? ", hoy aún sin registrar" : "";
  return `Racha del diario: ${daysLabel(streak.current)}${state}. Ver en Resumen`;
}

/**
 * Header flame with the food diary streak (It-17), left of "Actualizar" on
 * every page; it opens Resumen, where the streak card lives. Lit once today
 * is logged, outlined while at risk, grey with no streak. When today's first
 * entry extends the streak (from any page), it shows the celebration toast.
 */
export function StreakBadge() {
  const [today] = useState(todayIsoDate);
  const streak = useDiaryStreak(today);

  // Celebrate when today goes from "nothing logged" to "logged" while the app
  // is open. Adjusted during render (not in an effect) so loading never does.
  const loggedToday = streak?.loggedToday;
  const [seenLoggedToday, setSeenLoggedToday] = useState(loggedToday);
  const [celebration, setCelebration] = useState<string | null>(null);
  if (loggedToday !== seenLoggedToday) {
    setSeenLoggedToday(loggedToday);
    if (seenLoggedToday === false && loggedToday === true && streak) {
      setCelebration(celebrationMessage(streak.current));
    }
  }
  const dismissCelebration = useCallback(() => setCelebration(null), []);

  if (!streak) {
    return null;
  }

  const isAlive = streak.current > 0;
  // Orange while the streak lives (filled once today is logged), grey without one.
  const color = isAlive ? "text-streak" : "text-muted";

  return (
    <>
      <Link
        href="/summary"
        aria-label={badgeLabel(streak)}
        className={`flex min-h-11 min-w-11 items-center justify-center gap-0.5 rounded-full px-1.5 ${color}`}
      >
        <Flame
          aria-hidden
          className="size-5"
          fill={streak.loggedToday ? "currentColor" : "none"}
          strokeWidth={2.25}
        />
        <span aria-hidden className="text-sm font-bold tabular-nums">
          {streak.current}
        </span>
      </Link>
      {celebration ? (
        <StreakToast key={celebration} message={celebration} onDismiss={dismissCelebration} />
      ) : null}
    </>
  );
}
