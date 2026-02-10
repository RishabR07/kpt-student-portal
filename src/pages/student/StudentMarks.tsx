import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { mockMarks } from "@/data/mockData";
import { Download } from "lucide-react";

const StudentMarks = () => {
  const studentId = "4";
  const myMarks = mockMarks.filter((m) => m.studentId === studentId);

  const subjectGroups = myMarks.reduce((acc, m) => {
    if (!acc[m.subjectName]) acc[m.subjectName] = [];
    acc[m.subjectName].push(m);
    return acc;
  }, {} as Record<string, typeof myMarks>);

  return (
    <div>
      <PageHeader
        title="My Marks"
        description="View assessment scores across all subjects"
        actions={<Button variant="outline"><Download className="h-4 w-4 mr-1" /> Download Report</Button>}
      />

      <div className="space-y-4">
        {Object.entries(subjectGroups).map(([subject, records]) => {
          const total = records.reduce((s, r) => s + r.obtainedMarks, 0);
          const max = records.reduce((s, r) => s + r.maxMarks, 0);
          return (
            <Card key={subject}>
              <CardHeader className="flex-row items-center justify-between pb-3">
                <CardTitle className="text-base">{subject}</CardTitle>
                <span className="text-sm font-bold text-accent">
                  {total}/{max} ({Math.round((total / max) * 100)}%)
                </span>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assessment</TableHead>
                      <TableHead className="text-right">Max Marks</TableHead>
                      <TableHead className="text-right">Obtained</TableHead>
                      <TableHead className="text-right">Percentage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.assessmentType}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{r.maxMarks}</TableCell>
                        <TableCell className="text-right font-medium">{r.obtainedMarks}</TableCell>
                        <TableCell className="text-right">{Math.round((r.obtainedMarks / r.maxMarks) * 100)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default StudentMarks;
