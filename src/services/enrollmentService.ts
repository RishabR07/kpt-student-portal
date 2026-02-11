import { supabase } from "@/lib/supabase";

export interface StudentEnrollmentData {
  studentEmail: string;
  subjectCode: string;
  enrollmentDate?: string;
  status?: 'active' | 'inactive';
}

/**
 * Parse CSV for student enrollments
 * Format: studentEmail, subjectCode, enrollmentDate (optional), status (optional)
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
  const requiredColumns = ["studentemail", "subjectcode"];

  const missingColumns = requiredColumns.filter((col) => !headers.includes(col));
  if (missingColumns.length > 0) {
    errors.push(`Missing required columns: ${missingColumns.join(", ")}`);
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
    if (!record.studentemail || !record.subjectcode) {
      errors.push(`Row ${i + 1}: Missing required fields (studentEmail, subjectCode)`);
      continue;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.studentemail)) {
      errors.push(`Row ${i + 1}: Invalid email format: ${record.studentemail}`);
      continue;
    }

    data.push({
      studentEmail: record.studentemail,
      subjectCode: record.subjectcode,
      enrollmentDate: record.enrollmentdate || new Date().toISOString(),
      status: (record.status as 'active' | 'inactive') || 'active',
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
 * Only allows enrolling in teacher's own subjects
 */
export async function bulkEnrollStudents(
  enrollments: StudentEnrollmentData[]
): Promise<EnrollmentResult> {
  const result: EnrollmentResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  // Get current teacher's ID
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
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

  const { data: teacherData } = await supabase
    .from("teachers")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!teacherData) {
    return {
      success: 0,
      failed: enrollments.length,
      errors: enrollments.map((e, i) => ({
        row: i + 2,
        email: e.studentEmail,
        subject: e.subjectCode,
        error: "Teacher profile not found",
      })),
    };
  }

  for (let i = 0; i < enrollments.length; i++) {
    const enrollment = enrollments[i];

    try {
      // 1. Get student by email
      const { data: studentProfile, error: studentError } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", enrollment.studentEmail)
        .single();

      if (studentError || !studentProfile) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: enrollment.studentEmail,
          subject: enrollment.subjectCode,
          error: "Student profile not found",
        });
        continue;
      }

      // 2. Get student record
      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("user_id", studentProfile.id)
        .single();

      if (!student) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: enrollment.studentEmail,
          subject: enrollment.subjectCode,
          error: "Student record not found",
        });
        continue;
      }

      // 3. Get subject by code (must be teacher's subject)
      const { data: subject, error: subjectError } = await supabase
        .from("subjects")
        .select("id")
        .eq("code", enrollment.subjectCode)
        .eq("teacher_id", teacherData.id)
        .single();

      if (subjectError || !subject) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: enrollment.studentEmail,
          subject: enrollment.subjectCode,
          error: "Subject not found or not your subject",
        });
        continue;
      }

      // 4. Check if already enrolled
      const { data: existingEnrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("student_id", student.id)
        .eq("subject_id", subject.id)
        .single();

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

      // 5. Create enrollment
      const { error: enrollError } = await supabase.from("enrollments").insert({
        student_id: student.id,
        subject_id: subject.id,
        enrollment_date: enrollment.enrollmentDate,
        status: enrollment.status || "active",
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

  return result;
}
