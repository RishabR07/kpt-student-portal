import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const supabaseServiceKey = Deno.env.get('SERVICE_ROLE_KEY')!

interface BulkUserData {
  email: string
  password: string
  name: string
  role: 'admin' | 'teacher' | 'student'
  department?: string
  rollNumber?: string
  employeeId?: string
}

Deno.serve(async (req) => {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const { users } = await req.json() as { users: BulkUserData[] }

    if (!users || !Array.isArray(users) || users.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid request: users array required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Create admin client with service role key
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const results = {
      success: 0,
      failed: 0,
      errors: [] as any[],
    }

    for (const user of users) {
      try {
        // Validate required fields
        if (!user.email || !user.password || !user.name || !user.role) {
          results.failed++
          results.errors.push({
            email: user.email,
            error: 'Missing required fields: email, password, name, role',
          })
          continue
        }

        // 1. Create auth user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
        })

        if (authError || !authData.user) {
          results.failed++
          results.errors.push({
            email: user.email,
            error: authError?.message || 'Failed to create auth user',
          })
          continue
        }

        const userId = authData.user.id

        // 2. Create profile
        const { error: profileError } = await supabase.from('profiles').insert({
          id: userId,
          name: user.name,
          email: user.email,
          department: user.department,
        })

        if (profileError) {
          results.failed++
          results.errors.push({
            email: user.email,
            error: `Profile creation failed: ${profileError.message}`,
          })
          continue
        }

        // 3. Create user role
        const { error: roleError } = await supabase.from('user_roles').insert({
          user_id: userId,
          role: user.role,
        })

        if (roleError) {
          results.failed++
          results.errors.push({
            email: user.email,
            error: `Role assignment failed: ${roleError.message}`,
          })
          continue
        }

        // 4. Create role-specific record
        if (user.role === 'student' && user.rollNumber) {
          await supabase.from('students').insert({
            user_id: userId,
            roll_number: user.rollNumber,
            semester: 1,
            enrollment_year: new Date().getFullYear(),
            status: 'active',
          })
        } else if (user.role === 'teacher' && user.employeeId) {
          await supabase.from('teachers').insert({
            user_id: userId,
            employee_id: user.employeeId,
            status: 'active',
          })
        }

        results.success++
      } catch (error) {
        results.failed++
        results.errors.push({
          email: user.email,
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    return new Response(JSON.stringify(results), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Internal server error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
