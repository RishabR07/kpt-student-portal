import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useUser, useClerk, useAuth as useClerkAuth } from "@clerk/clerk-react";
import { User, UserRole } from "@/types";
import { apiFetch, isApiMode, setAuthToken } from "@/lib/apiClient";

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
        // Get Clerk JWT token for API calls
        const token = await getToken();
        if (token) {
          setAuthToken(token);
        }

        if (isApiMode) {
          // Fetch user profile from PHP backend
          try {
            const { user: apiUser } = await apiFetch<{ user: User }>("/api/auth/me");
            setUser(apiUser);
          } catch {
            // If API fails, use Clerk metadata
            const role = (clerkUser.publicMetadata?.role as UserRole) || "student";
            setUser({
              id: clerkUser.id,
              name: clerkUser.fullName || clerkUser.firstName || "User",
              email: clerkUser.primaryEmailAddress?.emailAddress || "",
              role,
              department: (clerkUser.publicMetadata?.department as string) || undefined,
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

  const login = async (_email: string, _password: string) => {
    // With Clerk, login is handled by the Clerk components
    // This is kept for API compatibility but shouldn't be called directly
    return { error: "Use Clerk sign-in components instead" };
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
