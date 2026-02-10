import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { mockAttendance, mockSubjects } from "@/data/mockData";
import { Download } from "lucide-react";

const StudentAttendance = () => {
  const studentId = "4";
  const myAttendance = mockAttendance.filter((a) => a.studentId === studentId);

  const subjectStats = mockSubjects.filter(s => s.teacherId === "2").map((sub) => {
    const records = myAttendance.filter((a) => a.subjectId === sub.id);
    const present = records.filter((a) => a.status === "present").length;
    const total = records.length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    return { ...sub, present, total, rate };
  });

  return (
    <div>
      <PageHeader
        title="My Attendance"
        description="View attendance records across all subjects"
        actions={<Button variant="outline"><Download className="h-4 w-4 mr-1" /> Download Report</Button>}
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
              {myAttendance.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-muted-foreground">{a.date}</TableCell>
                  <TableCell className="font-medium">{a.subjectName}</TableCell>
                  <TableCell>
                    <Badge variant={a.status === "present" ? "default" : "destructive"} className="text-xs capitalize">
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
