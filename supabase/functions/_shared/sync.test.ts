// Deno tests for the sync helpers (ADR-007).
// Run from the repo root:  deno test supabase/functions/_shared/

import { HttpError } from "./http.ts";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, parseSyncPage, requireItems } from "./sync.ts";

function assertEquals<T>(actual: T, expected: T, label: string) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`${label}: expected ${b}, got ${a}`);
  }
}

function assertHttp400(fn: () => unknown, label: string) {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpError && error.status === 400) {
      return;
    }
    throw new Error(`${label}: expected HttpError 400, got ${error}`);
  }
  throw new Error(`${label}: expected HttpError 400, nothing thrown`);
}

Deno.test("parseSyncPage defaults to the first page", () => {
  assertEquals(parseSyncPage(new URLSearchParams()), { since: null, limit: DEFAULT_PAGE_SIZE }, "defaults");
});

Deno.test("parseSyncPage reads the cursor and clamps the limit", () => {
  const page = parseSyncPage(new URLSearchParams("since=2026-12-16T10:00:00.123456Z&limit=5000"));
  assertEquals(page, { since: "2026-12-16T10:00:00.123456Z", limit: MAX_PAGE_SIZE }, "page");
});

Deno.test("parseSyncPage rejects invalid values", () => {
  assertHttp400(() => parseSyncPage(new URLSearchParams("since=ayer")), "since");
  assertHttp400(() => parseSyncPage(new URLSearchParams("limit=0")), "limit 0");
  assertHttp400(() => parseSyncPage(new URLSearchParams("limit=2.5")), "limit decimal");
});

Deno.test("requireItems validates the batch", () => {
  const items = [{ id: "a", updatedAt: "2026-12-16T10:00:00Z" }];
  assertEquals(requireItems({ items }), items, "valid");
  assertHttp400(() => requireItems({}), "missing");
  assertHttp400(() => requireItems({ items: [] }), "empty");
  assertHttp400(() => requireItems({ items: [{ id: "a" }] }), "no updatedAt");
});
