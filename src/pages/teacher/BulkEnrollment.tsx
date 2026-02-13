import { useState, useEffect } from 'react';
import { TeacherBulkEnrollmentForm } from '@/components/TeacherBulkEnrollmentForm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Users, BookOpen, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface Enrollment {
  id: string;
  students: {
    name: string;
    email: string;
    roll_number: string;
  };
  subjects: {
    code: string;
    name: string;
  };
  enrollment_date: string;
  status: string;
}

export default function BulkEnrollmentPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEnrollments = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setEnrollments([]);
      return;
    }

    const { data: teacher } = await supabase
      .from('teachers')
      .select('id')
      .eq('user_id', session.user.id)
      .single();

    if (!teacher) {
      setEnrollments([]);
      return;
    }

    const { data: subjects } = await supabase
      .from('subjects')
      .select('id')
      .eq('teacher_id', teacher.id);

    if (!subjects || subjects.length === 0) {
      setEnrollments([]);
      return;
    }

    const subjectIds = subjects.map((s) => s.id);
    const { data } = await supabase
      .from('enrollments')
      .select(`
        id,
        enrollment_date,
        status,
        student_id,
        subject_id
      `)
      .in('subject_id', subjectIds);

    if (!data || data.length === 0) {
      setEnrollments([]);
      return;
    }

    const studentIds = [...new Set(data.map((e) => e.student_id))];
    const subjectIdsList = [...new Set(data.map((e) => e.subject_id))];

    const [studentsData, subjectsData] = await Promise.all([
      supabase
        .from('students')
        .select('id, user_id, roll_number')
        .in('id', studentIds),
      supabase
        .from('subjects')
        .select('id, code, name')
        .in('id', subjectIdsList)
    ]);

    const userIds = (studentsData.data || []).map((s) => s.user_id);
    let profilesData: { id: string; name: string; email: string }[] = [];
    if (userIds.length > 0) {
      const profilesResult = await supabase
        .from('profiles')
        .select('id, name, email')
        .in('id', userIds);
      profilesData = profilesResult.data || [];
    }

    const enrichedData = data.map((enrollment) => {
      const student = studentsData.data?.find((s) => s.id === enrollment.student_id);
      const profile = student ? profilesData.find((p) => p.id === student.user_id) : null;
      return {
        ...enrollment,
        students: {
          name: profile?.name || 'Unknown',
          email: profile?.email || 'Unknown',
          roll_number: student?.roll_number || 'Unknown'
        },
        subjects: subjectsData.data?.find(s => s.id === enrollment.subject_id) || {
          code: 'Unknown',
          name: 'Unknown'
        }
      };
    });

    setEnrollments(enrichedData);
  };

  // Load teacher's enrollments
  useEffect(() => {
    const loadEnrollments = async () => {
      try {
        await fetchEnrollments();
      } catch (error) {
        console.error('Error loading enrollments:', error);
      } finally {
        setLoading(false);
      }
    };
    loadEnrollments();
  }, []);

  const refreshEnrollments = () => {
    setLoading(true);
    // Reload enrollments
    const loadEnrollments = async () => {
      try {
        await fetchEnrollments();
      } catch (error) {
        console.error('Error loading enrollments:', error);
      } finally {
        setLoading(false);
      }
    };
    loadEnrollments();
  };

  return (
    <div className="container mx-auto py-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Bulk Student Enrollment</h1>
        <p className="text-muted-foreground">
          Enroll multiple students in your subjects at once
        </p>
      </div>

      <Tabs defaultValue="bulk-enroll" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="bulk-enroll" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Bulk Enroll Students
          </TabsTrigger>
          <TabsTrigger value="enrollments" className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            View Enrollments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bulk-enroll" className="space-y-6">
          <TeacherBulkEnrollmentForm onSuccess={refreshEnrollments} />
        </TabsContent>

        <TabsContent value="enrollments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Student Enrollments
              </CardTitle>
              <CardDescription>
                View all student enrollments in your subjects
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">Loading enrollments...</div>
              ) : enrollments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No students enrolled yet.</p>
                  <p className="text-sm">Use the bulk enrollment form to add students to your subjects.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {enrollments.map((enrollment) => (
                    <Card key={enrollment.id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{enrollment.subjects.code}</Badge>
                            <h3 className="font-medium">{enrollment.subjects.name}</h3>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            <p>Student: {enrollment.students?.name || 'Unknown'}</p>
                            <p>Email: {enrollment.students?.email || 'Unknown'}</p>
                            <p>Roll: {enrollment.students?.roll_number || 'Unknown'}</p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Enrolled on: {new Date(enrollment.enrollment_date).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge
                          variant={enrollment.status === 'enrolled' || enrollment.status === 'active' ? 'default' : 'secondary'}
                        >
                          {enrollment.status}
                        </Badge>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
