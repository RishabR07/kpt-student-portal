import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { fetchStudentAttendanceData, type AttendanceRecord, type SubjectAttendanceStats } from "@/services/studentService";
import { useToast } from "@/hooks/use-toast";
import { Download } from "lucide-react";
import { useState, useEffect } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const StudentAttendance = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [subjectStats, setSubjectStats] = useState<SubjectAttendanceStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const loadAttendanceData = async () => {
      if (!user) return;

      try {
        setLoading(true);
        setError(null);
        const data = await fetchStudentAttendanceData(user);
        setAttendanceHistory(data.attendanceHistory);
        setSubjectStats(data.subjectStats);
      } catch (err) {
        console.error("Failed to load attendance data:", err);
        setError("Failed to load attendance data");
      } finally {
        setLoading(false);
      }
    };

    loadAttendanceData();
  }, [user]);

  const handleDownloadReport = async () => {
    if (!user) return;

    if (attendanceHistory.length === 0 && subjectStats.length === 0) {
      toast({
        title: "No data to export",
        description: "No attendance records found for your account.",
        variant: "destructive",
      });
      return;
    }

    setExporting(true);
    try {
      const doc = new jsPDF();
      const generatedOn = new Date().toISOString().split("T")[0];

      doc.setFontSize(16);
      doc.text("Attendance Report", 14, 18);

      doc.setFontSize(11);
      doc.text(`Student: ${user.name}`, 14, 28);
      doc.text(`Email: ${user.email}`, 14, 34);
      doc.text(`Generated: ${generatedOn}`, 14, 40);

      doc.setFontSize(13);
      doc.text("Subject Summary", 14, 52);

      autoTable(doc, {
        startY: 56,
        head: [["Subject", "Code", "Attendance", "Classes Attended"]],
        body: subjectStats.map((s) => [s.name, s.code, `${s.rate}%`, `${s.present}/${s.total}`]),
        styles: { fontSize: 10 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: "grid",
      });

      const afterSummaryY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 56;

      doc.setFontSize(13);
      doc.text("Attendance History", 14, afterSummaryY + 12);

      autoTable(doc, {
        startY: afterSummaryY + 16,
        head: [["Date", "Subject", "Status"]],
        body: attendanceHistory.map((a) => [
          new Date(a.date).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
          }), 
          `${a.subjectName} (${a.subjectCode})`, 
          a.status
        ]),
        styles: { fontSize: 10 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: "grid",
      });

      doc.save(`attendance_report_${generatedOn}.pdf`);

      toast({
        title: "Report downloaded",
        description: "Your attendance report has been exported as a PDF.",
      });
    } catch (err) {
      console.error("Failed to export attendance report:", err);
      toast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Failed to export attendance report",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded" />
          ))}
        </div>
        <div className="h-64 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{error}</p>
      </div>
    );
  }

  if (subjectStats.length === 0 && attendanceHistory.length === 0) {
    return (
      <div>
        <PageHeader
          title="My Attendance"
          description="View attendance records across all subjects"
          actions={
            <Button variant="outline" onClick={handleDownloadReport} disabled={exporting}>
              <Download className="h-4 w-4 mr-1" /> {exporting ? "Downloading..." : "Download Report"}
            </Button>
          }
        />
        <div className="text-center py-12">
          <p className="text-muted-foreground">No attendance data available</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="My Attendance"
        description="View attendance records across all subjects"
        actions={
          <Button variant="outline" onClick={handleDownloadReport} disabled={exporting}>
            <Download className="h-4 w-4 mr-1" /> {exporting ? "Downloading..." : "Download Report"}
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {subjectStats.map((s) => (
          <Card key={s.id}>
            <CardContent className="pt-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.code}</p>
                </div>
                <span className={`text-lg font-bold ${s.rate >= 75 ? "text-success" : "text-destructive"}`}>{s.rate}%</span>
              </div>
              <Progress value={s.rate} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1.5">{s.present}/{s.total} classes attended</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Attendance History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendanceHistory.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-muted-foreground">
                    {new Date(a.date).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </TableCell>
                  <TableCell className="font-medium">{a.subjectName}</TableCell>
                  <TableCell>
                    <Badge variant={a.status === "present" ? "default" : a.status === "leave" ? "secondary" : "destructive"} className="text-xs capitalize">
                      {a.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentAttendance;
