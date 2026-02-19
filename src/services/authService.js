import { supabase } from "@/lib/supabase";

const MIN_PASSWORD_LENGTH = 6;
const RECOVERY_TYPE = "recovery";

function getErrorMessage(error, fallbackMessage) {
  if (!error) return fallbackMessage;
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return fallbackMessage;
}

function getDefaultResetRedirect() {
  if (typeof window === "undefined") return undefined;
  return `${window.location.origin}/login?mode=reset`;
}

export async function fetchUserProfile(userId) {
  try {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return { data: null, error: getErrorMessage(profileError, "Profile not found") };
    }

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    return {
      data: {
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: roleData?.role || "student",
        department: profile.department,
        avatar: profile.avatar_url,
      },
      error: null,
    };
  } catch (error) {
    return { data: null, error: getErrorMessage(error, "Failed to fetch profile") };
  }
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  return { data: data?.session || null, error: error?.message || null };
}

export function subscribeToAuthChanges(callback) {
  return supabase.auth.onAuthStateChange(callback);
}

export async function loginWithEmailPassword(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { data, error: error?.message || null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error, "Failed to sign in") };
  }
}

export async function signupWithEmailPassword({ email, password, name, role, department }) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });

    if (error) {
      return { data: null, error: error.message };
    }

    if (!data?.user) {
      return { data: null, error: "User account was not created" };
    }

    const { error: profileError } = await supabase.from("profiles").insert({
      id: data.user.id,
      name,
      email,
      department: department || null,
    });

    if (profileError) {
      return { data: null, error: `Profile creation failed: ${profileError.message}` };
    }

    const { error: roleError } = await supabase.from("user_roles").insert({
      user_id: data.user.id,
      role,
    });

    if (roleError) {
      return { data: null, error: `Role assignment failed: ${roleError.message}` };
    }

    return { data, error: null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error, "Failed to sign up") };
  }
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();
  return { error: error?.message || null };
}

export async function requestPasswordResetOtp(email, redirectTo = getDefaultResetRedirect()) {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      return { success: false, message: error.message };
    }

    return {
      success: true,
      message: "If this email exists, a reset link has been sent.",
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error, "Failed to send reset email"),
    };
  }
}

export async function verifyPasswordResetOtp(email, otp) {
  try {
    const token = otp.trim().replace(/\s+/g, "");
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: RECOVERY_TYPE,
    });

    if (error) {
      return { success: false, message: error.message, data: null };
    }

    return { success: true, message: "OTP verified", data };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error, "Invalid OTP"),
      data: null,
    };
  }
}

export async function resetPasswordWithOtp(email, otp, newPassword) {
  if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  const verifyResult = await verifyPasswordResetOtp(email, otp);
  if (!verifyResult.success) {
    return verifyResult;
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { success: false, message: error.message };
  }

  return { success: true, message: "Password reset successful. Please sign in." };
}

export async function changeUserPassword(newPassword) {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { success: false, message: "Not authenticated" };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, message: error.message || "Failed to update password" };
    }

    return { success: true, message: "Password updated successfully" };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error, "An unexpected error occurred"),
    };
  }
}

export async function resetUserPassword() {
  return {
    success: false,
    message: "Use resetPasswordWithOtp for self-service password reset.",
  };
}
