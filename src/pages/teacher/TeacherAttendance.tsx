import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Check, X, Save, Download, Loader2 } from "lucide-react";
import { getTeacherId, getTeacherSubjectsList, getEnrolledStudents, type EnrolledStudent } from "@/services/teacherHelpers";
import { saveAttendance, getAttendance } from "@/services/attendanceService";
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
  }, []);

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
        attendanceResult.data.forEach((a: any) => {
          existing[a.student_id] = a.status;
        });
      }
      setAttendance(existing);
      setLoadingStudents(false);
    });
  }, [selectedSubject, selectedDate]);

  const toggleStatus = (studentId: string) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: prev[studentId] === "present" ? "absent" : "present",
    }));
  };

  const handleSave = async () => {
    const entries = students.map(s => ({
      studentId: s.studentId,
      subjectId: selectedSubject,
      date: selectedDate,
      status: attendance[s.studentId] || ("present" as "present" | "absent"),
    }));

    setSaving(true);
    const result = await saveAttendance(entries);
    setSaving(false);

    if (result.success) {
      toast({ title: "Attendance saved", description: `Saved for ${entries.length} students on ${selectedDate}` });
    } else {
      toast({ title: "Error", description: result.error, variant: "destructive" });
    }
  };

  const handleExportPDF = () => {
    const subjectInfo = subjects.find(s => s.id === selectedSubject);
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text(`Attendance Report`, 14, 20);
    doc.setFontSize(11);
    doc.text(`Subject: ${subjectInfo?.name || ""} (${subjectInfo?.code || ""})`, 14, 30);
    doc.text(`Date: ${selectedDate}`, 14, 37);

    const presentCount = students.filter(s => attendance[s.studentId] === "present").length;
    const absentCount = students.filter(s => attendance[s.studentId] === "absent").length;
    doc.text(`Present: ${presentCount} | Absent: ${absentCount} | Total: ${students.length}`, 14, 44);

    autoTable(doc, {
      startY: 52,
      head: [["#", "Roll No", "Name", "Status"]],
      body: students.map((s, i) => [
        i + 1,
        s.rollNumber,
        s.name,
        (attendance[s.studentId] || "present").toUpperCase(),
      ]),
      styles: { fontSize: 10 },
      headStyles: { fillColor: [59, 130, 246] },
    });

    doc.save(`attendance_${subjectInfo?.code || "report"}_${selectedDate}.pdf`);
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
          <Button variant="outline" onClick={handleExportPDF} disabled={students.length === 0}>
            <Download className="h-4 w-4 mr-1" /> Export PDF
          </Button>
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
                        <Button
                          variant={status === "present" ? "default" : "destructive"}
                          size="sm"
                          onClick={() => toggleStatus(student.studentId)}
                          className="min-w-20"
                        >
                          {status === "present" ? <Check className="h-3.5 w-3.5 mr-1" /> : <X className="h-3.5 w-3.5 mr-1" />}
                          {status === "present" ? "Present" : "Absent"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TeacherAttendance;
