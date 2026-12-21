import { listHabitEvents, listHabits, type Habit, type HabitEvent } from "@/features/habits/api";
import { listMilestones, type Milestone } from "@/features/milestones/api";
import {
  getHydrationSettings,
  listHydrationLogs,
  type HydrationLog,
  type HydrationSettings,
} from "@/features/hydration/api";
import {
  listRecentShoppingItems,
  listShoppingItems,
  type ShoppingItem,
} from "@/features/shopping/api";
import { getProfileSettings, type ProfileSettings } from "@/features/profile/api";
import { listSleepLogs, listSleepTags, type SleepLog, type SleepTag } from "@/features/sleep/api";
import { listWeightLogs, type WeightLog } from "@/features/weight/api";
import type { Resource } from "@/features/shared/data-cache";

/**
 * Shared resource descriptors (ADR-005). Every page that reads the same data
 * uses the same descriptor, so the cache entry — and any in-place mutation —
 * is shared (e.g. a weight added in /health shows up on the dashboard).
 * Foods, recipes and physical activity are not here: since It-10 they live in
 * the local database (ADR-007, `features/diary/local-hooks.ts`).
 */
export const weightLogsResource: Resource<WeightLog[]> = {
  key: "weightLogs",
  fetch: listWeightLogs,
};

export const profileSettingsResource: Resource<ProfileSettings | null> = {
  key: "profileSettings",
  fetch: getProfileSettings,
};

export const habitsResource: Resource<Habit[]> = {
  key: "habits",
  fetch: listHabits,
};

export const habitEventsResource: Resource<HabitEvent[]> = {
  key: "habitEvents",
  fetch: listHabitEvents,
};

export const milestonesResource: Resource<Milestone[]> = {
  key: "milestones",
  fetch: listMilestones,
};

export const sleepLogsResource: Resource<SleepLog[]> = {
  key: "sleepLogs",
  fetch: listSleepLogs,
};

export const sleepTagsResource: Resource<SleepTag[]> = {
  key: "sleepTags",
  fetch: listSleepTags,
};

export const shoppingItemsResource: Resource<ShoppingItem[]> = {
  key: "shoppingItems",
  fetch: listShoppingItems,
};

export const hydrationSettingsResource: Resource<HydrationSettings | null> = {
  key: "hydrationSettings",
  fetch: getHydrationSettings,
};

export const hydrationLogsResource: Resource<HydrationLog[]> = {
  key: "hydrationLogs",
  fetch: listHydrationLogs,
};

/** «Recientes» of the shopping «Añadir» sheet: fetched the first time it opens. */
export const shoppingRecentResource: Resource<ShoppingItem[]> = {
  key: "shoppingRecent",
  fetch: listRecentShoppingItems,
};
