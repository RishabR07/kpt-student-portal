import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Users } from "lucide-react";
import { getTeacherId, getTeacherSubjectsList, getEnrolledStudents, type EnrolledStudent } from "@/services/teacherHelpers";
import { BulkEnrollDialog } from "@/components/BulkEnrollDialog";
import { IndividualEnrollDialog } from "@/components/IndividualEnrollDialog";

export default function TeacherEnrollments() {
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<{ id: string; code: string; name: string; semester: number }[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [students, setStudents] = useState<EnrolledStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSubjects = async (tid?: string) => {
    const subs = await getTeacherSubjectsList(tid);
    setSubjects(subs);
    if (subs.length === 0) {
      setSelectedSubject("");
      setStudents([]);
      return;
    }

    setSelectedSubject((current) => {
      const exists = subs.some((sub) => sub.id === current);
      return exists ? current : subs[0].id;
    });
  };

  const loadStudents = async (subjectId: string) => {
    setLoadingStudents(true);
    const enrolledStudents = await getEnrolledStudents(subjectId);
    setStudents(enrolledStudents);
    setLoadingStudents(false);
  };

  useEffect(() => {
    (async () => {
      try {
        const tid = await getTeacherId();
        if (tid) {
          setTeacherId(tid);
        }
        await loadSubjects(tid || undefined);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!selectedSubject) return;
    loadStudents(selectedSubject);
  }, [selectedSubject]);

  const selectedSubjectInfo = subjects.find((subject) => subject.id === selectedSubject);

  const handleBulkEnrollSuccess = async () => {
    if (!selectedSubject) return;
    await loadSubjects(teacherId || undefined);
    await loadStudents(selectedSubject);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Student Enrollments"
        description="View students enrolled in your subjects"
        actions={
          selectedSubjectInfo ? (
            <div className="flex gap-2">
              <IndividualEnrollDialog
                subjectId={selectedSubjectInfo.id}
                subjectCode={selectedSubjectInfo.code}
                subjectName={selectedSubjectInfo.name}
                onSuccess={handleBulkEnrollSuccess}
              />
              <BulkEnrollDialog
                subjectId={selectedSubjectInfo.id}
                subjectCode={selectedSubjectInfo.code}
                subjectName={selectedSubjectInfo.name}
                onSuccess={handleBulkEnrollSuccess}
              />
            </div>
          ) : null
        }
      />

      {error && (
        <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      )}

      <div className="flex items-center gap-3 mb-4">
        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-72">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.name} ({s.code})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="text-xs">
          <Users className="h-3 w-3 mr-1" />
          {students.length} enrolled
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Enrolled Students</CardTitle>
          <CardDescription>Students enrolled in the selected subject</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingStudents ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : students.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No students enrolled yet. Use Bulk Enroll to import students for this subject.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student, idx) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{student.rollNumber}</TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell className="text-muted-foreground">{student.email}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
