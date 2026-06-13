import { DataGatewayError, invokeRest, type HttpMethod } from "@/lib/data-gateway";
import type { MilestoneInput } from "@/features/milestones/schemas";

export interface Milestone {
  id: string;
  /** Plain date (YYYY-MM-DD). */
  occurredAt: string;
  title: string;
  description: string | null;
  isFeatured: boolean;
}

export class MilestoneApiError extends Error {
  constructor(
    message: string,
    readonly isNetworkError = false,
  ) {
    super(message);
    this.name = "MilestoneApiError";
  }
}

interface MilestoneRow {
  id: string;
  occurred_at: string;
  title: string;
  description: string | null;
  is_featured: boolean;
}

function toMilestone(row: MilestoneRow): Milestone {
  return {
    id: row.id,
    occurredAt: row.occurred_at,
    title: row.title,
    description: row.description,
    isFeatured: row.is_featured,
  };
}

async function call<T>(method: HttpMethod, body?: Record<string, unknown>): Promise<T> {
  try {
    return await invokeRest<T>("gessalud-milestones", method, body);
  } catch (error) {
    if (error instanceof DataGatewayError) {
      throw new MilestoneApiError(error.message, error.isNetworkError);
    }
    throw new MilestoneApiError(error instanceof Error ? error.message : "Error inesperado");
  }
}

/** Returns the user's milestones, newest first (timeline order). */
export async function listMilestones(): Promise<Milestone[]> {
  const rows = await call<MilestoneRow[]>("GET");
  return rows.map(toMilestone);
}

export async function addMilestone(input: MilestoneInput): Promise<Milestone> {
  return toMilestone(await call<MilestoneRow>("POST", { input }));
}

export async function updateMilestone(id: string, input: MilestoneInput): Promise<Milestone> {
  return toMilestone(await call<MilestoneRow>("PUT", { id, input }));
}

export async function deleteMilestone(id: string): Promise<void> {
  await call<null>("DELETE", { id });
}

/**
 * Marks a milestone as featured (the dashboard "days since" counter) or
 * removes the highlight. Only one milestone can be featured at a time, so
 * featuring first clears any previous one (handled server-side). PATCH = a
 * partial update of the same resource.
 */
export async function setFeaturedMilestone(id: string, isFeatured: boolean): Promise<void> {
  await call<null>("PATCH", { id, isFeatured });
}
