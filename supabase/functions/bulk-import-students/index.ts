import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SERVICE_ROLE_KEY')!

interface StudentData {
  email: string
  name: string
  rollNumber: string
  department: string
  semester: number
  enrollmentYear?: number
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
    const { students } = await req.json() as { students: StudentData[] }

    if (!students || !Array.isArray(students) || students.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid request: students array required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const results = {
      success: 0,
      failed: 0,
      errors: [] as any[],
    }

    for (const studentData of students) {
      try {
        // Validate required fields
        if (!studentData.email || !studentData.rollNumber || !studentData.semester) {
          results.failed++
          results.errors.push({
            email: studentData.email,
            error: 'Missing required fields: email, rollNumber, semester',
          })
          continue
        }

        // 1. Get user by email
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', studentData.email)
          .single()

        if (profileError || !profiles) {
          results.failed++
          results.errors.push({
            email: studentData.email,
            error: 'User not found. Create user first.',
          })
          continue
        }

        // 2. Check if student record already exists
        const { data: existingStudent } = await supabase
          .from('students')
          .select('id')
          .eq('user_id', profiles.id)
          .single()

        if (existingStudent) {
          // Update existing student record
          const { error: updateError } = await supabase
            .from('students')
            .update({
              roll_number: studentData.rollNumber,
              semester: studentData.semester,
              enrollment_year: studentData.enrollmentYear || new Date().getFullYear(),
            })
            .eq('id', existingStudent.id)

          if (updateError) {
            results.failed++
            results.errors.push({
              email: studentData.email,
              error: `Student update failed: ${updateError.message}`,
            })
            continue
          }
        } else {
          // Create new student record
          const { error: studentError } = await supabase.from('students').insert({
            user_id: profiles.id,
            roll_number: studentData.rollNumber,
            semester: studentData.semester,
            enrollment_year: studentData.enrollmentYear || new Date().getFullYear(),
            status: 'active',
          })

          if (studentError) {
            results.failed++
            results.errors.push({
              email: studentData.email,
              error: `Student creation failed: ${studentError.message}`,
            })
            continue
          }
        }

        // 3. Ensure user has student role
        const { data: existingRole } = await supabase
          .from('user_roles')
          .select('id')
          .eq('user_id', profiles.id)
          .single()

        if (!existingRole) {
          await supabase.from('user_roles').insert({
            user_id: profiles.id,
            role: 'student',
          })
        }

        results.success++
      } catch (error) {
        results.failed++
        results.errors.push({
          email: studentData.email,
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
