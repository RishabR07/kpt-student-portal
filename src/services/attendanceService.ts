import { apiFetch } from "@/lib/apiClient";

export interface AttendanceEntry {
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent";
}

/**
 * Save attendance records
 */
export async function saveAttendance(entries: AttendanceEntry[]) {
  try {
    console.log('saveAttendance called with entries:', entries);
    
    if (!entries || entries.length === 0) {
      console.warn('No entries provided to saveAttendance');
      return { success: false, error: "No attendance entries to save" };
    }

    const response = await apiFetch("/api/teacher/attendance", {
      method: "POST",
      body: JSON.stringify({ attendance: entries }),
    });

    console.log('Attendance saved successfully');
    return { success: true, data: response };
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
    const response = await apiFetch(`/api/teacher/subjects/${subjectId}/attendance?date=${encodeURIComponent(date)}`) as { attendance: any[] };
    return { success: true, data: response.attendance || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance history for a subject (all dates)
 */
export async function getAttendanceHistory(subjectId: string) {
  try {
    const response = await apiFetch(`/api/teacher/subjects/${subjectId}/attendance/history`) as { attendance: any[] };
    return { success: true, data: response.attendance || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}

/**
 * Get attendance for a subject within a date range
 */
export async function getAttendanceRange(subjectId: string, fromDate: string, toDate: string) {
  try {
    const response = await apiFetch(`/api/teacher/subjects/${subjectId}/attendance/range?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`) as { attendance: any[] };
    return { success: true, data: response.attendance || [] };
  } catch (error) {
    return { success: false, data: [], error: error instanceof Error ? error.message : "Failed" };
  }
}
