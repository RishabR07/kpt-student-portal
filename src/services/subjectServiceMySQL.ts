import { query, execute } from '@/lib/mysql';

export interface SubjectData {
  id?: string;
  code: string;
  name: string;
  description?: string;
  credits: number;
  semester: number;
  teacher_id: string;
  max_students?: number;
}

/**
 * Add a new subject to MySQL database
 */
export async function addSubject(subjectData: SubjectData): Promise<{ success: boolean; message?: string; data?: any }> {
  try {
    const id = generateUUID();
    
    const sql = `
      INSERT INTO subjects (id, code, name, description, credits, semester, teacher_id, max_students)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const params = [
      id,
      subjectData.code,
      subjectData.name,
      subjectData.description || null,
      subjectData.credits,
      subjectData.semester,
      subjectData.teacher_id,
      subjectData.max_students || 60
    ];
    
    await execute(sql, params);
    
    return {
      success: true,
      message: "Subject added successfully",
      data: { id, ...subjectData }
    };
  } catch (error) {
    console.error("Error adding subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to add subject"
    };
  }
}

/**
 * Get all subjects for the current teacher
 */
export async function getTeacherSubjects(): Promise<{ success: boolean; subjects?: any[]; message?: string }> {
  try {
    // For now, get all subjects (you'll need to add teacher authentication later)
    const sql = `
      SELECT s.*, t.user_id as teacher_user_id
      FROM subjects s
      JOIN teachers t ON s.teacher_id = t.id
      ORDER BY s.created_at DESC
    `;
    
    const subjects = await query(sql);
    
    return {
      success: true,
      subjects: subjects || []
    };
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
 * Delete a subject
 */
export async function deleteSubject(subjectId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const sql = 'DELETE FROM subjects WHERE id = ?';
    await execute(sql, [subjectId]);
    
    return {
      success: true,
      message: "Subject deleted successfully"
    };
  } catch (error) {
    console.error("Error deleting subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete subject"
    };
  }
}

/**
 * Update a subject
 */
export async function updateSubject(subjectId: string, updates: Partial<SubjectData>): Promise<{ success: boolean; message?: string }> {
  try {
    const setClause = [];
    const params = [];
    
    Object.entries(updates).forEach(([key, value]) => {
      if (key !== 'id' && value !== undefined) {
        setClause.push(`${key} = ?`);
        params.push(value);
      }
    });
    
    if (setClause.length === 0) {
      return { success: false, message: "No fields to update" };
    }
    
    const sql = `UPDATE subjects SET ${setClause.join(', ')} WHERE id = ?`;
    params.push(subjectId);
    
    await execute(sql, params);
    
    return {
      success: true,
      message: "Subject updated successfully"
    };
  } catch (error) {
    console.error("Error updating subject:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update subject"
    };
  }
}

// Simple UUID generator (you can replace with a proper library)
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
