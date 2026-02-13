import { supabase } from "@/lib/supabase";

import { SUPABASE_URL } from "@/lib/supabase";

export interface StudentEnrollmentData {
  studentEmail: string;
  subjectCode: string;
  enrollmentDate?: string;
  status?: "enrolled" | "dropped" | "completed";
}

/**
 * Parse CSV for student enrollments
 * Format: studentEmail (or email), subjectCode, enrollmentDate (optional), status (optional)
 */
export function parseEnrollmentCSV(csvText: string): {
  data: StudentEnrollmentData[];
  errors: string[];
} {
  const lines = csvText.split("\n").filter((line) => line.trim());
  const errors: string[] = [];
  const data: StudentEnrollmentData[] = [];

  if (lines.length < 2) {
    errors.push("CSV file must contain at least a header row and one data row");
    return { data, errors };
  }

  // Parse header
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const hasStudentEmail = headers.includes("studentemail") || headers.includes("email");
  const hasSubjectCode = headers.includes("subjectcode");

  if (!hasStudentEmail) {
    errors.push("Missing required column: studentEmail (or email)");
    return { data, errors };
  }

  if (!hasSubjectCode) {
    errors.push("Missing required column: subjectCode");
    return { data, errors };
  }

  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;

    const values = lines[i].split(",").map((v) => v.trim());
    const record: Record<string, string> = {};

    headers.forEach((header, index) => {
      record[header] = values[index] || "";
    });

    // Validate required fields
    const studentEmail = record.studentemail || record.email;
    if (!studentEmail || !record.subjectcode) {
      errors.push(`Row ${i + 1}: Missing required fields (studentEmail, subjectCode)`);
      continue;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      errors.push(`Row ${i + 1}: Invalid email format: ${studentEmail}`);
      continue;
    }

    const normalizedStatus = (record.status || "").toLowerCase();
    const statusMap: Record<string, "enrolled" | "dropped" | "completed"> = {
      active: "enrolled",
      inactive: "dropped",
      enrolled: "enrolled",
      dropped: "dropped",
      completed: "completed",
    };

    data.push({
      studentEmail: studentEmail,
      subjectCode: record.subjectcode,
      enrollmentDate: record.enrollmentdate || new Date().toISOString(),
      status: statusMap[normalizedStatus] || "enrolled",
    });
  }

  return { data, errors };
}

export interface EnrollmentResult {
  success: number;
  failed: number;
  errors: {
    row: number;
    email: string;
    subject: string;
    error: string;
  }[];
}

/**
 * Bulk enroll students in a subject
 * Uses same simple approach as admin dashboard
 */
export async function bulkEnrollStudents(
  enrollments: StudentEnrollmentData[]
): Promise<EnrollmentResult> {
  const result: EnrollmentResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  try {
    // Get current session (same as admin dashboard)
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return {
        success: 0,
        failed: enrollments.length,
        errors: enrollments.map((e, i) => ({
          row: i + 2,
          email: e.studentEmail,
          subject: e.subjectCode,
          error: "Not authenticated",
        })),
      };
    }

    // Convert enrollments to user format (same as admin dashboard)
    const csvData = enrollments.map(e => ({
      name: e.studentEmail.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase()),
      email: e.studentEmail,
      role: "student",
      department: "General",
      roll_number: `AUTO${String(Date.now()).slice(-6)}${Math.random().toString(36).substr(2, 3).toUpperCase()}`,
      semester: 1
    }));

    // Call edge function exactly like admin dashboard
    const response = await fetch(`${SUPABASE_URL}/functions/v1/bulk-import-users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ users: csvData }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || 'Bulk import failed');
    }

    const importResult = await response.json();

    // Now enroll the created students in the subject
    for (let i = 0; i < enrollments.length; i++) {
      const enrollment = enrollments[i];
      
      try {
        // Get created student profile
        const { data: studentProfile } = await supabase
          .from("profiles")
          .select("id")
          .eq("email", enrollment.studentEmail)
          .maybeSingle();

        if (!studentProfile) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Student profile not found after creation",
          });
          continue;
        }

        // Get student record
        const { data: studentRecord } = await supabase
          .from("students")
          .select("id")
          .eq("user_id", studentProfile.id)
          .maybeSingle();

        if (!studentRecord) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Student record not found",
          });
          continue;
        }

        // Get current teacher
        const { data: teacherData } = await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (!teacherData) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Teacher profile not found",
          });
          continue;
        }

        // Get subject
        const { data: subject } = await supabase
          .from("subjects")
          .select("id")
          .eq("code", enrollment.subjectCode)
          .eq("teacher_id", teacherData.id)
          .maybeSingle();

        if (!subject) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Subject not found or not your subject",
          });
          continue;
        }

        // Check if already enrolled
        const { data: existingEnrollment } = await supabase
          .from("enrollments")
          .select("id")
          .eq("student_id", studentRecord.id)
          .eq("subject_id", subject.id)
          .maybeSingle();

        if (existingEnrollment) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Student already enrolled in this subject",
          });
          continue;
        }

        // Create enrollment
        const { error: enrollError } = await supabase.from("enrollments").insert({
          student_id: studentRecord.id,
          subject_id: subject.id,
          enrollment_date: enrollment.enrollmentDate || new Date().toISOString().split('T')[0],
          status: enrollment.status || "enrolled",
        });

        if (enrollError) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: `Enrollment failed: ${enrollError.message}`,
          });
          continue;
        }

        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: enrollment.studentEmail,
          subject: enrollment.subjectCode,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

  } catch (error) {
    return {
      success: 0,
      failed: enrollments.length,
      errors: enrollments.map((e, i) => ({
        row: i + 2,
        email: e.studentEmail,
        subject: e.subjectCode,
        error: error instanceof Error ? error.message : "Bulk enrollment failed",
      })),
    };
  }

  return result;
}
