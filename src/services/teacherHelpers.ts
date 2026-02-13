import { supabase } from "@/lib/supabase";

export interface EnrolledStudent {
  studentId: string; // students.id
  userId: string;    // auth user id
  rollNumber: string;
  name: string;
  email: string;
}

/**
 * Get the current teacher's ID from the teachers table
 */
export async function getTeacherId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("teachers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return null;
  }

  return data?.id || null;
}

/**
 * Get teacher's subjects
 */
export async function getTeacherSubjectsList(teacherId?: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  // Primary path: subjects linked by teachers.id.
  if (teacherId) {
    const { data, error } = await supabase
      .from("subjects")
      .select("id, code, name, semester")
      .eq("teacher_id", teacherId)
      .order("name");

    if (!error && data && data.length > 0) {
      return data;
    }
  }

  // Fallback path: legacy rows where teacher_id was stored as auth user id.
  const { data: fallbackData, error: fallbackError } = await supabase
    .from("subjects")
    .select("id, code, name, semester")
    .eq("teacher_id", user.id)
    .order("name");

  if (fallbackError) {
    throw fallbackError;
  }
  return fallbackData || [];
}

/**
 * Get enrolled students for a specific subject
 */
export async function getEnrolledStudents(subjectId: string): Promise<EnrolledStudent[]> {
  // Get enrollments
  const { data: enrollments, error: enrollError } = await supabase
    .from("enrollments")
    .select("student_id")
    .eq("subject_id", subjectId)
    .in("status", ["enrolled", "active"]);

  if (enrollError || !enrollments?.length) return [];

  const studentIds = enrollments.map(e => e.student_id);

  // Get student records
  const { data: students, error: studentError } = await supabase
    .from("students")
    .select("id, user_id, roll_number")
    .in("id", studentIds);

  if (studentError || !students?.length) return [];

  // Get profiles
  const userIds = students.map(s => s.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, email")
    .in("id", userIds);

  if (!profiles) return [];

  // Merge data
  return students.map(s => {
    const profile = profiles.find(p => p.id === s.user_id);
    return {
      studentId: s.id,
      userId: s.user_id,
      rollNumber: s.roll_number || "",
      name: profile?.name || "Unknown",
      email: profile?.email || "",
    };
  }).sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}
