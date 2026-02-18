import { Users, ClipboardList, GraduationCap, BookOpen, TrendingUp, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalSubjects: number;
  attendanceRate: number;
}

interface Announcement {
  id: string;
  title: string;
  author_name: string;
  created_at: string;
}

interface DepartmentData {
  department: string;
  studentCount: number;
  subjectCount: number;
}

const AdminDashboard = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    totalSubjects: 0,
    attendanceRate: 0,
  });
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [departments, setDepartments] = useState<DepartmentData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // Fetch total students
        const { count: studentCount } = await supabase
          .from('user_roles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'student');

        // Fetch total teachers
        const { count: teacherCount } = await supabase
          .from('user_roles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'teacher');

        // Fetch total subjects
        const { count: subjectCount } = await supabase
          .from('subjects')
          .select('*', { count: 'exact', head: true });

        // Fetch attendance rate (calculate from attendance records)
        const { data: attendanceData } = await supabase
          .from('attendance')
          .select('status');

        const attendanceRate = attendanceData && attendanceData.length > 0 
          ? (attendanceData.filter(a => a.status === 'present').length / attendanceData.length) * 100
          : 0;

        // Fetch recent announcements
        const { data: announcementData } = await supabase
          .from('announcements')
          .select('id, title, author_name, created_at')
          .order('created_at', { ascending: false })
          .limit(3);

        // Fetch department-wise data
        const { data: profileData } = await supabase
          .from('profiles')
          .select('department')
          .not('department', 'is', null);

        const { data: subjectData } = await supabase
          .from('subjects')
          .select('department');

        // Calculate department statistics
        const deptMap = new Map<string, { students: number; subjects: number }>();
        
        profileData?.forEach(profile => {
          if (profile.department) {
            const dept = deptMap.get(profile.department) || { students: 0, subjects: 0 };
            dept.students++;
            deptMap.set(profile.department, dept);
          }
        });

        subjectData?.forEach(subject => {
          if (subject.department) {
            const dept = deptMap.get(subject.department) || { students: 0, subjects: 0 };
            dept.subjects++;
            deptMap.set(subject.department, dept);
          }
        });

        const departmentStats = Array.from(deptMap.entries()).map(([department, data]) => ({
          department,
          studentCount: data.students,
          subjectCount: data.subjects,
        }));

        setStats({
          totalStudents: studentCount || 0,
          totalTeachers: teacherCount || 0,
          totalSubjects: subjectCount || 0,
          attendanceRate: Number(attendanceRate.toFixed(1)),
        });

        setAnnouncements(announcementData || []);
        setDepartments(departmentStats);

      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Students" value={stats.totalStudents} icon={GraduationCap} variant="accent" />
        <StatCard title="Total Teachers" value={stats.totalTeachers} icon={Users} variant="info" description="Across all departments" />
        <StatCard title="Active Subjects" value={stats.totalSubjects} icon={BookOpen} variant="success" />
        <StatCard title="Attendance Rate" value={`${stats.attendanceRate}%`} icon={ClipboardList} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Announcements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {announcements.length > 0 ? (
              announcements.map((announcement) => (
                <div key={announcement.id} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50">
                  <AlertCircle className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{announcement.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {announcement.author_name} · {new Date(announcement.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No announcements available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {departments.length > 0 ? (
              departments.map((dept) => (
                <div key={dept.department} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                  <div>
                    <p className="text-sm font-medium">{dept.department}</p>
                    <p className="text-xs text-muted-foreground">{dept.subjectCount} subjects</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{dept.studentCount}</p>
                    <p className="text-xs text-muted-foreground">students</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No department data available</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
