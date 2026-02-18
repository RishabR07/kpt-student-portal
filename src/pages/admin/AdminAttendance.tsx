import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Download, Calendar, Users, UserX } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

interface AttendanceRecord {
  id: string;
  student_name: string;
  subject_name: string;
  date: string;
  status: 'present' | 'absent';
}

interface AttendanceStats {
  todayRecords: number;
  presentToday: number;
  absentToday: number;
}

interface AttendanceData {
  id: string;
  date: string;
  status: 'present' | 'absent';
  student_id: string;
  subject_id: string;
}

interface StudentData {
  user_id: string;
  roll_number: string;
  profiles: { name: string };
}

interface SubjectData {
  id: string;
  name: string;
}

const AdminAttendance = () => {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [stats, setStats] = useState<AttendanceStats>({
    todayRecords: 0,
    presentToday: 0,
    absentToday: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  // Fetch attendance data from database
  useEffect(() => {
    const fetchAttendanceData = async () => {
      try {
        setLoading(true);

        // Get today's date
        const today = new Date().toISOString().split('T')[0];

        // Fetch attendance records with student and subject information
        const { data: attendanceData, error: attendanceError } = await supabase
          .from("attendance")
          .select(`
            id,
            date,
            status,
            student_id,
            subject_id
          `)
          .order("date", { ascending: false })
          .limit(50);

        if (attendanceError) {
          console.error('Error fetching attendance:', attendanceError);
          throw attendanceError;
        }

        // Fetch student names
        const studentIds = attendanceData?.map(a => a.student_id).filter(Boolean) || [];
        const { data: studentsData } = await supabase
          .from("students")
          .select(`
            user_id,
            roll_number,
            profiles(name)
          `)
          .in("user_id", studentIds);

        // Fetch subject names
        const subjectIds = attendanceData?.map(a => a.subject_id).filter(Boolean) || [];
        const { data: subjectsData } = await supabase
          .from("subjects")
          .select("id, name")
          .in("id", subjectIds);

        // Create lookup maps
        const studentMap = studentsData?.reduce((acc, student: StudentData) => {
          acc[student.user_id] = student.profiles.name || 'Unknown Student';
          return acc;
        }, {} as Record<string, string>) || {};

        const subjectMap = subjectsData?.reduce((acc, subject) => {
          acc[subject.id] = subject.name;
          return acc;
        }, {} as Record<string, string>) || {};

        // Transform data to match our interface
        const transformedData: AttendanceRecord[] = attendanceData?.map(record => ({
          id: record.id,
          student_name: studentMap[record.student_id] || 'Unknown Student',
          subject_name: subjectMap[record.subject_id] || 'Unknown Subject',
          date: record.date,
          status: record.status as 'present' | 'absent',
        })) || [];

        setAttendanceRecords(transformedData);

        // Calculate today's statistics
        const todayStats = transformedData.filter(record => record.date === today);
        setStats({
          todayRecords: todayStats.length,
          presentToday: todayStats.filter(record => record.status === 'present').length,
          absentToday: todayStats.filter(record => record.status === 'absent').length,
        });

      } catch (error) {
        console.error('Error fetching attendance data:', error);
        toast({
          title: "Error Loading Data",
          description: error instanceof Error ? error.message : "Failed to load attendance data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAttendanceData();
  }, [toast]);

  // Export to PDF functionality
  const exportToPDF = async () => {
    setExporting(true);
    try {
      // Create a simple text-based report for now
      const today = new Date().toLocaleDateString();
      const reportContent = `
ATTENDANCE REPORT
Generated on: ${today}

SUMMARY STATISTICS
==================
Today's Records: ${stats.todayRecords}
Present Today: ${stats.presentToday}
Absent Today: ${stats.absentToday}

RECENT ATTENDANCE RECORDS
=========================
${attendanceRecords.map(record => 
  `${record.student_name} | ${record.subject_name} | ${record.date} | ${record.status.toUpperCase()}`
).join('\n')}
      `.trim();

      // Create and download the file
      const blob = new Blob([reportContent], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_report_${today.replace(/\//g, '-')}.txt`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Export Successful",
        description: "Attendance report has been exported successfully",
      });
    } catch (error) {
      console.error('Error exporting report:', error);
      toast({
        title: "Export Failed",
        description: error instanceof Error ? error.message : "Failed to export report",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Attendance Reports"
          description="System-wide attendance data and reports"
          actions={
            <Button variant="outline" disabled>
              <Download className="h-4 w-4 mr-1" /> Export PDF
            </Button>
          }
        />
        <div className="flex items-center justify-center p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading attendance data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Attendance Reports"
        description="System-wide attendance data and reports"
        actions={
          <Button 
            variant="outline" 
            onClick={exportToPDF}
            disabled={exporting || attendanceRecords.length === 0}
          >
            <Download className="h-4 w-4 mr-1" /> 
            {exporting ? "Exporting..." : "Export PDF"}
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Today's Records</p>
                <p className="text-2xl font-bold mt-1">{stats.todayRecords}</p>
              </div>
              <Calendar className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Present Today</p>
                <p className="text-2xl font-bold mt-1 text-green-600">{stats.presentToday}</p>
              </div>
              <Users className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Absent Today</p>
                <p className="text-2xl font-bold mt-1 text-red-600">{stats.absentToday}</p>
              </div>
              <UserX className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Attendance Records</CardTitle>
        </CardHeader>
        <CardContent>
          {attendanceRecords.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No attendance records found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.student_name}</TableCell>
                    <TableCell className="text-muted-foreground">{record.subject_name}</TableCell>
                    <TableCell className="text-muted-foreground">{record.date}</TableCell>
                    <TableCell>
                      <Badge 
                        variant={record.status === "present" ? "default" : "destructive"} 
                        className="text-xs capitalize"
                      >
                        {record.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAttendance;
