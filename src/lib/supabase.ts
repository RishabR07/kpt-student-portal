import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://rynxnrgtqzreyrwqaqzr.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5bnhucmd0cXpyZXlyd3FhcXpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyODc0MjMsImV4cCI6MjA4Njg2MzQyM30.x9LBFc195uu4OMvfRHEYQFHgcn05WGPQpFrvLiHFr-w";
export const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5bnhucmd0cXpyZXlyd3FhcXpyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTI4NzQyMywiZXhwIjoyMDg2ODYzNDIzfQ.PsrQM3kCn_Bv_gytixkc0vaBtFF8EVarfDJCcWmGyi0";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// Service role client for admin operations
export const supabaseAdmin = SUPABASE_SERVICE_ROLE_KEY 
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null; // Fallback to null if service role key is not available

/**
 * Helper to get the current session's access token
 */
export async function getAccessToken(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || SUPABASE_ANON_KEY;
}
