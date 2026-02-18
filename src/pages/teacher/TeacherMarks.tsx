import { useState, useEffect, useRef } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Save, Download, Upload, Loader2, Wrench } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getTeacherId, getTeacherSubjectsList, getEnrolledStudents, type EnrolledStudent } from "@/services/teacherHelpers";
import { saveMarks, getMarks, parseMarksCSV } from "@/services/marksService";
import { fixStudentNames } from "@/utils/fixStudentNames";

const ASSESSMENT_TYPES = ["Unit Test 1", "Unit Test 2", "Assignment 1", "Assignment 2", "Mid Sem", "End Sem"];

const TeacherMarks = () => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subjects, setSubjects] = useState<{ id: string; code: string; name: string; semester: number }[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [assessmentType, setAssessmentType] = useState(ASSESSMENT_TYPES[0]);
  const [students, setStudents] = useState<EnrolledStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [maxMarks, setMaxMarks] = useState("25");
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fixing, setFixing] = useState(false);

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
  }, [toast]); // Add toast to dependencies

  useEffect(() => {
    if (!selectedSubject) return;
    setLoadingStudents(true);
    Promise.all([
      getEnrolledStudents(selectedSubject),
      getMarks(selectedSubject, assessmentType),
    ]).then(([enrolledStudents, marksResult]) => {
      setStudents(enrolledStudents);
      // Pre-fill existing marks
      const existingMarks: Record<string, string> = {};
      if (marksResult.success && marksResult.data) {
        marksResult.data.forEach((m: { student_id: string; obtained_marks: number; max_marks?: number }) => {
          existingMarks[m.student_id] = String(m.obtained_marks);
          if (m.max_marks) setMaxMarks(String(m.max_marks));
        });
      }
      setMarks(existingMarks);
      setLoadingStudents(false);
    });
  }, [selectedSubject, assessmentType]);

  const handleSave = async () => {
    console.log('Current marks state:', marks);
    console.log('Students:', students);
    console.log('Selected subject:', selectedSubject);
    console.log('Assessment type:', assessmentType);
    console.log('Max marks:', maxMarks);

    const entries = students
      .filter(s => {
        const hasMark = marks[s.studentId] !== undefined && marks[s.studentId] !== "";
        console.log(`Student ${s.studentId} (${s.name}): has mark = ${hasMark}, mark value = ${marks[s.studentId]}`);
        return hasMark;
      })
      .map(s => {
        const markValue = parseInt(marks[s.studentId]);
        const maxMarksValue = parseInt(maxMarks);
        
        console.log(`Processing entry for ${s.name}: mark=${markValue}, max=${maxMarksValue}`);
        
        return {
          studentId: s.studentId,
          subjectId: selectedSubject,
          assessment: assessmentType,  // Changed from assessmentType to assessment
          maxMarks: maxMarksValue,
          obtainedMarks: markValue
        };
      });

    console.log('Final entries to save:', entries);

    if (entries.length === 0) {
      toast({ title: "No marks to save", description: "Enter marks for at least one student", variant: "destructive" });
      return;
    }

    // Validate marks
    const invalidEntries = entries.filter(e => e.obtainedMarks < 0 || e.obtainedMarks > e.maxMarks);
    if (invalidEntries.length > 0) {
      toast({ 
        title: "Invalid marks", 
        description: "Some marks are invalid (negative or greater than maximum marks)", 
        variant: "destructive" 
      });
      return;
    }

    setSaving(true);
    console.log('Calling saveMarks with entries:', entries);
    const result = await saveMarks(entries);
    setSaving(false);

    console.log('Save result:', result);

    if (result.success) {
      toast({ title: "Marks saved", description: `Saved marks for ${entries.length} students` });
    } else {
      console.error('Save failed with error:', result.error);
      toast({ title: "Error saving marks", description: result.error, variant: "destructive" });
    }
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const { data, errors } = parseMarksCSV(text);

      if (errors.length > 0) {
        toast({ title: "CSV Errors", description: errors.slice(0, 3).join("; "), variant: "destructive" });
        if (data.length === 0) { setImporting(false); return; }
      }

      // Resolve student emails to IDs
      const entries = [];
      for (const row of data) {
        const student = students.find(s => s.email === row.studentEmail);
        if (student) {
          entries.push({
            studentId: student.studentId,
            subjectId: selectedSubject,
            assessment: row.assessmentType,  // Changed from assessmentType to assessment
            maxMarks: row.maxMarks,
            obtainedMarks: row.obtainedMarks,
          });
        }
      }

      if (entries.length > 0) {
        const result = await saveMarks(entries);
        if (result.success) {
          toast({ title: "Import complete", description: `Imported marks for ${entries.length} students` });
          // Refresh marks
          const marksResult = await getMarks(selectedSubject, assessmentType);
          if (marksResult.success) {
            const updated: Record<string, string> = {};
            marksResult.data.forEach((m: { student_id: string; obtained_marks: number }) => { 
              updated[m.student_id] = String(m.obtained_marks); 
            });
            setMarks(updated);
          }
        } else {
          toast({ title: "Import failed", description: result.error, variant: "destructive" });
        }
      } else {
        toast({ title: "No matching students", description: "Emails in CSV don't match enrolled students", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to read CSV file", variant: "destructive" });
    }
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadTemplate = () => {
    const csv = `studentEmail,assessmentType,maxMarks,obtainedMarks\n` +
      students.slice(0, 3).map(s => `${s.email},${assessmentType},${maxMarks},0`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "marks_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFixStudentNames = async () => {
    setFixing(true);
    try {
      // First, let's check what's actually in the database
      const { data: allProfiles } = await supabase
        .from("profiles")
        .select("id, name, email")
        .limit(10);
      
      console.log('Sample profiles from database:', allProfiles);
      
      await fixStudentNames();
      toast({ 
        title: "Fix Complete", 
        description: "Student names have been updated. Please refresh the page." 
      });
      // Refresh the students data
      if (selectedSubject) {
        setLoadingStudents(true);
        const enrolledStudents = await getEnrolledStudents(selectedSubject);
        setStudents(enrolledStudents);
        setLoadingStudents(false);
      }
    } catch (error) {
      toast({ 
        title: "Fix Failed", 
        description: error instanceof Error ? error.message : "Failed to fix student names", 
        variant: "destructive" 
      });
    } finally {
      setFixing(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Enter Marks"
        description="Record assessment marks for your students"
        actions={
          <div className="flex gap-2">
            <input ref={fileInputRef} type="file" accept=".csv" onChange={handleBulkImport} className="hidden" />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={importing || !selectedSubject}>
              <Upload className="h-4 w-4 mr-1" /> {importing ? "Importing..." : "Bulk Import CSV"}
            </Button>
            <Button variant="outline" onClick={handleDownloadTemplate} disabled={students.length === 0}>
              <Download className="h-4 w-4 mr-1" /> Template
            </Button>
            <Button variant="outline" onClick={handleFixStudentNames} disabled={fixing || students.length === 0}>
              {fixing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  Fixing...
                </>
              ) : (
                <>
                  <Wrench className="h-4 w-4 mr-1" />
                  Fix Names
                </>
              )}
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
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
        <Select value={assessmentType} onValueChange={setAssessmentType}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ASSESSMENT_TYPES.map(t => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Max:</span>
          <Input
            type="number"
            className="w-20"
            value={maxMarks}
            onChange={e => setMaxMarks(e.target.value)}
            min="1"
          />
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Marks Entry (Max: {maxMarks})</CardTitle>
          <Button
            className="bg-accent text-accent-foreground hover:bg-accent/90"
            size="sm"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
            Save Marks
          </Button>
        </CardHeader>
        <CardContent>
          {loadingStudents ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : students.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No enrolled students. Enroll students first.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Roll No</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-32">Marks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map(student => (
                  <TableRow key={student.studentId}>
                    <TableCell className="font-medium text-muted-foreground">{student.rollNumber}</TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max={maxMarks}
                        placeholder="0"
                        className="w-20"
                        value={marks[student.studentId] || ""}
                        onChange={e => setMarks(prev => ({ ...prev, [student.studentId]: e.target.value }))}
                      />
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

export default TeacherMarks;
