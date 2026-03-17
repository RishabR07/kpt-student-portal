import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Download, Calendar, Users, UserX } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getAdminAttendance, type AttendanceRecord, type AttendanceStats } from "@/services/attendanceService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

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

        const result = await getAdminAttendance(50);
        
        if (!result.success) {
          throw new Error(result.error || "Failed to load attendance data");
        }

        if (result.data) {
          setAttendanceRecords(result.data.records);
          setStats(result.data.stats);
        }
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
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const exportToPDF = async () => {
    setExporting(true);
    try {
      const doc = new jsPDF();
      const generatedAt = new Date();
      const reportDate = generatedAt.toISOString().split("T")[0];

      doc.setFillColor(59, 130, 246);
      doc.rect(0, 0, 210, 36, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text("Admin Attendance Report", 105, 14, { align: "center" });
      doc.setFontSize(11);
      doc.text(`Generated: ${generatedAt.toLocaleString()}`, 105, 24, { align: "center" });
      doc.text(`Records: ${attendanceRecords.length}`, 105, 31, { align: "center" });

      doc.setTextColor(0, 0, 0);
      doc.setFillColor(243, 244, 246);
      doc.rect(10, 45, 190, 24, "F");
      doc.setFontSize(11);
      doc.text(`Today's Records: ${stats.todayRecords}`, 15, 54);
      doc.text(`Present Today: ${stats.presentToday}`, 15, 62);
      doc.text(`Absent Today: ${stats.absentToday}`, 110, 54);

      autoTable(doc, {
        startY: 76,
        head: [["Student", "Subject", "Date", "Status"]],
        body: attendanceRecords.map((record) => [
          record.student_name,
          record.subject_name,
          formatDate(record.date),
          record.status.toUpperCase(),
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: "grid",
      });

      doc.save(`attendance_report_${reportDate}.pdf`);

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
                    <TableCell className="text-muted-foreground">{formatDate(record.date)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={record.status === "present" ? "default" : "secondary"}
                        className={`text-xs capitalize ${record.status === "absent" ? "bg-red-100 text-red-700 hover:bg-red-100" : ""}`}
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
