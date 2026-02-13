import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

const SUPABASE_URL = "https://mufpdrysxrmbdexlrsjf.supabase.co";

interface Student {
  id: string;
  name: string;
  email: string;
  roll_number: string;
  department: string;
  semester: number;
  status: string;
}

const StudentEnrollment = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResults, setImportResults] = useState<any>(null);
  const [currentTeacher, setCurrentTeacher] = useState<any>(null);

  const { toast } = useToast();

  // -------------------------
  // Load data
  // -------------------------
  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: teacher } = await supabase
      .from("teachers")
      .select("id, subject")
      .eq("user_id", user.id)
      .single();

    setCurrentTeacher(teacher);

    const { data } = await supabase
      .from("students")
      .select(`
        id,
        roll_number,
        semester,
        status,
        profiles!inner(name,email,department)
      `)
      .order("roll_number");

    const mapped = data?.map((s: any) => ({
      id: s.id,
      roll_number: s.roll_number,
      semester: s.semester,
      status: s.status,
      name: s.profiles.name,
      email: s.profiles.email,
      department: s.profiles.department
    })) || [];

    setStudents(mapped);
  };

  useEffect(() => {
    loadData();
  }, []);

  // -------------------------
  // CSV parser
  // -------------------------
  const parseCSV = (text: string) => {
    const lines = text.split("\n").filter(l => l.trim());
    const headers = lines[0].split(",").map(h => h.trim());

    return lines.slice(1).map(line => {
      const values = line.split(",").map(v => v.trim());
      const row: any = {};
      headers.forEach((h, i) => row[h] = values[i] || "");
      return row;
    });
  };

  // -------------------------
  // Bulk enrollment (teacher)
  // -------------------------
  const handleBulkEnrollment = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !currentTeacher) return;

    setImporting(true);
    setImportResults(null);

    try {
      const text = await file.text();
      const students = parseCSV(text);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not logged in");

      const res = await fetch(
        `${SUPABASE_URL}/functions/v1/bulk-import-users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`
          },
          body: JSON.stringify({
            users: students.map(s => ({
              ...s,
              role: "student"
            }))
          })
        }
      );

      if (!res.ok) throw new Error(await res.text());

      const result = await res.json();
      setImportResults(result);

      await loadData();

      toast({
        title: "Bulk enrollment completed"
      });

    } catch (err: any) {
      toast({
        title: "Bulk enrollment failed",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setImporting(false);
    }
  };

  // -------------------------
  // CSV template
  // -------------------------
  const downloadTemplate = () => {
    const csv =
`name,email,role,department,roll_number,semester
John Student,john.student@kpt.edu,student,Computer Science,CS001,3
Jane Student,jane.student@kpt.edu,student,Computer Science,CS002,3`;

    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "teacher_bulk_enrollment.csv";
    a.click();
  };

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.roll_number.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Student Enrollment"
        description="Bulk import students for your subject"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadTemplate}>
              <Download className="h-4 w-4 mr-1" /> Template
            </Button>

            <Button
              variant="outline"
              disabled={importing}
              onClick={() =>
                document.getElementById("csv-upload")?.click()
              }
            >
              <Upload className="h-4 w-4 mr-1" />
              {importing ? "Importing..." : "Bulk Import"}
            </Button>
          </div>
        }
      />

      <input
        id="csv-upload"
        type="file"
        accept=".csv"
        hidden
        onChange={handleBulkEnrollment}
      />

      <div className="my-4 max-w-sm relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" />
        <Input
          className="pl-9"
          placeholder="Search student..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {importResults && (
        <Alert className="mb-4">
          <AlertDescription>
            Success : {importResults.success} <br />
            Failed : {importResults.failed}
          </AlertDescription>
        </Alert>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Roll</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Semester</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {filtered.map(s => (
            <TableRow key={s.id}>
              <TableCell>{s.roll_number}</TableCell>
              <TableCell className="font-medium">{s.name}</TableCell>
              <TableCell>{s.email}</TableCell>
              <TableCell>{s.department}</TableCell>
              <TableCell>
                <Badge variant={s.semester <= 2 ? "secondary" : "default"}>
                  Semester {s.semester}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={s.status === "active" ? "default" : "secondary"}>
                  {s.status}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default StudentEnrollment;
