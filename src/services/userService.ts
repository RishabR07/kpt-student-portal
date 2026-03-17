import { supabase } from "@/lib/supabase";
import { apiFetch, isApiMode } from "@/lib/apiClient";

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  department: string;
  created_at: string;
  roll_number?: string;
  semester?: number;
  employee_id?: string;
}

export interface CreateUserData {
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  department?: string;
  roll_number?: string;
  semester?: string;
  employee_id?: string;
}

export interface UpdateUserData {
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  department?: string;
  roll_number?: string;
  semester?: string;
  employee_id?: string;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: { row: number; email: string; error: string }[];
}

export async function getUsers(search?: string, role?: string): Promise<{
  success: boolean;
  users?: User[];
  error?: string;
}> {
  try {
    if (isApiMode) {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (role) params.append('role', role);
      
      const result = await apiFetch<{ users: User[] }>(
        `/api/admin/users?${params.toString()}`,
        { method: "GET" }
      );
      return { success: true, users: result.users };
    }

    // Fallback to Supabase
    let query = supabase
      .from("profiles")
      .select(`
        id,
        name,
        email,
        department,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
    }

    const { data: profiles, error } = await query;

    if (error) {
      console.error('Error loading profiles:', error);
      throw error;
    }

    // Get roles
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, role");

    const roleMap = roles?.reduce((acc, r) => {
      acc[r.user_id] = r.role;
      return acc;
    }, {} as Record<string, string>) || {};

    const allUsers = (profiles || []).map((profile) => ({
      id: profile.id,
      name: profile.name || 'Unknown',
      email: profile.email,
      role: (roleMap[profile.id] || "student") as 'admin' | 'teacher' | 'student',
      department: profile.department || 'Not specified',
      created_at: profile.created_at,
    }));

    // Filter by role if specified
    const filteredUsers = role ? allUsers.filter(u => u.role === role) : allUsers;

    return { success: true, users: filteredUsers };
  } catch (error) {
    console.error('Error fetching users:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch users'
    };
  }
}

export async function createUser(userData: CreateUserData): Promise<{
  success: boolean;
  user?: User;
  tempPassword?: string;
  error?: string;
}> {
  try {
    if (isApiMode) {
      const result = await apiFetch<{ success: boolean; user: User; tempPassword: string }>(
        "/api/admin/users",
        {
          method: "POST",
          body: JSON.stringify(userData),
        }
      );
      return { success: true, user: result.user, tempPassword: result.tempPassword };
    }

    // Fallback to Supabase - requires supabaseAdmin
    const { supabaseAdmin } = await import("@/lib/supabase");
    
    if (!supabaseAdmin) {
      throw new Error('Service role client not available. Please check configuration.');
    }

    const tempPassword = Math.random().toString(36).slice(-8) + "A1!";

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: userData.email,
      password: tempPassword,
      email_confirm: true,
    });

    if (authError) throw new Error(`Auth creation failed: ${authError.message}`);
    if (!authData.user) throw new Error('Failed to create auth user');

    const userId = authData.user.id;

    // Create profile
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: userId,
        name: userData.name,
        email: userData.email,
        department: userData.department || null,
      });

    if (profileError) throw new Error(`Profile creation failed: ${profileError.message}`);

    // Create role
    const { error: roleError } = await supabase
      .from("user_roles")
      .insert({
        user_id: userId,
        role: userData.role.toLowerCase(),
      });

    if (roleError) throw new Error(`Role assignment failed: ${roleError.message}`);

    // Create role-specific records
    if (userData.role.toLowerCase() === 'student') {
      const { error: studentError } = await supabase
        .from("students")
        .insert({
          user_id: userId,
          roll_number: userData.roll_number,
          semester: userData.semester ? parseInt(userData.semester) : null,
          enrollment_year: new Date().getFullYear(),
        });

      if (studentError) throw new Error(`Student record creation failed: ${studentError.message}`);
    } else if (userData.role.toLowerCase() === 'teacher') {
      const { error: teacherError } = await supabase
        .from("teachers")
        .insert({
          user_id: userId,
          employee_id: userData.employee_id,
        });

      if (teacherError) throw new Error(`Teacher record creation failed: ${teacherError.message}`);
    }

    return {
      success: true,
      user: {
        id: userId,
        name: userData.name,
        email: userData.email,
        role: userData.role,
        department: userData.department || 'Not specified',
        created_at: new Date().toISOString(),
      },
      tempPassword
    };
  } catch (error) {
    console.error('Error creating user:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create user'
    };
  }
}

export async function updateUser(userId: string, userData: UpdateUserData): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (isApiMode) {
      await apiFetch(
        `/api/admin/users/${userId}`,
        {
          method: "PUT",
          body: JSON.stringify(userData),
        }
      );
      return { success: true };
    }

    // Fallback to Supabase
    // Update profile
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        name: userData.name,
        email: userData.email,
        department: userData.department || null,
      })
      .eq("id", userId);

    if (profileError) throw new Error(`Profile update failed: ${profileError.message}`);

    // Update role
    const { error: roleError } = await supabase
      .from("user_roles")
      .update({ role: userData.role.toLowerCase() })
      .eq("user_id", userId);

    if (roleError) throw new Error(`Role update failed: ${roleError.message}`);

    // Update role-specific records
    if (userData.role.toLowerCase() === 'student') {
      const { error: studentError } = await supabase
        .from("students")
        .update({
          roll_number: userData.roll_number,
          semester: userData.semester ? parseInt(userData.semester) : null,
        })
        .eq("user_id", userId);

      if (studentError) throw new Error(`Student record update failed: ${studentError.message}`);
    } else if (userData.role.toLowerCase() === 'teacher') {
      const { error: teacherError } = await supabase
        .from("teachers")
        .update({
          employee_id: userData.employee_id,
        })
        .eq("user_id", userId);

      if (teacherError) throw new Error(`Teacher record update failed: ${teacherError.message}`);
    }

    return { success: true };
  } catch (error) {
    console.error('Error updating user:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update user'
    };
  }
}

export async function deleteUser(userId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (isApiMode) {
      await apiFetch(
        `/api/admin/users/${userId}`,
        { method: "DELETE" }
      );
      return { success: true };
    }

    // Fallback to Supabase - requires supabaseAdmin for auth deletion
    const { supabaseAdmin } = await import("@/lib/supabase");
    
    if (!supabaseAdmin) {
      throw new Error('Service role client not available. Please check configuration.');
    }

    // Delete role-specific records first
    await supabase.from("students").delete().eq("user_id", userId);
    await supabase.from("teachers").delete().eq("user_id", userId);
    await supabase.from("user_roles").delete().eq("user_id", userId);
    await supabase.from("profiles").delete().eq("id", userId);

    // Delete auth user
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) {
      console.warn('Auth deletion warning:', authError.message);
    }

    return { success: true };
  } catch (error) {
    console.error('Error deleting user:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete user'
    };
  }
}

export async function resetUserPassword(userId: string): Promise<{
  success: boolean;
  tempPassword?: string;
  error?: string;
}> {
  try {
    if (isApiMode) {
      const result = await apiFetch<{ success: boolean; tempPassword: string }>(
        `/api/admin/users/${userId}/reset-password`,
        { method: "POST" }
      );
      return { success: true, tempPassword: result.tempPassword };
    }

    // Fallback to Supabase - requires supabaseAdmin
    const { supabaseAdmin } = await import("@/lib/supabase");
    
    if (!supabaseAdmin) {
      throw new Error('Service role client not available. Please check configuration.');
    }

    const tempPassword = Math.random().toString(36).slice(-8) + "A1!";
    
    const { error } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: tempPassword }
    );

    if (error) {
      throw error;
    }

    return { success: true, tempPassword };
  } catch (error) {
    console.error('Error resetting password:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reset password'
    };
  }
}
