import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Loader2, Search } from "lucide-react";
import { createAndEnrollSingleStudent, getAvailableStudents, enrollStudent } from "@/services/enrollmentService";

interface IndividualEnrollDialogProps {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  onSuccess?: () => void;
}

interface Student {
  id: string;
  name: string;
  email: string;
}

export function IndividualEnrollDialog({
  subjectId,
  subjectCode,
  subjectName,
  onSuccess,
}: IndividualEnrollDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load students when dialog opens
  useEffect(() => {
    if (open) {
      loadStudents();
    }
  }, [open]);

  // Filter students based on search term
  useEffect(() => {
    if (searchTerm) {
      const filtered = students.filter(student =>
        student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        student.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredStudents(filtered);
    } else {
      setFilteredStudents(students);
    }
  }, [searchTerm, students]);

  const loadStudents = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await getAvailableStudents(subjectId);
      if (result.success) {
        setStudents(result.students);
        setFilteredStudents(result.students);
      } else {
        setError(result.error || "Failed to load students");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async () => {
    if (!selectedStudentId) {
      setError("Please select a student to enroll");
      return;
    }

    const selectedStudent = students.find(s => s.id === selectedStudentId);
    if (!selectedStudent) {
      setError("Selected student not found");
      return;
    }

    setEnrolling(true);
    setError(null);

    try {
      const result = await enrollStudent(selectedStudent.email, subjectId);
      
      if (result.success) {
        toast({
          title: "Student Enrolled",
          description: `${selectedStudent.name} has been enrolled in ${subjectName}`,
        });
        
        // Reset and close
        setSelectedStudentId("");
        setSearchTerm("");
        setOpen(false);
        onSuccess?.();
      } else {
        setError(result.error || "Enrollment failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setEnrolling(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setSelectedStudentId("");
    setSearchTerm("");
    setNewStudentName("");
    setNewStudentEmail("");
    setError(null);
  };

  const handleCreateAndEnroll = async () => {
    if (!newStudentName.trim() || !newStudentEmail.trim()) {
      setError("Please enter student name and email");
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const result = await createAndEnrollSingleStudent(
        {
          name: newStudentName,
          email: newStudentEmail,
        },
        subjectId
      );

      if (result.success) {
        toast({
          title: "Student Created and Enrolled",
          description: `${newStudentName} has been enrolled in ${subjectName}`,
        });
        handleClose();
        onSuccess?.();
      } else {
        setError(result.error || "Failed to create and enroll student");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <UserPlus className="h-4 w-4 mr-1" /> Enroll Student
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enroll Student</DialogTitle>
          <DialogDescription>
            Enroll a student in {subjectName} ({subjectCode})
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Search */}
          <div className="space-y-2">
            <Label htmlFor="search">Search Students</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="search"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                disabled={loading}
              />
            </div>
          </div>

          {/* Student Selection */}
          <div className="space-y-2">
            <Label htmlFor="student">Select Student</Label>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                <span className="text-sm text-muted-foreground">Loading students...</span>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchTerm ? "No students found matching your search" : "No students available"}
              </div>
            ) : (
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger id="student">
                  <SelectValue placeholder="Select a student..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {filteredStudents.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{student.name}</span>
                        <span className="text-xs text-muted-foreground">{student.email}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Selected Student Info */}
          {selectedStudentId && (
            <div className="p-3 bg-muted rounded-lg">
              <div className="text-sm">
                <span className="font-medium">Selected:</span>{" "}
                {students.find(s => s.id === selectedStudentId)?.name || "Unknown"}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {students.find(s => s.id === selectedStudentId)?.email || "Unknown email"}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={enrolling}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleEnroll}
              disabled={enrolling || !selectedStudentId || loading}
              className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90"
            >
              {enrolling ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <UserPlus className="h-4 w-4 mr-1" />
              )}
              {enrolling ? "Enrolling..." : "Enroll Student"}
            </Button>
          </div>

          <div className="border-t pt-4 space-y-3">
            <div className="text-sm font-medium">Or Add New Student (One by One)</div>
            <div className="space-y-2">
              <Label htmlFor="newStudentName">Student Name</Label>
              <Input
                id="newStudentName"
                placeholder="Enter full name"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                disabled={creating}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newStudentEmail">Student Email</Label>
              <Input
                id="newStudentEmail"
                type="email"
                placeholder="student@example.com"
                value={newStudentEmail}
                onChange={(e) => setNewStudentEmail(e.target.value)}
                disabled={creating}
              />
            </div>
            <Button
              onClick={handleCreateAndEnroll}
              disabled={creating || !newStudentName.trim() || !newStudentEmail.trim()}
              className="w-full"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  Creating...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4 mr-1" />
                  Create and Enroll
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
