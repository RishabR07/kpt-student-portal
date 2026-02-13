import { useState, useEffect } from 'react';
import { supabase, SUPABASE_URL } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, Users, BookOpen, Plus, Trash2, Upload } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const { data: teacher } = await supabase
          .from('teachers')
          .select('id')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (teacher) {
          const { data } = await supabase
            .from('subjects')
            .select('id, code, name')
            .eq('teacher_id', teacher.id);
          if (data) setSubjects(data);
        }
      } catch (err) {
        console.error('Error loading subjects:', err);
      }
    };
    loadSubjects();
  }, []);

  const addStudentRow = () => {
    const newId = (students.length + 1).toString();
    setStudents([...students, { id: newId, name: '', email: '', roll_number: '', semester: '', department: '' }]);
  };

  const removeStudentRow = (id: string) => {
    if (students.length > 1) {
      setStudents(students.filter(s => s.id !== id));
    }
  };

  const updateStudent = (id: string, field: keyof StudentRow, value: string) => {
    setStudents(students.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      const lines = text.split('\n').filter(l => l.trim());
      if (lines.length < 2) { setError('CSV must have header + data rows'); return; }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const nameIdx = headers.findIndex(h => h === 'name');
      const emailIdx = headers.findIndex(h => h === 'email' || h === 'studentemail');
      const rollIdx = headers.findIndex(h => h === 'roll_number' || h === 'rollnumber' || h === 'roll');
      const semIdx = headers.findIndex(h => h === 'semester');
      const deptIdx = headers.findIndex(h => h === 'department');

      if (emailIdx === -1) { setError('CSV must have an "email" column'); return; }

      const parsed: StudentRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(',').map(v => v.trim());
        if (!vals[emailIdx]) continue;
        parsed.push({
          id: String(i),
          name: nameIdx >= 0 ? vals[nameIdx] || '' : vals[emailIdx].split('@')[0],
          email: vals[emailIdx],
          roll_number: rollIdx >= 0 ? vals[rollIdx] || '' : '',
          semester: semIdx >= 0 ? vals[semIdx] || '' : '',
          department: deptIdx >= 0 ? vals[deptIdx] || '' : '',
        });
      }

      if (parsed.length > 0) {
        setStudents(parsed);
        setSuccess(`Loaded ${parsed.length} students from CSV`);
        setError('');
      }
    };
    reader.readAsText(file);
  };

  const enrollExistingStudent = async (
    email: string,
    subjectId: string,
  ): Promise<{ success: boolean; error?: string }> => {
    // Find profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();
    if (!profile) return { success: false, error: 'Student profile not found. They may need to sign up first.' };

    // Find student record
    const { data: studentRec } = await supabase
      .from('students')
      .select('id')
      .eq('user_id', profile.id)
      .maybeSingle();
    if (!studentRec) return { success: false, error: 'No student record found for this user.' };

    // Check duplicate
    const { data: existing } = await supabase
      .from('enrollments')
      .select('id')
      .eq('student_id', studentRec.id)
      .eq('subject_id', subjectId)
      .maybeSingle();
    if (existing) return { success: false, error: 'Already enrolled' };

    // Insert enrollment
    const { error: enrollError } = await supabase.from('enrollments').insert({
      student_id: studentRec.id,
      subject_id: subjectId,
      enrollment_date: new Date().toISOString().split('T')[0],
      status: 'enrolled',
    });
    if (enrollError) return { success: false, error: enrollError.message };
    return { success: true };
  };

  const createAndEnrollStudent = async (
    student: StudentRow,
    subjectId: string,
    session: { access_token: string; user: { id: string } },
    index: number,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // Try creating via edge function
      const res = await fetch(`${SUPABASE_URL}/functions/v1/bulk-import-users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          users: [{
            name: student.name,
            email: student.email,
            role: 'student',
            department: student.department || 'General',
            roll_number: student.roll_number || `AUTO${Date.now()}${index}`,
            semester: parseInt(student.semester) || 1,
          }],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return { success: false, error: `User creation failed: ${errText}` };
      }

      // Now enroll the created student
      return await enrollExistingStudent(student.email, subjectId);
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create user' };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please log in');
      if (!subjectCode) throw new Error('Please select a subject');

      const validStudents = students.filter(s => s.email.trim());
      if (validStudents.length === 0) throw new Error('Add at least one student with an email');

      // Get teacher + subject
      const { data: teacher } = await supabase
        .from('teachers')
        .select('id')
        .eq('user_id', session.user.id)
        .maybeSingle();
      if (!teacher) throw new Error('Teacher profile not found');

      const { data: subject } = await supabase
        .from('subjects')
        .select('id')
        .eq('code', subjectCode)
        .eq('teacher_id', teacher.id)
        .maybeSingle();
      if (!subject) throw new Error('Subject not found or not yours');

      let enrolled = 0;
      const errors: string[] = [];

      for (let i = 0; i < validStudents.length; i++) {
        const s = validStudents[i];

        // Try enrolling existing student first
        let result = await enrollExistingStudent(s.email, subject.id);

        if (!result.success && result.error?.includes('not found') && s.name) {
          // Student doesn't exist yet — try creating via edge function
          result = await createAndEnrollStudent(s, subject.id, session, i);
        }

        if (result.success) {
          enrolled++;
        } else {
          errors.push(`${s.email}: ${result.error}`);
        }
      }

      if (enrolled > 0) {
        setSuccess(`Successfully enrolled ${enrolled} student(s)`);
        onSuccess?.();
      }
      if (errors.length > 0) {
        setError(errors.join('\n'));
      }
      if (enrolled > 0 && errors.length === 0) {
        setStudents([{ id: '1', name: '', email: '', roll_number: '', semester: '', department: '' }]);
        setSubjectCode('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed');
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
          Enroll existing students or create new accounts and enroll them
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject Selection */}
          <div className="space-y-2">
            <Label>Subject</Label>
            <Select value={subjectCode} onValueChange={setSubjectCode}>
              <SelectTrigger>
                <SelectValue placeholder="Select a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s.id} value={s.code}>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      {s.code} - {s.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* CSV Upload */}
          <div className="space-y-2">
            <Label>Import from CSV (optional)</Label>
            <Input type="file" accept=".csv" onChange={handleCSVUpload} />
            <p className="text-xs text-muted-foreground">
              CSV columns: email (required), name, roll_number, semester, department
            </p>
          </div>

          {/* Students */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Students ({students.length})</Label>
              <Button type="button" variant="outline" onClick={addStudentRow}>
                <Plus className="h-4 w-4 mr-2" /> Add Student
              </Button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {students.map((student, index) => (
                <Card key={student.id} className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline">Student {index + 1}</Badge>
                    {students.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeStudentRow(student.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>Email *</Label>
                      <Input value={student.email} onChange={(e) => updateStudent(student.id, 'email', e.target.value)} placeholder="student@example.com" />
                    </div>
                    <div className="space-y-1">
                      <Label>Name</Label>
                      <Input value={student.name} onChange={(e) => updateStudent(student.id, 'name', e.target.value)} placeholder="Student name" />
                    </div>
                    <div className="space-y-1">
                      <Label>Roll Number</Label>
                      <Input value={student.roll_number} onChange={(e) => updateStudent(student.id, 'roll_number', e.target.value)} placeholder="CS001" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {error && <Alert variant="destructive"><AlertDescription className="whitespace-pre-line">{error}</AlertDescription></Alert>}
          {success && <Alert><AlertDescription>{success}</AlertDescription></Alert>}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enrolling...</> : 'Enroll All Students'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
