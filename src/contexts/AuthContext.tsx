import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, UserRole } from "@/types";
import { apiFetch, isApiMode, setAuthToken } from "@/lib/apiClient";

const RAW_API_BASE_URL = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<{ error: string | null; mustChangePassword?: boolean }>;
  signup: (email: string, password: string, name: string, role: UserRole, department?: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for existing token on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('kpt_token');
      if (token) {
        setAuthToken(token);
        try {
          const { user: apiUser } = await apiFetch<{ user: User }>("/api/auth/me");
          setUser(apiUser);
        } catch (error) {
          // Token invalid, remove it
          localStorage.removeItem('kpt_token');
          setAuthToken(null);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return { error: errorData.error || 'Invalid credentials' };
      }
      
      const data = await response.json();
      localStorage.setItem('kpt_token', data.token);
      setAuthToken(data.token);
      
      // Set user from response
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        role: data.user.role as UserRole,
        department: data.user.department
      });
      
      return { 
        error: null, 
        mustChangePassword: data.mustChangePassword || false 
      };
    } catch (error) {
      return { error: 'Login failed' };
    }
  };

  const signup = async (email: string, password: string, name: string, role: UserRole, department?: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, role, department })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return { error: errorData.error || 'Registration failed' };
      }
      
      return { error: null };
    } catch (error) {
      return { error: 'Registration failed' };
    }
  };

  const logout = async () => {
    localStorage.removeItem('kpt_token');
    setAuthToken(null);
    setUser(null);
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
