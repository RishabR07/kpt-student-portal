import { supabase } from "@/lib/supabase";

export interface AttendanceEntry {
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent";
}

/**
 * Save attendance records (upsert by student+subject+date)
 */
export async function saveAttendance(entries: AttendanceEntry[]) {
  try {
    const rows = entries.map(e => ({
      student_id: e.studentId,
      subject_id: e.subjectId,
      date: e.date,
      status: e.status,
    }));

    const { error } = await supabase
      .from("attendance")
      .upsert(rows, { onConflict: "student_id,subject_id,date" });

    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error saving attendance:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance for a subject on a specific date
 */
export async function getAttendance(subjectId: string, date: string) {
  try {
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject_id", subjectId)
      .eq("date", date);

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance history for a subject (all dates)
 */
export async function getAttendanceHistory(subjectId: string) {
  try {
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject_id", subjectId)
      .order("date", { ascending: false });

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}
