import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mockStudents, mockSubjects } from "@/data/mockData";
import { Save, Download } from "lucide-react";

const TeacherMarks = () => {
  const mySubjects = mockSubjects.filter((s) => s.teacherId === "2");
  const [selectedSubject, setSelectedSubject] = useState(mySubjects[0]?.id || "");
  const [assessmentType, setAssessmentType] = useState("Unit Test 1");
  const [marks, setMarks] = useState<Record<string, string>>({});

  const students = mockStudents.filter((s) => s.department === "Computer Science");

  return (
    <div>
      <PageHeader
        title="Enter Marks"
        description="Record assessment marks for your students"
        actions={
          <Button variant="outline"><Download className="h-4 w-4 mr-1" /> Export PDF</Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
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
        <Select value={assessmentType} onValueChange={setAssessmentType}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["Unit Test 1", "Unit Test 2", "Assignment 1", "Assignment 2", "Mid Sem", "End Sem"].map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Marks Entry (Max: 25)</CardTitle>
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90" size="sm">
            <Save className="h-4 w-4 mr-1" /> Save Marks
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Roll No</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="w-32">Marks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium text-muted-foreground">{student.rollNo}</TableCell>
                  <TableCell className="font-medium">{student.name}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      max="25"
                      placeholder="0"
                      className="w-20"
                      value={marks[student.id] || ""}
                      onChange={(e) => setMarks((prev) => ({ ...prev, [student.id]: e.target.value }))}
                    />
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

export default TeacherMarks;
