"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { ActivityLog, ActivityType } from "@/features/activity/api";
import { GOALS_ID, type NutritionGoals } from "@/features/diary/goals";
import { useLocalData } from "@/features/diary/local-data-provider";
import { diaryStreak, type DiaryStreak } from "@/features/diary/streak";
import type { Food } from "@/features/foods/api";
import type { Recipe } from "@/features/recipes/api";

/**
 * Reactive reads of the offline-first domain (It-10, ADR-007). They return
 * undefined only while the local database opens; afterwards they always have
 * data (possibly empty before the first sync) and update on every write.
 */

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "es");

/** Every food, soft-deleted included (recipes and the diary still resolve them). */
export function useFoods(): Food[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => (await db.foods.toArray()).sort(byName), [db]);
}

/** Live recipes (newest first) with their ratings (newest first). */
export function useRecipes(): Recipe[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => {
    const [recipes, ratings] = await Promise.all([
      db.recipes.toArray(),
      db.recipeRatings.toArray(),
    ]);
    return recipes
      .filter((recipe) => recipe.deletedAt === null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((recipe) => ({
        ...recipe,
        ratings: ratings
          .filter((rating) => rating.recipeId === recipe.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      }));
  }, [db]);
}

/** Every activity type (global + own, deleted included so old logs keep their name). */
export function useActivityTypes(): ActivityType[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => (await db.activityTypes.toArray()).sort(byName), [db]);
}

/** Live activity logs, newest first. */
export function useActivityLogs(): ActivityLog[] | undefined {
  const { db } = useLocalData();
  return useLiveQuery(
    async () =>
      (await db.activityLogs.toArray())
        .filter((log) => log.deletedAt === null)
        .sort((a, b) => b.performedAt.localeCompare(a.performedAt)),
    [db],
  );
}

/**
 * The user's nutrition goals; null until they save their own (It-12). A
 * record saved before It-13 has no plan: it reads as `plan: null`.
 */
export function useNutritionGoals(): NutritionGoals | null | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => {
    const goals = await db.nutritionGoals.get(GOALS_ID);
    return goals ? { ...goals, plan: goals.plan ?? null } : null;
  }, [db]);
}

/**
 * Food diary streak up to `today` (It-17): reads only the dates of the live
 * entries and recomputes on every diary write. Local only: no server call.
 */
export function useDiaryStreak(today: string): DiaryStreak | undefined {
  const { db } = useLocalData();
  return useLiveQuery(async () => {
    const dates = new Set<string>();
    await db.diaryEntries.each((entry) => {
      if (!entry.deletedAt && entry.entryDate <= today) {
        dates.add(entry.entryDate);
      }
    });
    return diaryStreak(dates, today);
  }, [db, today]);
}
