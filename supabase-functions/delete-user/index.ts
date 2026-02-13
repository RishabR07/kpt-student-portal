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

    // Check if user is admin
    const { data: userRole } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!userRole || userRole.role !== 'admin') {
      return new Response(JSON.stringify({ 
        error: 'Insufficient permissions' 
      }), { 
        status: 403,
        headers: corsHeaders 
      })
    }

    const { userId } = await req.json() as { userId: string }

    if (!userId) {
      return new Response(JSON.stringify({ 
        error: 'Missing userId' 
      }), { 
        status: 400,
        headers: corsHeaders 
      })
    }

    console.log(`Deleting user: ${userId}`)

    // Get user info before deletion
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('name, email')
      .eq('id', userId)
      .single()

    // Delete from role-specific tables
    await supabaseAdmin.from('students').delete().eq('user_id', userId)
    await supabaseAdmin.from('teachers').delete().eq('user_id', userId)
    
    // Delete from user_roles
    await supabaseAdmin.from('user_roles').delete().eq('user_id', userId)
    
    // Delete from profiles
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', userId)

    if (profileError) {
      throw new Error(`Profile deletion failed: ${profileError.message}`)
    }

    // Delete from auth.users
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (authError) {
      console.log('Auth deletion error:', authError)
    }

    console.log(`✅ User deleted: ${profile?.name || userId}`)

    return new Response(JSON.stringify({ 
      success: true,
      message: `User ${profile?.name || userId} deleted successfully`
    }), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    })

  } catch (error) {
    console.error('Delete user error:', error)
    return new Response(JSON.stringify({ 
      error: error.message || 'Unknown error'
    }), {
      status: 500,
      headers: corsHeaders
    })
  }
})
