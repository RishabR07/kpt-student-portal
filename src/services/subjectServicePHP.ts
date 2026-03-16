import { apiFetch } from "@/lib/apiClient";

export interface SubjectData {
  id?: string;
  code: string;
  name: string;
  description?: string;
  credits: number;
  semester: number;
  max_students?: number;
}

/**
 * Add a new subject via PHP API
 */
export async function addSubject(subjectData: SubjectData): Promise<{ success: boolean; message?: string; data?: any }> {
  try {
    const result = await apiFetch<{ message?: string; data?: unknown }>("/api/teacher/subjects", {
      method: "POST",
      body: JSON.stringify(subjectData),
    });

    return { success: true, message: result.message, data: result.data };
  } catch (error) {
    console.error("Error adding subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to add subject"
    };
  }
}

/**
 * Get all subjects for the current teacher via PHP API
 */
export async function getTeacherSubjects(): Promise<{ success: boolean; subjects?: any[]; message?: string }> {
  try {
    const result = await apiFetch<{ subjects?: any[] }>("/api/teacher/subjects", { method: "GET" });
    return { success: true, subjects: result.subjects || [] };
  } catch (error) {
    console.error("Error fetching subjects:", error);
    return {
      success: false,
      subjects: [],
      message: error instanceof Error ? error.message : "Failed to fetch subjects"
    };
  }
}

/**
 * Delete a subject via PHP API
 */
export async function deleteSubject(subjectId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const result = await apiFetch<{ message?: string }>(`/api/teacher/subjects/${subjectId}`, {
      method: "DELETE",
    });

    return { success: true, message: result.message };
  } catch (error) {
    console.error("Error deleting subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete subject"
    };
  }
}

/**
 * Update a subject (if needed later)
 */
export async function updateSubject(subjectId: string, updates: Partial<SubjectData>): Promise<{ success: boolean; message?: string }> {
  // This would require a PUT/PATCH endpoint in PHP
  // For now, not implemented
  return {
    success: false,
    message: "Update functionality not yet implemented"
  };
}
