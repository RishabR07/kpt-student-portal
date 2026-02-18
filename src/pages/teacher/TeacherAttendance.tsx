import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Check, X, Save, Download, Loader2, Calendar } from "lucide-react";
import { getTeacherId, getTeacherSubjectsList, getEnrolledStudents, type EnrolledStudent } from "@/services/teacherHelpers";
import { saveAttendance, getAttendance, getAttendanceRange } from "@/services/attendanceService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const TeacherAttendance = () => {
  const { toast } = useToast();

  const [subjects, setSubjects] = useState<{ id: string; code: string; name: string; semester: number }[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [students, setStudents] = useState<EnrolledStudent[]>([]);
  const [attendance, setAttendance] = useState<Record<string, "present" | "absent">>({});
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportFromDate, setExportFromDate] = useState("");
  const [exportToDate, setExportToDate] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    (async () => {
      const tid = await getTeacherId();
      const subs = await getTeacherSubjectsList(tid || undefined);
      setSubjects(subs || []);
      if (subs && subs.length > 0) {
        setSelectedSubject(subs[0].id);
      } else {
        toast({
          title: "No subjects found",
          description: "Your subject list is empty. Please verify subjects are assigned to your teacher account.",
          variant: "destructive",
        });
      }
      setLoading(false);
    })();
  }, [toast]);

  useEffect(() => {
    if (!selectedSubject) return;
    setLoadingStudents(true);
    Promise.all([
      getEnrolledStudents(selectedSubject),
      getAttendance(selectedSubject, selectedDate),
    ]).then(([enrolledStudents, attendanceResult]) => {
      setStudents(enrolledStudents);
      // Pre-fill existing attendance or default to present
      const existing: Record<string, "present" | "absent"> = {};
      enrolledStudents.forEach(s => { existing[s.studentId] = "present"; });
      if (attendanceResult.success && attendanceResult.data) {
        attendanceResult.data.forEach((a: { student_id: string; status: "present" | "absent" }) => {
          existing[a.student_id] = a.status;
        });
      }
      setAttendance(existing);
      setLoadingStudents(false);
    });
  }, [selectedSubject, selectedDate]);

  const setStatus = (studentId: string, status: "present" | "absent") => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleSave = async () => {
    if (!selectedSubject || !selectedDate) {
      toast({
        title: "Validation Error",
        description: "Please select a subject and date",
        variant: "destructive",
      });
      return;
    }

    const entries = students.map(s => ({
      studentId: s.studentId,
      subjectId: selectedSubject,
      date: selectedDate,
      status: attendance[s.studentId] || ("present" as "present" | "absent"),
    }));

    console.log('Saving attendance entries:', entries);

    setSaving(true);
    try {
      const result = await saveAttendance(entries);
      console.log('Save attendance result:', result);
      
      if (result.success) {
        toast({ 
          title: "Attendance saved", 
          description: `Saved for ${entries.length} students on ${selectedDate}` 
        });
      } else {
        console.error('Save attendance failed:', result.error);
        toast({ 
          title: "Error saving attendance", 
          description: result.error || "Unknown error occurred", 
          variant: "destructive" 
        });
      }
    } catch (error) {
      console.error('Exception in handleSave:', error);
      toast({ 
        title: "Error saving attendance", 
        description: error instanceof Error ? error.message : "An unexpected error occurred", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportPDF = () => {
    const subjectInfo = subjects.find(s => s.id === selectedSubject);
    const doc = new jsPDF();

    // Add a colored header background
    doc.setFillColor(59, 130, 246); // Blue background
    doc.rect(0, 0, 210, 40, 'F'); // Full width header rectangle
    
    // Main title - centered, bold, white
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255); // White text
    doc.text("Attendance Report", 105, 15, { align: 'center' });
    
    // Subject info - centered, white
    doc.setFontSize(12);
    doc.text(`${subjectInfo?.name || ""} (${subjectInfo?.code || ""})`, 105, 25, { align: 'center' });
    
    // Date info - centered, white
    doc.text(`Date: ${selectedDate}`, 105, 35, { align: 'center' });
    
    // Reset text color for content
    doc.setTextColor(0, 0, 0); // Black text
    doc.setFontSize(11);

    const presentCount = students.filter(s => attendance[s.studentId] === "present").length;
    const absentCount = students.filter(s => attendance[s.studentId] === "absent").length;
    const totalCount = students.length;
    const attendancePercentage = totalCount > 0 ? ((presentCount / totalCount) * 100).toFixed(1) : "0";
    
    // Statistics section with colored background
    doc.setFillColor(243, 244, 246); // Light gray background
    doc.rect(10, 50, 190, 25, 'F');
    
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(`Present: ${presentCount} | Absent: ${absentCount} | Total: ${totalCount}`, 105, 60, { align: 'center' });
    
    // Attendance percentage with color coding
    const percentageColor = parseFloat(attendancePercentage) >= 75 ? [34, 197, 94] : [239, 68, 68]; // Green if >=75%, Red if <75%
    doc.setTextColor(percentageColor[0], percentageColor[1], percentageColor[2]);
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold'); // Bold text
    doc.text(`Attendance Percentage: ${attendancePercentage}%`, 105, 72, { align: 'center' });
    
    // Reset text color and font
    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(11);

    // For single day, total classes = 1, attended = 1 if present, 0 if absent
    const studentData = students.map(student => ({
      rollNumber: student.rollNumber,
      name: student.name,
      status: (attendance[student.studentId] || "present").toUpperCase(),
      totalClasses: 1,
      classesAttended: attendance[student.studentId] === "present" ? 1 : 0,
      cumulativePercentage: attendance[student.studentId] === "present" ? "100.0%" : "0.0%"
    }));

    // Find students with less than 75% attendance (for single day, it's based on current status)
    const lowAttendanceStudents = students.filter(s => attendance[s.studentId] === "absent").map(s => s.name);
    
    let yPos = 85;
    if (lowAttendanceStudents.length > 0) {
      // Low attendance section with light red background
      doc.setFillColor(254, 226, 226); // Light red background
      doc.rect(10, yPos - 5, 190, 20 + (lowAttendanceStudents.length * 6), 'F');
      
      doc.setTextColor(220, 38, 38); // Red text
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(`Students Absent Today (${lowAttendanceStudents.length}):`, 105, yPos, { align: 'center' });
      
      doc.setTextColor(0, 0, 0);
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      yPos += 10;
      
      lowAttendanceStudents.forEach((name, index) => {
        if (yPos > 270) {
          doc.addPage();
          yPos = 20;
        }
        doc.text(`${index + 1}. ${name}`, 20, yPos);
        yPos += 6;
      });
      yPos += 10;
    }

    autoTable(doc, {
      startY: yPos,
      head: [["#", "Roll No", "Name", "Status", "Total Classes", "Classes Attended", "Cumulative %"]],
      body: studentData.map((s, i) => [
        i + 1,
        s.rollNumber,
        s.name,
        s.status,
        s.totalClasses,
        s.classesAttended,
        s.cumulativePercentage
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [59, 130, 246] },
      theme: 'grid',
    });

    doc.save(`attendance_${subjectInfo?.code || "report"}_${selectedDate}.pdf`);
  };

  const handleExportRangePDF = async () => {
    if (!exportFromDate || !exportToDate) {
      toast({
        title: "Validation Error",
        description: "Please select both from and to dates",
        variant: "destructive",
      });
      return;
    }

    if (exportFromDate > exportToDate) {
      toast({
        title: "Validation Error",
        description: "From date cannot be after to date",
        variant: "destructive",
      });
      return;
    }

    setExporting(true);
    try {
      const subjectInfo = subjects.find(s => s.id === selectedSubject);
      const attendanceResult = await getAttendanceRange(selectedSubject, exportFromDate, exportToDate);
      
      if (!attendanceResult.success) {
        throw new Error(attendanceResult.error);
      }

      const attendanceData = attendanceResult.data;
      
      // Debug: Log the actual data structure
      console.log('Attendance data from database:', attendanceData);
      console.log('Sample record structure:', attendanceData[0]);
      
      // Group attendance by date
      const attendanceByDate: Record<string, Record<string, "present" | "absent">> = {};
      attendanceData.forEach((record: { attendance_date?: string; date?: string; student_id: string; status: "present" | "absent" }) => {
        const dateField = record.attendance_date || record.date; // Handle both field names
        console.log('Processing record:', record, 'Date field:', dateField);
        
        if (!attendanceByDate[dateField]) {
          attendanceByDate[dateField] = {};
        }
        attendanceByDate[dateField][record.student_id] = record.status;
      });
      
      console.log('Grouped attendance by date:', attendanceByDate);

      // Calculate attendance percentage for each student (total classes vs attended classes)
      const studentAttendancePercentages: Record<string, { attended: number; total: number; percentage: number }> = {};
      students.forEach(student => {
        let attendedCount = 0;
        let totalClasses = 0;
        
        Object.keys(attendanceByDate).forEach(date => {
          // Count this as a total class if attendance was marked for this date
          const dateAttendance = attendanceByDate[date];
          if (dateAttendance[student.studentId] !== undefined) {
            totalClasses++;
            if (dateAttendance[student.studentId] === "present") {
              attendedCount++;
            }
          }
        });
        
        const percentage = totalClasses > 0 ? (attendedCount / totalClasses) * 100 : 0;
        studentAttendancePercentages[student.studentId] = {
          attended: attendedCount,
          total: totalClasses,
          percentage: percentage
        };
      });

      // Find students with less than 75% attendance
      const lowAttendanceStudents = students
        .filter(s => studentAttendancePercentages[s.studentId].percentage < 75)
        .map(s => ({
          name: s.name,
          rollNumber: s.rollNumber,
          attended: studentAttendancePercentages[s.studentId].attended,
          total: studentAttendancePercentages[s.studentId].total,
          percentage: studentAttendancePercentages[s.studentId].percentage.toFixed(1)
        }))
        .sort((a, b) => parseFloat(a.percentage) - parseFloat(b.percentage));

      const doc = new jsPDF();
      
      // Add a colored header background
      doc.setFillColor(59, 130, 246); // Blue background
      doc.rect(0, 0, 210, 50, 'F'); // Full width header rectangle
      
      // Main title - centered, bold, white
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255); // White text
      doc.text("Attendance Report - Date Range", 105, 15, { align: 'center' });
      
      // Subject info - centered, white
      doc.setFontSize(12);
      doc.text(`Subject: ${subjectInfo?.name || ""} (${subjectInfo?.code || ""})`, 105, 25, { align: 'center' });
      
      // Date range info - centered, white
      doc.text(`From: ${exportFromDate} To: ${exportToDate}`, 105, 35, { align: 'center' });
      
      // Reset text color for content
      doc.setTextColor(0, 0, 0); // Black text
      doc.setFontSize(11);
      
      // Summary statistics
      const totalDays = Object.keys(attendanceByDate).length;
      const totalRecords = attendanceData.length;
      const presentRecords = attendanceData.filter((r: { status: string }) => r.status === "present").length;
      const absentRecords = totalRecords - presentRecords;
      const overallAttendancePercentage = totalRecords > 0 ? ((presentRecords / totalRecords) * 100).toFixed(1) : "0";
      
      // Summary statistics with colored background
      doc.setFillColor(243, 244, 246); // Light gray background
      doc.rect(10, 60, 190, 30, 'F');
      
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Total Days: ${totalDays} | Total Records: ${totalRecords}`, 105, 70, { align: 'center' });
      doc.text(`Present: ${presentRecords} | Absent: ${absentRecords}`, 105, 80, { align: 'center' });
      
      // Overall attendance percentage with color coding
      const overallPercentageColor = parseFloat(overallAttendancePercentage) >= 75 ? [34, 197, 94] : [239, 68, 68]; // Green if >=75%, Red if <75%
      doc.setTextColor(overallPercentageColor[0], overallPercentageColor[1], overallPercentageColor[2]);
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold'); // Bold text
      doc.text(`Overall Attendance: ${overallAttendancePercentage}%`, 105, 90, { align: 'center' });
      
      // Reset text color and font
      doc.setTextColor(0, 0, 0);
      doc.setFont(undefined, 'normal');
      doc.setFontSize(11);

      // Low attendance students section
      let yPos = 105;
      if (lowAttendanceStudents.length > 0) {
        // Low attendance section with light red background
        doc.setFillColor(254, 226, 226); // Light red background
        doc.rect(10, yPos - 5, 190, 20 + (lowAttendanceStudents.length * 6), 'F');
        
        doc.setTextColor(220, 38, 38); // Red text
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text(`Students with < 75% Attendance (${lowAttendanceStudents.length}):`, 105, yPos, { align: 'center' });
        
        doc.setTextColor(0, 0, 0);
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        yPos += 10;
        
        lowAttendanceStudents.forEach((student, index) => {
          if (yPos > 270) {
            doc.addPage();
            yPos = 20;
          }
          doc.text(`${index + 1}. ${student.name} (${student.rollNumber}) - ${student.attended}/${student.total} classes (${student.percentage}%)`, 20, yPos);
          yPos += 6;
        });
        yPos += 10;
      } else {
        doc.setFontSize(10);
        doc.text("All students have 75% or above attendance", 105, yPos, { align: 'center' });
        yPos += 10;
      }

      // Create a single comprehensive table instead of multiple date tables
      let yPosition = yPos;
      
      // Single table header
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text("Overall Attendance Summary", 105, yPosition, { align: 'center' });
      yPosition += 10;
      
      // Create the comprehensive table
      const comprehensiveTableData = students.map(student => ({
        rollNumber: student.rollNumber,
        name: student.name,
        totalClasses: studentAttendancePercentages[student.studentId]?.total || 0,
        classesAttended: studentAttendancePercentages[student.studentId]?.attended || 0,
        cumulativePercentage: `${studentAttendancePercentages[student.studentId]?.percentage.toFixed(1) || "0.0"}%`,
        status: studentAttendancePercentages[student.studentId]?.percentage >= 75 ? "Good" : "Poor"
      }));
      
      autoTable(doc, {
        startY: yPosition,
        head: [["Roll No", "Name", "Total Classes", "Classes Attended", "Cumulative %", "Status"]],
        body: comprehensiveTableData.map((s, i) => [
          s.rollNumber,
          s.name,
          s.totalClasses,
          s.classesAttended,
          s.cumulativePercentage,
          s.status
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: 'grid',
        columnStyles: {
          5: { cellWidth: 25 }, // Status column
          4: { cellWidth: 30 }, // Percentage column
        },
        didDrawCell: (data) => {
          // Color code the status column
          if (data.column.index === 5) { // Status column
            if (data.cell.raw === "Good") {
              doc.setFillColor(34, 197, 94); // Green
            } else {
              doc.setFillColor(239, 68, 68); // Red
            }
            doc.setTextColor(255, 255, 255);
            doc.setFont(undefined, 'bold');
          }
        }
      });

      doc.save(`attendance_range_${subjectInfo?.code || "report"}_${exportFromDate}_to_${exportToDate}.pdf`);
      setShowExportDialog(false);
      toast({
        title: "Export Successful",
        description: "Attendance report exported successfully",
      });
    } catch (error) {
      console.error('Error exporting range PDF:', error);
      toast({
        title: "Export Failed",
        description: error instanceof Error ? error.message : "Failed to export attendance report",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Mark Attendance"
        description="Record daily attendance for your subjects"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowExportDialog(true)} disabled={students.length === 0}>
              <Calendar className="h-4 w-4 mr-1" /> Export Range
            </Button>
            <Button variant="outline" onClick={handleExportPDF} disabled={students.length === 0}>
              <Download className="h-4 w-4 mr-1" /> Export PDF
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.name} ({s.code})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          className="w-44"
          value={selectedDate}
          onChange={e => setSelectedDate(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Student List</CardTitle>
          <Button
            className="bg-accent text-accent-foreground hover:bg-accent/90"
            size="sm"
            onClick={handleSave}
            disabled={saving || students.length === 0}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
            Save Attendance
          </Button>
        </CardHeader>
        <CardContent>
          {loadingStudents ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : students.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No enrolled students.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Roll No</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map(student => {
                  const status = attendance[student.studentId] || "present";
                  return (
                    <TableRow key={student.studentId}>
                      <TableCell className="font-medium text-muted-foreground">{student.rollNumber}</TableCell>
                      <TableCell className="font-medium">{student.name}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setStatus(student.studentId, "present")}
                            className={`min-w-16 ${
                              attendance[student.studentId] === "present" 
                                ? "bg-green-600 hover:bg-green-700 text-white border-green-600 dark:bg-green-700 dark:hover:bg-green-800 dark:border-green-700" 
                                : "bg-background hover:bg-accent text-foreground border-border dark:bg-background dark:hover:bg-accent dark:text-foreground dark:border-border"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Present
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setStatus(student.studentId, "absent")}
                            className={`min-w-16 ${
                              attendance[student.studentId] === "absent" 
                                ? "bg-red-600 hover:bg-red-700 text-white border-red-600 dark:bg-red-700 dark:hover:bg-red-800 dark:border-red-700" 
                                : "bg-background hover:bg-accent text-foreground border-border dark:bg-background dark:hover:bg-accent dark:text-foreground dark:border-border"
                            }`}
                          >
                            <X className="h-3.5 w-3.5 mr-1" />
                            Absent
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Export Range Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Export Attendance Report</DialogTitle>
            <DialogDescription>
              Export attendance data for a specific date range
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="from-date">From Date</Label>
              <Input
                id="from-date"
                type="date"
                value={exportFromDate}
                onChange={(e) => setExportFromDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="to-date">To Date</Label>
              <Input
                id="to-date"
                type="date"
                value={exportToDate}
                onChange={(e) => setExportToDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowExportDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleExportRangePDF}
                disabled={exporting || !exportFromDate || !exportToDate}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Download className="h-4 w-4 mr-1" />
                )}
                {exporting ? "Exporting..." : "Export PDF"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TeacherAttendance;
