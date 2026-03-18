import { apiFetch, isApiMode } from "@/lib/apiClient";
import { supabase, supabaseAdmin, SUPABASE_URL } from "@/lib/supabase";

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
  const normalizeDate = (value: string): string | null => {
    const input = value.trim();
    if (!input) return null;

    // Already ISO-like date
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
      return input;
    }

    // dd-mm-yyyy or dd/mm/yyyy
    const dmyMatch = input.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, "0");
      const month = dmyMatch[2].padStart(2, "0");
      const year = dmyMatch[3];
      const iso = `${year}-${month}-${day}`;
      const parsed = new Date(`${iso}T00:00:00Z`);
      if (!Number.isNaN(parsed.getTime())) return iso;
      return null;
    }

    // Last fallback: Date parser for other valid formats
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split("T")[0];
    }

    return null;
  };

  const detectDelimiter = (line: string): string => {
    const tabCount = (line.match(/\t/g) || []).length;
    const commaCount = (line.match(/,/g) || []).length;
    const semicolonCount = (line.match(/;/g) || []).length;
    if (tabCount >= commaCount && tabCount >= semicolonCount && tabCount > 0) return "\t";
    if (semicolonCount > commaCount && semicolonCount > 0) return ";";
    return ",";
  };

  const lines = csvText
    .replace(/\r/g, "")
    .split("\n")
    .map((line, index) => ({ text: line.trim(), sourceLine: index + 1 }))
    .filter((line) => line.text && !line.text.startsWith("#"));
  const errors: string[] = [];
  const data: StudentEnrollmentData[] = [];

  if (lines.length < 2) {
    errors.push("CSV file must contain at least a header row and one data row");
    return { data, errors };
  }

  // Parse header
  const delimiter = detectDelimiter(lines[0].text);
  const headers = lines[0].text.split(delimiter).map((h) => h.trim().toLowerCase().replace(/^\uFEFF/, ""));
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
    const values = lines[i].text.split(delimiter).map((v) => v.trim());
    const record: Record<string, string> = {};

    headers.forEach((header, index) => {
      record[header] = values[index] || "";
    });

    // Validate required fields
    const studentEmail = record.studentemail || record.email;
    if (!studentEmail || !record.subjectcode) {
      errors.push(`Row ${lines[i].sourceLine}: Missing required fields (studentEmail, subjectCode)`);
      continue;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      errors.push(`Row ${lines[i].sourceLine}: Invalid email format: ${studentEmail}`);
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

    const normalizedDate = normalizeDate(record.enrollmentdate || "");
    if (record.enrollmentdate && !normalizedDate) {
      errors.push(`Row ${lines[i].sourceLine}: Invalid enrollmentDate format: ${record.enrollmentdate}`);
      continue;
    }

    data.push({
      studentEmail: studentEmail,
      subjectCode: record.subjectcode,
      enrollmentDate: normalizedDate || new Date().toISOString().split('T')[0],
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

function looksLikeAlreadyExistsError(message: string): boolean {
  const value = message.toLowerCase();
  return value.includes("already") && (value.includes("registered") || value.includes("exists"));
}

async function createStudentsViaAdminClient(
  students: Array<{
    name: string;
    email: string;
    password?: string;
    department?: string;
    rollNumber?: string;
    semester?: number;
  }>
): Promise<{ success: boolean; results: Array<{ email: string; success: boolean; userId?: string; error?: string }> }> {
  if (!supabaseAdmin) {
    return { success: false, results: students.map((s) => ({ email: s.email, success: false, error: "Admin client not available" })) };
  }

  const results: Array<{ email: string; success: boolean; userId?: string; error?: string }> = [];

  for (const student of students) {
    const normalizedEmail = student.email.trim().toLowerCase();
    try {
      let resolvedUserId: string | null = null;

      const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password: student.password || Math.random().toString(36).slice(-8),
        email_confirm: true,
        user_metadata: { name: student.name, role: "student" },
      });

      if (authError) {
        if (looksLikeAlreadyExistsError(authError.message || "")) {
          const { data: existingProfile } = await supabaseAdmin
            .from("profiles")
            .select("id")
            .eq("email", normalizedEmail)
            .maybeSingle();
          resolvedUserId = existingProfile?.id || null;
        }

        if (!resolvedUserId) {
          results.push({
            email: normalizedEmail,
            success: false,
            error: `User creation failed: ${authError.message || "Unknown error"}`,
          });
          continue;
        }
      } else {
        resolvedUserId = authUser.user?.id || null;
      }

      if (!resolvedUserId) {
        results.push({
          email: normalizedEmail,
          success: false,
          error: "User creation failed: Unable to resolve user id",
        });
        continue;
      }

      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .upsert(
          {
            id: resolvedUserId,
            name: student.name,
            email: normalizedEmail,
            department: student.department || "General",
          },
          { onConflict: "id" }
        );
      if (profileError) {
        results.push({ email: normalizedEmail, success: false, error: `Profile creation failed: ${profileError.message}` });
        continue;
      }

      const { data: existingRole } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("user_id", resolvedUserId)
        .maybeSingle();
      const { error: roleError } = existingRole
        ? await supabaseAdmin.from("user_roles").update({ role: "student" }).eq("user_id", resolvedUserId)
        : await supabaseAdmin.from("user_roles").insert({ user_id: resolvedUserId, role: "student" });
      if (roleError) {
        results.push({ email: normalizedEmail, success: false, error: `Role assignment failed: ${roleError.message}` });
        continue;
      }

      const { data: existingStudent } = await supabaseAdmin
        .from("students")
        .select("id")
        .eq("user_id", resolvedUserId)
        .maybeSingle();
      const { error: studentError } = existingStudent
        ? await supabaseAdmin
            .from("students")
            .update({
              roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
              semester: student.semester || 1,
              enrollment_year: new Date().getFullYear(),
            })
            .eq("id", existingStudent.id)
        : await supabaseAdmin.from("students").insert({
            user_id: resolvedUserId,
            roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
            semester: student.semester || 1,
            enrollment_year: new Date().getFullYear(),
          });
      if (studentError) {
        results.push({ email: normalizedEmail, success: false, error: `Student record creation failed: ${studentError.message}` });
        continue;
      }

      results.push({ email: normalizedEmail, success: true, userId: resolvedUserId });
    } catch (error) {
      results.push({
        email: normalizedEmail,
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return { success: true, results };
}

/**
 * Bulk enroll students in a subject
 * Creates new users using edge function, then enrolls them
 */
export async function bulkEnrollStudents(
  subjectId: string,
  enrollments: StudentEnrollmentData[]
): Promise<EnrollmentResult> {
  if (isApiMode) {
    const response = await apiFetch<EnrollmentResult>(`/api/teacher/subjects/${subjectId}/bulk-enroll`, {
      method: "POST",
      body: JSON.stringify({ enrollments }),
    });
    return {
      success: Number(response?.success || 0),
      failed: Number(response?.failed || 0),
      errors: Array.isArray(response?.errors) ? response.errors : [],
    };
  }

  const result: EnrollmentResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  try {
    // Get current session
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

    // Get current teacher
    const { data: teacherData } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", session.user.id)
      .maybeSingle();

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

    // Step 1: Create users using edge function
    const usersToCreate = enrollments.map(e => ({
      name: e.studentEmail.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase()),
      email: e.studentEmail.trim().toLowerCase(),
      password: Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8).toUpperCase(),
      role: "student",
      department: "General",
      rollNumber: `AUTO${Date.now().toString().slice(-6)}${Math.random().toString(36).substr(2, 3).toUpperCase()}`,
      semester: 1
    }));

    let createResult: { success: boolean; results: Array<{ email: string; success: boolean; userId?: string; error?: string }>; error?: string };
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/bulk-create-students`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ students: usersToCreate }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        const fallbackResult = await createStudentsViaAdminClient(usersToCreate);
        if (fallbackResult.success) {
          createResult = fallbackResult;
        } else {
          return {
            success: 0,
            failed: enrollments.length,
            errors: enrollments.map((e, i) => ({
              row: i + 2,
              email: e.studentEmail,
              subject: e.subjectCode,
              error: `Edge function failed (${response.status}): ${errorText}`,
            })),
          };
        }
      } else {
        createResult = await response.json();
      }
    } catch (fetchError) {
      const fallbackResult = await createStudentsViaAdminClient(usersToCreate);
      if (fallbackResult.success) {
        createResult = fallbackResult;
      } else {
        return {
          success: 0,
          failed: enrollments.length,
          errors: enrollments.map((e, i) => ({
            row: i + 2,
            email: e.studentEmail,
            subject: e.subjectCode,
            error: fetchError instanceof Error ? fetchError.message : "Failed to call bulk-create-students",
          })),
        };
      }
    }

    if (!createResult.success) {
      return {
        success: 0,
        failed: enrollments.length,
        errors: enrollments.map((e, i) => ({
          row: i + 2,
          email: e.studentEmail,
          subject: e.subjectCode,
          error: `User creation failed: ${createResult.error || 'Unknown error'}`,
        })),
      };
    }

    const createdResults: Array<{
      email: string;
      success: boolean;
      userId?: string;
      error?: string;
    }> = Array.isArray(createResult?.results) ? createResult.results : [];

    // Step 2: Enroll created/existing students in subjects
    for (let i = 0; i < enrollments.length; i++) {
      const enrollment = enrollments[i];
      const normalizedEmail = enrollment.studentEmail.trim().toLowerCase();
      const userCreateResult = createdResults.find((r) => String(r.email || "").trim().toLowerCase() === normalizedEmail);
      let resolvedUserId = userCreateResult?.success ? userCreateResult.userId : undefined;

      if (!resolvedUserId) {
        // Fallback for users that already exist or when create response couldn't map this row.
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("id")
          .ilike("email", normalizedEmail)
          .maybeSingle();

        resolvedUserId = existingProfile?.id;
      }

      if (!resolvedUserId) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: enrollment.studentEmail,
          subject: enrollment.subjectCode,
          error: userCreateResult?.error || `User not found: ${enrollment.studentEmail}. Please ask the admin to create this user first, or use the Admin Panel > User Management > Add User feature to create new students before enrolling them.`,
        });
        continue;
      }

      try {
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

        // Get student record for the created user
        const { data: studentRecord } = await supabase
          .from("students")
          .select("id")
          .eq("user_id", resolvedUserId)
          .maybeSingle();

        if (!studentRecord) {
          result.failed++;
          result.errors.push({
            row: i + 2,
            email: enrollment.studentEmail,
            subject: enrollment.subjectCode,
            error: "Student record not found after user creation",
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

/**
 * Enroll a single student in a subject
 * Handles students with or without student records
 */
export async function enrollStudent(
  studentEmail: string,
  subjectId: string,
  status: "enrolled" | "dropped" | "completed" = "enrolled"
): Promise<{ success: boolean; error?: string }> {
  // Use API mode if configured
  if (isApiMode) {
    try {
      const response = await apiFetch<{ success: boolean; message?: string; error?: string }>(
        `/api/teacher/subjects/${subjectId}/enroll-student`,
        {
          method: "POST",
          body: JSON.stringify({ studentEmail, status }),
        }
      );
      if (response.success) {
        return { success: true };
      }
      return { success: false, error: response.error || "Failed to enroll student" };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Failed to enroll student" };
    }
  }

  // Fallback to Supabase
  try {
    const normalizedEmail = studentEmail.trim().toLowerCase();

    // Get student profile
    const { data: studentProfile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (profileError || !studentProfile) {
      return { 
        success: false, 
        error: `Student not found: ${normalizedEmail}. Please ask the admin to create this user first using Admin Panel > User Management > Add User feature.` 
      };
    }

    // Check if user has student role
    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", studentProfile.id)
      .maybeSingle();

    if (!userRole || userRole.role !== "student") {
      return { success: false, error: "User is not registered as a student" };
    }

    // Try to get student record (may not exist yet)
    const { data: studentRecord } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", studentProfile.id)
      .maybeSingle();

    // If no student record exists, create one
    let finalStudentRecord = studentRecord;
    if (!studentRecord) {
      const { data: newStudentRecord, error: createStudentError } = await supabase
        .from("students")
        .insert({
          user_id: studentProfile.id,
          roll_number: `AUTO${Date.now().toString().slice(-6)}`,
          semester: 1,
          enrollment_year: new Date().getFullYear(),
        })
        .select("id")
        .maybeSingle();

      if (createStudentError) {
        return { success: false, error: `Failed to create student record: ${createStudentError.message}. This may happen if the user profile is incomplete. Please contact admin to ensure the user is properly set up in the system.` };
      }

      finalStudentRecord = newStudentRecord;
    }

    if (!finalStudentRecord) {
      return { success: false, error: "Student record could not be created or found" };
    }

    // Check if already enrolled
    const { data: existingEnrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("student_id", finalStudentRecord.id)
      .eq("subject_id", subjectId)
      .maybeSingle();

    if (existingEnrollment) {
      return { success: false, error: "Student already enrolled in this subject" };
    }

    // Create enrollment
    const { error: enrollError } = await supabase.from("enrollments").insert({
      student_id: finalStudentRecord.id,
      subject_id: subjectId,
      enrollment_date: new Date().toISOString().split('T')[0],
      status: status,
    });

    if (enrollError) {
      return { success: false, error: `Enrollment failed: ${enrollError.message}` };
    }

    return { success: true };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Enrollment failed" 
    };
  }
}

export async function createAndEnrollSingleStudent(
  student: {
    name: string;
    email: string;
    department?: string;
    rollNumber?: string;
    semester?: number;
  },
  subjectId: string
): Promise<{ success: boolean; error?: string }> {
  // Use API mode if configured
  if (isApiMode) {
    try {
      const response = await apiFetch<{ success: boolean; message?: string; error?: string }>(
        `/api/teacher/subjects/${subjectId}/create-and-enroll`,
        {
          method: "POST",
          body: JSON.stringify(student),
        }
      );
      if (response.success) {
        return { success: true };
      }
      return { success: false, error: response.error || "Failed to create and enroll student" };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Failed to create and enroll student" };
    }
  }

  // Fallback to Supabase
  const createViaAdminClient = async (): Promise<{ success: boolean; error?: string }> => {
    if (!supabaseAdmin) {
      return { success: false, error: "Admin client not available" };
    }

    const normalizedEmail = student.email.trim().toLowerCase();
    const normalizedName = student.name.trim();
    let userId: string | null = null;

    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (existingProfile?.id) {
      userId = existingProfile.id;
    } else {
      const tempPassword = Math.random().toString(36).slice(-8) + "A1!";
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { name: normalizedName, role: "student" },
      });

      if (authError || !authData?.user?.id) {
        return { success: false, error: `User creation failed: ${authError?.message || "Unknown error"}` };
      }
      userId = authData.user.id;
    }

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: userId,
        name: normalizedName,
        email: normalizedEmail,
        department: student.department || "General",
      }, { onConflict: "id" });

    if (profileError) {
      return { success: false, error: `Profile creation failed: ${profileError.message}` };
    }

    const { data: existingRole } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    const { error: roleError } = existingRole
      ? await supabaseAdmin.from("user_roles").update({ role: "student" }).eq("user_id", userId)
      : await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "student" });

    if (roleError) {
      return { success: false, error: `Role assignment failed: ${roleError.message}` };
    }

    const { data: existingStudent } = await supabaseAdmin
      .from("students")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    const { error: studentError } = existingStudent
      ? await supabaseAdmin
          .from("students")
          .update({
            roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
            semester: student.semester || 1,
            enrollment_year: new Date().getFullYear(),
          })
          .eq("id", existingStudent.id)
      : await supabaseAdmin
          .from("students")
          .insert({
            user_id: userId,
            roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
            semester: student.semester || 1,
            enrollment_year: new Date().getFullYear(),
          });

    if (studentError) {
      return { success: false, error: `Student record creation failed: ${studentError.message}` };
    }

    const { data: studentRecord } = await supabaseAdmin
      .from("students")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!studentRecord?.id) {
      return { success: false, error: "Student record not found after creation" };
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: teacherData } = await supabaseAdmin
      .from("teachers")
      .select("id")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (!teacherData?.id) {
      return { success: false, error: "Teacher profile not found" };
    }

    const { data: subject } = await supabaseAdmin
      .from("subjects")
      .select("id, teacher_id")
      .eq("id", subjectId)
      .maybeSingle();

    if (!subject?.id) {
      return { success: false, error: "Subject not found" };
    }

    if (subject.teacher_id !== teacherData.id) {
      return { success: false, error: "Subject not found or not your subject" };
    }

    const { data: existingEnrollment } = await supabaseAdmin
      .from("enrollments")
      .select("id")
      .eq("student_id", studentRecord.id)
      .eq("subject_id", subject.id)
      .maybeSingle();

    if (existingEnrollment?.id) {
      return { success: false, error: "Student already enrolled in this subject" };
    }

    const { error: enrollmentError } = await supabaseAdmin
      .from("enrollments")
      .insert({
        student_id: studentRecord.id,
        subject_id: subject.id,
        enrollment_date: new Date().toISOString().split("T")[0],
        status: "enrolled",
      });

    if (enrollmentError) {
      return { success: false, error: `Enrollment failed: ${enrollmentError.message}` };
    }

    return { success: true };
  };

  try {
    const normalizedEmail = student.email.trim().toLowerCase();
    const normalizedName = student.name.trim();

    if (!normalizedEmail || !normalizedName) {
      return { success: false, error: "Name and email are required" };
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return { success: false, error: "Not authenticated" };
    }

    const response = await fetch(`${SUPABASE_URL}/functions/v1/bulk-create-students`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        students: [{
          name: normalizedName,
          email: normalizedEmail,
          department: student.department || "General",
          rollNumber: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
          semester: student.semester || 1,
        }],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const fallbackResult = await createViaAdminClient();
      if (fallbackResult.success) {
        return fallbackResult;
      }
      return {
        success: false,
        error: `User creation failed (${response.status}): ${errorText}. Fallback error: ${fallbackResult.error || "unknown fallback error"}`,
      };
    }

    const createResult = await response.json();
    if (!createResult?.success) {
      return { success: false, error: createResult?.error || "User creation failed" };
    }

    const rowResult = Array.isArray(createResult.results) ? createResult.results[0] : null;
    if (rowResult && !rowResult.success) {
      const fallbackResult = await createViaAdminClient();
      if (fallbackResult.success) {
        return fallbackResult;
      }
      const firstError = rowResult?.error || "User creation failed";
      return { success: false, error: `${firstError}. Fallback error: ${fallbackResult.error || "unknown fallback error"}` };
    }

    return await enrollStudent(normalizedEmail, subjectId);
  } catch (error) {
    if (error instanceof TypeError && error.message.toLowerCase().includes("fetch")) {
      const fallbackResult = await createViaAdminClient();
      if (fallbackResult.success) {
        return fallbackResult;
      }
      return {
        success: false,
        error: `Failed to fetch and fallback failed: ${fallbackResult.error || "unknown fallback error"}`,
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create and enroll student",
    };
  }
}

/**
 * Get all students from profiles table for individual enrollment
 * Includes both students with student records and users with student role
 */
export async function getAvailableStudents(subjectId?: string): Promise<{
  success: boolean;
  students: { id: string; name: string; email: string }[];
  error?: string;
}> {
  // Use API mode if configured
  if (isApiMode && subjectId) {
    try {
      const response = await apiFetch<{ students: Array<{ id: string; name: string; email: string }> }>(
        `/api/teacher/subjects/${subjectId}/available-students`,
        { method: "GET" }
      );
      return { success: true, students: response.students || [] };
    } catch (error) {
      return {
        success: false,
        students: [],
        error: error instanceof Error ? error.message : "Failed to fetch students",
      };
    }
  }

  // Fallback to Supabase
  try {
    // First, get all users with student role
    const { data: studentUsers, error: roleError } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "student");

    if (roleError) {
      throw roleError;
    }

    if (!studentUsers || studentUsers.length === 0) {
      return { success: true, students: [] };
    }

    const userIds = studentUsers.map(u => u.user_id);

    // Get profiles for all student users
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, name, email")
      .in("id", userIds);

    if (profileError) {
      throw profileError;
    }

    const formattedStudents = profiles?.map(profile => ({
      id: profile.id,
      name: profile.name,
      email: profile.email,
    })) || [];

    return { success: true, students: formattedStudents };
  } catch (error) {
    return {
      success: false,
      students: [],
      error: error instanceof Error ? error.message : "Failed to fetch students",
    };
  }
}
