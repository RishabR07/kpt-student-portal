import { supabase } from "@/lib/supabase";

/**
 * Change the current user's password
 */
export async function changeUserPassword(newPassword: string): Promise<{ success: boolean; message?: string }> {
  try {
    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { success: false, message: "Not authenticated" };
    }

    // Update the user's password
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      console.error("Password update error:", error);
      return { 
        success: false, 
        message: error.message || "Failed to update password" 
      };
    }

    return { success: true, message: "Password updated successfully" };

  } catch (error) {
    console.error("Unexpected error during password change:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "An unexpected error occurred"
    };
  }
}

/**
 * Reset user password (admin function)
 */
export async function resetUserPassword(userId: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
  try {
    // This would typically be an admin-only function
    // For now, we'll implement a basic version
    // In a real app, you might want to use admin API or service role key
    
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      console.error("Admin password reset error:", error);
      return { 
        success: false, 
        message: error.message || "Failed to reset password" 
      };
    }

    return { success: true, message: "Password reset successfully" };

  } catch (error) {
    console.error("Unexpected error during password reset:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "An unexpected error occurred"
    };
  }
}
