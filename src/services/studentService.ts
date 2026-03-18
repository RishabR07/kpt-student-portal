import { supabase } from "@/lib/supabase";
import { apiFetch, isApiMode } from "@/lib/apiClient";
import type { User } from "@/types";

export interface StudentData {
  attendanceRate: number;
  averageMarks: number;
  subjectsCount: number;
  announcementsCount: number;
  recentMarks: MarksRecord[];
  latestAnnouncements: Announcement[];
}

export interface MarksRecord {
  id: string;
  subjectName: string;
  assessmentType: string;
  maxMarks: number;
  obtainedMarks: number;
  percentage: number;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  subjectName: string;
  subjectCode: string;
  status: 'present' | 'absent' | 'leave';
}

export interface SubjectAttendanceStats {
  id: string;
  name: string;
  code: string;
  present: number;
  total: number;
  rate: number;
}

export const fetchStudentDashboardData = async (user: User): Promise<StudentData> => {
  if (isApiMode) {
    const data = await apiFetch<StudentData>("/api/student/dashboard", { method: "GET" });
    return data;
  }

  try {
    console.log("Fetching dashboard data for user:", user.id);

    // Get student record
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (studentError) {
      console.error("Student fetch error:", studentError);
      throw new Error("Student record not found");
    }

    // Fetch attendance data
    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select(`
        status,
        subjects!inner(name)
      `)
      .eq("student_id", student.id);

    if (attendanceError) {
      console.error("Attendance fetch error:", attendanceError);
    }

    // Calculate attendance rate
    let attendanceRate = 0;
    if (attendanceData && attendanceData.length > 0) {
      const presentCount = attendanceData.filter(a => a.status === 'present').length;
      attendanceRate = Math.round((presentCount / attendanceData.length) * 100);
    }

    // Fetch marks data
    const { data: marksData, error: marksError } = await supabase
      .from("marks")
      .select(`
        *,
        subjects!inner(name)
      `)
      .eq("student_id", student.id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (marksError) {
      console.error("Marks fetch error:", marksError);
    }

    // Calculate average marks and prepare recent marks
    let averageMarks = 0;
    const recentMarks: MarksRecord[] = [];

    if (marksData && marksData.length > 0) {
      const totalPercentage = marksData.reduce((sum, mark) => {
        const percentage = mark.total_marks > 0 ? (mark.marks_obtained / mark.total_marks) * 100 : 0;
        return sum + percentage;
      }, 0);
      averageMarks = Math.round(totalPercentage / marksData.length);

      // Prepare recent marks for display
      marksData.slice(0, 4).forEach(mark => {
        const percentage = mark.total_marks > 0 ? (mark.marks_obtained / mark.total_marks) * 100 : 0;
        recentMarks.push({
          id: mark.id,
          subjectName: mark.subjects.name,
          assessmentType: mark.exam_type,
          maxMarks: mark.total_marks,
          obtainedMarks: mark.marks_obtained,
          percentage: Math.round(percentage)
        });
      });
    }

    // Fetch subjects count
    const { data: enrollmentsData, error: enrollmentsError } = await supabase
      .from("enrollments")
      .select("subject_id")
      .eq("student_id", student.id)
      .eq("status", "enrolled");

    if (enrollmentsError) {
      console.error("Enrollments fetch error:", enrollmentsError);
    }

    const subjectsCount = enrollmentsData?.length || 0;

    // Fetch announcements
    const { data: announcementsData, error: announcementsError } = await supabase
      .from("announcements")
      .select("*")
      .or(`target_role.eq.student,target_role.eq.all`)
      .order("published_at", { ascending: false })
      .limit(5);

    if (announcementsError) {
      console.error("Announcements fetch error:", announcementsError);
    }

    const latestAnnouncements: Announcement[] = [];
    if (announcementsData) {
      announcementsData.slice(0, 3).forEach(announcement => {
        latestAnnouncements.push({
          id: announcement.id,
          title: announcement.title,
          content: announcement.content,
          createdAt: announcement.published_at
        });
      });
    }

    return {
      attendanceRate,
      averageMarks,
      subjectsCount,
      announcementsCount: announcementsData?.length || 0,
      recentMarks,
      latestAnnouncements
    };

  } catch (error) {
    console.error("Error fetching student dashboard data:", error);
    throw error;
  }
};

export const fetchStudentMarksData = async (user: User): Promise<MarksRecord[]> => {
  if (isApiMode) {
    const { marks } = await apiFetch<{ marks: MarksRecord[] }>("/api/student/marks", { method: "GET" });
    return marks || [];
  }

  try {
    console.log("Fetching marks data for user:", user.id);

    // Get student record
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (studentError) {
      console.error("Student fetch error:", studentError);
      throw new Error("Student record not found");
    }

    // Fetch all marks data for the student
    const { data: marksData, error: marksError } = await supabase
      .from("marks")
      .select(`
        *,
        subjects!inner(name)
      `)
      .eq("student_id", student.id)
      .order("created_at", { ascending: false });

    if (marksError) {
      console.error("Marks fetch error:", marksError);
      throw new Error("Failed to fetch marks data");
    }

    if (!marksData || marksData.length === 0) {
      return [];
    }

    // Transform data to match the expected format
    const marksRecords: MarksRecord[] = marksData.map(mark => {
      const percentage = mark.total_marks > 0 ? (mark.marks_obtained / mark.total_marks) * 100 : 0;
      return {
        id: mark.id,
        subjectName: mark.subjects.name,
        assessmentType: mark.exam_type,
        maxMarks: mark.total_marks,
        obtainedMarks: mark.marks_obtained,
        percentage: Math.round(percentage)
      };
    });

    return marksRecords;

  } catch (error) {
    console.error("Error fetching student marks data:", error);
    throw error;
  }
};

export const fetchStudentAttendanceData = async (user: User): Promise<{
  attendanceHistory: AttendanceRecord[];
  subjectStats: SubjectAttendanceStats[];
}> => {
  if (isApiMode) {
    const data = await apiFetch<{
      attendanceHistory: AttendanceRecord[];
      subjectStats: SubjectAttendanceStats[];
    }>("/api/student/attendance", { method: "GET" });
    return data;
  }

  try {
    console.log("Fetching attendance data for user:", user.id);

    // Get student record
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (studentError) {
      console.error("Student fetch error:", studentError);
      throw new Error("Student record not found");
    }

    // Fetch attendance data with subject information
    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select(`
        *,
        subjects!inner(name, code)
      `)
      .eq("student_id", student.id)
      .order("attendance_date", { ascending: false });

    if (attendanceError) {
      console.error("Attendance fetch error:", attendanceError);
      throw new Error("Failed to fetch attendance data");
    }

    if (!attendanceData || attendanceData.length === 0) {
      return {
        attendanceHistory: [],
        subjectStats: []
      };
    }

    // Transform attendance history data
    const attendanceHistory: AttendanceRecord[] = attendanceData.map(record => ({
      id: record.id,
      date: record.attendance_date,
      subjectName: record.subjects.name,
      subjectCode: record.subjects.code,
      status: record.status as 'present' | 'absent' | 'leave'
    }));

    // Calculate subject-wise statistics
    const subjectMap = new Map<string, SubjectAttendanceStats>();

    attendanceData.forEach(record => {
      const subjectKey = record.subjects.id;
      
      if (!subjectMap.has(subjectKey)) {
        subjectMap.set(subjectKey, {
          id: subjectKey,
          name: record.subjects.name,
          code: record.subjects.code,
          present: 0,
          total: 0,
          rate: 0
        });
      }

      const stats = subjectMap.get(subjectKey)!;
      stats.total++;
      if (record.status === 'present') {
        stats.present++;
      }
      stats.rate = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0;
    });

    const subjectStats = Array.from(subjectMap.values());

    return {
      attendanceHistory,
      subjectStats
    };

  } catch (error) {
    console.error("Error fetching student attendance data:", error);
    throw error;
  }
};

export const fetchStudentAnnouncements = async (user: User): Promise<Announcement[]> => {
  if (isApiMode) {
    const response = await apiFetch<{ announcements: Announcement[] }>("/api/student/announcements", { method: "GET" });
    return response.announcements || [];
  }
  
  // Fallback to Supabase if API mode is not enabled
  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, content, created_at")
    .in("target_role", ["student", "all"])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching announcements:", error);
    throw error;
  }

  return (data || []).map((announcement) => ({
    id: announcement.id,
    title: announcement.title,
    content: announcement.content,
    createdAt: announcement.created_at,
  }));
};
