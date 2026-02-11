import { supabase } from "@/lib/supabase";

export interface SubjectData {
  code: string;
  name: string;
  description?: string;
  credits: number;
  semester: number;
  max_students?: number;
}

/**
 * Add a new subject to the database
 * Automatically associates it with the current logged-in teacher
 */
export async function addSubject(subjectData: SubjectData) {
  try {
    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("Not authenticated");
    }

    // Get teacher ID from teachers table using user_id
    const { data: teacherData, error: teacherError } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (teacherError || !teacherData) {
      throw new Error(
        "You are not registered as a teacher. Please contact administrator."
      );
    }

    // Create subject with teacher_id
    const { data, error } = await supabase.from("subjects").insert({
      code: subjectData.code,
      name: subjectData.name,
      description: subjectData.description || null,
      credits: subjectData.credits,
      semester: subjectData.semester,
      teacher_id: teacherData.id,
      max_students: subjectData.max_students || 60,
    });

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      message: "Subject added successfully",
      data,
    };
  } catch (error) {
    console.error("Error adding subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to add subject",
    };
  }
}

/**
 * Get all subjects for the current teacher
 */
export async function getTeacherSubjects() {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("Not authenticated");
    }

    // Get teacher ID
    const { data: teacherData, error: teacherError } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (teacherError || !teacherData) {
      return { success: false, subjects: [], message: "Not a teacher" };
    }

    // Get subjects
    const { data: subjects, error } = await supabase
      .from("subjects")
      .select("*")
      .eq("teacher_id", teacherData.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      subjects: subjects || [],
    };
  } catch (error) {
    console.error("Error fetching subjects:", error);
    return {
      success: false,
      subjects: [],
      message: error instanceof Error ? error.message : "Failed to fetch subjects",
    };
  }
}

/**
 * Delete a subject
 */
export async function deleteSubject(subjectId: string) {
  try {
    const { error } = await supabase.from("subjects").delete().eq("id", subjectId);

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      message: "Subject deleted successfully",
    };
  } catch (error) {
    console.error("Error deleting subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete subject",
    };
  }
}

/**
 * Update a subject
 */
export async function updateSubject(subjectId: string, updates: Partial<SubjectData>) {
  try {
    const { error } = await supabase
      .from("subjects")
      .update(updates)
      .eq("id", subjectId);

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      message: "Subject updated successfully",
    };
  } catch (error) {
    console.error("Error updating subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update subject",
    };
  }
}
