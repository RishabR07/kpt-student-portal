import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useUser, useClerk, useAuth as useClerkAuth } from "@clerk/clerk-react";
import { User, UserRole } from "@/types";
import { apiFetch, isApiMode, setAuthToken } from "@/lib/apiClient";

const RAW_API_BASE_URL = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  signup: (email: string, password: string, name: string, role: UserRole, department?: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { isLoaded, isSignedIn, user: clerkUser } = useUser();
  const { signOut } = useClerk();
  const { getToken } = useClerkAuth();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Sync Clerk user to our app user
  useEffect(() => {
    if (!isLoaded) return;

    const syncUser = async () => {
      if (!isSignedIn || !clerkUser) {
        setUser(null);
        setAuthToken(null);
        setLoading(false);
        return;
      }

      try {
        // Get Clerk JWT token for API calls (must be a 3-part JWS for our backends).
        const jwtTemplate = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CLERK_JWT_TEMPLATE;
        const token = await getToken(jwtTemplate ? { template: jwtTemplate } : undefined);
        if (token && String(token).split(".").length === 3) {
          setAuthToken(token);
        } else {
          // Avoid keeping a stale/invalid token around (causes 401 "Invalid token").
          setAuthToken(null);
          if (token) console.warn("Clerk token is not a JWT (expected 3 parts). Configure VITE_CLERK_JWT_TEMPLATE.");
        }

        if (isApiMode) {
          // Priority: Clerk metadata is the source of truth for roles
          const clerkRole = (clerkUser.publicMetadata?.role as UserRole) || "student";
          const clerkDepartment = (clerkUser.publicMetadata?.department as string) || undefined;
          
          // Try to get additional profile data from API
          try {
            const { user: apiUser } = await apiFetch<{ user: User }>("/api/auth/me");
            // Use Clerk role, but API can provide additional data
            setUser({
              id: clerkUser.id,
              name: apiUser?.name || clerkUser.fullName || clerkUser.firstName || "User",
              email: clerkUser.primaryEmailAddress?.emailAddress || "",
              role: clerkRole, // Always use Clerk's role
              department: apiUser?.department || clerkDepartment,
            });
          } catch {
            // If API fails, use Clerk metadata only
            setUser({
              id: clerkUser.id,
              name: clerkUser.fullName || clerkUser.firstName || "User",
              email: clerkUser.primaryEmailAddress?.emailAddress || "",
              role: clerkRole,
              department: clerkDepartment,
            });
          }
        } else {
          // No API mode — use Clerk metadata directly
          const role = (clerkUser.publicMetadata?.role as UserRole) || "student";
          setUser({
            id: clerkUser.id,
            name: clerkUser.fullName || clerkUser.firstName || "User",
            email: clerkUser.primaryEmailAddress?.emailAddress || "",
            role,
            department: (clerkUser.publicMetadata?.department as string) || undefined,
          });
        }
      } catch (err) {
        console.error("Error syncing user:", err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    syncUser();
  }, [isLoaded, isSignedIn, clerkUser, getToken]);

  const login = async (email: string, password: string) => {
    try {
      // Get current user from Clerk to include metadata
      const currentClerkUser = clerkUser;
      const clerkMetadata = {
        role: currentClerkUser?.publicMetadata?.role || 'student',
        name: currentClerkUser?.fullName || currentClerkUser?.firstName || email.split('@')[0]
      };

      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email, 
          password,
          clerkMetadata 
        })
      });
      
      if (!response.ok) {
        return { error: 'Invalid credentials' };
      }
      
      const data = await response.json();
      localStorage.setItem('kpt_token', data.token);
      setAuthToken(data.token);
      
      // Fetch user profile
      try {
        const { user: apiUser } = await apiFetch<{ user: User }>("/api/auth/me");
        setUser(apiUser);
      } catch {
        // Use role from login response if available, otherwise try to get from Clerk
        const roleFromLogin = data.user?.role;
        if (roleFromLogin) {
          setUser({
            id: data.user?.id || data.userId || 'unknown',
            email,
            name: data.user?.name || email.split('@')[0],
            role: roleFromLogin as UserRole
          });
        } else {
          // Default to student if no role found
          setUser({
            id: data.user?.id || data.userId || 'unknown',
            email,
            name: data.user?.name || email.split('@')[0],
            role: 'student' as UserRole
          });
        }
      }
      
      return { error: null };
    } catch (error) {
      return { error: 'Login failed' };
    }
  };

  const signup = async (_email: string, _password: string, _name: string, _role: UserRole, _department?: string) => {
    return { error: "Use Clerk sign-up components instead" };
  };

  const logout = async () => {
    await signOut();
    setUser(null);
    setAuthToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, isAuthenticated: !!user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
