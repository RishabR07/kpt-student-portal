import { supabase } from "@/lib/supabase";
import { apiFetch, isApiMode } from "@/lib/apiClient";

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalSubjects: number;
  attendanceRate: number;
}

export interface Announcement {
  id: string;
  title: string;
  author_name: string;
  created_at: string;
}

export interface DepartmentData {
  department: string;
  studentCount: number;
  subjectCount: number;
}

export interface AdminDashboardData {
  stats: DashboardStats;
  announcements: Announcement[];
  departments: DepartmentData[];
}

export async function getAdminDashboardData(): Promise<{
  success: boolean;
  data?: AdminDashboardData;
  error?: string;
}> {
  try {
    if (isApiMode) {
      const result = await apiFetch<{ data: AdminDashboardData }>("/api/admin/dashboard", { method: "GET" });
      return { success: true, data: result.data };
    }

    // Supabase fallback
    // Fetch total students
    const { count: studentCount } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student");

    // Fetch total teachers
    const { count: teacherCount } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "teacher");

    // Fetch total subjects
    const { count: subjectCount } = await supabase
      .from("subjects")
      .select("*", { count: "exact", head: true });

    // Fetch attendance rate
    const { data: attendanceData } = await supabase
      .from("attendance")
      .select("status");

    const attendanceRate = attendanceData && attendanceData.length > 0
      ? (attendanceData.filter(a => a.status === "present").length / attendanceData.length) * 100
      : 0;

    // Fetch recent announcements
    const { data: announcementData } = await supabase
      .from("announcements")
      .select("id, title, author_name, created_at")
      .order("created_at", { ascending: false })
      .limit(3);

    // Fetch department-wise data
    const { data: profileData } = await supabase
      .from("profiles")
      .select("department")
      .not("department", "is", null);

    const { data: subjectData } = await supabase
      .from("subjects")
      .select("department");

    // Calculate department statistics
    const deptMap = new Map<string, { students: number; subjects: number }>();

    profileData?.forEach(profile => {
      if (profile.department) {
        const dept = deptMap.get(profile.department) || { students: 0, subjects: 0 };
        dept.students++;
        deptMap.set(profile.department, dept);
      }
    });

    subjectData?.forEach(subject => {
      if (subject.department) {
        const dept = deptMap.get(subject.department) || { students: 0, subjects: 0 };
        dept.subjects++;
        deptMap.set(subject.department, dept);
      }
    });

    const departmentStats = Array.from(deptMap.entries()).map(([department, data]) => ({
      department,
      studentCount: data.students,
      subjectCount: data.subjects,
    }));

    return {
      success: true,
      data: {
        stats: {
          totalStudents: studentCount || 0,
          totalTeachers: teacherCount || 0,
          totalSubjects: subjectCount || 0,
          attendanceRate: Number(attendanceRate.toFixed(1)),
        },
        announcements: announcementData || [],
        departments: departmentStats,
      },
    };
  } catch (error) {
    console.error("Error fetching admin dashboard data:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch admin dashboard data",
    };
  }
}
