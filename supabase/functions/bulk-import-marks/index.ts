import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SERVICE_ROLE_KEY')!

interface MarkData {
  studentEmail: string
  subjectCode: string
  midtermMarks?: number
  assignmentMarks?: number
  finalMarks?: number
  totalMarks: number
  grade: string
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
    const { marks } = await req.json() as { marks: MarkData[] }

    if (!marks || !Array.isArray(marks) || marks.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid request: marks array required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const results = {
      success: 0,
      failed: 0,
      errors: [] as any[],
    }

    for (const markData of marks) {
      try {
        // Validate required fields
        if (!markData.studentEmail || !markData.subjectCode || markData.totalMarks === undefined) {
          results.failed++
          results.errors.push({
            student: markData.studentEmail,
            error: 'Missing required fields: studentEmail, subjectCode, totalMarks',
          })
          continue
        }

        // 1. Get student by email
        const { data: studentProfiles, error: studentError } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', markData.studentEmail)
          .single()

        if (studentError || !studentProfiles) {
          results.failed++
          results.errors.push({
            student: markData.studentEmail,
            error: 'Student not found',
          })
          continue
        }

        // 2. Get student record
        const { data: studentData, error: studentRecordError } = await supabase
          .from('students')
          .select('id')
          .eq('user_id', studentProfiles.id)
          .single()

        if (studentRecordError || !studentData) {
          results.failed++
          results.errors.push({
            student: markData.studentEmail,
            error: 'Student record not found',
          })
          continue
        }

        // 3. Get subject by code
        const { data: subjectData, error: subjectError } = await supabase
          .from('subjects')
          .select('id')
          .eq('code', markData.subjectCode)
          .single()

        if (subjectError || !subjectData) {
          results.failed++
          results.errors.push({
            student: markData.studentEmail,
            subject: markData.subjectCode,
            error: 'Subject not found',
          })
          continue
        }

        // 4. Insert marks
        const { error: marksError } = await supabase.from('marks').insert({
          student_id: studentData.id,
          subject_id: subjectData.id,
          midterm_marks: markData.midtermMarks,
          assignment_marks: markData.assignmentMarks,
          final_marks: markData.finalMarks,
          total_marks: markData.totalMarks,
          grade: markData.grade,
        })

        if (marksError) {
          results.failed++
          results.errors.push({
            student: markData.studentEmail,
            subject: markData.subjectCode,
            error: `Marks insertion failed: ${marksError.message}`,
          })
          continue
        }

        results.success++
      } catch (error) {
        results.failed++
        results.errors.push({
          student: markData.studentEmail,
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
