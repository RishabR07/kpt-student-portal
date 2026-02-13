import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Search, Pencil, Trash2, Upload, Download, Loader2, RefreshCw, Key } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/types";

const SUPABASE_URL = "https://mufpdrysxrmbdexlrsjf.supabase.co";

const UserManagement = () => {
  const [search, setSearch] = useState("");
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResults, setImportResults] = useState<{
    success: number;
    failed: number;
    errors: { row: number; email: string; error: string }[];
  } | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    role: "student" as 'admin' | 'teacher' | 'student',
    department: ""
  });
  const { toast } = useToast();

  // Load users from database
  useEffect(() => {
    const loadUsers = async () => {
      try {
        // First try a simple query to see what's available
        const { data: profiles, error } = await supabase
          .from("profiles")
          .select(`
            id,
            name,
            email,
            department,
            created_at
          `)
          .order("created_at", { ascending: false });

        if (error) {
          console.error('Error loading profiles:', error);
          throw error;
        }

        console.log('Profiles loaded:', profiles?.length || 0);

        // Then get roles separately
        const { data: roles } = await supabase
          .from("user_roles")
          .select("user_id, role");

        const roleMap = roles?.reduce((acc, role) => {
          acc[role.user_id] = role.role;
          return acc;
        }, {} as Record<string, string>) || {};

        const allUsers = profiles?.map((profile) => ({
          id: profile.id,
          name: profile.name || 'Unknown',
          email: profile.email,
          role: (roleMap[profile.id] || "student") as 'admin' | 'teacher' | 'student',
          department: profile.department || 'Not specified',
          created_at: profile.created_at,
        })) || [];

        setUsers(allUsers);
      } catch (error) {
        console.error('Error loading users:', error);
        toast({
          title: "Error loading users",
          description: error instanceof Error ? error.message : "Failed to load users",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, [toast]);

  // Parse CSV file
  const parseCSV = (text: string) => {
    const lines = text.split("\n").filter((line) => line.trim());
    const headers = lines[0].split(",").map((h) => h.trim());
    const data = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map((v) => v.trim());
      const row: any = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || "";
      });
      data.push(row);
    }

    return data;
  };

  // Handle file upload and import
  const handleBulkImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportResults(null);

    try {
      const text = await file.text();
      const csvData = parseCSV(text);

      // Get current session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated');
      }

      // Call edge function
      const response = await fetch(`${SUPABASE_URL}/functions/v1/bulk-import-users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ users: csvData }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Import failed');
      }

      const results = await response.json();
      setImportResults(results);
      
      // Wait a moment for database to settle
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Refresh users list with separate queries
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select(`
          id,
          name,
          email,
          department,
          created_at
        `)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('Error refreshing after import:', error);
        throw error;
      }

      // Get roles separately
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role");

      const roleMap = roles?.reduce((acc, role) => {
        acc[role.user_id] = role.role;
        return acc;
      }, {} as Record<string, string>) || {};

      const allUsers = profiles?.map((profile) => ({
        id: profile.id,
        name: profile.name || 'Unknown',
        email: profile.email,
        role: (roleMap[profile.id] || "student") as 'admin' | 'teacher' | 'student',
        department: profile.department || 'Not specified',
        created_at: profile.created_at,
      })) || [];

      setUsers(allUsers);

      toast({
        title: "Import Complete",
        description: `Successfully imported ${results.success} users. ${results.failed} failed.`,
        variant: results.failed === 0 ? "default" : "destructive",
      });

    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Import failed",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  // Download CSV template
  const downloadTemplate = () => {
    const template = `name,email,role,department,roll_number,employee_id,semester
John Student,john.student@kpt.edu,student,Computer Science,CS2024001,,1
Jane Teacher,jane.teacher@kpt.edu,teacher,Computer Science,,EMP001,`;

    const element = document.createElement("a");
    element.setAttribute("href", "data:text/csv;charset=utf-8," + encodeURIComponent(template));
    element.setAttribute("download", "users_template.csv");
    element.click();
  };

  const roleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin": return "destructive" as const;
      case "teacher": return "default" as const;
      default: return "secondary" as const;
    }
  };

  const filtered = users.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  // Delete user function
  const handleDeleteUser = async (user: User) => {
    if (!confirm(`Are you sure you want to delete ${user.name}? This action cannot be undone.`)) {
      return;
    }

    try {
      console.log('Deleting user:', user.id, user.name);

      // Get current session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated');
      }

      // Call delete edge function
      const response = await fetch(`${SUPABASE_URL}/functions/v1/delete-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ userId: user.id }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Delete failed');
      }

      const result = await response.json();
      console.log('Delete result:', result);

      // Refresh users list
      await refreshUsers();

      toast({
        title: "User Deleted",
        description: result.message || `${user.name} has been deleted successfully`,
      });
    } catch (error) {
      console.error('Error deleting user:', error);
      toast({
        title: "Error Deleting User",
        description: error instanceof Error ? error.message : "Failed to delete user",
        variant: "destructive",
      });
    }
  };

  // Edit user functions
  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department
    });
    setEditDialogOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;

    try {
      // Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          name: editForm.name,
          department: editForm.department
        })
        .eq("id", editingUser.id);

      if (profileError) {
        throw profileError;
      }

      // Update role if changed
      if (editForm.role !== editingUser.role) {
        const { error: roleError } = await supabase
          .from("user_roles")
          .update({ role: editForm.role })
          .eq("user_id", editingUser.id);

        if (roleError) {
          throw roleError;
        }
      }

      // Refresh users list
      await refreshUsers();

      setEditDialogOpen(false);
      setEditingUser(null);

      toast({
        title: "User Updated",
        description: `${editForm.name} has been updated successfully`,
      });
    } catch (error) {
      console.error('Error updating user:', error);
      toast({
        title: "Error Updating User",
        description: error instanceof Error ? error.message : "Failed to update user",
        variant: "destructive",
      });
    }
  };

  // Reset password function
  const handleResetPassword = async (user: User) => {
    if (!confirm(`Are you sure you want to reset password for ${user.name}? A new temporary password will be generated.`)) {
      return;
    }

    try {
      const tempPassword = Math.random().toString(36).slice(-8) + "A1!";
      
      const { error } = await supabase.auth.admin.updateUserById(
        user.id,
        { password: tempPassword }
      );

      if (error) {
        throw error;
      }

      toast({
        title: "Password Reset",
        description: `New password for ${user.name}: ${tempPassword}`,
      });
    } catch (error) {
      console.error('Error resetting password:', error);
      toast({
        title: "Error Resetting Password",
        description: error instanceof Error ? error.message : "Failed to reset password",
        variant: "destructive",
      });
    }
  };

  // Manual refresh function
  const refreshUsers = async () => {
    setLoading(true);
    try {
      // Get profiles first
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select(`
          id,
          name,
          email,
          department,
          created_at
        `)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('Error refreshing profiles:', error);
        throw error;
      }

      // Get roles separately
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role");

      const roleMap = roles?.reduce((acc, role) => {
        acc[role.user_id] = role.role;
        return acc;
      }, {} as Record<string, string>) || {};

      const allUsers = profiles?.map((profile) => ({
        id: profile.id,
        name: profile.name || 'Unknown',
        email: profile.email,
        role: (roleMap[profile.id] || "student") as 'admin' | 'teacher' | 'student',
        department: profile.department || 'Not specified',
        created_at: profile.created_at,
      })) || [];

      setUsers(allUsers);
      
      toast({
        title: "Users Refreshed",
        description: `Found ${allUsers.length} users in the system`,
      });
    } catch (error) {
      console.error('Error refreshing users:', error);
      toast({
        title: "Error refreshing users",
        description: error instanceof Error ? error.message : "Failed to refresh users",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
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
              onClick={refreshUsers}
              disabled={loading}
            >
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
            <Button 
              variant="outline"
              onClick={downloadTemplate}
            >
              <Download className="h-4 w-4 mr-1" /> Download Template
            </Button>
            <Button 
              variant="outline"
              onClick={() => document.getElementById('csv-upload')?.click()}
              disabled={importing}
            >
              <Upload className="h-4 w-4 mr-1" /> {importing ? "Importing..." : "Bulk Import"}
            </Button>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Plus className="h-4 w-4 mr-1" /> Add User
            </Button>
          </div>
        }
      />

      <input
        id="csv-upload"
        type="file"
        accept=".csv"
        onChange={handleBulkImport}
        className="hidden"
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

      {importResults && (
        <Alert className="mb-4 border-blue-200 bg-blue-50">
          <AlertDescription className="text-blue-800">
            <div className="font-semibold mb-2">📊 Import Results:</div>
            <div className="text-sm">
              <span className="text-green-700">✅ Successfully imported: {importResults.success}</span>
              {importResults.failed > 0 && (
                <span className="text-red-700 ml-4">❌ Failed: {importResults.failed}</span>
              )}
            </div>
            {importResults.errors.length > 0 && (
              <div className="mt-3 pt-3 border-t border-blue-200">
                <strong>Failed Imports:</strong>
                <ul className="mt-1 space-y-1 text-xs">
                  {importResults.errors.map((error, i) => (
                    <li key={i}>
                      Row {error.row}: {error.email} - {error.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border bg-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Loading users...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="text-muted-foreground mb-2">No users found</div>
            <div className="text-sm text-muted-foreground">
              {search ? 'Try adjusting your search terms' : 'Import users to get started'}
            </div>
          </div>
        ) : (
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
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8"
                        onClick={() => handleEditUser(user)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-destructive"
                        onClick={() => handleDeleteUser(user)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information and role
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="Enter name"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input
                value={editForm.email}
                disabled
                placeholder="Email (cannot be changed)"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Role</label>
              <select
                value={editForm.role}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value as 'admin' | 'teacher' | 'student' })}
                className="w-full p-2 border rounded-md"
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Department</label>
              <Input
                value={editForm.department}
                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                placeholder="Enter department"
              />
            </div>
          </div>
          <div className="flex justify-between items-center mt-6">
            <Button 
              variant="outline" 
              onClick={() => editingUser && handleResetPassword(editingUser)}
              className="text-orange-600 hover:text-orange-700"
            >
              <Key className="h-4 w-4 mr-2" />
              Reset Password
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveEdit}>
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;
