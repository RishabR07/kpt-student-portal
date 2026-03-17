import { apiFetch } from "@/lib/apiClient";

export interface AnalyticsData {
  avgAttendance: number;
  passRate: number;
  activeCourses: number;
  totalEnrollment: number;
  attendanceTrends: Array<{
    month: string;
    rate: number;
  }>;
  departmentPerformance: Array<{
    dept: string;
    avg: number;
    students: number;
  }>;
}

interface AttendanceRecord {
  status: string;
  attendance_date: string;
}

interface MarksRecord {
  marks_obtained: number;
  total_marks: number;
  student_id: string;
}

interface StudentRecord {
  id: string;
  department: string;
}

/**
 * Fetch comprehensive analytics data for the admin dashboard
 */
export async function fetchAnalyticsData(): Promise<{ success: boolean; data?: AnalyticsData; message?: string }> {
  try {
    const result = await apiFetch<AnalyticsData>("/api/admin/analytics");
    
    return { 
      success: true, 
      data: result
    };
  } catch (error) {
    console.error("Error fetching analytics data:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to fetch analytics data"
    };
  }
}

/**
 * Calculate average attendance rate
 */
function calculateAverageAttendance(attendance: AttendanceRecord[]): number {
  if (!attendance.length) return 0;
  
  const presentCount = attendance.filter(a => a.status === 'present').length;
  return Math.round((presentCount / attendance.length) * 100);
}

/**
 * Calculate pass rate (percentage of students scoring >= 40%)
 */
function calculatePassRate(marks: MarksRecord[]): number {
  if (!marks.length) return 0;
  
  const passCount = marks.filter(m => {
    const percentage = m.total_marks > 0 ? (m.marks_obtained / m.total_marks) * 100 : 0;
    return percentage >= 40;
  }).length;
  
  return Math.round((passCount / marks.length) * 100);
}

/**
 * Calculate monthly attendance trends for the last 4 months
 */
function calculateAttendanceTrends(attendance: AttendanceRecord[]): Array<{ month: string; rate: number }> {
  const now = new Date();
  const trends = [];
  
  for (let i = 3; i >= 0; i--) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthName = monthDate.toLocaleDateString('en-US', { month: 'long' });
    
    const monthAttendance = attendance.filter(a => {
      const attendanceDate = new Date(a.attendance_date);
      return attendanceDate.getMonth() === monthDate.getMonth() && 
             attendanceDate.getFullYear() === monthDate.getFullYear();
    });
    
    const rate = monthAttendance.length > 0 
      ? Math.round((monthAttendance.filter(a => a.status === 'present').length / monthAttendance.length) * 100)
      : 0;
    
    trends.push({ month: monthName, rate });
  }
  
  return trends;
}

/**
 * Calculate department performance metrics
 */
function calculateDepartmentPerformance(students: StudentRecord[], marks: MarksRecord[]): Array<{ dept: string; avg: number; students: number }> {
  // Group students by department
  const departmentGroups = students.reduce((acc, student) => {
    const dept = student.department || 'Unknown';
    if (!acc[dept]) acc[dept] = [];
    acc[dept].push(student);
    return acc;
  }, {} as Record<string, StudentRecord[]>);

  // Calculate performance for each department
  return Object.entries(departmentGroups).map(([dept, deptStudents]) => {
    const studentIds = deptStudents.map(s => s.id);
    
    // Get marks for students in this department
    const deptMarks = marks.filter(m => studentIds.includes(m.student_id));
    
    // Calculate average marks
    const avgMarks = deptMarks.length > 0
      ? Math.round(
          deptMarks.reduce((sum, m) => {
            const percentage = m.total_marks > 0 ? (m.marks_obtained / m.total_marks) * 100 : 0;
            return sum + percentage;
          }, 0) / deptMarks.length
        )
      : 0;
    
    return {
      dept,
      avg: avgMarks,
      students: deptStudents.length
    };
  }).sort((a, b) => b.avg - a.avg); // Sort by performance (highest first)
}
