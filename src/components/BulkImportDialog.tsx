import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Upload, AlertCircle, CheckCircle2, Download, Loader2 } from "lucide-react";
import { parseCSV, CSVUserRecord } from "@/services/bulkImport";
import { callBulkCreateUsersFunction } from "@/services/edgeFunctions";

export interface BulkImportResult {
  success: number;
  failed: number;
  errors: Array<{ email: string; error: string }>;
}

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (result: BulkImportResult) => void;
}

export function BulkImportDialog({ open, onOpenChange, onSuccess }: BulkImportDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [step, setStep] = useState<"upload" | "preview" | "importing" | "result">("upload");
  const [csvData, setCSVData] = useState<CSVUserRecord[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const { data, errors } = parseCSV(text);

      if (errors.length > 0) {
        setParseErrors(errors);
        if (data.length === 0) {
          toast({
            title: "CSV Parse Error",
            description: errors[0],
            variant: "destructive",
          });
          return;
        }
      }

      setCSVData(data);
      setParseErrors(errors);
      setStep(data.length > 0 ? "preview" : "upload");
    } catch (error) {
      toast({
        title: "Error reading file",
        description: error instanceof Error ? error.message : "Could not read CSV file",
        variant: "destructive",
      });
    }
  };

  const handleImport = async () => {
    setStep("importing");
    try {
      // Call edge function for bulk import
      const result = await callBulkCreateUsersFunction({
        users: csvData.map((user) => ({
          email: user.email,
          password: 'TempPass1!',
          name: user.name,
          role: user.role as 'admin' | 'teacher' | 'student',
          department: user.department,
          rollNumber: user.rollNumber,
        })),
      });

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Edge function failed');
      }

      const data = result.data as BulkImportResult;
      setImportResult(data);
      setStep("result");

      toast({
        title: "Import Complete",
        description: `Successfully imported ${data.success} users. ${data.failed} failed.`,
        variant: data.failed === 0 ? "default" : "destructive",
      });

      onSuccess?.(data);
    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Import failed",
        variant: "destructive",
      });
      setStep("preview");
    }
  };

  const handleDownloadTemplate = () => {
    const template = `name,email,role,password,department,rollNumber,employeeId
John Doe,john.doe@kpt.edu,student,password123,Computer Science,CS2024001,
Jane Smith,jane.smith@kpt.edu,teacher,password123,Computer Science,,EMP001
Admin User,admin@kpt.edu,admin,password123,Administration,,`;

    const element = document.createElement("a");
    element.setAttribute("href", "data:text/csv;charset=utf-8," + encodeURIComponent(template));
    element.setAttribute("download", "users_template.csv");
    element.click();
  };

  const handleReset = () => {
    setStep("upload");
    setCSVData([]);
    setParseErrors([]);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    handleReset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Import Users</DialogTitle>
          <DialogDescription>Import multiple users from a CSV file</DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Important: Create Users First</AlertTitle>
              <AlertDescription>
                <strong>Before importing:</strong>
                <ol className="list-decimal list-inside text-sm mt-2 space-y-1">
                  <li>Go to <strong>Supabase Dashboard → Authentication → Users</strong></li>
                  <li>Click <strong>"Add user"</strong> and create users with their emails and passwords</li>
                  <li>Then import CSV to create their profiles and roles</li>
                </ol>
                CSV should contain: name, email, role, password, and optional: department, rollNumber, employeeId
              </AlertDescription>
            </Alert>

            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm font-medium mb-2">Drag and drop your CSV file</p>
              <p className="text-xs text-muted-foreground mb-4">or</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                Select File
              </Button>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={handleDownloadTemplate}
            >
              <Download className="h-4 w-4 mr-2" />
              Download Sample Template
            </Button>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            {parseErrors.length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Parse Warnings</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc list-inside text-sm mt-2">
                    {parseErrors.map((error, i) => (
                      <li key={i}>{error}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Rate Limit Notice</AlertTitle>
              <AlertDescription>
                Supabase free tier limits signup requests. The import will add a 3-second delay between each user to avoid hitting the rate limit. For large imports (10+ users), please import in smaller batches with time in between.
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Users to Import: {csvData.length}</CardTitle>
                <CardDescription>Review the data before importing</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="text-sm w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Name</th>
                        <th className="text-left p-2">Email</th>
                        <th className="text-left p-2">Role</th>
                        <th className="text-left p-2">Department</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvData.slice(0, 5).map((user, i) => (
                        <tr key={i} className="border-b hover:bg-muted/50">
                          <td className="p-2">{user.name}</td>
                          <td className="p-2 text-muted-foreground">{user.email}</td>
                          <td className="p-2">
                            <span className="text-xs bg-secondary px-2 py-1 rounded">
                              {user.role}
                            </span>
                          </td>
                          <td className="p-2 text-muted-foreground">{user.department || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {csvData.length > 5 && (
                    <p className="text-xs text-muted-foreground p-2">
                      ... and {csvData.length - 5} more users
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button
                onClick={handleImport}
                className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90"
              >
                Import {csvData.length} Users
              </Button>
            </div>
          </div>
        )}

        {step === "importing" && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-accent" />
              <p className="font-medium">Importing users...</p>
              <p className="text-sm text-muted-foreground">Please wait, this may take a moment</p>
            </div>
          </div>
        )}

        {step === "result" && importResult && (
          <div className="space-y-4">
            <Alert variant={importResult.failed === 0 ? "default" : "destructive"}>
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Import Complete</AlertTitle>
              <AlertDescription>
                Successfully imported {importResult.success} users
                {importResult.failed > 0 && ` • ${importResult.failed} failed`}
              </AlertDescription>
            </Alert>

            {importResult.errors.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Failed Imports</CardTitle>
                  <CardDescription>{importResult.errors.length} users could not be imported</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {importResult.errors.map((error, i) => (
                      <div key={i} className="text-sm border rounded p-2 bg-destructive/10">
                        <p className="font-medium">{error.email}</p>
                        <p className="text-xs text-destructive">{error.error}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleReset} className="flex-1">
                Import Another File
              </Button>
              <Button onClick={handleClose} className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90">
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
