import { supabase } from "@/lib/supabase";

export interface MarkEntry {
  studentId: string;
  subjectId: string;
  assessment: string;  // Changed from assessmentType to assessment
  maxMarks: number;
  obtainedMarks: number;
}

/**
 * Save or update marks for students (upsert)
 */
export async function saveMarks(marks: MarkEntry[]) {
  try {
    console.log('Saving marks:', marks);
    
    const rows = marks.map(m => ({
      student_id: m.studentId,
      subject_id: m.subjectId,
      assessment: m.assessment,  // Changed from assessmentType to assessment
      max_marks: m.maxMarks,
      obtained_marks: m.obtainedMarks,
    }));

    console.log('Prepared rows for upsert:', rows);

    const { data, error } = await supabase
      .from("marks")
      .upsert(rows, { onConflict: "student_id,subject_id,assessment" });  // Updated conflict constraint

    console.log('Upsert result:', { data, error });

    if (error) {
      console.error('Supabase error details:', error);
      throw error;
    }
    
    console.log('Marks saved successfully');
    return { success: true };
  } catch (error) {
    console.error("Error saving marks:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to save marks" };
  }
}

/**
 * Get marks for a subject and assessment type
 */
export async function getMarks(subjectId: string, assessmentType?: string) {
  try {
    let query = supabase
      .from("marks")
      .select("*")
      .eq("subject_id", subjectId);

    if (assessmentType) {
      query = query.eq("assessment", assessmentType);  // Changed from assessment_type to assessment
    }

    const { data, error } = await query;
    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    console.error("Error fetching marks:", error);
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Parse CSV for bulk marks import
 * Format: studentEmail, assessmentType, maxMarks, obtainedMarks
 */
export function parseMarksCSV(csvText: string): {
  data: { studentEmail: string; assessmentType: string; maxMarks: number; obtainedMarks: number }[];
  errors: string[];
} {
  const lines = csvText.split("\n").filter(l => l.trim());
  const errors: string[] = [];
  const data: { studentEmail: string; assessmentType: string; maxMarks: number; obtainedMarks: number }[] = [];

  if (lines.length < 2) {
    errors.push("CSV must have a header and at least one data row");
    return { data, errors };
  }

  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  const required = ["studentemail", "assessmenttype", "maxmarks", "obtainedmarks"];
  const missing = required.filter(c => !headers.includes(c));
  if (missing.length > 0) {
    errors.push(`Missing columns: ${missing.join(", ")}`);
    return { data, errors };
  }

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = lines[i].split(",").map(v => v.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => { record[h] = values[idx] || ""; });

    if (!record.studentemail || !record.assessmenttype || !record.maxmarks || !record.obtainedmarks) {
      errors.push(`Row ${i + 1}: Missing required fields`);
      continue;
    }

    const maxMarks = parseInt(record.maxmarks);
    const obtainedMarks = parseInt(record.obtainedmarks);
    if (isNaN(maxMarks) || isNaN(obtainedMarks)) {
      errors.push(`Row ${i + 1}: Invalid marks values`);
      continue;
    }

    data.push({
      studentEmail: record.studentemail,
      assessmentType: record.assessmenttype,
      maxMarks,
      obtainedMarks,
    });
  }

  return { data, errors };
}
