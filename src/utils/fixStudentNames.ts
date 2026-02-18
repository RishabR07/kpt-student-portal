import { supabase, supabaseAdmin } from "@/lib/supabase";

/**
 * Fix student names that are showing as "Unknown"
 * This utility checks and updates missing profile names
 */
export async function fixStudentNames() {
  try {
    console.log('Checking for students with missing names...');
    
    // Get all students
    const { data: students, error: studentError } = await supabase
      .from("students")
      .select("id, user_id, roll_number");

    if (studentError) {
      console.error('Error fetching students:', studentError);
      return;
    }

    if (!students || students.length === 0) {
      console.log('No students found');
      return;
    }

    // Get all profiles
    const userIds = students.map(s => s.user_id);
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, name, email")
      .in("id", userIds);

    if (profileError) {
      console.error('Error fetching profiles:', profileError);
      return;
    }

    // Find students with missing names
    const studentsWithMissingNames = students.filter(student => {
      const profile = profiles.find(p => p.id === student.user_id);
      return !profile || !profile.name || profile.name.trim() === "";
    });

    console.log(`Found ${studentsWithMissingNames.length} students with missing names`);

    if (studentsWithMissingNames.length === 0) {
      console.log('All student names are properly set');
      return;
    }

    // Try to get names from auth metadata and update profiles
    if (supabaseAdmin) {
      for (const student of studentsWithMissingNames) {
        console.log(`Processing student ${student.id} with user_id ${student.user_id}`);
        
        // Get user metadata to find the name
        const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
        const user = users.find((u: { id: string; user_metadata?: { name?: string } }) => u.id === student.user_id);
        
        if (user?.user_metadata?.name) {
          const userName = user.user_metadata.name;
          console.log(`Found name in metadata: ${userName} for user ${student.user_id}`);
          
          // Update the profile with the name from metadata
          const { error: updateError } = await supabaseAdmin
            .from("profiles")
            .update({ name: userName })
            .eq("id", student.user_id);

          if (updateError) {
            console.error(`Failed to update profile for ${student.user_id}:`, updateError);
          } else {
            console.log(`Successfully updated profile name for ${student.user_id} to ${userName}`);
          }
        } else {
          console.log(`No name found in metadata for user ${student.user_id}`);
        }
      }
    } else {
      console.log('Supabase admin client not available');
    }

    console.log('Student name fix process completed');
  } catch (error) {
    console.error('Error in fixStudentNames:', error);
  }
}
