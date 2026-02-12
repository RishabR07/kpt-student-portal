import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://onnavjkyrbqvbeqnpupa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ubmF2amt5cmJxdmJlcW5wdXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3MTQxNzksImV4cCI6MjA4NjI5MDE3OX0.VQYgab5PAXc3Rq1Z8QHGQn7LGvo1eHYVyW0HL2eXxEE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

/**
 * Helper to get the current session's access token
 */
export async function getAccessToken(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || SUPABASE_ANON_KEY;
}
