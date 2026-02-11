import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { mockUsers } from "@/data/mockData";
import { Plus, Search, Pencil, Trash2, Upload, TestTube } from "lucide-react";
import { BulkImportDialog } from "@/components/BulkImportDialog";
import { createTestUsers, verifyTestUsers } from "@/services/testDataPersistence";

const UserManagement = () => {
  const [search, setSearch] = useState("");
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<{
    created: { email: string; status: string; message: string }[];
    verified: { count: number; users: any[] } | null;
  } | null>(null);

  const handleTestDataPersistence = async () => {
    setTestRunning(true);
    try {
      // Create test users
      const created = await createTestUsers();
      
      // Wait a moment then verify
      await new Promise(resolve => setTimeout(resolve, 1000));
      const verified = await verifyTestUsers();
      
      setTestResult({
        created,
        verified: verified.success ? { count: verified.count, users: verified.users } : null,
      });
    } catch (error) {
      console.error("Test error:", error);
    } finally {
      setTestRunning(false);
    }
  };
  const filtered = mockUsers.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  const roleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin": return "destructive" as const;
      case "teacher": return "default" as const;
      default: return "secondary" as const;
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        description="Create, edit, and manage all user accounts"
        actions={
          <div className="flex gap-2">
            <Button 
              variant="outline"
              onClick={handleTestDataPersistence}
              disabled={testRunning}
              className="text-green-600 hover:text-green-700 hover:bg-green-50"
            >
              <TestTube className="h-4 w-4 mr-1" /> {testRunning ? "Testing..." : "Test Persistence"}
            </Button>
            <Button 
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
            >
              <Upload className="h-4 w-4 mr-1" /> Bulk Import
            </Button>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Plus className="h-4 w-4 mr-1" /> Add User
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {testResult && (
        <Alert className="mb-4 border-green-200 bg-green-50">
          <AlertDescription className="text-green-800">
            <div className="font-semibold mb-2">✅ Data Persistence Test Results:</div>
            <ul className="space-y-1 text-sm">
              {testResult.created.map((r) => (
                <li key={r.email}>
                  <span className={r.status === "success" ? "text-green-700" : "text-red-700"}>
                    {r.status === "success" ? "✓" : "✗"} {r.email}: {r.message}
                  </span>
                </li>
              ))}
            </ul>
            {testResult.verified && (
              <div className="mt-3 pt-3 border-t border-green-200">
                <strong>Verified in Database:</strong> {testResult.verified.count} users found in Supabase
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell className="text-muted-foreground">{user.email}</TableCell>
                <TableCell>
                  <Badge variant={roleBadgeVariant(user.role)} className="capitalize text-xs">
                    {user.role}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{user.department}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <BulkImportDialog 
        open={importDialogOpen} 
        onOpenChange={setImportDialogOpen}
        onSuccess={() => {
          // Refresh user list after import
          setImportDialogOpen(false);
        }}
      />
    </div>
  );
};

export default UserManagement;
