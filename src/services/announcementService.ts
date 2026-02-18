import { supabase } from "@/lib/supabase";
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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const teacherId = await getTeacherId();
    if (!teacherId) throw new Error("Not a teacher");

    const { error } = await supabase.from("announcements").insert({
      announced_by: user.id,
      teacher_id: teacherId,
      subject_id: input.subjectId || null,
      title: input.title,
      content: input.content,
      target_role: input.targetRole,
    });

    if (error) throw error;
    return { success: true };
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
    const teacherId = await getTeacherId();
    if (!teacherId) throw new Error("Not a teacher");

    // Show:
    // 1) teacher's own announcements (any target_role)
    // 2) global/teacher-targeted announcements (including admin posts)
    const orFilter = `teacher_id.eq.${teacherId},target_role.in.(all,teacher)`;

    const { data, error } = await supabase
      .from("announcements")
      .select("*, subjects(name, code)")
      .or(orFilter)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: data || [] };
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
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}
