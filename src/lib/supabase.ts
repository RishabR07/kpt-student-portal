import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://onnavjkyrbqvbeqnpupa.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ubmF2amt5cmJxdmJlcW5wdXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3MTQxNzksImV4cCI6MjA4NjI5MDE3OX0.VQYgab5PAXc3Rq1Z8QHGQn7LGvo1eHYVyW0HL2eXxEE";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
