export type UserRole = "admin" | "teacher" | "student";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  department?: string;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  rollNo: string;
  department: string;
  year: number;
  semester: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  teacherId: string;
  teacherName: string;
  department: string;
  semester: number;
  enrolledStudents: number;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  subjectId: string;
  subjectName: string;
  date: string;
  status: "present" | "absent";
}

export interface MarksRecord {
  id: string;
  studentId: string;
  studentName: string;
  subjectId: string;
  subjectName: string;
  assessmentType: string;
  maxMarks: number;
  obtainedMarks: number;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  targetRole: UserRole | "all";
  createdAt: string;
}
