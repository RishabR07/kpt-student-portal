import { supabase } from "@/lib/supabase";

export type EventType = "academic" | "workshop" | "sports" | "cultural" | "other";
export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

export interface EventRow {
  id: string;
  title: string;
  description: string | null;
  event_type: EventType | null;
  event_date: string;
  location: string | null;
  organizer_id: string | null;
  capacity: number | null;
  enrolled_count: number | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
}

export interface EventInput {
  title: string;
  description?: string | null;
  event_type: EventType;
  event_date: string; // ISO string
  location?: string | null;
  capacity?: number | null;
  status: EventStatus;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export async function getAllEvents() {
  try {
    const { data, error } = await supabase.from("events").select("*").order("event_date", { ascending: true });
    if (error) throw error;
    return { success: true as const, data: (data || []) as EventRow[] };
  } catch (error) {
    return { success: false as const, data: [] as EventRow[], error: extractErrorMessage(error, "Failed to load events") };
  }
}

export async function createEvent(input: EventInput) {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error("Not authenticated");

    const { error } = await supabase.from("events").insert({
      title: input.title,
      description: input.description ?? null,
      event_type: input.event_type,
      event_date: input.event_date,
      location: input.location ?? null,
      capacity: input.capacity ?? null,
      status: input.status,
      organizer_id: user.id,
    });

    if (error) throw error;
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to create event") };
  }
}

export async function updateEvent(eventId: string, input: EventInput) {
  try {
    const { error } = await supabase
      .from("events")
      .update({
        title: input.title,
        description: input.description ?? null,
        event_type: input.event_type,
        event_date: input.event_date,
        location: input.location ?? null,
        capacity: input.capacity ?? null,
        status: input.status,
      })
      .eq("id", eventId);

    if (error) throw error;
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to update event") };
  }
}

export async function deleteEvent(eventId: string) {
  try {
    const { error } = await supabase.from("events").delete().eq("id", eventId);
    if (error) throw error;
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to delete event") };
  }
}

