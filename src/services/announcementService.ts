import { apiFetch } from "@/lib/apiClient";
import { getTeacherId } from "./teacherHelpers";

export interface AnnouncementInput {
  title: string;
  content: string;
  subjectId?: string;
  targetRole: string;
}

/**
 * Create an announcement
 */
export async function createAnnouncement(input: AnnouncementInput) {
  try {
    const teacherId = await getTeacherId();
    if (!teacherId) throw new Error("Not a teacher");

    const response = await apiFetch("/api/teacher/announcements", {
      method: "POST",
      body: JSON.stringify({
        title: input.title,
        content: input.content,
        target_audience: input.targetRole,
      }),
    });

    return { success: true, data: response };
  } catch (error) {
    console.error("Error creating announcement:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get teacher's announcements
 */
export async function getTeacherAnnouncements() {
  try {
    const response = await apiFetch("/api/teacher/announcements") as { announcements: any[] };
    return { success: true, data: response.announcements || [] };
  } catch (error) {
    console.error("Error fetching announcements:", error);
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Delete an announcement
 */
export async function deleteAnnouncement(id: string) {
  try {
    await apiFetch(`/api/teacher/announcements/${id}`, {
      method: "DELETE",
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get all announcements (admin)
 */
export async function getAllAnnouncements() {
  try {
    const response = await apiFetch("/api/admin/announcements") as { announcements: any[] };
    return { success: true, data: response.announcements || [] };
  } catch (error) {
    console.error("Error fetching all announcements:", error);
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Create admin announcement
 */
export async function createAdminAnnouncement(input: AnnouncementInput) {
  try {
    const response = await apiFetch("/api/admin/announcements", {
      method: "POST",
      body: JSON.stringify({
        title: input.title,
        content: input.content,
        target_audience: input.targetRole,
      }),
    });

    return { success: true, data: response };
  } catch (error) {
    console.error("Error creating admin announcement:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Delete admin announcement
 */
export async function deleteAdminAnnouncement(id: string) {
  try {
    await apiFetch(`/api/admin/announcements/${id}`, {
      method: "DELETE",
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}
