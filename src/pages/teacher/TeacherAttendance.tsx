import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mockStudents, mockSubjects } from "@/data/mockData";
import { Check, X, Save } from "lucide-react";

const TeacherAttendance = () => {
  const mySubjects = mockSubjects.filter((s) => s.teacherId === "2");
  const [selectedSubject, setSelectedSubject] = useState(mySubjects[0]?.id || "");
  const [attendance, setAttendance] = useState<Record<string, "present" | "absent">>({});

  const students = mockStudents.filter((s) => s.department === "Computer Science");

  const toggleStatus = (studentId: string) => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === "present" ? "absent" : "present",
    }));
  };

  return (
    <div>
      <PageHeader title="Mark Attendance" description="Record daily attendance for your subjects" />

      <div className="mb-4 flex items-center gap-3">
        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            {mySubjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name} ({s.code})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">Date: {new Date().toLocaleDateString()}</span>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Student List</CardTitle>
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90" size="sm">
            <Save className="h-4 w-4 mr-1" /> Save Attendance
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Roll No</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => {
                const status = attendance[student.id] || "present";
                return (
                  <TableRow key={student.id}>
                    <TableCell className="font-medium text-muted-foreground">{student.rollNo}</TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell className="text-center">
                      <Button
                        variant={status === "present" ? "default" : "destructive"}
                        size="sm"
                        onClick={() => toggleStatus(student.id)}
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
        </CardContent>
      </Card>
    </div>
  );
};

export default TeacherAttendance;
