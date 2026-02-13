import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.78.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      status: 200,
      headers: corsHeaders 
    })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ 
        error: 'Missing environment variables' 
      }), { 
        status: 500,
        headers: corsHeaders 
      })
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ 
        error: 'Missing authorization header' 
      }), { 
        status: 401,
        headers: corsHeaders 
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token)
    
    if (userError || !user) {
      return new Response(JSON.stringify({ 
        error: 'Unauthorized or invalid token' 
      }), { 
        status: 401,
        headers: corsHeaders 
      })
    }

    // Check if user is admin or teacher
    const { data: userRole } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!userRole || !['admin', 'teacher'].includes(userRole.role)) {
      return new Response(JSON.stringify({ 
        error: 'Insufficient permissions' 
      }), { 
        status: 403,
        headers: corsHeaders 
      })
    }

    const { users } = await req.json() || { users: [] }

    console.log(`Processing ${users.length} users`)

    const results = {
      success: 0,
      failed: 0,
      errors: []
    }

    for (let i = 0; i < users.length; i++) {
      const userData = users[i]
      
      try {
        if (!userData.email || !userData.name || !userData.role) {
          throw new Error('Missing required fields: email, name, or role')
        }

        // Teachers can only create students
        if (userRole.role === 'teacher' && userData.role !== 'student') {
          throw new Error('Teachers can only import students')
        }

        const tempPassword = Math.random().toString(36).slice(-8) + "A1!"
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: userData.email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { name: userData.name },
        })

        if (authError) {
          throw new Error(`Auth creation failed: ${authError.message}`)
        }

        if (!authData.user) {
          throw new Error('User creation failed')
        }

        const { error: profileError } = await supabaseAdmin.from("profiles").insert({
          id: authData.user.id,
          name: userData.name,
          email: userData.email,
          department: userData.department || "General",
        })

        if (profileError) {
          throw new Error(`Profile creation failed: ${profileError.message}`)
        }

        const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
          user_id: authData.user.id,
          role: userData.role,
        })

        if (roleError) {
          throw new Error(`Role assignment failed: ${roleError.message}`)
        }

        if (userData.role === "student") {
          const { error: studentError } = await supabaseAdmin.from("students").insert({
            user_id: authData.user.id,
            roll_number: userData.roll_number || `AUTO${String(Date.now()).slice(-6)}`,
            semester: parseInt(userData.semester) || 1,
            enrollment_year: new Date().getFullYear(),
            status: "active",
          })

          if (studentError) {
            throw new Error(`Student record failed: ${studentError.message}`)
          }
        } else if (userData.role === "teacher") {
          const { error: teacherError } = await supabaseAdmin.from("teachers").insert({
            user_id: authData.user.id,
            employee_id: userData.employee_id || `EMP${String(Date.now()).slice(-6)}`,
            department: userData.department || "General",
            status: "active",
          })

          if (teacherError) {
            throw new Error(`Teacher record failed: ${teacherError.message}`)
          }
        }

        results.success++
        console.log(`✅ Created user: ${userData.email}`)

      } catch (error) {
        const errorMsg = error.message || 'Unknown error'
        results.failed++
        results.errors.push({
          row: i + 1,
          email: userData.email,
          error: errorMsg
        })
        console.error(`❌ Failed user: ${userData.email} - ${errorMsg}`)
      }
    }

    console.log(`✅ Bulk import complete: ${results.success} success, ${results.failed} failed`)

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    })

  } catch (error) {
    console.error('Bulk import error:', error)
    return new Response(JSON.stringify({ 
      error: error.message || 'Unknown error'
    }), {
      status: 500,
      headers: corsHeaders
    })
  }
})
