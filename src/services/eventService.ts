import { apiFetch } from "@/lib/apiClient";

export type EventType = "academic" | "workshop" | "sports" | "cultural" | "other";
export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

export interface EventRow {
  id: string;
  title: string;
  description: string | null;
  event_type: EventType | null;
  event_date: string;
  venue: string | null;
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
  venue?: string | null;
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
    const response = await apiFetch("/api/events") as { events: EventRow[] };
    return { success: true as const, data: response.events || [] };
  } catch (error) {
    return { success: false as const, data: [] as EventRow[], error: extractErrorMessage(error, "Failed to load events") };
  }
}

export async function createEvent(input: EventInput) {
  try {
    const response = await apiFetch("/api/events", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to create event") };
  }
}

export async function updateEvent(eventId: string, input: EventInput) {
  try {
    const response = await apiFetch(`/api/events/${eventId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to update event") };
  }
}

export async function deleteEvent(eventId: string) {
  try {
    const response = await apiFetch(`/api/events/${eventId}`, {
      method: "DELETE",
    });
    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: extractErrorMessage(error, "Failed to delete event") };
  }
}

