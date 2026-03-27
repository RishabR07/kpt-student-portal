import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, UserRole } from "@/types";
import { apiFetch, setAuthToken, getAuthToken } from "@/lib/apiClient";

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ error: string | null; mustChangePassword?: boolean }>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, check for existing token
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiFetch<{ user: User }>("/api/auth/me")
      .then(({ user: u }) => setUser(u))
      .catch(() => {
        setAuthToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await apiFetch<{
        token: string;
        user: User;
        mustChangePassword?: boolean;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setAuthToken(res.token);

      if (res.mustChangePassword) {
        // Store user temporarily so the change-password page can access it
        setUser(res.user);
        return { error: null, mustChangePassword: true };
      }

      setUser(res.user);
      return { error: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Login failed";
      return { error: message };
    }
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
