import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { ActivityLogInput, Completion } from "@/features/activity/schemas";

export interface ActivityType {
  id: string;
  /** null = global (seed), otherwise the owner of a custom type. */
  userId: string | null;
  name: string;
}

export interface ActivityLog {
  id: string;
  activityTypeId: string;
  /** timestamptz ISO string (stored at local noon of the chosen day). */
  performedAt: string;
  completion: Completion | null;
  quality: number | null;
  note: string | null;
}

export class ActivityApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "ActivityApiError";
  }
}

interface ActivityTypeRow {
  id: string;
  user_id: string | null;
  name: string;
}

interface ActivityLogRow {
  id: string;
  activity_type_id: string;
  performed_at: string;
  completion: Completion | null;
  quality: number | null;
  note: string | null;
}

function toActivityType(row: ActivityTypeRow): ActivityType {
  return { id: row.id, userId: row.user_id, name: row.name };
}

function toActivityLog(row: ActivityLogRow): ActivityLog {
  return {
    id: row.id,
    activityTypeId: row.activity_type_id,
    performedAt: row.performed_at,
    completion: row.completion,
    quality: row.quality,
    note: row.note,
  };
}

/** Activity logs and types are separate resources (separate functions). */
async function call<T>(
  functionName: "gessalud-activity-logs" | "gessalud-activity-types",
  method: HttpMethod,
  body?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invokeRest<T>(functionName, method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new ActivityApiError(error.message, error.isNetworkError);
    }
    throw new ActivityApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns the activity types visible to the user (global + own), by name. */
export async function listActivityTypes(): Promise<ActivityType[]> {
  const rows = await call<ActivityTypeRow[]>("gessalud-activity-types", "GET");
  return rows.map(toActivityType);
}

/** Creates a custom activity type owned by the current user. */
export async function addActivityType(name: string): Promise<ActivityType> {
  return toActivityType(await call<ActivityTypeRow>("gessalud-activity-types", "POST", { name }));
}

/** Returns the user's activity logs, newest first. */
export async function listActivityLogs(): Promise<ActivityLog[]> {
  const rows = await call<ActivityLogRow[]>("gessalud-activity-logs", "GET");
  return rows.map(toActivityLog);
}

export async function addActivityLog(input: ActivityLogInput): Promise<ActivityLog> {
  return toActivityLog(await call<ActivityLogRow>("gessalud-activity-logs", "POST", { input }));
}

export async function updateActivityLog(id: string, input: ActivityLogInput): Promise<ActivityLog> {
  return toActivityLog(await call<ActivityLogRow>("gessalud-activity-logs", "PUT", { id, input }));
}

export async function deleteActivityLog(id: string): Promise<void> {
  await call<null>("gessalud-activity-logs", "DELETE", { id });
}
