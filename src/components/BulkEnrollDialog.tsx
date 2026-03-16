import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Upload,
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Users,
} from "lucide-react";
import {
  parseEnrollmentCSV,
  bulkEnrollStudents,
  type StudentEnrollmentData,
  type EnrollmentResult,
} from "@/services/enrollmentService";

interface BulkEnrollDialogProps {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  onSuccess?: (result: EnrollmentResult) => void;
}

export function BulkEnrollDialog({
  subjectId,
  subjectCode,
  subjectName,
  onSuccess,
}: BulkEnrollDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "result">("upload");
  const [csvData, setCSVData] = useState<StudentEnrollmentData[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [enrollResult, setEnrollResult] = useState<EnrollmentResult | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const { data, errors } = parseEnrollmentCSV(text);
      const normalized = data.map((row) => ({
        ...row,
        subjectCode: row.subjectCode || subjectCode,
      }));

      if (errors.length > 0) {
        setParseErrors(errors);
        if (normalized.length === 0) {
          toast({
            title: "CSV Parse Error",
            description: errors[0],
            variant: "destructive",
          });
          return;
        }
      }

      setCSVData(normalized);
      setParseErrors(errors);
      setStep(normalized.length > 0 ? "preview" : "upload");
    } catch (error) {
      toast({
        title: "Error reading file",
        description: error instanceof Error ? error.message : "Could not read CSV file",
        variant: "destructive",
      });
    }
  };

  const handleEnroll = async () => {
    setStep("importing");
    setImporting(true);

    try {
      const result = await bulkEnrollStudents(subjectId, csvData);
      setEnrollResult(result);
      setStep("result");

      toast({
        title: "Enrollment Complete",
        description:
          result.failed > 0 && result.errors.length > 0
            ? `Successfully enrolled ${result.success} students. ${result.failed} failed. First error: ${result.errors[0].error}`
            : `Successfully enrolled ${result.success} students. ${result.failed} failed.`,
        variant: result.failed === 0 ? "default" : "destructive",
      });

      onSuccess?.(result);
    } catch (error) {
      toast({
        title: "Enrollment Failed",
        description: error instanceof Error ? error.message : "Enrollment failed",
        variant: "destructive",
      });
      setStep("preview");
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const template = `# Student Enrollment CSV Template
# Format: studentEmail, subjectCode, enrollmentDate (optional), status (optional)
# - studentEmail: Email address of student (new users will be created automatically)
# - subjectCode: Subject code (e.g., CS101, MATH201)
# - enrollmentDate: Date in YYYY-MM-DD format (optional, defaults to today)
# - status: enrolled/dropped/completed (optional, defaults to enrolled)
#
# IMPORTANT: This will automatically create new users if they don't exist.
# Temporary passwords will be generated and can be changed by students on first login.

studentEmail,subjectCode,enrollmentDate,status
john.doe@example.com,${subjectCode},2026-02-17,enrolled
jane.smith@example.com,${subjectCode},,enrolled
new.student@example.com,${subjectCode},2026-02-18,enrolled`;

    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/csv;charset=utf-8," + encodeURIComponent(template)
    );
    element.setAttribute("download", `enroll_${subjectCode}_template.csv`);
    element.click();
  };

  const handleReset = () => {
    setStep("upload");
    setCSVData([]);
    setParseErrors([]);
    setEnrollResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    setOpen(false);
    handleReset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Users className="h-4 w-4 mr-1" /> Bulk Enroll
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Enroll Students</DialogTitle>
          <DialogDescription>
            Enroll multiple students in {subjectName} ({subjectCode})
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={step} className="w-full">
          {/* Step 1: Upload */}
          <TabsContent value="upload" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Step 1: Upload CSV File</CardTitle>
                <CardDescription>
                  Format: studentEmail (or email), subjectCode, enrollmentDate (optional), status (enrolled/dropped/completed)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground mb-4">
                    Drag and drop your CSV file here, or click to select
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="mr-2"
                  >
                    Select File
                  </Button>
                  <Button variant="ghost" onClick={handleDownloadTemplate}>
                    <Download className="h-4 w-4 mr-1" /> Download Template
                  </Button>
                </div>

                {parseErrors.length > 0 && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Parse Errors ({parseErrors.length})</AlertTitle>
                    <AlertDescription>
                      <ul className="list-disc pl-5 mt-2">
                        {parseErrors.slice(0, 5).map((error, idx) => (
                          <li key={idx} className="text-sm">
                            {error}
                          </li>
                        ))}
                        {parseErrors.length > 5 && (
                          <li className="text-sm">
                            ...and {parseErrors.length - 5} more errors
                          </li>
                        )}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Step 2: Preview */}
          <TabsContent value="preview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Step 2: Preview Data</CardTitle>
                <CardDescription>
                  Review the students to be enrolled ({csvData.length})
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-2">Email</th>
                        <th className="text-left py-2 px-2">Subject Code</th>
                        <th className="text-left py-2 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvData.slice(0, 5).map((row, idx) => (
                        <tr key={idx} className="border-b hover:bg-muted/50">
                          <td className="py-2 px-2 text-xs">{row.studentEmail}</td>
                          <td className="py-2 px-2 text-xs">{row.subjectCode}</td>
                          <td className="py-2 px-2 text-xs">
                            <span className="capitalize text-green-600">{row.status || "enrolled"}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {csvData.length > 5 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      ...and {csvData.length - 5} more rows
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button onClick={handleEnroll} className="flex-1 bg-accent text-accent-foreground">
                Proceed with Enrollment
              </Button>
            </div>
          </TabsContent>

          {/* Step 3: Importing */}
          <TabsContent value="importing" className="space-y-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="h-12 w-12 animate-spin text-accent mb-4" />
                  <p className="text-lg font-semibold">Enrolling Students...</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Please wait while we process the enrollments
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Step 4: Results */}
          <TabsContent value="result" className="space-y-4">
            {enrollResult && (
              <>
                <Alert
                  className={
                    enrollResult.failed === 0
                      ? "border-green-200 bg-green-50"
                      : "border-orange-200 bg-orange-50"
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>
                    {enrollResult.failed === 0 ? "Success!" : "Enrollment Complete"}
                  </AlertTitle>
                  <AlertDescription>
                    Successfully enrolled {enrollResult.success} students • {enrollResult.failed}{" "}
                    failed
                  </AlertDescription>
                </Alert>

                {enrollResult.errors.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Failed Enrollments</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {enrollResult.errors.map((error, idx) => (
                          <div key={idx} className="p-2 border rounded text-xs">
                            <p className="font-semibold text-red-600">{error.email}</p>
                            <p className="text-muted-foreground">{error.error}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleClose} className="flex-1">
                Close
              </Button>
              <Button onClick={handleReset} className="flex-1 bg-accent text-accent-foreground">
                Import Another File
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
