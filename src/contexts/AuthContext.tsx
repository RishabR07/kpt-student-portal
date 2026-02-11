import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, UserRole } from "@/types";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  signup: (email: string, password: string, name: string, role: UserRole, department?: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserProfile = async (userId: string): Promise<User | null> => {
    try {
      console.log("Fetching profile for userId:", userId);
      
      // Fetch profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) {
        console.error("Profile fetch error:", profileError);
        return null;
      }

      console.log("Profile data:", profile);

      if (!profile) {
        console.warn("No profile found for user:", userId);
        return null;
      }

      // Fetch role
      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle();

      if (roleError) {
        console.error("Role fetch error:", roleError);
      }

      console.log("Role data:", roleData);

      return {
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: (roleData?.role as UserRole) || "student",
        department: profile.department,
        avatar: profile.avatar_url,
      };
    } catch (err) {
      console.error("fetchUserProfile exception:", err);
      return null;
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        console.log("Auth state changed:", event, newSession?.user?.id);
        setSession(newSession);
        if (newSession?.user) {
          // Use setTimeout to avoid Supabase client deadlock
          setTimeout(async () => {
            const profile = await fetchUserProfile(newSession.user.id);
            console.log("Fetched profile:", profile);
            setUser(profile);
            setLoading(false);
          }, 0);
        } else {
          setUser(null);
          setLoading(false);
        }
      }
    );

    // THEN check existing session
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      console.log("Existing session:", existingSession?.user?.id);
      setSession(existingSession);
      if (existingSession?.user) {
        fetchUserProfile(existingSession.user.id).then((profile) => {
          console.log("Fetched existing profile:", profile);
          setUser(profile);
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      console.log("Attempting login with:", email);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      
      if (error) {
        console.error("Login error:", error);
        return { error: error.message };
      }
      
      if (data.user) {
        console.log("Login successful, user:", data.user.id);
      }
      
      return { error: null };
    } catch (err) {
      console.error("Login exception:", err);
      return { error: err instanceof Error ? err.message : "An unexpected error occurred" };
    }
  };

  const signup = async (email: string, password: string, name: string, role: UserRole, department?: string) => {
    try {
      console.log("Attempting signup with:", email, role);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      
      if (error) {
        console.error("Signup error:", error);
        return { error: error.message };
      }

      if (data.user) {
        console.log("Signup successful, creating profile for:", data.user.id);
        // Insert profile
        const { error: profileError } = await supabase.from("profiles").insert({
          id: data.user.id,
          name,
          email,
          department: department || null,
        });

        if (profileError) {
          console.error("Profile insert error:", profileError);
          return { error: `Profile creation failed: ${profileError.message}` };
        }

        // Insert role
        const { error: roleError } = await supabase.from("user_roles").insert({
          user_id: data.user.id,
          role,
        });

        if (roleError) {
          console.error("Role insert error:", roleError);
          return { error: `Role assignment failed: ${roleError.message}` };
        }

        console.log("Profile and role created successfully");
      }

      return { error: null };
    } catch (err) {
      console.error("Signup exception:", err);
      return { error: err instanceof Error ? err.message : "An unexpected error occurred" };
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, login, signup, logout, isAuthenticated: !!user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
