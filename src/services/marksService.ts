import { apiFetch } from "@/lib/apiClient";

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
 * Save or update marks for students
 */
export async function saveMarks(marks: MarkEntry[]) {
  try {
    const response = await apiFetch<{ results?: Array<{ success: boolean; studentId: string; error?: string }> }>("/api/teacher/marks", {
      method: "POST",
      body: JSON.stringify({ marks }),
    });

    const failedResults = response.results?.filter((result) => !result.success) || [];
    if (failedResults.length > 0) {
      return {
        success: false,
        error: failedResults.map((result) => result.error || `Failed for student ${result.studentId}`).join(", "),
      };
    }

    return { success: true, data: response };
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
    const url = assessmentType 
      ? `/api/teacher/subjects/${subjectId}/marks?assessment=${encodeURIComponent(assessmentType)}`
      : `/api/teacher/subjects/${subjectId}/marks`;
    
    const response = await apiFetch(url) as { marks: any[] };
    return { success: true, data: response.marks || [] };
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
