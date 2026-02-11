import { supabase } from "@/lib/supabase";

/**
 * Simple test to verify data persists in Supabase
 * Creates test users directly in database (bypasses auth rate limits)
 */
export async function createTestUsers() {
  const testUsers = [
    {
      name: "Test Student 1",
      email: "teststudent1@kpt.edu",
      role: "student" as const,
      department: "Computer Science",
      rollNumber: "CS2024001",
    },
    {
      name: "Test Teacher 1",
      email: "testteacher1@kpt.edu",
      role: "teacher" as const,
      department: "Computer Science",
      employeeId: "EMP001",
    },
    {
      name: "Test Admin 1",
      email: "testadmin1@kpt.edu",
      role: "admin" as const,
      department: "Administration",
    },
  ];

  const results = [];

  for (const user of testUsers) {
    try {
      // Generate a fake UUID for testing (in real scenario, would link to auth.users)
      const fakeId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Create profile with fake ID
      const { error: profileError } = await supabase.from("profiles").insert({
        id: fakeId,
        name: user.name,
        email: user.email,
        department: user.department,
      });

      if (profileError) throw new Error(`Profile: ${profileError.message}`);

      // Create role
      const { error: roleError } = await supabase.from("user_roles").insert({
        user_id: fakeId,
        role: user.role,
      });

      if (roleError) throw new Error(`Role: ${roleError.message}`);

      // Create student/teacher record if applicable
      if (user.role === "student") {
        const { error } = await supabase.from("students").insert({
          user_id: fakeId,
          roll_number: user.rollNumber || "N/A",
          semester: 1,
          enrollment_year: new Date().getFullYear(),
          status: "active",
        });
        if (error) throw new Error(`Student: ${error.message}`);
      } else if (user.role === "teacher") {
        const { error } = await supabase.from("teachers").insert({
          user_id: fakeId,
          employee_id: user.employeeId || "N/A",
          status: "active",
        });
        if (error) throw new Error(`Teacher: ${error.message}`);
      }

      results.push({
        email: user.email,
        status: "success",
        message: "Test user created",
      });
    } catch (error) {
      results.push({
        email: user.email,
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return results;
}

/**
 * Verify test users were created in Supabase
 */
export async function verifyTestUsers() {
  try {
    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, name, email, department")
      .filter("email", "like", "%test%");

    if (error) throw error;

    return {
      success: true,
      count: profiles?.length || 0,
      users: profiles || [],
    };
  } catch (error) {
    return {
      success: false,
      count: 0,
      users: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
