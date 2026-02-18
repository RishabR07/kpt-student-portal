import { supabase, supabaseAdmin } from "@/lib/supabase";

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
  const userIds = students.map((s: { id: string; user_id: string; roll_number: string }) => s.user_id);
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, name, email")
    .in("id", userIds);

  if (profileError) {
    return [];
  }

  let hydratedProfiles = profiles || [];
  const existingProfileIds = new Set(hydratedProfiles.map((p) => p.id));
  const missingUserIds = userIds.filter((id) => !existingProfileIds.has(id));

  // Backfill missing profiles from auth metadata/email when service role client is available.
  if (missingUserIds.length > 0 && supabaseAdmin) {
    for (const missingUserId of missingUserIds) {
      try {
        const { data: authUserData, error: authUserError } = await supabaseAdmin.auth.admin.getUserById(missingUserId);
        if (authUserError || !authUserData?.user) continue;

        const inferredName =
          authUserData.user.user_metadata?.name ||
          (authUserData.user.email ? authUserData.user.email.split("@")[0] : "Unknown");

        const { error: upsertError } = await supabaseAdmin
          .from("profiles")
          .upsert(
            {
              id: missingUserId,
              name: inferredName,
              email: authUserData.user.email || `${missingUserId}@unknown.local`,
            },
            { onConflict: "id" }
          );

        if (!upsertError) {
          hydratedProfiles.push({
            id: missingUserId,
            name: inferredName,
            email: authUserData.user.email || "",
          });
        }
      } catch {
        // ignore individual fallback failures
      }
    }
  }

  // Merge data
  const result = students.map((s: { id: string; user_id: string; roll_number: string }) => {
    const profile = hydratedProfiles.find((p) => p.id === s.user_id);
    const studentName = profile?.name || "Unknown";

    return {
      studentId: s.id,
      userId: s.user_id,
      rollNumber: s.roll_number || "",
      name: studentName,
      email: profile?.email || "",
    };
  }).sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));

  return result;
}
