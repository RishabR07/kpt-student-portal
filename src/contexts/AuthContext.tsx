import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, UserRole } from "@/types";
import type { Session } from "@supabase/supabase-js";
import {
  fetchUserProfile,
  getCurrentSession,
  loginWithEmailPassword,
  logoutUser,
  signupWithEmailPassword,
  subscribeToAuthChanges,
} from "@/services/authService";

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

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = subscribeToAuthChanges(
      async (event, newSession) => {
        setSession(newSession);
        if (newSession?.user) {
          // Use setTimeout to avoid Supabase client deadlock
          setTimeout(async () => {
            const result = await fetchUserProfile(newSession.user.id);
            setUser(result.data as User | null);
            setLoading(false);
          }, 0);
        } else {
          setUser(null);
          setLoading(false);
        }
      }
    );

    // THEN check existing session
    getCurrentSession().then(async ({ data: existingSession }) => {
      setSession(existingSession);
      if (existingSession?.user) {
        const result = await fetchUserProfile(existingSession.user.id);
        setUser(result.data as User | null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    const { error } = await loginWithEmailPassword(email, password);
    if (!error) {
      const { data: newSession } = await getCurrentSession();
      setSession(newSession as Session | null);
      const userId = (newSession as unknown as { user?: { id?: string } })?.user?.id;
      const result = await fetchUserProfile(userId || "");
      setUser(result.data as User | null);
    }
    return { error };
  };

  const signup = async (email: string, password: string, name: string, role: UserRole, department?: string) => {
    const { error } = await signupWithEmailPassword({ email, password, name, role, department });
    if (!error) {
      const { data: newSession } = await getCurrentSession();
      setSession(newSession as Session | null);
      const userId = (newSession as unknown as { user?: { id?: string } })?.user?.id;
      const result = await fetchUserProfile(userId || "");
      setUser(result.data as User | null);
    }
    return { error };
  };

  const logout = async () => {
    await logoutUser();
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
