import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { fetchStudentMarksData, type MarksRecord } from "@/services/studentService";
import { Download } from "lucide-react";
import { useState, useEffect } from "react";

const StudentMarks = () => {
  const { user } = useAuth();
  const [marksData, setMarksData] = useState<MarksRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadMarksData = async () => {
      if (!user) return;

      try {
        setLoading(true);
        setError(null);
        const data = await fetchStudentMarksData(user);
        setMarksData(data);
      } catch (err) {
        console.error("Failed to load marks data:", err);
        setError("Failed to load marks data");
      } finally {
        setLoading(false);
      }
    };

    loadMarksData();
  }, [user]);

  const subjectGroups = marksData.reduce((acc, m) => {
    if (!acc[m.subjectName]) acc[m.subjectName] = [];
    acc[m.subjectName].push(m);
    return acc;
  }, {} as Record<string, MarksRecord[]>);

  const handleDownloadReport = () => {
    // TODO: Implement download functionality
    console.log("Download report clicked");
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-64 bg-muted animate-pulse rounded" />
          ))}
        </div>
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

  if (marksData.length === 0) {
    return (
      <div>
        <PageHeader
          title="My Marks"
          description="View assessment scores across all subjects"
          actions={<Button variant="outline" onClick={handleDownloadReport}><Download className="h-4 w-4 mr-1" /> Download Report</Button>}
        />
        <div className="text-center py-12">
          <p className="text-muted-foreground">No marks data available</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="My Marks"
        description="View assessment scores across all subjects"
        actions={<Button variant="outline" onClick={handleDownloadReport}><Download className="h-4 w-4 mr-1" /> Download Report</Button>}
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
                        <TableCell className="text-right">{r.percentage}%</TableCell>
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
