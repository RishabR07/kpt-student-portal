import { supabase } from "@/lib/supabase";
import { apiFetch, isApiMode } from "@/lib/apiClient";

export interface TeacherDashboardData {
  subjects: {
    id: string;
    code: string;
    name: string;
    semester: number;
    credits: number;
    enrolledStudents: number;
  }[];
  totalStudents: number;
  totalSubjects: number;
  announcements: {
    id: string;
    title: string;
    content: string;
    created_at: string;
  }[];
}

/**
 * Fetch teacher dashboard data from Supabase
 */
export async function getTeacherDashboardData(): Promise<{
  success: boolean;
  data?: TeacherDashboardData;
  error?: string;
}> {
  try {
    if (isApiMode) {
      const result = await apiFetch<{ data: TeacherDashboardData }>("/api/teacher/dashboard", { method: "GET" });
      return { success: true, data: result.data };
    }

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("Not authenticated");
    }

    // Get teacher ID from teachers table
    const { data: teacherData, error: teacherError } = await supabase
      .from("teachers")
      .select("id, user_id")
      .eq("user_id", user.id)
      .single();

    if (teacherError || !teacherData) {
      throw new Error("Teacher profile not found");
    }

    // Fetch all subjects for this teacher
    const { data: subjects, error: subjectsError } = await supabase
      .from("subjects")
      .select("id, code, name, credits, semester, teacher_id")
      .eq("teacher_id", teacherData.id);

    if (subjectsError) {
      throw new Error(subjectsError.message);
    }

    // For each subject, count enrolled students
    const subjectsWithCounts = await Promise.all(
      (subjects || []).map(async (subject) => {
        const { count, error } = await supabase
          .from("enrollments")
          .select("*", { count: "exact" })
          .eq("subject_id", subject.id);

        if (error) {
          console.error(`Error counting students for subject ${subject.id}:`, error);
        }

        return {
          id: subject.id,
          code: subject.code,
          name: subject.name,
          semester: subject.semester,
          credits: subject.credits,
          enrolledStudents: count || 0,
        };
      })
    );

    // Calculate total students
    const totalStudents = subjectsWithCounts.reduce(
      (sum, subject) => sum + subject.enrolledStudents,
      0
    );

    // Fetch recent announcements for teachers
    const { data: announcements, error: announcementsError } = await supabase
      .from("announcements")
      .select("id, title, content, created_at")
      .or(`target_role.eq.teacher,target_role.eq.all`)
      .order("created_at", { ascending: false })
      .limit(5);

    if (announcementsError) {
      console.error("Error fetching announcements:", announcementsError);
    }

    return {
      success: true,
      data: {
        subjects: subjectsWithCounts,
        totalStudents,
        totalSubjects: subjectsWithCounts.length,
        announcements: announcements || [],
      },
    };
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch dashboard data",
    };
  }
}

/**
 * Get teacher profile info
 */
export async function getTeacherInfo() {
  try {
    if (isApiMode) {
      const result = await apiFetch<{ profile: { name: string; email: string; department?: string | null } }>(
        "/api/teacher/me",
        { method: "GET" }
      );
      return { success: true, data: result.profile };
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("Not authenticated");
    }

    // Get profile
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("name, email, department")
      .eq("id", user.id)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      data: profile,
    };
  } catch (error) {
    console.error("Error fetching teacher info:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch teacher info",
    };
  }
}
