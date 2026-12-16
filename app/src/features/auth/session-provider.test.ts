import { describe, expect, it, vi } from "vitest";
import { isConnectionError } from "@/features/auth/session-provider";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

describe("isConnectionError (offline entry, It-10)", () => {
  it("recognises a failed token renewal caused by the network", () => {
    const retryable = Object.assign(new Error("Failed to fetch"), {
      name: "AuthRetryableFetchError",
      status: 0,
    });
    expect(isConnectionError(retryable)).toBe(true);
    expect(isConnectionError(new TypeError("NetworkError when attempting to fetch"))).toBe(true);
  });

  it("does not treat a real sign-out or invalid token as offline", () => {
    const invalid = Object.assign(new Error("Invalid Refresh Token: Refresh Token Not Found"), {
      name: "AuthApiError",
      status: 400,
    });
    expect(isConnectionError(invalid)).toBe(false);
    expect(isConnectionError(null)).toBe(false);
  });
});
