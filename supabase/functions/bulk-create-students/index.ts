import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

function looksLikeAlreadyExistsError(message: string): boolean {
  const value = message.toLowerCase();
  return value.includes("already") && (value.includes("registered") || value.includes("exists"));
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseServiceKey) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Missing required environment variables: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // For testing purposes, you can either:
  // 1. Add proper authentication in production
  // 2. Or remove this check for testing (not recommended for production)
  
  // Simple auth check for testing - remove this in production
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: "Missing authorization header. Please provide Bearer token for testing." 
      }),
      { 
        status: 401,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      }
    );
  }

  try {
    const { students } = await req.json();
    const results = [];

    console.log('Processing students:', students);

    for (const student of students) {
      try {
        const normalizedEmail = String(student.email || "").trim().toLowerCase();
        let resolvedUserId: string | null = null;

        // Create auth user
        const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password: student.password || Math.random().toString(36).slice(-8),
          email_confirm: false,
          user_metadata: {
            name: student.name,
            role: "student"
          }
        });

        if (authError) {
          if (looksLikeAlreadyExistsError(authError.message || "")) {
            const { data: existingProfile } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("email", normalizedEmail)
              .maybeSingle();
            resolvedUserId = existingProfile?.id || null;
          }

          if (!resolvedUserId) {
            results.push({
              email: normalizedEmail,
              success: false,
              error: `User creation failed: ${authError.message || 'Unknown error'}`
            });
            continue;
          }
        } else if (authUser.user) {
          resolvedUserId = authUser.user.id;
        }

        if (!resolvedUserId) {
          results.push({
            email: normalizedEmail,
            success: false,
            error: "User creation failed: Unable to resolve user id"
          });
          continue;
        }

        // Create profile
        const { error: profileError } = await supabaseAdmin
          .from("profiles")
          .upsert({
            id: resolvedUserId,
            name: student.name,
            email: normalizedEmail,
            department: student.department || "General",
          }, { onConflict: "id" });

        if (profileError) {
          results.push({
            email: normalizedEmail,
            success: false,
            error: `Profile creation failed: ${profileError.message || 'Unknown error'}`
          });
          continue;
        }

        // Create user role
        const { data: existingRole } = await supabaseAdmin
          .from("user_roles")
          .select("user_id")
          .eq("user_id", resolvedUserId)
          .maybeSingle();

        const { error: roleError } = existingRole
          ? await supabaseAdmin
              .from("user_roles")
              .update({ role: "student" })
              .eq("user_id", resolvedUserId)
          : await supabaseAdmin
          .from("user_roles")
          .insert({
              user_id: resolvedUserId,
              role: "student",
          });

        if (roleError) {
          results.push({
            email: normalizedEmail,
            success: false,
            error: `Role assignment failed: ${roleError.message || 'Unknown error'}`
          });
          continue;
        }

        // Create student record
        const { data: existingStudent } = await supabaseAdmin
          .from("students")
          .select("id")
          .eq("user_id", resolvedUserId)
          .maybeSingle();

        const { error: studentRecordError } = existingStudent
          ? await supabaseAdmin
              .from("students")
              .update({
                roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
                semester: student.semester || 1,
                enrollment_year: new Date().getFullYear(),
              })
              .eq("id", existingStudent.id)
          : await supabaseAdmin
          .from("students")
          .insert({
              user_id: resolvedUserId,
              roll_number: student.rollNumber || `AUTO${Date.now().toString().slice(-6)}`,
              semester: student.semester || 1,
              enrollment_year: new Date().getFullYear(),
          });

        if (studentRecordError) {
          results.push({
            email: normalizedEmail,
            success: false,
            error: `Student record creation failed: ${studentRecordError.message || 'Unknown error'}`
          });
          continue;
        }

        results.push({
          email: normalizedEmail,
          success: true,
          userId: resolvedUserId
        });

      } catch (error: unknown) {
        results.push({
          email: student.email,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error"
        });
      }
    }

    console.log('Final results:', results);

    return new Response(
      JSON.stringify({ success: true, results }),
      { 
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      }
    );

  } catch (error: unknown) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Internal server error" 
      }),
      { 
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      }
    );
  }
});
