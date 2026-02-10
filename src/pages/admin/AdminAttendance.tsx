import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { mockAttendance } from "@/data/mockData";
import { Download } from "lucide-react";

const AdminAttendance = () => (
  <div>
    <PageHeader
      title="Attendance Reports"
      description="System-wide attendance data and reports"
      actions={
        <Button variant="outline">
          <Download className="h-4 w-4 mr-1" /> Export PDF
        </Button>
      }
    />

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {[
        { label: "Today's Records", value: mockAttendance.filter((a) => a.date === "2025-02-10").length },
        { label: "Present Today", value: mockAttendance.filter((a) => a.date === "2025-02-10" && a.status === "present").length },
        { label: "Absent Today", value: mockAttendance.filter((a) => a.date === "2025-02-10" && a.status === "absent").length },
      ].map((s) => (
        <Card key={s.label}>
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>

    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent Attendance Records</CardTitle>
      </CardHeader>
      <CardContent>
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
            {mockAttendance.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.studentName}</TableCell>
                <TableCell className="text-muted-foreground">{a.subjectName}</TableCell>
                <TableCell className="text-muted-foreground">{a.date}</TableCell>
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

export default AdminAttendance;
