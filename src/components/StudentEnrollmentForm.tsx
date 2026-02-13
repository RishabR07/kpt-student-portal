import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, User, Mail, BookOpen } from 'lucide-react';

interface Subject {
  id: string;
  code: string;
  name: string;
  teacher_name: string;
}

interface StudentEnrollmentFormProps {
  onSuccess?: () => void;
}

export function StudentEnrollmentForm({ onSuccess }: StudentEnrollmentFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subjectCode: '',
    roll_number: '',
    semester: '',
    department: ''
  });
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load available subjects
  useEffect(() => {
    const loadSubjects = async () => {
      try {
        console.log('Loading subjects...');
        // Simple query to get all subjects
        const { data, error } = await supabase
          .from('subjects')
          .select('id, code, name');
        
        console.log('Subjects query result:', { data, error });
        
        if (data) {
          console.log('Found subjects:', data);
          const subjectsWithTeacher = data.map((subject) => ({
            ...subject,
            teacher_name: 'Unknown' // We'll show teacher info separately if needed
          }));
          console.log('Setting subjects:', subjectsWithTeacher);
          setSubjects(subjectsWithTeacher);
        }
      } catch (error) {
        console.error('Error loading subjects:', error);
      }
    };
    loadSubjects();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Get current session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Please log in to enroll');
      }

      // Check if student profile exists
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (!existingProfile) {
        // Create student profile using service role (bypasses RLS)
        if (!supabaseAdmin) {
          throw new Error('Service role key not configured. Please contact administrator.');
        }
        
        const { error: profileError } = await supabaseAdmin
          .from('profiles')
          .insert({
            id: session.user.id,
            name: formData.name,
            email: formData.email,
            department: formData.department,
            roll_number: formData.roll_number
          });

        if (profileError) throw profileError;
      }

      // Check if student record exists
      const { data: existingStudent } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (!existingStudent) {
        // Create student record using service role
        if (!supabaseAdmin) {
          throw new Error('Service role key not configured. Please contact administrator.');
        }
        
        const { error: studentError } = await supabaseAdmin
          .from('students')
          .insert({
            user_id: session.user.id,
            roll_number: formData.roll_number,
            semester: parseInt(formData.semester),
            enrollment_year: new Date().getFullYear(),
            status: 'active'
          });

        if (studentError) throw studentError;
      }

      // Get subject details
      const { data: subject } = await supabase
        .from('subjects')
        .select('id')
        .eq('code', formData.subjectCode)
        .single();

      if (!subject) {
        throw new Error('Subject not found');
      }

      // Check if already enrolled
      const { data: existingEnrollment } = await supabase
        .from('enrollments')
        .select('id')
        .eq('student_id', session.user.id)
        .eq('subject_id', subject.id)
        .single();

      if (existingEnrollment) {
        throw new Error('You are already enrolled in this subject');
      }

      // Create enrollment
      const { error: enrollError } = await supabase
        .from('enrollments')
        .insert({
          student_id: session.user.id,
          subject_id: subject.id,
          enrollment_date: new Date().toISOString(),
          status: 'active'
        });

      if (enrollError) throw enrollError;

      setSuccess('Successfully enrolled in the subject!');
      setFormData({
        name: '',
        email: '',
        subjectCode: '',
        roll_number: '',
        semester: '',
        department: ''
      });
      
      if (onSuccess) onSuccess();

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          Student Enrollment Form
        </CardTitle>
        <CardDescription>
          Fill out this form to enroll in a subject
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter your full name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Enter your email"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="roll_number">Roll Number</Label>
              <Input
                id="roll_number"
                value={formData.roll_number}
                onChange={(e) => setFormData({ ...formData, roll_number: e.target.value })}
                placeholder="e.g., CS001"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="semester">Semester</Label>
              <Select value={formData.semester} onValueChange={(value) => setFormData({ ...formData, semester: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select semester" />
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
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                placeholder="e.g., Computer Science"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Select value={formData.subjectCode} onValueChange={(value) => setFormData({ ...formData, subjectCode: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((subject) => (
                  <SelectItem key={subject.id} value={subject.code}>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      <div>
                        <div className="font-medium">{subject.code} - {subject.name}</div>
                        <div className="text-sm text-muted-foreground">Prof. {subject.teacher_name}</div>
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
                Enrolling...
              </>
            ) : (
              'Enroll in Subject'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
