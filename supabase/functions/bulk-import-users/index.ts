import { createClient } from "https://esm.sh/@supabase/supabase-js@2.78.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

type Role = "admin" | "teacher" | "student";

interface ImportUser {
  email: string;
  name: string;
  role: Role;
  department?: string;
  roll_number?: string;
  semester?: number;
  employee_id?: string;
}

interface ImportEnrollment {
  studentEmail: string;
  subjectCode: string;
  enrollmentDate?: string;
  status?: "enrolled" | "dropped" | "completed" | "active" | "inactive";
}

function normalizeEnrollmentStatus(
  status: ImportEnrollment["status"]
): "enrolled" | "dropped" | "completed" {
  const value = String(status || "enrolled").toLowerCase();
  if (value === "active") return "enrolled";
  if (value === "inactive") return "dropped";
  if (value === "dropped" || value === "completed") return value;
  return "enrolled";
}

function looksLikeAlreadyExistsError(message: string): boolean {
  const msg = message.toLowerCase();
  return msg.includes("already been registered") || msg.includes("already exists");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Missing environment variables" }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    const token = authHeader.replace("Bearer ", "");
    
    // Create client with user JWT to validate token
    const supabaseUser = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    const {
      data: { user },
      error: userError,
    } = await supabaseUser.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized or invalid token" }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    const { data: userRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!userRole || !["admin", "teacher"].includes(userRole.role)) {
      return new Response(JSON.stringify({ error: "Insufficient permissions" }), {
        status: 403,
        headers: corsHeaders,
      });
    }

    const body = (await req.json()) || {};
    const users: ImportUser[] = Array.isArray(body.users) ? body.users : [];
    const enrollments: ImportEnrollment[] = Array.isArray(body.enrollments) ? body.enrollments : [];

    let teacherId: string | null = null;
    if (userRole.role === "teacher") {
      const { data: teacher } = await supabaseAdmin
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .single();
      teacherId = teacher?.id || null;
      if (!teacherId) {
        return new Response(JSON.stringify({ error: "Teacher profile not found" }), {
          status: 400,
          headers: corsHeaders,
        });
      }
    }

    const userResults = {
      success: 0,
      failed: 0,
      errors: [] as Array<{ row: number; email: string; error: string }>,
    };

    const emailToUserId = new Map<string, string>();

    for (let i = 0; i < users.length; i++) {
      const row = users[i];
      const email = String(row.email || "").trim().toLowerCase();
      const role = String(row.role || "").trim().toLowerCase() as Role;

      try {
        if (!email || !row.name || !role) {
          throw new Error("Missing required fields: email, name, or role");
        }

        if (!["admin", "teacher", "student"].includes(role)) {
          throw new Error(`Invalid role: ${role}`);
        }

        if (userRole.role === "teacher" && role !== "student") {
          throw new Error("Teachers can only import students");
        }

        let createdUserId: string | null = null;
        const tempPassword = Math.random().toString(36).slice(-8) + "A1!";
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { name: row.name },
        });

        if (authError) {
          if (looksLikeAlreadyExistsError(authError.message)) {
            const { data: existingProfile } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("email", email)
              .maybeSingle();
            if (!existingProfile?.id) {
              throw new Error(`Auth creation failed: ${authError.message}`);
            }
            createdUserId = existingProfile.id;
          } else {
            throw new Error(`Auth creation failed: ${authError.message}`);
          }
        } else {
          createdUserId = authData.user?.id || null;
        }

        if (!createdUserId) {
          throw new Error("User creation failed");
        }

        const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
          {
            id: createdUserId,
            name: row.name,
            email,
            department: row.department || "General",
          },
          { onConflict: "id" }
        );
        if (profileError) throw new Error(`Profile creation failed: ${profileError.message}`);

        const { error: roleError } = await supabaseAdmin.from("user_roles").upsert(
          {
            user_id: createdUserId,
            role,
          },
          { onConflict: "user_id" }
        );
        if (roleError) throw new Error(`Role assignment failed: ${roleError.message}`);

        if (role === "student") {
          const { data: existingStudent } = await supabaseAdmin
            .from("students")
            .select("id")
            .eq("user_id", createdUserId)
            .maybeSingle();

          if (!existingStudent) {
            const { error: studentError } = await supabaseAdmin.from("students").insert({
              user_id: createdUserId,
              roll_number: row.roll_number || `AUTO${String(Date.now()).slice(-6)}${i}`,
              semester: Number(row.semester) || 1,
              enrollment_year: new Date().getFullYear(),
              status: "active",
            });
            if (studentError) throw new Error(`Student record failed: ${studentError.message}`);
          }
        } else if (role === "teacher") {
          const { data: existingTeacher } = await supabaseAdmin
            .from("teachers")
            .select("id")
            .eq("user_id", createdUserId)
            .maybeSingle();

          if (!existingTeacher) {
            const { error: teacherError } = await supabaseAdmin.from("teachers").insert({
              user_id: createdUserId,
              employee_id: row.employee_id || `EMP${String(Date.now()).slice(-6)}${i}`,
              status: "active",
            });
            if (teacherError) throw new Error(`Teacher record failed: ${teacherError.message}`);
          }
        }

        emailToUserId.set(email, createdUserId);
        userResults.success++;
      } catch (error) {
        userResults.failed++;
        userResults.errors.push({
          row: i + 1,
          email,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    // Backward-compatible behavior: if no enrollment payload, return user import result.
    if (enrollments.length === 0) {
      return new Response(JSON.stringify(userResults), {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      });
    }

    const enrollmentResults = {
      success: 0,
      failed: 0,
      errors: [] as Array<{ row: number; email: string; subject: string; error: string }>,
    };

    for (let i = 0; i < enrollments.length; i++) {
      const row = enrollments[i];
      const email = String(row.studentEmail || "").trim().toLowerCase();
      const subjectCode = String(row.subjectCode || "").trim();

      try {
        if (!email || !subjectCode) {
          throw new Error("Missing required fields (studentEmail, subjectCode)");
        }

        let userId = emailToUserId.get(email) || null;
        if (!userId) {
          const { data: profile } = await supabaseAdmin
            .from("profiles")
            .select("id")
            .eq("email", email)
            .maybeSingle();
          userId = profile?.id || null;
        }
        if (!userId) throw new Error("Student user not found");

        const { data: student } = await supabaseAdmin
          .from("students")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();
        if (!student?.id) throw new Error("Student record not found");

        const { data: subject } = await supabaseAdmin
          .from("subjects")
          .select("id, teacher_id")
          .eq("code", subjectCode)
          .maybeSingle();

        if (!subject?.id) throw new Error("Subject not found");
        if (userRole.role === "teacher" && subject.teacher_id !== teacherId) {
          throw new Error("Subject not found or not your subject");
        }

        const { data: existingEnrollment } = await supabaseAdmin
          .from("enrollments")
          .select("id")
          .eq("student_id", student.id)
          .eq("subject_id", subject.id)
          .maybeSingle();

        if (!existingEnrollment) {
          const { error: enrollError } = await supabaseAdmin.from("enrollments").insert({
            student_id: student.id,
            subject_id: subject.id,
            enrollment_date: row.enrollmentDate || new Date().toISOString(),
            status: normalizeEnrollmentStatus(row.status),
          });
          if (enrollError) throw new Error(`Enrollment failed: ${enrollError.message}`);
        }

        enrollmentResults.success++;
      } catch (error) {
        enrollmentResults.failed++;
        enrollmentResults.errors.push({
          row: i + 2,
          email,
          subject: subjectCode,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return new Response(
      JSON.stringify({
        mode: "enrollments",
        success: enrollmentResults.success,
        failed: enrollmentResults.failed,
        errors: enrollmentResults.errors,
        userImport: userResults,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: corsHeaders }
    );
  }
});

