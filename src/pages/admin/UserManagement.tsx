import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Search, Pencil, Trash2, Upload, Download, Loader2, RefreshCw, Key } from "lucide-react";
import { supabase, supabaseAdmin } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/types";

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
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false);
  const [addUserForm, setAddUserForm] = useState({
    name: "",
    email: "",
    role: "student" as 'admin' | 'teacher' | 'student',
    department: "",
    rollNumber: "",
    employeeId: "",
    semester: ""
  });
  const [creatingUser, setCreatingUser] = useState(false);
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
    if (lines.length < 2) {
      throw new Error("CSV file must contain at least a header row and one data row");
    }

    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const data: Array<Record<string, string>> = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map((v) => v.trim());
      const row: Record<string, string> = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || "";
      });
      data.push(row);
    }

    return data;
  };

  // Validate CSV row
  const validateRow = (row: Record<string, string>, index: number): string | null => {
    if (!row.name || !row.name.trim()) {
      return `Row ${index + 1}: Name is required`;
    }

    if (!row.email || !row.email.trim()) {
      return `Row ${index + 1}: Email is required`;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(row.email)) {
      return `Row ${index + 1}: Invalid email format`;
    }

    if (!row.role || !['admin', 'teacher', 'student'].includes(row.role.toLowerCase())) {
      return `Row ${index + 1}: Role must be 'admin', 'teacher', or 'student'`;
    }

    if (row.role === 'student' && !row.roll_number) {
      return `Row ${index + 1}: Roll number is required for students`;
    }

    if (row.role === 'teacher' && !row.employee_id) {
      return `Row ${index + 1}: Employee ID is required for teachers`;
    }

    if (row.semester && (isNaN(Number(row.semester)) || Number(row.semester) < 1 || Number(row.semester) > 8)) {
      return `Row ${index + 1}: Semester must be between 1 and 8`;
    }

    return null;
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

      // Validate all rows first
      const validationErrors: string[] = [];
      csvData.forEach((row, index) => {
        const error = validateRow(row, index);
        if (error) validationErrors.push(error);
      });

      if (validationErrors.length > 0) {
        setImportResults({
          success: 0,
          failed: csvData.length,
          errors: validationErrors.map((error, i) => ({
            row: i + 2,
            email: csvData[i]?.email || 'Unknown',
            error: error.split(': ').pop() || 'Unknown error'
          }))
        });
        return;
      }

      // Import users one by one
      const results = {
        success: 0,
        failed: 0,
        errors: [] as Array<{ row: number; email: string; error: string }>
      };

      // Check if supabaseAdmin is available
      if (!supabaseAdmin) {
        throw new Error('Service role client not available. Please check configuration.');
      }

      for (let i = 0; i < csvData.length; i++) {
        const row = csvData[i];
        try {
          // Generate a random password
          const tempPassword = Math.random().toString(36).slice(-8) + "A1!";

          // Create auth user using service role
          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email: row.email,
            password: tempPassword,
            email_confirm: true,
          });

          if (authError) {
            throw new Error(`Auth creation failed: ${authError.message}`);
          }

          if (!authData.user) {
            throw new Error('Failed to create auth user');
          }

          // Create profile
          const { error: profileError } = await supabase
            .from("profiles")
            .insert({
              id: authData.user.id,
              name: row.name,
              email: row.email,
              department: row.department || null,
            });

          if (profileError) {
            throw new Error(`Profile creation failed: ${profileError.message}`);
          }

          // Create role
          const { error: roleError } = await supabase
            .from("user_roles")
            .insert({
              user_id: authData.user.id,
              role: row.role.toLowerCase(),
            });

          if (roleError) {
            throw new Error(`Role assignment failed: ${roleError.message}`);
          }

          // Create role-specific records
          if (row.role.toLowerCase() === 'student') {
            const { error: studentError } = await supabase
              .from("students")
              .insert({
                user_id: authData.user.id,
                roll_number: row.roll_number,
                semester: row.semester ? parseInt(row.semester) : null,
                enrollment_year: new Date().getFullYear(),
              });

            if (studentError) {
              throw new Error(`Student record creation failed: ${studentError.message}`);
            }
          } else if (row.role.toLowerCase() === 'teacher') {
            const { error: teacherError } = await supabase
              .from("teachers")
              .insert({
                user_id: authData.user.id,
                employee_id: row.employee_id,
              });

            if (teacherError) {
              throw new Error(`Teacher record creation failed: ${teacherError.message}`);
            }
          }

          results.success++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            row: i + 2,
            email: row.email,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }

        // Add delay to avoid rate limits
        if (i < csvData.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      setImportResults(results);
      
      // Wait a moment for database to settle
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Refresh users list
      await refreshUsers();

      toast({
        title: "Import Complete",
        description: `Successfully imported ${results.success} users${results.failed > 0 ? `. ${results.failed} failed.` : ''}`,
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

  // Create user function
  const handleCreateUser = async () => {
    if (!addUserForm.name || !addUserForm.email) {
      toast({
        title: "Validation Error",
        description: "Name and email are required",
        variant: "destructive",
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(addUserForm.email)) {
      toast({
        title: "Validation Error",
        description: "Invalid email format",
        variant: "destructive",
      });
      return;
    }

    if (addUserForm.role === 'student' && !addUserForm.rollNumber) {
      toast({
        title: "Validation Error",
        description: "Roll number is required for students",
        variant: "destructive",
      });
      return;
    }

    if (addUserForm.role === 'teacher' && !addUserForm.employeeId) {
      toast({
        title: "Validation Error",
        description: "Employee ID is required for teachers",
        variant: "destructive",
      });
      return;
    }

    if (addUserForm.semester && (isNaN(Number(addUserForm.semester)) || Number(addUserForm.semester) < 1 || Number(addUserForm.semester) > 8)) {
      toast({
        title: "Validation Error",
        description: "Semester must be between 1 and 8",
        variant: "destructive",
      });
      return;
    }

    setCreatingUser(true);
    try {
      // Check if supabaseAdmin is available
      if (!supabaseAdmin) {
        throw new Error('Service role client not available. Please check configuration.');
      }

      // Generate a random password
      const tempPassword = Math.random().toString(36).slice(-8) + "A1!";

      // Create auth user using service role
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: addUserForm.email,
        password: tempPassword,
        email_confirm: true,
      });

      if (authError) {
        throw new Error(`Auth creation failed: ${authError.message}`);
      }

      if (!authData.user) {
        throw new Error('Failed to create auth user');
      }

      // Create profile using regular client (respects RLS)
      const { error: profileError } = await supabase
        .from("profiles")
        .insert({
          id: authData.user.id,
          name: addUserForm.name,
          email: addUserForm.email,
          department: addUserForm.department || null,
        });

      if (profileError) {
        throw new Error(`Profile creation failed: ${profileError.message}`);
      }

      // Create role using regular client
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert({
          user_id: authData.user.id,
          role: addUserForm.role.toLowerCase(),
        });

      if (roleError) {
        throw new Error(`Role assignment failed: ${roleError.message}`);
      }

      // Create role-specific records using regular client
      if (addUserForm.role.toLowerCase() === 'student') {
        const { error: studentError } = await supabase
          .from("students")
          .insert({
            user_id: authData.user.id,
            roll_number: addUserForm.rollNumber,
            semester: addUserForm.semester ? parseInt(addUserForm.semester) : null,
            enrollment_year: new Date().getFullYear(),
          });

        if (studentError) {
          throw new Error(`Student record creation failed: ${studentError.message}`);
        }
      } else if (addUserForm.role.toLowerCase() === 'teacher') {
        const { error: teacherError } = await supabase
          .from("teachers")
          .insert({
            user_id: authData.user.id,
            employee_id: addUserForm.employeeId,
          });

        if (teacherError) {
          throw new Error(`Teacher record creation failed: ${teacherError.message}`);
        }
      }

      // Refresh users list
      await refreshUsers();

      // Reset form and close dialog
      setAddUserForm({
        name: "",
        email: "",
        role: "student",
        department: "",
        rollNumber: "",
        employeeId: "",
        semester: ""
      });
      setAddUserDialogOpen(false);

      toast({
        title: "User Created",
        description: `${addUserForm.name} has been created successfully. Temporary password: ${tempPassword}`,
      });

    } catch (error) {
      console.error('Error creating user:', error);
      toast({
        title: "Error Creating User",
        description: error instanceof Error ? error.message : "Failed to create user",
        variant: "destructive",
      });
    } finally {
      setCreatingUser(false);
    }
  };
  const downloadTemplate = () => {
    const template = `name,email,role,department,roll_number,employee_id,semester
John Student,john.student@kpt.edu,student,Computer Science,CS2024001,,1
Jane Teacher,jane.teacher@kpt.edu,teacher,Computer Science,,EMP001,
Admin User,admin@kpt.edu,admin,Administration,,,`;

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

      // Check if supabaseAdmin is available
      if (!supabaseAdmin) {
        throw new Error('Service role client not available. Please check configuration.');
      }

      // Delete from profiles first (will cascade to other tables)
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", user.id);

      if (profileError) {
        throw new Error(`Profile deletion failed: ${profileError.message}`);
      }

      // Delete from auth using service role
      const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(user.id);

      if (authError) {
        console.warn('Auth user deletion failed (may have been already deleted):', authError.message);
      }

      // Refresh users list
      await refreshUsers();

      toast({
        title: "User Deleted",
        description: `${user.name} has been deleted successfully`,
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
      // Check if supabaseAdmin is available
      if (!supabaseAdmin) {
        throw new Error('Service role client not available. Please check configuration.');
      }

      const tempPassword = Math.random().toString(36).slice(-8) + "A1!";
      
      const { error } = await supabaseAdmin.auth.admin.updateUserById(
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
    } catch (error) {
      console.error('Error refreshing users:', error);
      toast({
        title: "Error Refreshing Users",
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
            <Button 
              className="bg-accent text-accent-foreground hover:bg-accent/90"
              onClick={() => setAddUserDialogOpen(true)}
            >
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

      {/* Add User Dialog */}
      <Dialog open={addUserDialogOpen} onOpenChange={setAddUserDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Create a new user account with role-specific information
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name *</label>
              <Input
                value={addUserForm.name}
                onChange={(e) => setAddUserForm({ ...addUserForm, name: e.target.value })}
                placeholder="Enter full name"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Email *</label>
              <Input
                type="email"
                value={addUserForm.email}
                onChange={(e) => setAddUserForm({ ...addUserForm, email: e.target.value })}
                placeholder="Enter email address"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Role *</label>
              <select
                value={addUserForm.role}
                onChange={(e) => setAddUserForm({ ...addUserForm, role: e.target.value as 'admin' | 'teacher' | 'student' })}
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
                value={addUserForm.department}
                onChange={(e) => setAddUserForm({ ...addUserForm, department: e.target.value })}
                placeholder="Enter department (optional)"
              />
            </div>
            {addUserForm.role === 'student' && (
              <>
                <div>
                  <label className="text-sm font-medium">Roll Number *</label>
                  <Input
                    value={addUserForm.rollNumber}
                    onChange={(e) => setAddUserForm({ ...addUserForm, rollNumber: e.target.value })}
                    placeholder="Enter roll number"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Semester</label>
                  <Input
                    type="number"
                    min="1"
                    max="8"
                    value={addUserForm.semester}
                    onChange={(e) => setAddUserForm({ ...addUserForm, semester: e.target.value })}
                    placeholder="Enter semester (1-8)"
                  />
                </div>
              </>
            )}
            {addUserForm.role === 'teacher' && (
              <div>
                <label className="text-sm font-medium">Employee ID *</label>
                <Input
                  value={addUserForm.employeeId}
                  onChange={(e) => setAddUserForm({ ...addUserForm, employeeId: e.target.value })}
                  placeholder="Enter employee ID"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 mt-6">
            <Button variant="outline" onClick={() => setAddUserDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreateUser}
              disabled={creatingUser}
              className="bg-accent text-accent-foreground hover:bg-accent/90"
            >
              {creatingUser ? "Creating..." : "Create User"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;
