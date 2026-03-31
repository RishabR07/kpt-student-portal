import { apiFetch } from "@/lib/apiClient";

export interface EnrolledStudent {
  studentId: string; // students.id
  userId: string;    // auth user id
  rollNumber: string;
  name: string;
  email: string;
}

/**
 * Get the current teacher's ID from the API
 */
export async function getTeacherId(): Promise<string | null> {
  try {
    const response = await apiFetch<{ profile: { name: string; email: string; department?: string | null }, teacher: { id: string; employeeId?: string } | null }>("/api/teacher/me");
    
    if (!response.teacher) {
      console.error("No teacher record found for user");
      return null;
    }
    
    return response.teacher.id;
  } catch (error) {
    console.error("Error getting teacher ID:", error);
    return null;
  }
}

/**
 * Get teacher's subjects from API
 */
export async function getTeacherSubjectsList(teacherId?: string) {
  try {
    // Get subjects from API
    const response = await apiFetch<{ subjects: Array<{ id: string; code: string; name: string; semester: number }> }>("/api/teacher/subjects");
    
    if (response.subjects && response.subjects.length > 0) {
      return response.subjects;
    }
    
    return [];
  } catch (error) {
    console.error("Error getting teacher subjects:", error);
    return [];
  }
}

/**
 * Get enrolled students for a subject
 */
export async function getEnrolledStudents(subjectId: string): Promise<EnrolledStudent[]> {
  try {
    const response = await apiFetch<{ students: EnrolledStudent[] }>(`/api/teacher/subjects/${subjectId}/students`);
    return response.students || [];
  } catch (error) {
    console.error("Error getting enrolled students:", error);
    return [];
  }
}

/**
 * Bulk enroll students (placeholder - would need API endpoint)
 */
export async function bulkEnrollStudents(subjectId: string, students: any[]): Promise<any> {
  try {
    // This would need to be implemented in the API
    // For now, return mock success
    return { success: true, enrolled: students.length, failed: 0 };
  } catch (error) {
    console.error("Error bulk enrolling students:", error);
    return { success: false, enrolled: 0, failed: students.length };
  }
}
