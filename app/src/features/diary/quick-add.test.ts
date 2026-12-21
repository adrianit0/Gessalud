import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearQuickAdd,
  isDiaryQuickAdd,
  mealForTime,
  peekQuickAdd,
  quickAddRoute,
  requestQuickAdd,
  subscribeQuickAdd,
} from "@/features/diary/quick-add";

afterEach(() => {
  clearQuickAdd();
});

describe("quick add request", () => {
  it("keeps the request until the diary clears it", () => {
    expect(peekQuickAdd()).toBeNull();
    requestQuickAdd("activity");
    expect(peekQuickAdd()).toBe("activity");
    clearQuickAdd();
    expect(peekQuickAdd()).toBeNull();
  });

  it("notifies an open diary and stops after unsubscribing", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeQuickAdd(listener);
    requestQuickAdd("food");
    expect(listener).toHaveBeenCalledWith("food");
    unsubscribe();
    requestQuickAdd("activity");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("quick add targets", () => {
  it("food and activity open in the diary (home), sleep in its page", () => {
    expect(isDiaryQuickAdd("food")).toBe(true);
    expect(isDiaryQuickAdd("activity")).toBe(true);
    expect(isDiaryQuickAdd("sleep")).toBe(false);
    expect(isDiaryQuickAdd(null)).toBe(false);
    expect(quickAddRoute("food")).toBe("/");
    expect(quickAddRoute("activity")).toBe("/");
    expect(quickAddRoute("sleep")).toBe("/sleep");
  });

  it("the barcode scanner opens in its own page (It-16)", () => {
    expect(isDiaryQuickAdd("scan")).toBe(false);
    expect(quickAddRoute("scan")).toBe("/scanner");
  });

  it("the shopping list opens its «Añadir» sheet in its own page (It-20)", () => {
    expect(isDiaryQuickAdd("shopping")).toBe(false);
    expect(quickAddRoute("shopping")).toBe("/shopping");
  });
});

describe("mealForTime", () => {
  it.each([
    ["07:30", "breakfast"],
    ["10:59", "breakfast"],
    ["11:00", "lunch"],
    ["14:30", "lunch"],
    ["17:45", "afternoon_snack"],
    ["21:15", "dinner"],
    ["23:59", "dinner"],
    ["01:00", "snack"],
  ])("%s → %s", (time, meal) => {
    expect(mealForTime(time)).toBe(meal);
  });
});
