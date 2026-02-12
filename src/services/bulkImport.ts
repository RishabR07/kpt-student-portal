import { supabase } from "@/lib/supabase";

export interface CSVUserRecord {
  name: string;
  email: string;
  role: "admin" | "teacher" | "student";
  department?: string;
  rollNumber?: string; // for students
  employeeId?: string; // for teachers
  password: string;
}

export interface BulkImportResult {
  success: number;
  failed: number;
  errors: { row: number; email: string; error: string }[];
}

/**
 * Parse CSV file and return array of user records
 */
export function parseCSV(csvText: string): { data: CSVUserRecord[]; errors: string[] } {
  const lines = csvText.split("\n").filter((line) => line.trim());
  const errors: string[] = [];
  const data: CSVUserRecord[] = [];

  if (lines.length < 2) {
    errors.push("CSV file must contain at least a header row and one data row");
    return { data, errors };
  }

  // Parse header
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const requiredColumns = ["name", "email", "role", "password"];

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
    if (!record.name || !record.email || !record.role || !record.password) {
      errors.push(`Row ${i + 1}: Missing required fields (name, email, role, password)`);
      continue;
    }

    // Validate role
    if (!["admin", "teacher", "student"].includes(record.role.toLowerCase())) {
      errors.push(`Row ${i + 1}: Invalid role. Must be 'admin', 'teacher', or 'student'`);
      continue;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) {
      errors.push(`Row ${i + 1}: Invalid email format: ${record.email}`);
      continue;
    }

    data.push({
      name: record.name,
      email: record.email,
      role: record.role.toLowerCase() as "admin" | "teacher" | "student",
      department: record.department,
      rollNumber: record.rollnumber,
      employeeId: record.employeeid,
      password: record.password,
    });
  }

  return { data, errors };
}

/**
 * Bulk import users to Supabase (profiles/roles only - for users already in auth)
 * This version skips auth creation and works with existing auth users
 */
export async function bulkImportUsersProfilesOnly(users: CSVUserRecord[]): Promise<BulkImportResult> {
  const result: BulkImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  for (let i = 0; i < users.length; i++) {
    const user = users[i];

    try {
      // Fetch the auth user by email (user must already exist in auth)
      const { data: authUsers, error: fetchError } = await supabase.auth.admin.listUsers() as any;

      if (fetchError) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: "Cannot fetch users - you may need to create auth users manually first",
        });
        continue;
      }

      const authUser = authUsers?.users.find((u) => u.email === user.email);

      if (!authUser) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: `Auth user not found. Create ${user.email} in Supabase Auth first.`,
        });
        continue;
      }

      const userId = authUser.id;

      // 2. Create profile
      const { error: profileError } = await supabase.from("profiles").insert({
        id: userId,
        name: user.name,
        email: user.email,
        department: user.department,
      });

      if (profileError) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: `Profile creation failed: ${profileError.message}`,
        });
        continue;
      }

      // 3. Create user role
      const { error: roleError } = await supabase.from("user_roles").insert({
        user_id: userId,
        role: user.role,
      });

      if (roleError) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: `Role assignment failed: ${roleError.message}`,
        });
        continue;
      }

      // 4. Create role-specific record
      if (user.role === "student" && user.rollNumber) {
        await supabase.from("students").insert({
          user_id: userId,
          roll_number: user.rollNumber,
          semester: 1,
          enrollment_year: new Date().getFullYear(),
          status: "active",
        });
      } else if (user.role === "teacher" && user.employeeId) {
        await supabase.from("teachers").insert({
          user_id: userId,
          employee_id: user.employeeId,
          status: "active",
        });
      }

      result.success++;
    } catch (error) {
      result.failed++;
      result.errors.push({
        row: i + 2,
        email: user.email,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return result;
}

/**
 * Bulk import users to Supabase (with auth creation - may hit rate limits on free tier)
 */
export async function bulkImportUsers(users: CSVUserRecord[]): Promise<BulkImportResult> {
  const result: BulkImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  // Delay between requests to avoid rate limiting (Supabase free tier limit)
  const delayMs = 3000; // 3 seconds between users

  for (let i = 0; i < users.length; i++) {
    const user = users[i];

    try {
      // Add delay between requests to avoid rate limiting
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      // 1. Create auth user using signUp (works with anon key)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: user.email,
        password: user.password,
      });

      if (authError || !authData.user) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: authError?.message || "Failed to create auth user",
        });
        continue;
      }

      const userId = authData.user.id;

      // 2. Create profile - Use a simpler upsert approach
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          id: userId,
          name: user.name,
          email: user.email,
          department: user.department,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });

      if (profileError) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: `Profile creation failed: ${profileError.message}`,
        });
        continue;
      }

      // 3. Create user role
      const { error: roleError } = await supabase
        .from("user_roles")
        .upsert({
          user_id: userId,
          role: user.role,
        }, { onConflict: 'user_id' });

      if (roleError) {
        result.failed++;
        result.errors.push({
          row: i + 2,
          email: user.email,
          error: `Role assignment failed: ${roleError.message}`,
        });
        continue;
      }

      // 4. Create role-specific record
      if (user.role === "student" && user.rollNumber) {
        const { error: studentError } = await supabase
          .from("students")
          .insert({
            user_id: userId,
            roll_number: user.rollNumber,
            semester: 1,
            enrollment_year: new Date().getFullYear(),
            status: "active",
          });
        
        if (studentError) {
          console.warn("Warning: Could not create student record:", studentError);
        }
      } else if (user.role === "teacher" && user.employeeId) {
        const { error: teacherError } = await supabase
          .from("teachers")
          .insert({
            user_id: userId,
            employee_id: user.employeeId,
            status: "active",
          });
        
        if (teacherError) {
          console.warn("Warning: Could not create teacher record:", teacherError);
        }
      }

      result.success++;
    } catch (error) {
      result.failed++;
      result.errors.push({
        row: i + 2,
        email: user.email,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return result;
}
