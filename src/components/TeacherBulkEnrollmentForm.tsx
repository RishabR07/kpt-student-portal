import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, Users, BookOpen, Plus, Trash2 } from 'lucide-react';
import { SUPABASE_URL } from '@/lib/supabase';

interface Subject {
  id: string;
  code: string;
  name: string;
}

interface StudentRow {
  id: string;
  name: string;
  email: string;
  roll_number: string;
  semester: string;
  department: string;
}

interface TeacherBulkEnrollmentFormProps {
  onSuccess?: () => void;
}

export function TeacherBulkEnrollmentForm({ onSuccess }: TeacherBulkEnrollmentFormProps) {
  const [subjectCode, setSubjectCode] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([
    { id: '1', name: '', email: '', roll_number: '', semester: '', department: '' }
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load teacher's subjects
  useEffect(() => {
    const loadSubjects = async () => {
      try {
        console.log('Loading teacher subjects...');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const { data: teacher, error: teacherError } = await supabase
          .from('teachers')
          .select('id')
          .eq('user_id', session.user.id)
          .single();

        console.log('Teacher query result:', { teacher, teacherError });

        if (teacher) {
          const { data, error } = await supabase
            .from('subjects')
            .select('id, code, name')
            .eq('teacher_id', teacher.id);
          
          console.log('Teacher subjects query result:', { data, error });
          
          if (data) {
            console.log('Found teacher subjects:', data);
            setSubjects(data);
          }
        }
      } catch (error) {
        console.error('Error loading subjects:', error);
      }
    };
    loadSubjects();
  }, []);

  const addStudentRow = () => {
    const newId = (students.length + 1).toString();
    setStudents([...students, { 
      id: newId, 
      name: '', 
      email: '', 
      roll_number: '', 
      semester: '', 
      department: '' 
    }]);
  };

  const removeStudentRow = (id: string) => {
    if (students.length > 1) {
      setStudents(students.filter(student => student.id !== id));
    }
  };

  const updateStudent = (id: string, field: keyof StudentRow, value: string) => {
    setStudents(students.map(student => 
      student.id === id ? { ...student, [field]: value } : student
    ));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Get current session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Please log in to enroll students');
      }

      // Validate form
      if (!subjectCode) {
        throw new Error('Please select a subject');
      }

      const validStudents = students.filter(s => s.name && s.email);
      if (validStudents.length === 0) {
        throw new Error('Please add at least one student with name and email');
      }

      const users = validStudents.map((student, idx) => ({
        name: student.name,
        email: student.email,
        role: 'student',
        department: student.department || 'General',
        roll_number: student.roll_number || `AUTO${Date.now()}${idx}`,
        semester: parseInt(student.semester) || 1,
      }));

      const enrollments = validStudents.map((student) => ({
        studentEmail: student.email,
        subjectCode,
        enrollmentDate: new Date().toISOString(),
        status: 'enrolled',
      }));

      const res = await fetch(`${SUPABASE_URL}/functions/v1/bulk-import-users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ users, enrollments }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Bulk enrollment failed');
      }

      if (payload?.mode !== 'enrollments') {
        throw new Error('Bulk import function is outdated. Please redeploy bulk-import-users.');
      }

      const successCount = Number(payload.success || 0);
      const failedCount = Number(payload.failed || 0);
      const errors: string[] = Array.isArray(payload.errors)
        ? payload.errors.map((err: { email?: string; error?: string }) => `${err.email}: ${err.error}`)
        : [];

      // Show results
      if (successCount > 0) {
        setSuccess(`Successfully enrolled ${successCount} student(s)`);
      }
      
      if (failedCount > 0) {
        setError(`Failed to enroll ${failedCount} student(s): ${errors.join(', ')}`);
      }

      // Reset form on success
      if (successCount > 0 && failedCount === 0) {
        setStudents([{ id: '1', name: '', email: '', roll_number: '', semester: '', department: '' }]);
        setSubjectCode('');
        if (onSuccess) onSuccess();
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk enrollment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Bulk Student Enrollment
        </CardTitle>
        <CardDescription>
          Add multiple students to enroll them in a subject
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject Selection */}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Select value={subjectCode} onValueChange={setSubjectCode}>
              <SelectTrigger>
                <SelectValue placeholder="Select a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((subject) => (
                  <SelectItem key={subject.id} value={subject.code}>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      {subject.code} - {subject.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Students Table */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Students</Label>
              <Button type="button" variant="outline" onClick={addStudentRow}>
                <Plus className="h-4 w-4 mr-2" />
                Add Student
              </Button>
            </div>

            <div className="space-y-2">
              {students.map((student, index) => (
                <Card key={student.id} className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline">Student {index + 1}</Badge>
                    {students.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeStudentRow(student.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor={`name-${student.id}`}>Name *</Label>
                      <Input
                        id={`name-${student.id}`}
                        value={student.name}
                        onChange={(e) => updateStudent(student.id, 'name', e.target.value)}
                        placeholder="Student name"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`email-${student.id}`}>Email *</Label>
                      <Input
                        id={`email-${student.id}`}
                        type="email"
                        value={student.email}
                        onChange={(e) => updateStudent(student.id, 'email', e.target.value)}
                        placeholder="student@example.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`roll-${student.id}`}>Roll Number</Label>
                      <Input
                        id={`roll-${student.id}`}
                        value={student.roll_number}
                        onChange={(e) => updateStudent(student.id, 'roll_number', e.target.value)}
                        placeholder="e.g., CS001"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`semester-${student.id}`}>Semester</Label>
                      <Select value={student.semester} onValueChange={(value) => updateStudent(student.id, 'semester', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Semester" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">Semester 1</SelectItem>
                          <SelectItem value="2">Semester 2</SelectItem>
                          <SelectItem value="3">Semester 3</SelectItem>
                          <SelectItem value="4">Semester 4</SelectItem>
                          <SelectItem value="5">Semester 5</SelectItem>
                          <SelectItem value="6">Semester 6</SelectItem>
                          <SelectItem value="7">Semester 7</SelectItem>
                          <SelectItem value="8">Semester 8</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`department-${student.id}`}>Department</Label>
                      <Input
                        id={`department-${student.id}`}
                        value={student.department}
                        onChange={(e) => updateStudent(student.id, 'department', e.target.value)}
                        placeholder="e.g., Computer Science"
                      />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert>
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Enrolling Students...
              </>
            ) : (
              'Enroll All Students'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
