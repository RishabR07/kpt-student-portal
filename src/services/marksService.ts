import { supabase } from "@/lib/supabase";

export interface MarkEntry {
  studentId: string;
  subjectId: string;
  assessment: string;  // Changed from assessmentType to assessment
  maxMarks: number;
  obtainedMarks: number;
}

function mapAssessmentToExamType(assessment: string): "internals" | "midterm" | "assignment" | "final" {
  const value = assessment.toLowerCase();
  if (value.includes("assignment")) return "assignment";
  if (value.includes("mid")) return "midterm";
  if (value.includes("end") || value.includes("final")) return "final";
  return "internals";
}

/**
 * Save or update marks for students (upsert)
 */
export async function saveMarks(marks: MarkEntry[]) {
  try {
    const modernRows = marks.map(m => ({
      student_id: m.studentId,
      subject_id: m.subjectId,
      assessment: m.assessment,
      max_marks: m.maxMarks,
      obtained_marks: m.obtainedMarks,
    }));

    const { error: modernError } = await supabase
      .from("marks")
      .upsert(modernRows, { onConflict: "student_id,subject_id,assessment" });

    if (!modernError) {
      return { success: true };
    }

    // Fallback for legacy schema:
    // marks(student_id, subject_id, exam_type, marks_obtained, total_marks, percentage)
    const legacyRows = marks.map((m) => {
      const totalMarks = Number(m.maxMarks);
      const obtained = Number(m.obtainedMarks);
      const percentage = totalMarks > 0 ? (obtained / totalMarks) * 100 : 0;
      return {
        student_id: m.studentId,
        subject_id: m.subjectId,
        exam_type: mapAssessmentToExamType(m.assessment),
        marks_obtained: obtained,
        total_marks: totalMarks,
        percentage: Number(percentage.toFixed(2)),
      };
    });

    const { error: legacyError } = await supabase
      .from("marks")
      .upsert(legacyRows, { onConflict: "student_id,subject_id,exam_type" });

    if (legacyError) {
      throw legacyError;
    }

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
    const modernAssessment = assessmentType || "";
    const legacyExamType = assessmentType ? mapAssessmentToExamType(assessmentType) : "";

    let query = supabase
      .from("marks")
      .select("*")
      .eq("subject_id", subjectId);

    if (assessmentType) {
      query = query.eq("assessment", modernAssessment);
    }

    const { data: modernData, error: modernError } = await query;
    if (!modernError) {
      return { success: true, data: modernData || [] };
    }

    let legacyQuery = supabase
      .from("marks")
      .select("*")
      .eq("subject_id", subjectId);

    if (assessmentType) {
      legacyQuery = legacyQuery.eq("exam_type", legacyExamType);
    }

    const { data: legacyData, error: legacyError } = await legacyQuery;
    if (legacyError) throw legacyError;

    const mapped = (legacyData || []).map((row: any) => ({
      ...row,
      obtained_marks: row.marks_obtained,
      max_marks: row.total_marks,
    }));

    return { success: true, data: mapped };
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
