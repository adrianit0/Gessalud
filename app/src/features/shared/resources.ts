import {
  listActivityLogs,
  listActivityTypes,
  type ActivityLog,
  type ActivityType,
} from "@/features/activity/api";
import { listFoods, type Food } from "@/features/foods/api";
import { listHabitEvents, listHabits, type Habit, type HabitEvent } from "@/features/habits/api";
import { listMilestones, type Milestone } from "@/features/milestones/api";
import { listFoodLogs, type FoodLog } from "@/features/food/api";
import {
  getHydrationSettings,
  listHydrationLogs,
  type HydrationLog,
  type HydrationSettings,
} from "@/features/hydration/api";
import { listRecipes, type Recipe } from "@/features/recipes/api";
import { listShoppingItems, type ShoppingItem } from "@/features/shopping/api";
import { getProfileSettings, type ProfileSettings } from "@/features/profile/api";
import { listSleepLogs, listSleepTags, type SleepLog, type SleepTag } from "@/features/sleep/api";
import { listWeightLogs, type WeightLog } from "@/features/weight/api";
import type { Resource } from "@/features/shared/data-cache";

/**
 * Shared resource descriptors (ADR-005). Every page that reads the same data
 * uses the same descriptor, so the cache entry — and any in-place mutation —
 * is shared (e.g. a weight added in /health shows up on the dashboard).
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

export const activityTypesResource: Resource<ActivityType[]> = {
  key: "activityTypes",
  fetch: listActivityTypes,
};

export const activityLogsResource: Resource<ActivityLog[]> = {
  key: "activityLogs",
  fetch: listActivityLogs,
};

export const foodsResource: Resource<Food[]> = {
  key: "foods",
  fetch: listFoods,
};

export const recipesResource: Resource<Recipe[]> = {
  key: "recipes",
  fetch: listRecipes,
};

export const shoppingItemsResource: Resource<ShoppingItem[]> = {
  key: "shoppingItems",
  fetch: listShoppingItems,
};

export const foodLogsResource: Resource<FoodLog[]> = {
  key: "foodLogs",
  fetch: listFoodLogs,
};

export const hydrationSettingsResource: Resource<HydrationSettings | null> = {
  key: "hydrationSettings",
  fetch: getHydrationSettings,
};

export const hydrationLogsResource: Resource<HydrationLog[]> = {
  key: "hydrationLogs",
  fetch: listHydrationLogs,
};
