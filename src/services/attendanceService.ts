import { apiFetch, isApiMode } from "@/lib/apiClient";
import { supabase } from "@/lib/supabase";

export interface AttendanceEntry {
  studentId: string;
  subjectId: string;
  date: string;
  status: "present" | "absent";
}

export interface AttendanceRecord {
  id: string;
  student_name: string;
  subject_name: string;
  date: string;
  status: "present" | "absent" | "leave";
}

export interface AttendanceStats {
  todayRecords: number;
  presentToday: number;
  absentToday: number;
}

export interface AdminAttendanceData {
  records: AttendanceRecord[];
  stats: AttendanceStats;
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

/**
 * Get admin attendance data (system-wide)
 */
export async function getAdminAttendance(limit?: number, date?: string): Promise<{
  success: boolean;
  data?: AdminAttendanceData;
  error?: string;
}> {
  try {
    if (isApiMode) {
      const params = new URLSearchParams();
      if (limit) params.append('limit', String(limit));
      if (date) params.append('date', date);
      
      const result = await apiFetch<AdminAttendanceData>(
        `/api/admin/attendance?${params.toString()}`,
        { method: "GET" }
      );
      return { success: true, data: result };
    }

    // Fallback to Supabase
    const today = new Date().toISOString().split('T')[0];

    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select(`
        id,
        attendance_date,
        status,
        student_id,
        subject_id
      `)
      .order("attendance_date", { ascending: false })
      .limit(limit || 50);

    if (attendanceError) {
      throw attendanceError;
    }

    // Fetch student names
    const studentIds = attendanceData?.map(a => a.student_id).filter(Boolean) || [];
    const { data: studentsData } = await supabase
      .from("students")
      .select(`
        id,
        user_id,
        roll_number
      `)
      .in("id", studentIds.length > 0 ? studentIds : ['']);

    // Fetch profiles
    const profileUserIds = Array.from(new Set((studentsData || []).map((s) => s.user_id).filter(Boolean)));
    const { data: profilesData } = profileUserIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, name")
          .in("id", profileUserIds)
      : { data: [] };

    // Fetch subjects
    const subjectIds = attendanceData?.map(a => a.subject_id).filter(Boolean) || [];
    const { data: subjectsData } = await supabase
      .from("subjects")
      .select("id, name")
      .in("id", subjectIds.length > 0 ? subjectIds : ['']);

    const profileMap = (profilesData || []).reduce((acc, profile) => {
      acc[profile.id] = profile.name || "";
      return acc;
    }, {} as Record<string, string>);

    const studentMap = (studentsData || []).reduce((acc, student) => {
      const studentName = profileMap[student.user_id] || student.roll_number || "Unknown Student";
      acc[student.id] = studentName;
      acc[student.user_id] = studentName;
      return acc;
    }, {} as Record<string, string>);

    const subjectMap = (subjectsData || []).reduce((acc, subject) => {
      acc[subject.id] = subject.name;
      return acc;
    }, {} as Record<string, string>);

    const records: AttendanceRecord[] = (attendanceData || []).map(record => ({
      id: record.id,
      student_name: studentMap[record.student_id] || 'Unknown Student',
      subject_name: subjectMap[record.subject_id] || 'Unknown Subject',
      date: record.attendance_date,
      status: record.status,
    }));

    // Calculate today's stats
    const todayRecords = records.filter(r => r.date === today);
    const stats: AttendanceStats = {
      todayRecords: todayRecords.length,
      presentToday: todayRecords.filter(r => r.status === 'present').length,
      absentToday: todayRecords.filter(r => r.status === 'absent').length,
    };

    return { success: true, data: { records, stats } };
  } catch (error) {
    console.error('Error fetching admin attendance:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch attendance data'
    };
  }
}
