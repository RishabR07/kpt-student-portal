import { useState, useEffect } from 'react';
import { StudentEnrollmentForm } from '@/components/StudentEnrollmentForm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { BookOpen, User, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface Enrollment {
  id: string;
  subjects: {
    code: string;
    name: string;
    teachers: {
      name: string;
    }[];
  };
  enrollment_date: string;
  status: string;
}

export default function EnrollmentPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  // Load student's enrollments
  useEffect(() => {
    const loadEnrollments = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const { data } = await supabase
          .from('enrollments')
          .select(`
            id,
            enrollment_date,
            status,
            subject_id
          `)
          .eq('student_id', session.user.id);

        if (data) {
          // Fetch related data separately
          const subjectIds = [...new Set(data.map(e => e.subject_id))];
          
          const [subjectsData] = await Promise.all([
            supabase
              .from('subjects')
              .select('id, code, name')
              .in('id', subjectIds)
          ]);

          const enrichedData = data.map(enrollment => {
            const subject = subjectsData.data?.find(s => s.id === enrollment.subject_id);
            return {
              ...enrollment,
              subjects: subject ? {
                code: subject.code,
                name: subject.name,
                teachers: [{ name: 'Unknown' }] // We'll need to fetch teachers separately if needed
              } : {
                code: 'Unknown',
                name: 'Unknown',
                teachers: [{ name: 'Unknown' }]
              }
            };
          });

          setEnrollments(enrichedData);
        }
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
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const { data } = await supabase
          .from('enrollments')
          .select(`
            id,
            enrollment_date,
            status,
            subject_id
          `)
          .eq('student_id', session.user.id);

        if (data) {
          // Fetch related data separately
          const subjectIds = [...new Set(data.map(e => e.subject_id))];
          
          const [subjectsData] = await Promise.all([
            supabase
              .from('subjects')
              .select('id, code, name')
              .in('id', subjectIds)
          ]);

          const enrichedData = data.map(enrollment => {
            const subject = subjectsData.data?.find(s => s.id === enrollment.subject_id);
            return {
              ...enrollment,
              subjects: subject ? {
                code: subject.code,
                name: subject.name,
                teachers: [{ name: 'Unknown' }] // We'll need to fetch teachers separately if needed
              } : {
                code: 'Unknown',
                name: 'Unknown',
                teachers: [{ name: 'Unknown' }]
              }
            };
          });

          setEnrollments(enrichedData);
        }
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
        <h1 className="text-3xl font-bold">Student Enrollment</h1>
        <p className="text-muted-foreground">
          Enroll in subjects and manage your academic journey
        </p>
      </div>

      <Tabs defaultValue="enroll" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="enroll" className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Enroll in Subject
          </TabsTrigger>
          <TabsTrigger value="my-enrollments" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            My Enrollments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="enroll" className="space-y-6">
          <StudentEnrollmentForm onSuccess={refreshEnrollments} />
        </TabsContent>

        <TabsContent value="my-enrollments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                My Enrollments
              </CardTitle>
              <CardDescription>
                View all your current subject enrollments
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">Loading enrollments...</div>
              ) : enrollments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>You haven't enrolled in any subjects yet.</p>
                  <p className="text-sm">Switch to the "Enroll in Subject" tab to get started.</p>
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
                          <p className="text-sm text-muted-foreground">
                            Professor: {enrollment.subjects.teachers[0]?.name || 'Unknown'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Enrolled on: {new Date(enrollment.enrollment_date).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge 
                          variant={enrollment.status === 'active' ? 'default' : 'secondary'}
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
