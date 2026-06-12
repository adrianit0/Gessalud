import { supabase } from "@/lib/supabase";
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

const COLUMNS = "id, occurred_at, title, description, is_featured";

function toApiError(error: { message: string }): MilestoneApiError {
  // PostgREST requests that never reach the server surface as fetch errors.
  const isNetwork = error.message.toLowerCase().includes("fetch");
  return new MilestoneApiError(error.message, isNetwork);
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

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new MilestoneApiError(error.message);
  }
  if (!data.session) {
    throw new MilestoneApiError("No hay sesión activa");
  }
  return data.session.user.id;
}

/** Returns the user's milestones, newest first (timeline order). */
export async function listMilestones(): Promise<Milestone[]> {
  const { data, error } = await supabase
    .from("gessalud_milestones")
    .select(COLUMNS)
    .order("occurred_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return ((data ?? []) as MilestoneRow[]).map(toMilestone);
}

export async function addMilestone(input: MilestoneInput): Promise<Milestone> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("gessalud_milestones")
    .insert({
      user_id: userId,
      occurred_at: input.occurredAt,
      title: input.title,
      description: input.description,
    })
    .select(COLUMNS)
    .single<MilestoneRow>();

  if (error) {
    throw toApiError(error);
  }
  return toMilestone(data);
}

export async function updateMilestone(id: string, input: MilestoneInput): Promise<Milestone> {
  const { data, error } = await supabase
    .from("gessalud_milestones")
    .update({
      occurred_at: input.occurredAt,
      title: input.title,
      description: input.description,
    })
    .eq("id", id)
    .select(COLUMNS)
    .single<MilestoneRow>();

  if (error) {
    throw toApiError(error);
  }
  return toMilestone(data);
}

export async function deleteMilestone(id: string): Promise<void> {
  const { error } = await supabase.from("gessalud_milestones").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

/**
 * Marks a milestone as featured (the dashboard "days since" counter) or
 * removes the highlight. Only one milestone can be featured at a time, so
 * featuring first clears any previous one.
 */
export async function setFeaturedMilestone(id: string, isFeatured: boolean): Promise<void> {
  if (isFeatured) {
    const { error: clearError } = await supabase
      .from("gessalud_milestones")
      .update({ is_featured: false })
      .eq("is_featured", true);
    if (clearError) {
      throw toApiError(clearError);
    }
  }

  const { error } = await supabase
    .from("gessalud_milestones")
    .update({ is_featured: isFeatured })
    .eq("id", id);
  if (error) {
    throw toApiError(error);
  }
}
