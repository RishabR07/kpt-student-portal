import { supabase } from "@/lib/supabase";

export interface AttendanceEntry {
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent";
}

/**
 * Save attendance records (upsert by student+subject+date)
 */
export async function saveAttendance(entries: AttendanceEntry[]) {
  try {
    console.log('saveAttendance called with entries:', entries);
    
    if (!entries || entries.length === 0) {
      console.warn('No entries provided to saveAttendance');
      return { success: false, error: "No attendance entries to save" };
    }

    const rows = entries.map(e => ({
      student_id: e.studentId,
      subject_id: e.subjectId,
      attendance_date: e.date,  // Changed from 'date' to 'attendance_date'
      status: e.status,
    }));

    console.log('Transformed rows for database:', rows);

    // Validate data structure
    const invalidRow = rows.find(row => 
      !row.student_id || !row.subject_id || !row.attendance_date || !row.status
    );
    
    if (invalidRow) {
      console.error('Invalid attendance data found:', invalidRow);
      return { 
        success: false, 
        error: "Invalid attendance data: missing required fields" 
      };
    }

    // Validate status values
    const invalidStatus = rows.find(row => 
      row.status !== "present" && row.status !== "absent"
    );
    
    if (invalidStatus) {
      console.error('Invalid status found:', invalidStatus);
      return { 
        success: false, 
        error: "Invalid status value: must be 'present' or 'absent'" 
      };
    }

    const { data, error } = await supabase
      .from("attendance")
      .upsert(rows, { onConflict: "student_id,subject_id,attendance_date" });

    console.log('Supabase upsert result:', { data, error });

    if (error) {
      console.error('Supabase error details:', {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code
      });
      
      // If upsert fails, try individual inserts as fallback
      console.log('Upsert failed, trying individual inserts...');
      try {
        const { data: insertData, error: insertError } = await supabase
          .from("attendance")
          .insert(rows[0]); // Try inserting first record as test
          
        if (insertError) {
          console.error('Individual insert also failed:', insertError);
          throw error; // Throw original upsert error
        } else {
          console.log('Individual insert succeeded, inserting remaining records...');
          if (rows.length > 1) {
            const { data: remainingData, error: remainingError } = await supabase
              .from("attendance")
              .insert(rows.slice(1));
              
            if (remainingError) {
              console.error('Failed to insert remaining records:', remainingError);
              throw remainingError;
            }
          }
          console.log('All records inserted successfully');
          return { success: true, data: insertData };
        }
      } catch (fallbackError) {
        console.error('Fallback insert also failed:', fallbackError);
        throw error; // Throw original upsert error
      }
    }

    console.log('Attendance saved successfully');
    return { success: true, data };
  } catch (error) {
    console.error("Error saving attendance:", error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to save attendance" 
    };
  }
}

/**
 * Get attendance for a subject on a specific date
 */
export async function getAttendance(subjectId: string, date: string) {
  try {
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject_id", subjectId)
      .eq("attendance_date", date);  // Changed from 'date' to 'attendance_date'

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance history for a subject (all dates)
 */
export async function getAttendanceHistory(subjectId: string) {
  try {
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject_id", subjectId)
      .order("attendance_date", { ascending: false });  // Changed from 'date' to 'attendance_date'

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance for a subject within a date range
 */
export async function getAttendanceRange(subjectId: string, fromDate: string, toDate: string) {
  try {
    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject_id", subjectId)
      .gte("attendance_date", fromDate)  // Changed from 'date' to 'attendance_date'
      .lte("attendance_date", toDate)    // Changed from 'date' to 'attendance_date'
      .order("attendance_date", { ascending: true });  // Changed from 'date' to 'attendance_date'

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}
