import { User, Student, Subject, AttendanceRecord, MarksRecord, Announcement } from "@/types";

export const mockUsers: User[] = [
  { id: "1", name: "Dr. Rajesh Kumar", email: "admin@kpt.edu", role: "admin", department: "Administration" },
  { id: "2", name: "Prof. Anita Sharma", email: "anita@kpt.edu", role: "teacher", department: "Computer Science" },
  { id: "3", name: "Prof. Vikram Patel", email: "vikram@kpt.edu", role: "teacher", department: "Electronics" },
  { id: "4", name: "Rahul Deshmukh", email: "rahul@kpt.edu", role: "student", department: "Computer Science" },
  { id: "5", name: "Priya Joshi", email: "priya@kpt.edu", role: "student", department: "Computer Science" },
  { id: "6", name: "Amit Patil", email: "amit@kpt.edu", role: "student", department: "Electronics" },
];

export const mockStudents: Student[] = [
  { id: "4", name: "Rahul Deshmukh", email: "rahul@kpt.edu", rollNo: "CS-2024-001", department: "Computer Science", year: 2, semester: 3 },
  { id: "5", name: "Priya Joshi", email: "priya@kpt.edu", rollNo: "CS-2024-002", department: "Computer Science", year: 2, semester: 3 },
  { id: "6", name: "Amit Patil", email: "amit@kpt.edu", rollNo: "EC-2024-001", department: "Electronics", year: 2, semester: 3 },
  { id: "7", name: "Sneha Kulkarni", email: "sneha@kpt.edu", rollNo: "CS-2024-003", department: "Computer Science", year: 2, semester: 3 },
  { id: "8", name: "Rohan Mehta", email: "rohan@kpt.edu", rollNo: "EC-2024-002", department: "Electronics", year: 2, semester: 3 },
];

export const mockSubjects: Subject[] = [
  { id: "s1", name: "Data Structures", code: "CS301", teacherId: "2", teacherName: "Prof. Anita Sharma", department: "Computer Science", semester: 3, enrolledStudents: 45 },
  { id: "s2", name: "Operating Systems", code: "CS302", teacherId: "2", teacherName: "Prof. Anita Sharma", department: "Computer Science", semester: 3, enrolledStudents: 42 },
  { id: "s3", name: "Digital Electronics", code: "EC301", teacherId: "3", teacherName: "Prof. Vikram Patel", department: "Electronics", semester: 3, enrolledStudents: 38 },
  { id: "s4", name: "Database Management", code: "CS303", teacherId: "2", teacherName: "Prof. Anita Sharma", department: "Computer Science", semester: 3, enrolledStudents: 44 },
];

export const mockAttendance: AttendanceRecord[] = [
  { id: "a1", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s1", subjectName: "Data Structures", date: "2025-02-10", status: "present" },
  { id: "a2", studentId: "5", studentName: "Priya Joshi", subjectId: "s1", subjectName: "Data Structures", date: "2025-02-10", status: "present" },
  { id: "a3", studentId: "6", studentName: "Amit Patil", subjectId: "s3", subjectName: "Digital Electronics", date: "2025-02-10", status: "absent" },
  { id: "a4", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s1", subjectName: "Data Structures", date: "2025-02-09", status: "present" },
  { id: "a5", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s2", subjectName: "Operating Systems", date: "2025-02-09", status: "absent" },
  { id: "a6", studentId: "5", studentName: "Priya Joshi", subjectId: "s1", subjectName: "Data Structures", date: "2025-02-09", status: "present" },
  { id: "a7", studentId: "7", studentName: "Sneha Kulkarni", subjectId: "s1", subjectName: "Data Structures", date: "2025-02-10", status: "present" },
  { id: "a8", studentId: "8", studentName: "Rohan Mehta", subjectId: "s3", subjectName: "Digital Electronics", date: "2025-02-10", status: "present" },
];

export const mockMarks: MarksRecord[] = [
  { id: "m1", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s1", subjectName: "Data Structures", assessmentType: "Unit Test 1", maxMarks: 25, obtainedMarks: 21 },
  { id: "m2", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s1", subjectName: "Data Structures", assessmentType: "Unit Test 2", maxMarks: 25, obtainedMarks: 19 },
  { id: "m3", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s2", subjectName: "Operating Systems", assessmentType: "Unit Test 1", maxMarks: 25, obtainedMarks: 22 },
  { id: "m4", studentId: "5", studentName: "Priya Joshi", subjectId: "s1", subjectName: "Data Structures", assessmentType: "Unit Test 1", maxMarks: 25, obtainedMarks: 24 },
  { id: "m5", studentId: "5", studentName: "Priya Joshi", subjectId: "s1", subjectName: "Data Structures", assessmentType: "Unit Test 2", maxMarks: 25, obtainedMarks: 23 },
  { id: "m6", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s4", subjectName: "Database Management", assessmentType: "Assignment 1", maxMarks: 10, obtainedMarks: 9 },
  { id: "m7", studentId: "4", studentName: "Rahul Deshmukh", subjectId: "s4", subjectName: "Database Management", assessmentType: "Unit Test 1", maxMarks: 25, obtainedMarks: 20 },
];

export const mockAnnouncements: Announcement[] = [
  { id: "an1", title: "Mid-Semester Examination Schedule", content: "Mid-semester examinations will commence from March 15, 2025. Detailed schedule will be shared soon.", authorId: "1", authorName: "Dr. Rajesh Kumar", targetRole: "all", createdAt: "2025-02-10T10:00:00" },
  { id: "an2", title: "Data Structures Lab Assignment Due", content: "Submit your linked list implementation by February 15. Late submissions will not be accepted.", authorId: "2", authorName: "Prof. Anita Sharma", targetRole: "student", createdAt: "2025-02-09T14:30:00" },
  { id: "an3", title: "Faculty Meeting - February 12", content: "All faculty members are requested to attend the meeting in the conference hall at 3 PM.", authorId: "1", authorName: "Dr. Rajesh Kumar", targetRole: "teacher", createdAt: "2025-02-08T09:00:00" },
  { id: "an4", title: "Library Hours Extended", content: "Library will remain open till 9 PM during examination period starting March 10.", authorId: "1", authorName: "Dr. Rajesh Kumar", targetRole: "all", createdAt: "2025-02-07T11:00:00" },
];
