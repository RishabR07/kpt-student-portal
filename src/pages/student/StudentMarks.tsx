import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { fetchStudentMarksData, type MarksRecord } from "@/services/studentService";
import { useToast } from "@/hooks/use-toast";
import { Download } from "lucide-react";
import { useState, useEffect } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const StudentMarks = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [marksData, setMarksData] = useState<MarksRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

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

  const handleDownloadReport = async () => {
    if (!user) return;

    if (marksData.length === 0) {
      toast({
        title: "No data to export",
        description: "No marks records found for your account.",
        variant: "destructive",
      });
      return;
    }

    setExporting(true);
    try {
      const doc = new jsPDF();
      const generatedOn = new Date().toISOString().split("T")[0];

      const overallObtained = marksData.reduce((sum, r) => sum + r.obtainedMarks, 0);
      const overallMax = marksData.reduce((sum, r) => sum + r.maxMarks, 0);
      const overallPct = overallMax > 0 ? Math.round((overallObtained / overallMax) * 100) : 0;

      doc.setFontSize(16);
      doc.text("Marks Report", 14, 18);

      doc.setFontSize(11);
      doc.text(`Student: ${user.name}`, 14, 28);
      doc.text(`Email: ${user.email}`, 14, 34);
      doc.text(`Generated: ${generatedOn}`, 14, 40);
      doc.text(`Overall: ${overallObtained}/${overallMax} (${overallPct}%)`, 14, 46);

      doc.setFontSize(13);
      doc.text("Subject Summary", 14, 58);

      const subjectSummaryRows = Object.entries(subjectGroups)
        .map(([subject, records]) => {
          const total = records.reduce((s, r) => s + r.obtainedMarks, 0);
          const max = records.reduce((s, r) => s + r.maxMarks, 0);
          const pct = max > 0 ? Math.round((total / max) * 100) : 0;
          return [subject, `${total}/${max}`, `${pct}%`];
        })
        .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

      autoTable(doc, {
        startY: 62,
        head: [["Subject", "Total", "Percentage"]],
        body: subjectSummaryRows,
        styles: { fontSize: 10 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: "grid",
      });

      const afterSummaryY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 62;

      doc.setFontSize(13);
      doc.text("Detailed Records", 14, afterSummaryY + 12);

      const detailedRows = [...marksData]
        .sort((a, b) => (a.subjectName === b.subjectName ? a.assessmentType.localeCompare(b.assessmentType) : a.subjectName.localeCompare(b.subjectName)))
        .map((r) => [r.subjectName, r.assessmentType, String(r.maxMarks), String(r.obtainedMarks), `${r.percentage}%`]);

      autoTable(doc, {
        startY: afterSummaryY + 16,
        head: [["Subject", "Assessment", "Max", "Obtained", "Percentage"]],
        body: detailedRows,
        styles: { fontSize: 10 },
        headStyles: { fillColor: [59, 130, 246] },
        theme: "grid",
      });

      doc.save(`marks_report_${generatedOn}.pdf`);

      toast({
        title: "Report downloaded",
        description: "Your marks report has been exported as a PDF.",
      });
    } catch (err) {
      console.error("Failed to export marks report:", err);
      toast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Failed to export marks report",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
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
          actions={
            <Button variant="outline" onClick={handleDownloadReport} disabled={exporting}>
              <Download className="h-4 w-4 mr-1" /> {exporting ? "Downloading..." : "Download Report"}
            </Button>
          }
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
        actions={
          <Button variant="outline" onClick={handleDownloadReport} disabled={exporting}>
            <Download className="h-4 w-4 mr-1" /> {exporting ? "Downloading..." : "Download Report"}
          </Button>
        }
      />

      <div className="space-y-4">
        {Object.entries(subjectGroups).map(([subject, records]) => {
          const total = records.reduce((s, r) => s + (Number(r.obtainedMarks) || 0), 0);
          const max = records.reduce((s, r) => s + (Number(r.maxMarks) || 0), 0);
          const overallPercentage = max > 0 ? Math.round((total / max) * 100) : 0;
          return (
            <Card key={subject}>
              <CardHeader className="flex-row items-center justify-between pb-3">
                <CardTitle className="text-base">{subject}</CardTitle>
                <span className="text-sm font-bold text-accent">
                  {total.toFixed(2)}/{max.toFixed(2)} ({overallPercentage}%)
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
                        <TableCell className="text-right text-muted-foreground">{(Number(r.maxMarks) || 0).toFixed(2)}</TableCell>
                        <TableCell className="text-right font-medium">{(Number(r.obtainedMarks) || 0).toFixed(2)}</TableCell>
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
